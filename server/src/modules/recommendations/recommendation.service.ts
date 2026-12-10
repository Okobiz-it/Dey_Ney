import { Types } from 'mongoose';
import {
  BehaviorEventModel,
  BehaviorEventType,
} from '../../database/models/BehaviorEvent';
import { ProductModel } from '../../database/models/Product';
import {
  DEFAULT_RECOMMENDATION_CONFIG,
  RecommendationConfigModel,
} from '../../database/models/RecommendationConfig';
import { VisitorPreferenceProfileModel } from '../../database/models/VisitorPreferenceProfile';
import { AnonymousSessionModel } from '../../database/models/AnonymousSession';
import { normalizeSearchQuery } from '../../utils/sanitize';
import { env } from '../../config/env';

export interface IncomingBehaviorEvent {
  eventId: string;
  sessionId: string;
  eventType: BehaviorEventType;
  productId?: string;
  categoryId?: string;
  vendorId?: string;
  searchQuery?: string;
  sourceSection?: string;
  dwellMs?: number;
  isBounce?: boolean;
  metadata?: Record<string, string | number | boolean>;
}

export async function getRecommendationConfig() {
  const existing = await RecommendationConfigModel.findOne({ key: 'default' }).lean();
  if (existing) return existing;
  return {
    key: 'default',
    ...DEFAULT_RECOMMENDATION_CONFIG,
  };
}

function decayFactor(timestamp: Date | string, halfLifeDays: number): number {
  const ageMs = Math.max(0, Date.now() - new Date(timestamp).getTime());
  const ageDays = ageMs / (1000 * 60 * 60 * 24);
  return Math.exp((-Math.LN2 * ageDays) / Math.max(1, halfLifeDays));
}

function sanitizeMapKey(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\./g, '_')
    .replace(/\$/g, '')
    .trim()
    .slice(0, 80);
}

function activePublicProductFilter(): Record<string, unknown> {
  return {
    status: 'approved',
    $or: [{ expiresAt: null }, { expiresAt: { $exists: false } }, { expiresAt: { $gt: new Date() } }],
  };
}

function tokenize(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\u0980-\u09FF\s]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 2)
  );
}

/**
 * Persists deduplicated behavioral events and updates the anonymous visitor's
 * preference profile with configurable weights and time decay.
 */
