import { Types } from 'mongoose';
import { ProductModel } from '../../database/models/Product';
import { VisitorPreferenceProfileModel } from '../../database/models/VisitorPreferenceProfile';
import { normalizeBdPhone, normalizeSearchQuery } from '../../utils/sanitize';
import { PUBLIC_PRODUCT_PROJECTION } from '../products/product.helpers';
import {
  activePublicProductFilter,
  getRecommendationConfig,
  ingestBehaviorEvents,
  IncomingBehaviorEvent,
  tokenize,
} from './recommendation.events';
import { applyVendorDiversity, scoreCandidateProducts } from './recommendation.scoring';

export { getRecommendationConfig, ingestBehaviorEvents };
export type { IncomingBehaviorEvent };

export async function getHomeRecommendations(
  visitorId: string,
  trackingOptOut: boolean,
  limit = 10
) {
  const config = await getRecommendationConfig();
  const profile = trackingOptOut
    ? null
    : await VisitorPreferenceProfileModel.findOne({ visitorId }).lean();

  const hasEnoughSignals =
    Boolean(profile) &&
    (profile!.totalSignalCount >= config.minSignalsForPersonalization ||
      profile!.preferredCategories.length > 0 ||
      profile!.recentSearches.length > 0);

  const candidates = await ProductModel.find({
    ...activePublicProductFilter(),
    availability: { $ne: 'discontinued' },
  })
    .select(PUBLIC_PRODUCT_PROJECTION)
    .populate('categoryId', 'name nameBn slug')
    .populate('vendorId', 'businessName slug district approvedProductCount inquiryCount')
    .sort({ popularityScore: -1, publishedAt: -1 })
    .limit(160)
    .lean();

  if (candidates.length === 0) {
    return { mode: 'cold_start' as const, products: [] };
  }

  const ranked = scoreCandidateProducts(candidates, profile, config, hasEnoughSignals);
  return {
    mode: !hasEnoughSignals || !profile ? ('cold_start' as const) : ('personalized' as const),
    products: applyVendorDiversity(ranked, limit, config.maxPerVendorInTop10),
  };
}

/**
 * Ranks filtered catalog products using the recommendation engine for the default
 * "Most Popular" sort while preserving full pagination.
 */
