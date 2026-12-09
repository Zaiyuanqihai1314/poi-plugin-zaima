'use strict';

/**
 * Estimate sortie cost & farming friendliness tier (1 = easiest/cheapest, 4 = heaviest/hardest).
 */
function getMapCostMeta(mapId, scope, phase) {
  if (scope === 'event') {
    const num = Number((mapId.match(/\d+/) || [3])[0]);
    if (num <= 2 || phase === '前段') {
      return { tier: num <= 2 ? 2 : 3, label: num <= 2 ? '活动前段' : '活动中段' };
    }
    return { tier: 4, label: '活动后段' };
  }

  const [w, m] = mapId.split('-').map(Number);
  if (w === 1) return { tier: 1, label: '低耗近海' };
  if (w === 2) return { tier: m === 5 ? 2 : 1, label: m === 5 ? '中低耗EO' : '低耗南西' };
  if (w === 3) return { tier: m === 5 ? 3 : 2, label: m === 5 ? '北方EO' : '中低耗北方' };
  if (w === 7) return { tier: m === 1 || m === 2 ? 2 : 3, label: m === 5 ? '高难南西' : '中高耗南西' };
  if (w === 4) return { tier: m === 5 ? 3 : 2, label: m === 5 ? '西方EO' : '中等消耗' };
  if (w === 5) return { tier: m >= 5 ? 4 : 3, label: m === 6 ? '高难EO' : '高耗南方' };
  if (w === 6) return { tier: m >= 4 ? 4 : 3, label: m === 5 ? '高难EO' : '高耗中部' };
  return { tier: 3, label: '常规海域' };
}

function getShipWeight(ship, mode) {
  let w = 1.0;
  switch (ship.primaryTag) {
    case 'event-new':
      w = mode === 'limited' ? 5.0 : 3.4;
      break;
    case 'festival':
      w = mode === 'limited' ? 4.2 : 2.6;
      break;
    case 'event':
      w = mode === 'limited' ? 3.0 : 2.1;
      break;
    case 'limited':
      w = mode === 'limited' ? 2.8 : 1.75;
      break;
    case 'eo56':
      w = mode === 'limited' ? 1.1 : 1.2;
      break;
    case 'permanent':
    default:
      w = mode === 'limited' ? 0.55 : 0.9;
      break;
  }
  if (ship.unverified) w *= 0.5;
  return w;
}

function getCostMultiplier(tier, mode) {
  if (mode === 'coverage') {
    return [1.04, 1.02, 1.0, 0.97][tier - 1] || 1.0;
  }
  if (mode === 'lowcost') {
    return [1.65, 1.2, 0.72, 0.5][tier - 1] || 1.0;
  }
  if (mode === 'limited') {
    return [1.15, 1.06, 0.96, 0.88][tier - 1] || 1.0;
  }
  // balanced
  return [1.24, 1.08, 0.9, 0.78][tier - 1] || 1.0;
}

/**
 * Generate automatically ranked farming recommendations using greedy marginal set-cover.
 *
 * Each step picks the map delivering the highest marginal value over NOT-YET-COVERED
 * unowned ships, while still showing every unowned ship on that map so the Admiral
 * sees both total map yield and incremental route coverage.
 */
