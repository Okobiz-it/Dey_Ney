import { decayFactor, sanitizeMapKey, tokenize } from './recommendation.events';

export function applyVendorDiversity<
  T extends { vendorId?: any; ownershipType?: string; sellerInfo?: { mobile?: string } | null }
>(
  ranked: T[],
  limit: number,
  maxPerVendor: number
): T[] {
  const selected: T[] = [];
  const deferred: T[] = [];
  const vendorCounts = new Map<string, number>();

  for (const item of ranked) {
    const vid = item.vendorId
      ? `vendor:${String(item.vendorId._id || item.vendorId)}`
      : item.ownershipType === 'admin'
      ? 'admin'
      : item.sellerInfo?.mobile
      ? `seller:${item.sellerInfo.mobile}`
      : 'other';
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

export function scoreCandidateProducts(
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