export async function ingestBehaviorEvents(params: {
  visitorId: string;
  trackingOptOut: boolean;
  events: IncomingBehaviorEvent[];
}): Promise<{ accepted: number; skippedOptOut: boolean }> {
  const { visitorId, trackingOptOut, events } = params;
  if (events.length === 0) return { accepted: 0, skippedOptOut: false };

  const config = await getRecommendationConfig();
  const retentionDate = new Date(Date.now() + env.BEHAVIOR_RETENTION_DAYS * 24 * 60 * 60 * 1000);

  // Always allow aggregate recommendation click/impression counters if desired,
  // but when visitor opted out of personalized tracking, do NOT build or update individual profile!
  const eventIds = events.map((e) => e.eventId);
  const existingIds = new Set(
    (await BehaviorEventModel.find({ eventId: { $in: eventIds } }).select('eventId').lean()).map(
      (d) => d.eventId
    )
  );

  const freshEvents = events.filter((e) => !existingIds.has(e.eventId));
  if (freshEvents.length === 0) return { accepted: 0, skippedOptOut: trackingOptOut };

  const docsToInsert = [];
  const productCounterOps: Record<string, { views: number; clicks: number; popularity: number }> = {};

  for (const ev of freshEvents) {
    const cleanQuery = ev.searchQuery ? normalizeSearchQuery(ev.searchQuery) : undefined;
    const validProductId = ev.productId && Types.ObjectId.isValid(ev.productId) ? new Types.ObjectId(ev.productId) : null;
    const validCategoryId = ev.categoryId && Types.ObjectId.isValid(ev.categoryId) ? new Types.ObjectId(ev.categoryId) : null;
    const validVendorId = ev.vendorId && Types.ObjectId.isValid(ev.vendorId) ? new Types.ObjectId(ev.vendorId) : null;

    if (!trackingOptOut || ev.eventType === 'recommendation_impression' || ev.eventType === 'recommendation_click') {
      docsToInsert.push({
        eventId: ev.eventId,
        visitorId: trackingOptOut ? 'anonymous-optout' : visitorId,
        sessionId: ev.sessionId.slice(0, 80),
        eventType: ev.eventType,
        productId: validProductId,
        categoryId: validCategoryId,
        vendorId: validVendorId,
        normalizedQuery: cleanQuery,
        sourceSection: ev.sourceSection?.slice(0, 80),
        dwellMs: ev.dwellMs,
        isBounce: ev.isBounce,
        metadata: ev.metadata,
        expiresAt: retentionDate,
      });
    }

    if (validProductId) {
      const pid = String(validProductId);
      if (!productCounterOps[pid]) productCounterOps[pid] = { views: 0, clicks: 0, popularity: 0 };
      if (ev.eventType === 'product_view') {
        productCounterOps[pid].views += 1;
        productCounterOps[pid].popularity += 1;
      } else if (ev.eventType === 'product_click' || ev.eventType === 'recommendation_click') {
        productCounterOps[pid].clicks += 1;
        productCounterOps[pid].popularity += 0.5;
      } else if (ev.eventType === 'chat_open') {
        productCounterOps[pid].popularity += 2;
      } else if (ev.eventType === 'inquiry_submitted') {
        productCounterOps[pid].popularity += 3;
      }
    }
  }

  if (docsToInsert.length > 0) {
    await BehaviorEventModel.insertMany(docsToInsert, { ordered: false }).catch(() => undefined);
  }

  // Update aggregate product view/popularity stats
  const bulkOps = Object.entries(productCounterOps)
    .filter(([, c]) => c.views > 0 || c.clicks > 0 || c.popularity > 0)
    .map(([pid, c]) => ({
      updateOne: {
        filter: { _id: new Types.ObjectId(pid) },
        update: {
          $inc: {
            viewCount: c.views,
            clickCount: c.clicks,
            popularityScore: c.popularity,
          },
        },
      },
    }));
  if (bulkOps.length > 0) {
    await ProductModel.bulkWrite(bulkOps);
  }

  if (trackingOptOut) {
    return { accepted: freshEvents.length, skippedOptOut: true };
  }

  // Update anonymous session search history and visitor preference profile
  const productIds = freshEvents
    .map((e) => e.productId)
    .filter((id): id is string => Boolean(id && Types.ObjectId.isValid(id)));

  const productMap = new Map<string, any>();
  if (productIds.length > 0) {
    const prods = await ProductModel.find({ _id: { $in: productIds } })
      .select('categoryId subcategoryId vendorId price specifications searchKeywords title')
      .lean();
    for (const p of prods) productMap.set(String(p._id), p);
  }

  let profile = await VisitorPreferenceProfileModel.findOne({ visitorId });
  if (!profile) {
    profile = new VisitorPreferenceProfileModel({
      visitorId,
      preferredCategories: [],
      preferredAttributes: new Map(),
      recentSearches: [],
      recentProductViews: [],
      recentVendorInteractions: [],
      totalSignalCount: 0,
    });
  }

  const weights = config.signalWeights;
  const halfLife = config.decayHalfLifeDays;
  const now = new Date();

  // Apply gentle decay to existing category affinities before accumulating new signals
  const catMap = new Map<string, { interestScore: number; lastInteractedAt: Date }>();
  for (const c of profile.preferredCategories) {
    const decayed = c.interestScore * decayFactor(c.lastInteractedAt, halfLife);
    if (decayed > 0.05) {
      catMap.set(c.categoryId, { interestScore: decayed, lastInteractedAt: c.lastInteractedAt });
    }
  }

  const vendorMap = new Map<string, { score: number; timestamp: Date }>();
  for (const v of profile.recentVendorInteractions) {
    const decayed = v.score * decayFactor(v.timestamp, halfLife);
    if (decayed > 0.05) {
      vendorMap.set(v.vendorId, { score: decayed, timestamp: v.timestamp });
    }
  }

  const attrMap = new Map<string, number>();
  if (profile.preferredAttributes) {
    for (const [k, v] of profile.preferredAttributes.entries()) {
      const safeKey = sanitizeMapKey(String(k));
      const decayed = Number(v) * 0.96;
      if (safeKey && Number.isFinite(decayed) && decayed > 0.05) {
        attrMap.set(safeKey, (attrMap.get(safeKey) ?? 0) + decayed);
      }
    }
  }

  const sessionSearchUpdates: Record<string, { normalizedQuery: string; timestamp: Date }[]> = {};
  let meaningfulSignalsAdded = 0;

  for (const ev of freshEvents) {
    const prod = ev.productId ? productMap.get(ev.productId) : null;
    const catId = ev.categoryId || (prod ? String(prod.categoryId) : undefined);
    const vendId = ev.vendorId || (prod?.vendorId ? String(prod.vendorId) : undefined);

    let delta = 0;
    switch (ev.eventType) {
      case 'product_impression':
      case 'recommendation_impression':
        delta = weights.product_impression;
        break;
      case 'product_click':
      case 'recommendation_click':
        delta = ev.sourceSection === 'search' ? weights.search_click : weights.product_click;
        meaningfulSignalsAdded += 1;
        break;
      case 'product_view': {
        const existingView = profile.recentProductViews.find((v) => v.productId === ev.productId);
        if (existingView) {
          delta = existingView.viewCount < 4 ? weights.repeat_product_view : 0.25;
          existingView.viewCount += 1;
          existingView.timestamp = now;
        } else {
          delta = weights.product_view;
          if (ev.productId && catId) {
            profile.recentProductViews.unshift({
              productId: ev.productId,
              categoryId: catId,
              vendorId: vendId,
              price: prod?.price ?? null,
              viewCount: 1,
              timestamp: now,
            });
          }
        }
        meaningfulSignalsAdded += 1;
        break;
      }
      case 'product_dwell':
        if (ev.isBounce || (ev.dwellMs !== undefined && ev.dwellMs < 2000)) {
          delta = weights.immediate_bounce;
        } else if (ev.dwellMs !== undefined && ev.dwellMs >= 4000) {
          delta = Math.min(2, weights.product_dwell * (ev.dwellMs / 15000 + 0.6));
          meaningfulSignalsAdded += 1;
        }
        break;
      case 'category_view':
        delta = weights.category_view;
        meaningfulSignalsAdded += 1;
        break;
      case 'vendor_view':
        delta = weights.vendor_view;
        meaningfulSignalsAdded += 1;
        break;
      case 'chat_open':
        delta = weights.chat_open;
        meaningfulSignalsAdded += 1;
        break;
      case 'inquiry_submitted':
      case 'contact_click':
        delta = weights.inquiry_submitted;
        meaningfulSignalsAdded += 1;
        break;
      case 'search': {
        const q = ev.searchQuery ? normalizeSearchQuery(ev.searchQuery) : '';
        if (q.length >= 2) {
          profile.recentSearches = [
            { normalizedQuery: q, timestamp: now },
            ...profile.recentSearches.filter((s) => s.normalizedQuery !== q),
          ].slice(0, 20);
          if (!sessionSearchUpdates[ev.sessionId]) sessionSearchUpdates[ev.sessionId] = [];
          sessionSearchUpdates[ev.sessionId].push({ normalizedQuery: q, timestamp: now });
          meaningfulSignalsAdded += 1;
        }
        break;
      }
      default:
        break;
    }

    if (delta !== 0 && catId) {
      const prev = catMap.get(catId)?.interestScore ?? 0;
      catMap.set(catId, {
        interestScore: Math.max(0, Math.min(50, prev + delta)),
        lastInteractedAt: now,
      });
    }

    if (delta > 0 && vendId) {
      const prev = vendorMap.get(vendId)?.score ?? 0;
      vendorMap.set(vendId, { score: Math.min(30, prev + delta * 0.5), timestamp: now });
    }

    if (delta > 0 && prod) {
      const specs = prod.specifications || {};
      const entries = specs instanceof Map ? Array.from(specs.entries()) : Object.entries(specs);
      for (const [k, val] of entries) {
        const attrKey = sanitizeMapKey(`${String(k)}:${String(val)}`);
        if (attrKey) {
          attrMap.set(attrKey, Math.min(25, (attrMap.get(attrKey) ?? 0) + delta * 0.4));
        }
      }
      for (const kw of (prod.searchKeywords || []).slice(0, 6)) {
        const kwKey = sanitizeMapKey(`kw:${String(kw)}`);
        if (kwKey) {
          attrMap.set(kwKey, Math.min(25, (attrMap.get(kwKey) ?? 0) + delta * 0.35));
        }
      }
    }
  }

  profile.preferredCategories = Array.from(catMap.entries())
    .map(([categoryId, data]) => ({ categoryId, ...data }))
    .sort((a, b) => b.interestScore - a.interestScore)
    .slice(0, 20);

  profile.recentVendorInteractions = Array.from(vendorMap.entries())
    .map(([vendorId, data]) => ({ vendorId, ...data }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 20);

  profile.recentProductViews = profile.recentProductViews
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, 30);
  profile.preferredAttributes = attrMap as unknown as Map<string, number>;
  profile.totalSignalCount += meaningfulSignalsAdded;

  await profile.save();

  // Persist session-level search history
  const sessionExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);
  for (const [sessionId, queries] of Object.entries(sessionSearchUpdates)) {
    await AnonymousSessionModel.findOneAndUpdate(
      { sessionId },
      {
        $setOnInsert: { visitorId, startedAt: now },
        $set: { lastActivityAt: now, expiresAt: sessionExpires },
        $push: { searchHistory: { $each: queries, $slice: -20 } },
      },
      { upsert: true }
    );
  }

  return { accepted: freshEvents.length, skippedOptOut: false };
}