export async function rankCatalogProductsWithRecommendations(params: {
  filter: Record<string, unknown>;
  visitorId?: string;
  trackingOptOut?: boolean;
  skip: number;
  limit: number;
}) {
  const { filter, visitorId, trackingOptOut = false, skip, limit } = params;
  const candidateCap = 400;

  if (skip >= candidateCap) {
    const [products, total] = await Promise.all([
      ProductModel.find(filter)
        .populate('categoryId', 'name nameBn slug')
        .populate('subcategoryId', 'name nameBn slug')
        .populate('vendorId', 'businessName slug district')
        .sort({ popularityScore: -1, viewCount: -1, publishedAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      ProductModel.countDocuments(filter),
    ]);
    return { products, total };
  }

  const [config, profile, candidates, total] = await Promise.all([
    getRecommendationConfig(),
    visitorId && !trackingOptOut
      ? VisitorPreferenceProfileModel.findOne({ visitorId }).lean()
      : Promise.resolve(null),
    ProductModel.find(filter)
      .select(PUBLIC_PRODUCT_PROJECTION)
      .populate('categoryId', 'name nameBn slug')
      .populate('subcategoryId', 'name nameBn slug')
      .populate('vendorId', 'businessName slug district approvedProductCount inquiryCount')
      .sort({ popularityScore: -1, viewCount: -1, publishedAt: -1 })
      .limit(candidateCap)
      .lean(),
    ProductModel.countDocuments(filter),
  ]);

  if (candidates.length === 0) {
    return { products: [], total };
  }

  const hasEnoughSignals =
    Boolean(profile) &&
    (profile!.totalSignalCount >= config.minSignalsForPersonalization ||
      profile!.preferredCategories.length > 0 ||
      profile!.recentSearches.length > 0);

  const ranked = scoreCandidateProducts(candidates, profile, config, hasEnoughSignals);
  return {
    products: ranked.slice(skip, skip + limit),
    total,
  };
}

export async function getSimilarProducts(productId: string, limit = 6) {
  if (!Types.ObjectId.isValid(productId)) return [];
  const target = await ProductModel.findOne({
    _id: productId,
    ...activePublicProductFilter(),
  }).lean();
  if (!target) return [];

  const targetKeywords = new Set((target.searchKeywords || []).map((k) => k.toLowerCase()));
  const targetTokens = tokenize(`${target.title} ${target.shortDescription}`);
  const targetSpecs =
    target.specifications instanceof Map
      ? Object.fromEntries(target.specifications)
      : target.specifications || {};

  const targetVendorId = target.vendorId ? String(target.vendorId) : null;
  const targetSellerMobile = target.sellerInfo?.mobile ? String(target.sellerInfo.mobile).trim() : null;
  const targetIsAdmin = target.ownershipType === 'admin';

  const scoreCandidate = (cand: any) => {
    const sameCategory =
      String((cand.categoryId as any)?._id || cand.categoryId) === String(target.categoryId) ? 1 : 0;
    const sameSubcategory =
      target.subcategoryId && cand.subcategoryId && String(cand.subcategoryId) === String(target.subcategoryId)
        ? 0.3
        : 0;

    // Attribute & keyword overlap
    const candTokens = tokenize(
      `${cand.title} ${cand.shortDescription} ${(cand.searchKeywords || []).join(' ')}`
    );
    let overlap = 0;
    for (const kw of targetKeywords) {
      if (candTokens.has(kw)) overlap += 1;
    }
    for (const t of targetTokens) {
      if (candTokens.has(t)) overlap += 0.5;
    }
    const candSpecs =
      cand.specifications instanceof Map
        ? Object.fromEntries(cand.specifications)
        : cand.specifications || {};
    for (const [k, v] of Object.entries(targetSpecs)) {
      if ((candSpecs as Record<string, string>)[k]?.toLowerCase() === String(v).toLowerCase()) {
        overlap += 1.5;
      }
    }
    const attrScore = Math.min(1, overlap / 6);

    let priceScore = 0.5;
    if (target.price && cand.price) {
      const ratio = Math.abs(cand.price - target.price) / Math.max(target.price, 1);
      priceScore = Math.max(0, 1 - Math.min(1, ratio));
    }

    const popScore = Math.min(1, Math.log1p(cand.popularityScore || 0) / 5);
    const total =
      0.45 * sameCategory + sameSubcategory + 0.3 * attrScore + 0.15 * priceScore + 0.1 * popScore;
    return { ...cand, similarityScore: Number(total.toFixed(4)) };
  };

  // Build a dedicated store filter so we never miss same-store products due to a global .limit(100)
  const basePublic = activePublicProductFilter();
  let sameStoreClause: Record<string, unknown> | null = null;
  if (targetVendorId && Types.ObjectId.isValid(targetVendorId)) {
    sameStoreClause = { vendorId: new Types.ObjectId(targetVendorId) };
  } else if (targetIsAdmin) {
    sameStoreClause = { ownershipType: 'admin' };
  } else if (targetSellerMobile) {
    const normalized = normalizeBdPhone(targetSellerMobile);
    const local = normalized.startsWith('+880') ? normalized.slice(3) : targetSellerMobile;
    const mobileVariants = Array.from(
      new Set([targetSellerMobile, normalized, local].filter(Boolean))
    );
    sameStoreClause = {
      vendorId: null,
      ownershipType: { $ne: 'admin' },
      'sellerInfo.mobile': { $in: mobileVariants },
    };
  }

  let primary: ReturnType<typeof scoreCandidate>[] = [];
  if (sameStoreClause) {
    const sameStoreCandidates = await ProductModel.find({
      $and: [
        basePublic,
        sameStoreClause,
        { _id: { $ne: target._id }, availability: { $ne: 'discontinued' } },
      ],
    })
      .select(PUBLIC_PRODUCT_PROJECTION)
      .populate('categoryId', 'name nameBn slug')
      .populate('vendorId', 'businessName slug district')
      .sort({ popularityScore: -1, publishedAt: -1 })
      .limit(Math.max(limit * 4, 48))
      .lean();

    primary = sameStoreCandidates
      .map(scoreCandidate)
      .sort((a, b) => b.similarityScore - a.similarityScore)
      .slice(0, limit);
  }

  const remaining = limit - primary.length;
  if (remaining <= 0) return primary;

  const excludedIds = [target._id, ...primary.map((item) => item._id)];
  const otherCandidates = await ProductModel.find({
    $and: [
      basePublic,
      { _id: { $nin: excludedIds }, availability: { $ne: 'discontinued' } },
    ],
  })
    .select(PUBLIC_PRODUCT_PROJECTION)
    .populate('categoryId', 'name nameBn slug')
    .populate('vendorId', 'businessName slug district')
    .limit(100)
    .lean();

  const otherScored = otherCandidates
    .map(scoreCandidate)
    .sort((a, b) => b.similarityScore - a.similarityScore);

  const fallback = applyVendorDiversity(otherScored, remaining, 2);
  return [...primary, ...fallback];
}

export async function getTrendingProducts(limit = 10) {
  const products = await ProductModel.find({
    ...activePublicProductFilter(),
    availability: { $ne: 'discontinued' },
  })
    .select(PUBLIC_PRODUCT_PROJECTION)
    .populate('categoryId', 'name nameBn slug')
    .populate('vendorId', 'businessName slug district')
    .sort({ popularityScore: -1, viewCount: -1, publishedAt: -1 })
    .limit(limit * 2)
    .lean();

  return applyVendorDiversity(products, limit, 2);
}

export async function getRecentlyViewedProducts(visitorId: string, trackingOptOut: boolean, limit = 8) {
  if (trackingOptOut) return [];
  const profile = await VisitorPreferenceProfileModel.findOne({ visitorId }).lean();
  if (!profile || profile.recentProductViews.length === 0) return [];

  const orderedIds = profile.recentProductViews.slice(0, limit).map((v) => v.productId);
  const objectIds = orderedIds.filter((id) => Types.ObjectId.isValid(id)).map((id) => new Types.ObjectId(id));
  if (objectIds.length === 0) return [];

  const products = await ProductModel.find({ _id: { $in: objectIds }, ...activePublicProductFilter() })
    .select(PUBLIC_PRODUCT_PROJECTION)
    .populate('categoryId', 'name nameBn slug')
    .populate('vendorId', 'businessName slug district')
    .lean();

  const map = new Map(products.map((p) => [String(p._id), p]));
  return orderedIds.map((id) => map.get(id)).filter(Boolean);
}

export async function getSearchBasedRecommendations(visitorId: string, query: string, limit = 8) {
  const clean = normalizeSearchQuery(query);
  const profile = await VisitorPreferenceProfileModel.findOne({ visitorId }).lean();
  const effectiveQuery = clean || profile?.recentSearches?.[0]?.normalizedQuery || '';

  if (!effectiveQuery) {
    return getTrendingProducts(limit);
  }

  const tokens = Array.from(tokenize(effectiveQuery));
  const candidates = await ProductModel.find({
    ...activePublicProductFilter(),
    availability: { $ne: 'discontinued' },
  })
    .select(PUBLIC_PRODUCT_PROJECTION)
    .populate('categoryId', 'name nameBn slug')
    .populate('vendorId', 'businessName slug district')
    .limit(100)
    .lean();

  const scored = candidates.map((p) => {
    const text = `${p.title} ${p.shortDescription} ${(p.searchKeywords || []).join(' ')}`.toLowerCase();
    let hits = 0;
    for (const t of tokens) {
      if (text.includes(t)) hits += 1;
    }
    const relevance = tokens.length > 0 ? hits / tokens.length : 0;
    const pop = Math.min(1, Math.log1p(p.popularityScore || 0) / 5);
    return { ...p, score: 0.8 * relevance + 0.2 * pop };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.filter((s) => s.score > 0.15).slice(0, limit);
}