function generateRecommendations(maps, options = {}) {
  const {
    mode = 'balanced', // 'balanced' | 'coverage' | 'limited' | 'lowcost'
    includeUnverified = true,
    maxMaps = 10,
    festivalTitle = '',
    festivalMaps = null, // optional Set of mapIds that also drop seasonal items (e.g. sanma)
  } = options;

  // Prepare candidate maps that have >= 1 unowned ship
  const candidates = [];
  const allFarmableMissingKeys = new Set();

  for (const m of maps || []) {
    const missingShips = (m.ships || []).filter((s) => {
      if (s.owned) return false;
      if (!includeUnverified && s.unverified) return false;
      return true;
    });
    if (missingShips.length === 0) continue;

    missingShips.forEach((s) => allFarmableMissingKeys.add(s.key));
    const costMeta = getMapCostMeta(m.mapId, m.scope, m.phase);

    candidates.push({
      mapId: m.mapId,
      scope: m.scope,
      phase: m.phase || '',
      costTier: costMeta.tier,
      costLabel: costMeta.label,
      missingShips,
    });
  }

  const coveredKeys = new Set();
  const remaining = [...candidates];
  const recommended = [];

  while (remaining.length > 0 && recommended.length < maxMaps) {
    let bestIdx = -1;
    let bestScore = -1;
    let bestNewShips = [];

    for (let i = 0; i < remaining.length; i++) {
      const cand = remaining[i];
      const newShips = cand.missingShips.filter((s) => !coveredKeys.has(s.key));
      if (newShips.length === 0) continue;

      let rawScore = 0;
      if (mode === 'coverage') {
        rawScore = newShips.length * 10 + newShips.reduce((acc, s) => acc + getShipWeight(s, mode) * 0.4, 0);
      } else {
        rawScore = newShips.reduce((acc, s) => acc + getShipWeight(s, mode), 0);
        // Synergy bonus for multi-target farming on a single map
        rawScore += Math.max(0, newShips.length - 1) * 0.4;
      }

      // Small tie-break bonus if map also overlaps with seasonal fishing/festival
      const isFestivalSynergy = festivalMaps && festivalMaps.has(cand.mapId);
      if (isFestivalSynergy) rawScore *= 1.06;

      const score = rawScore * getCostMultiplier(cand.costTier, mode);
      if (score > bestScore) {
        bestScore = score;
        bestIdx = i;
        bestNewShips = newShips;
      }
    }

    if (bestIdx === -1) break;

    const chosen = remaining.splice(bestIdx, 1)[0];
    const alreadyCoveredShips = chosen.missingShips.filter((s) => coveredKeys.has(s.key));
    bestNewShips.forEach((s) => coveredKeys.add(s.key));

    // Build human-readable recommendation reason
    const festCount = bestNewShips.filter((s) => s.primaryTag === 'festival').length;
    const newEventCount = bestNewShips.filter((s) => s.primaryTag === 'event-new').length;
    const limitedCount = bestNewShips.filter((s) => s.primaryTag === 'limited' || s.primaryTag === 'event').length;
    const verifiedCount = bestNewShips.filter((s) => !s.unverified).length;

    const reasonParts = [];
    if (chosen.missingShips.length === bestNewShips.length) {
      reasonParts.push(`一图覆盖 ${bestNewShips.length} 艘未持有`);
    } else {
      reasonParts.push(`新增覆盖 ${bestNewShips.length} 艘未持有（本图共 ${chosen.missingShips.length} 艘）`);
    }
    if (newEventCount > 0) reasonParts.push(`含 ${newEventCount} 艘活动新船`);
    if (festCount > 0) reasonParts.push(`含 ${festCount} 艘${festivalTitle ? `「${festivalTitle}」` : '当期'}限时`);
    else if (limitedCount > 0) reasonParts.push(`含 ${limitedCount} 艘限时稀有`);
    if (verifiedCount < bestNewShips.length) reasonParts.push('部分待确认');
    reasonParts.push(chosen.costLabel);

    recommended.push({
      rank: recommended.length + 1,
      mapId: chosen.mapId,
      scope: chosen.scope,
      phase: chosen.phase,
      costTier: chosen.costTier,
      costLabel: chosen.costLabel,
      score: Math.round(bestScore * 10) / 10,
      newShips: bestNewShips,
      alreadyCoveredShips,
      allMissingShips: chosen.missingShips,
      cumulativeCoveredCount: coveredKeys.size,
      totalFarmableMissingCount: allFarmableMissingKeys.size,
      reason: reasonParts.join(' · '),
    });
  }

  return {
    mode,
    totalFarmableMissingCount: allFarmableMissingKeys.size,
    coveredByRouteCount: coveredKeys.size,
    recommended,
  };
}

module.exports = {
  getMapCostMeta,
  generateRecommendations,
};