function applyVendorDiversity<T extends { vendorId?: any }>(
  ranked: T[],
  limit: number,
  maxPerVendor: number
): T[] {
  const selected: T[] = [];
  const deferred: T[] = [];
  const vendorCounts = new Map<string, number>();

  for (const item of ranked) {
    const vid = item.vendorId ? String(item.vendorId._id || item.vendorId) : 'admin';
    const count = vendorCounts.get(vid) ?? 0;
    if (count < maxPerVendor) {
      selected.push(item);
      vendorCounts.set(vid, count + 1);
      if (selected.length >= limit) break;
    } else {
      deferred.push(item);
    }
  }

  // Graceful fallback if catalog lacks vendor diversity
  if (selected.length < limit) {
    for (const item of deferred) {
      selected.push(item);
      if (selected.length >= limit) break;
    }
  }
  return selected;
}

function scoreCandidateProducts(
  candidates: any[],
  profile: any | null,
  config: any,
  hasEnoughSignals: boolean
) {
  if (!hasEnoughSignals || !profile) {
    const scoredCold = candidates.map((p) => {
      const ageDays = Math.max(0, (Date.now() - new Date(p.publishedAt || p.createdAt).getTime()) / 86400000);
      const freshness = Math.exp(-ageDays / 30);
      const popularity = Math.log1p(p.popularityScore || 0) / 5;
      const featuredBoost = p.isFeatured ? 0.25 : 0;
      const score = 0.45 * popularity + 0.35 * freshness + featuredBoost;
      return {
        ...p,
        recommendationMeta: {
          score: Number(score.toFixed(4)),
          reasons: [p.isFeatured ? 'Featured on DeyNey' : 'Trending across marketplace'],
        },
      };
    });
    scoredCold.sort((a, b) => b.recommendationMeta.score - a.recommendationMeta.score);
    return scoredCold;
  }

  const halfLife = config.decayHalfLifeDays;
  const catAffinityMap = new Map<string, number>();
  let maxCatScore = 0.001;
  for (const c of profile.preferredCategories) {
    const decayed = c.interestScore * decayFactor(c.lastInteractedAt, halfLife);
    catAffinityMap.set(c.categoryId, decayed);
    if (decayed > maxCatScore) maxCatScore = decayed;
  }

  const attrPrefs = profile.preferredAttributes || {};
  const attrEntries = attrPrefs instanceof Map ? Array.from(attrPrefs.entries()) : Object.entries(attrPrefs);
  const attrScoreMap = new Map<string, number>(attrEntries.map(([k, v]) => [k, Number(v)]));
  const maxAttrScore = Math.max(1, ...Array.from(attrScoreMap.values()));

  const searchTokens = new Set<string>();
  for (const s of profile.recentSearches.slice(0, 6)) {
    for (const tok of tokenize(s.normalizedQuery)) searchTokens.add(tok);
  }

  const recentViewedSet = new Set(profile.recentProductViews.slice(0, 10).map((v: any) => v.productId));
  const avgViewedPrices = profile.recentProductViews
    .map((v: any) => v.price)
    .filter((pr: unknown): pr is number => typeof pr === 'number' && pr > 0);
  const targetPrice =
    avgViewedPrices.length > 0
      ? avgViewedPrices.reduce((a: number, b: number) => a + b, 0) / avgViewedPrices.length
      : null;

  const maxPop = Math.max(1, ...candidates.map((c) => c.popularityScore || 0));
  const rw = config.rankingWeights;

  const scored = candidates.map((p) => {
    const pid = String(p._id);
    const catId = String((p.categoryId as any)?._id || p.categoryId);
    const subId = p.subcategoryId ? String((p.subcategoryId as any)?._id || p.subcategoryId) : '';

    const catRaw = Math.max(catAffinityMap.get(catId) ?? 0, catAffinityMap.get(subId) ?? 0);
    const categoryAffinity = Math.min(1, catRaw / maxCatScore);

    let attrMatches = 0;
    const specsObj = p.specifications instanceof Map ? Object.fromEntries(p.specifications) : p.specifications || {};
    for (const [k, val] of Object.entries(specsObj)) {
      const key = sanitizeMapKey(`${String(k)}:${String(val)}`);
      attrMatches += attrScoreMap.get(key) ?? 0;
    }
    for (const kw of p.searchKeywords || []) {
      attrMatches += attrScoreMap.get(sanitizeMapKey(`kw:${String(kw)}`)) ?? 0;
    }
    let priceSim = 0.5;
    if (targetPrice && p.price) {
      const diffRatio = Math.abs(p.price - targetPrice) / Math.max(targetPrice, 1);
      priceSim = Math.max(0, 1 - Math.min(1, diffRatio));
    }
    const productSimilarity = Math.min(1, 0.7 * Math.min(1, attrMatches / (maxAttrScore * 2)) + 0.3 * priceSim);

    let searchRelevance = 0;
    if (searchTokens.size > 0) {
      const productTokens = tokenize(
        `${p.title} ${p.shortDescription} ${(p.searchKeywords || []).join(' ')}`
      );
      let hits = 0;
      for (const t of searchTokens) {
        if (productTokens.has(t)) hits += 1;
      }
      searchRelevance = Math.min(1, hits / Math.min(3, searchTokens.size));
    }

    const popularity = Math.log1p(p.popularityScore || 0) / Math.log1p(maxPop);
    const ageDays = Math.max(0, (Date.now() - new Date(p.publishedAt || p.createdAt).getTime()) / 86400000);
    const freshness = Math.exp(-ageDays / 30);

    const vendorData = p.vendorId as any;
    const vendorQuality = vendorData
      ? Math.min(1, ((vendorData.approvedProductCount || 0) * 0.08) + ((vendorData.inquiryCount || 0) * 0.04))
      : 0.6;

    const repetitionPenalty = recentViewedSet.has(pid) ? 0.25 : 0;
    const outOfStockPenalty = p.availability === 'out_of_stock' ? 0.15 : 0;

    const finalScore =
      rw.categoryAffinity * categoryAffinity +
      rw.productSimilarity * productSimilarity +
      rw.searchRelevance * searchRelevance +
      rw.popularity * popularity +
      rw.freshness * freshness +
      rw.vendorQuality * vendorQuality -
      repetitionPenalty -
      outOfStockPenalty;

    const reasons: string[] = [];
    if (categoryAffinity > 0.35) reasons.push('Matches categories you explored');
    if (searchRelevance > 0.3) reasons.push('Related to your recent searches');
    if (productSimilarity > 0.45) reasons.push('Similar to items you viewed');
    if (reasons.length === 0) reasons.push('Popular on DeyNey');

    return {
      ...p,
      recommendationMeta: {
        score: Number(finalScore.toFixed(4)),
        reasons,
      },
    };
  });

  scored.sort((a, b) => b.recommendationMeta.score - a.recommendationMeta.score);
  return scored;
}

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
  const target = await ProductModel.findById(productId).lean();
  if (!target) return [];

  const targetKeywords = new Set((target.searchKeywords || []).map((k) => k.toLowerCase()));
  const targetTokens = tokenize(`${target.title} ${target.shortDescription}`);
  const targetSpecs =
    target.specifications instanceof Map
      ? Object.fromEntries(target.specifications)
      : target.specifications || {};

  const candidates = await ProductModel.find({
    _id: { $ne: target._id },
    ...activePublicProductFilter(),
    availability: { $ne: 'discontinued' },
  })
    .populate('categoryId', 'name nameBn slug')
    .populate('vendorId', 'businessName slug district')
    .limit(100)
    .lean();

  const scored = candidates.map((cand) => {
    const sameCategory = String((cand.categoryId as any)?._id || cand.categoryId) === String(target.categoryId) ? 1 : 0;
    const sameSubcategory =
      target.subcategoryId && cand.subcategoryId && String(cand.subcategoryId) === String(target.subcategoryId) ? 0.3 : 0;

    // Attribute & keyword overlap
    const candTokens = tokenize(`${cand.title} ${cand.shortDescription} ${(cand.searchKeywords || []).join(' ')}`);
    let overlap = 0;
    for (const kw of targetKeywords) {
      if (candTokens.has(kw)) overlap += 1;
    }
    for (const t of targetTokens) {
      if (candTokens.has(t)) overlap += 0.5;
    }
    const candSpecs =
      cand.specifications instanceof Map ? Object.fromEntries(cand.specifications) : cand.specifications || {};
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
    const total = 0.45 * sameCategory + sameSubcategory + 0.3 * attrScore + 0.15 * priceScore + 0.1 * popScore;
    return { ...cand, similarityScore: Number(total.toFixed(4)) };
  });

  scored.sort((a, b) => b.similarityScore - a.similarityScore);
  return applyVendorDiversity(scored, limit, 2);
}

export async function getTrendingProducts(limit = 10) {
  const products = await ProductModel.find({
    ...activePublicProductFilter(),
    availability: { $ne: 'discontinued' },
  })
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
