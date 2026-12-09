'use strict';

const https = require('node:https');
const http = require('node:http');
const zlib = require('node:zlib');

const POI_DB_ORIGIN = 'https://db.kcwiki.cn';
const POI_DB_HOME_URL = `${POI_DB_ORIGIN}/drop/`;
const LIMITED_DROP_GADGET_URL =
  'https://zh.kcwiki.cn/index.php?title=MediaWiki:Gadget-LimitedTimeDrop.js&action=raw&ctype=text/javascript';
const USER_AGENT = 'poi-plugin-zaima/1.1 (+https://github.com/poooi/poi)';

const keepAliveHttpsAgent = new https.Agent({ keepAlive: true, maxSockets: 6 });

const SEASON_ZH = {
  Winter: '冬季活动',
  EarlySpring: '早春活动',
  Spring: '春季活动',
  EarlySummer: '初夏活动',
  Summer: '夏季活动',
  Autumn: '秋季活动',
  Fall: '秋季活动',
};

function difficultyToCode(world, difficulty) {
  if (!difficulty) return null;
  if (Number(world) > 40) {
    if (difficulty === '甲') return 4;
    if (difficulty === '乙') return 3;
    if (difficulty === '丙') return 2;
    if (difficulty === '丁') return 1;
  } else {
    if (difficulty === '甲') return 3;
    if (difficulty === '乙') return 2;
    if (difficulty === '丙') return 1;
  }
  return null;
}

function buildPoiStatsHomeUrl() {
  return POI_DB_HOME_URL;
}

function buildPoiShipStatsUrl(baseId, rank = 'SAB') {
  const num = Number(baseId);
  if (!Number.isInteger(num) || num <= 0) return POI_DB_HOME_URL;
  return `${POI_DB_ORIGIN}/drop/ship/${num}/${rank}.html`;
}

/**
 * Parse a db.kcwiki.cn drop_ship key such as:
 *   "2-5-O", "2-3-N(Boss)", "7-5-T", "62-3-Z-甲", "62-5-J2-乙"
 */
function parsePoiDropPointKey(pointKey, rank = 'SAB') {
  const rawKey = String(pointKey || '').trim();
  const isBossHint = /\(Boss\)/i.test(rawKey);
  const cleaned = rawKey.replace(/\(Boss\)/gi, '').trim();
  const parts = cleaned.split('-');

  const world = Number(parts[0]);
  const mapNum = Number(parts[1]);
  const node = (parts[2] || '').trim().toUpperCase();
  const difficulty = (parts[3] || '').trim();

  if (!Number.isFinite(world) || !Number.isFinite(mapNum) || !node) {
    return {
      rawKey,
      world: null,
      mapNum: null,
      mapId: rawKey,
      fullMapId: rawKey,
      eventWorldId: null,
      scope: 'regular',
      node: '',
      isBossHint,
      difficulty: '',
      diffCode: null,
      mapCode: '',
      url: POI_DB_HOME_URL,
    };
  }

  const isEvent = world > 10;
  const mapCode = `${world}${mapNum}`;
  const diffCode = difficultyToCode(world, difficulty);
  const url = `${POI_DB_ORIGIN}/drop/map/${mapCode}${diffCode ? `/${diffCode}` : ''}/${node}-${rank}.html`;

  return {
    rawKey,
    world,
    mapNum,
    mapId: isEvent ? `E-${mapNum}` : `${world}-${mapNum}`,
    fullMapId: `${world}-${mapNum}`,
    eventWorldId: isEvent ? world : null,
    scope: isEvent ? 'event' : 'regular',
    node,
    isBossHint,
    difficulty,
    diffCode,
    mapCode,
    url,
  };
}

/**
 * Build a direct db.kcwiki.cn map or node URL from zaime's map/drop metadata.
 */
function buildPoiMapStatsUrl(opts = {}) {
  const {
    mapId = '',
    scope = '',
    nodes = '',
    dropStatId = '',
    eventWorldId = null,
    difficulty = '',
    rank = 'SAB',
  } = opts;

  if (dropStatId) {
    const cleanStat = String(dropStatId).replace(/^\/+|\/+$/g, '').replace(/\.html$/i, '');
    if (cleanStat) {
      const normalized = /-(?:SAB|SA|SB|S|A|B)$/i.test(cleanStat) ? cleanStat : `${cleanStat}-${rank}`;
      return `${POI_DB_ORIGIN}/drop/map/${normalized}.html`;
    }
  }

  const rawMap = String(mapId || '').trim();
  const regM = rawMap.match(/^(\d+)-(\d+)(?:-\d+)?$/);
  if (regM) {
    const world = Number(regM[1]);
    const area = Number(regM[2]);
    const mapCode = `${world}${area}`;
    const singleNode = String(nodes || '').trim().toUpperCase();
    if (/^[A-Z]\d?$/.test(singleNode)) {
      const diffCode = difficultyToCode(world, difficulty);
      return `${POI_DB_ORIGIN}/drop/map/${mapCode}${diffCode ? `/${diffCode}` : ''}/${singleNode}-${rank}.html`;
    }
    return `${POI_DB_ORIGIN}/drop/map/${mapCode}/`;
  }

  const evM = rawMap.match(/^E-?(\d+)$/i);
  if (evM && eventWorldId) {
    const area = Number(evM[1]);
    const mapCode = `${eventWorldId}${area}`;
    const singleNode = String(nodes || '').trim().toUpperCase();
    const diffCode = difficultyToCode(eventWorldId, difficulty || '甲');
    if (/^[A-Z]\d?$/.test(singleNode) && diffCode) {
      return `${POI_DB_ORIGIN}/drop/map/${mapCode}/${diffCode}/${singleNode}-${rank}.html`;
    }
    return `${POI_DB_ORIGIN}/drop/map/${mapCode}/`;
  }

  if (scope === 'event' && eventWorldId) {
    return `${POI_DB_ORIGIN}/drop/map/${eventWorldId}1/`;
  }

  return POI_DB_HOME_URL;
}

/**
 * Parse https://db.kcwiki.cn/drop/ HTML to discover:
 * - active/latest event world number (e.g. 62 -> 2026年夏季活动)
 * - event world labels from MapBannerHD alt/src
 * - ship IDs listed on the index page
 */
function parsePoiDropIndexHtml(html) {
  const result = {
    activeEventWorldId: null,
    eventWorlds: {},
    availableShipIds: [],
  };
  if (!html || typeof html !== 'string') return result;

  // Detect active event tab pane e.g. <div class='tab-pane active' id='area62'>
  const activeAreaM = html.match(/class=['"][^'"]*tab-pane[^'"]*active[^'"]*['"][^>]*id=['"]area(\d+)['"]/i)
    || html.match(/id=['"]area(\d+)['"][^>]*class=['"][^'"]*tab-pane[^'"]*active[^'"]*['"]/i);
  if (activeAreaM) {
    const w = Number(activeAreaM[1]);
    if (w > 10) result.activeEventWorldId = w;
  }

  // Extract event maps & event banner season labels
  const eventMapRegex = /href=['"]\/drop\/map\/(\d{2})(\d)\/?['"][^>]*>[\s\S]{0,260}?/gi;
  let m;
  let maxWorld = 0;
  while ((m = eventMapRegex.exec(html)) !== null) {
    const worldId = Number(m[1]);
    const areaNum = Number(m[2]);
    if (worldId < 30) continue;
    if (worldId > maxWorld) maxWorld = worldId;
    if (!result.eventWorlds[worldId]) {
      result.eventWorlds[worldId] = {
        worldId,
        label: `活动#${worldId}`,
        rawTag: '',
        mapCount: 0,
      };
    }
    if (areaNum > result.eventWorlds[worldId].mapCount) {
      result.eventWorlds[worldId].mapCount = areaNum;
    }

    const snippet = html.slice(m.index, m.index + 320);
    const bannerM = snippet.match(/MapBannerHDE-\d+(EarlySpring|EarlySummer|Spring|Summer|Autumn|Fall|Winter)(20\d{2})/i);
    if (bannerM && !result.eventWorlds[worldId].rawTag) {
      const seasonKey = Object.keys(SEASON_ZH).find((k) => k.toLowerCase() === bannerM[1].toLowerCase());
      const year = bannerM[2];
      result.eventWorlds[worldId].rawTag = `${bannerM[1]}${year}`;
      result.eventWorlds[worldId].label = seasonKey ? `${year}年${SEASON_ZH[seasonKey]}` : `${year}${bannerM[1]}`;
    }
  }

  if (!result.activeEventWorldId && maxWorld > 0) {
    result.activeEventWorldId = maxWorld;
  }

  // Extract all ship IDs linked on /drop/
  const shipSet = new Set();
  const shipRegex = /href=['"]\/drop\/ship\/(\d+)\/?['"]/gi;
  while ((m = shipRegex.exec(html)) !== null) {
    const id = Number(m[1]);
    if (id > 0) shipSet.add(id);
  }
  result.availableShipIds = [...shipSet].sort((a, b) => a - b);

  return result;
}

/**
 * Parse MediaWiki:Gadget-LimitedTimeDrop.js
 */
function parseLimitedDropGadget(jsText) {
  const results = [];
  if (!jsText || typeof jsText !== 'string') return results;
  const re = /\{\s*id\s*:\s*(\d+)\s*,\s*name\s*:\s*['"]([^'"]+)['"]\s*\}/g;
  let m;
  while ((m = re.exec(jsText)) !== null) {
    results.push({ id: Number(m[1]), name: m[2].trim() });
  }
  return results;
}

/**
 * Normalize a /api/cache/drop_ship_{id}-{rank} JSON payload.
 */
function parsePoiShipDropResponse(baseId, obj, rank = 'SAB') {
  const numId = Number(baseId);
  if (!obj || typeof obj !== 'object') {
    return {
      baseId: numId,
      rank,
      fetchedAt: Date.now(),
      totalCount: 0,
      generateTime: '',
      timeRange: [],
      drops: [],
      notFound: true,
    };
  }

  const rawData = obj.data && typeof obj.data === 'object' ? obj.data : {};
  const drops = [];
  for (const [pointKey, val] of Object.entries(rawData)) {
    if (!val || typeof val !== 'object') continue;
    const parsed = parsePoiDropPointKey(pointKey, rank);
    const rc = Array.isArray(val.rankCount) ? val.rankCount : [0, 0, 0];
    drops.push({
      ...parsed,
      rate: Number(val.rate || 0),
      totalCount: Number(val.totalCount || 0),
      sCount: Number(rc[0] || 0),
      aCount: Number(rc[1] || 0),
      bCount: Number(rc[2] || 0),
      hqLv: Array.isArray(val.hqLv) ? val.hqLv : [],
    });
  }

  drops.sort((a, b) => b.rate - a.rate || b.totalCount - a.totalCount);

  return {
    baseId: numId,
    rank,
    fetchedAt: Date.now(),
    totalCount: Number(obj.totalCount || 0),
    generateTime: obj.generateTime || '',
    timeRange: Array.isArray(obj.timeRange) ? obj.timeRange : [],
    drops,
    notFound: false,
  };
}

/**
 * Node https GET tailored for db.kcwiki.cn (avoids Electron renderer CORS errors
 * and reuses TLS keep-alive sockets). Resolves { status, text } even on 404.
 */
function nodeRequestRaw(urlStr, timeoutMs = 15000, redirectsLeft = 4, signal = null) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error('Aborted'));
      return;
    }

    let parsed;
    try {
      parsed = new URL(urlStr);
    } catch (err) {
      reject(err);
      return;
    }

    const isHttp = parsed.protocol === 'http:';
    const client = isHttp ? http : https;
    const req = client.get(
      {
        hostname: parsed.hostname,
        port: parsed.port || (isHttp ? 80 : 443),
        path: parsed.pathname + parsed.search,
        agent: isHttp ? undefined : keepAliveHttpsAgent,
        headers: {
          'User-Agent': USER_AGENT,
          Accept: 'application/json, text/html, */*;q=0.8',
          'Accept-Encoding': 'gzip, deflate, br',
        },
        timeout: timeoutMs,
      },
      (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && redirectsLeft > 0) {
          res.resume();
          const nextUrl = new URL(res.headers.location, urlStr).toString();
          nodeRequestRaw(nextUrl, timeoutMs, redirectsLeft - 1, signal).then(resolve, reject);
          return;
        }

        let stream = res;
        const enc = (res.headers['content-encoding'] || '').toLowerCase();
        if (enc === 'gzip') stream = res.pipe(zlib.createGunzip());
        else if (enc === 'deflate') stream = res.pipe(zlib.createInflate());
        else if (enc === 'br' && zlib.createBrotliDecompress) stream = res.pipe(zlib.createBrotliDecompress());

        const chunks = [];
        stream.on('data', (c) => chunks.push(c));
        stream.on('end', () => {
          cleanupAbort();
          resolve({
            status: res.statusCode || 0,
            text: Buffer.concat(chunks).toString('utf8'),
          });
        });
        stream.on('error', (err) => {
          cleanupAbort();
          reject(err);
        });
      }
    );

    const onAbort = () => {
      req.destroy(new Error('Aborted'));
    };
    const cleanupAbort = () => {
      if (signal) signal.removeEventListener('abort', onAbort);
    };
    if (signal) signal.addEventListener('abort', onAbort, { once: true });

    req.on('timeout', () => {
      cleanupAbort();
      req.destroy(new Error(`Timeout after ${timeoutMs}ms`));
    });
    req.on('error', (err) => {
      cleanupAbort();
      reject(err);
    });
  });
}

async function fetchPoiDropIndex(signal = null) {
  const [idxRes, gadgetRes] = await Promise.allSettled([
    nodeRequestRaw(POI_DB_HOME_URL, 15000, 4, signal),
    nodeRequestRaw(LIMITED_DROP_GADGET_URL, 10000, 4, signal),
  ]);

  let indexMeta = { activeEventWorldId: null, eventWorlds: {}, availableShipIds: [] };
  if (idxRes.status === 'fulfilled' && idxRes.value.status >= 200 && idxRes.value.status < 300) {
    indexMeta = parsePoiDropIndexHtml(idxRes.value.text);
  }

  let limitedShips = [];
  if (gadgetRes.status === 'fulfilled' && gadgetRes.value.status >= 200 && gadgetRes.value.status < 300) {
    limitedShips = parseLimitedDropGadget(gadgetRes.value.text);
  }

  return {
    ...indexMeta,
    limitedShips,
    limitedShipIds: limitedShips.map((s) => s.id),
  };
}

async function fetchPoiShipDropStats(baseId, rank = 'SAB', signal = null) {
  const numId = Number(baseId);
  if (!Number.isInteger(numId) || numId <= 0) {
    return parsePoiShipDropResponse(baseId, null, rank);
  }
  const url = `${POI_DB_ORIGIN}/api/cache/drop_ship_${numId}-${rank}`;
  const res = await nodeRequestRaw(url, 15000, 4, signal);
  if (res.status === 404) {
    return parsePoiShipDropResponse(numId, null, rank);
  }
  if (res.status < 200 || res.status >= 300) {
    throw new Error(`HTTP ${res.status} for ship ${numId}`);
  }
  const json = JSON.parse(res.text);
  return parsePoiShipDropResponse(numId, json, rank);
}

/**
 * Manually sync live poi drop statistics (db.kcwiki.cn) for a list of ship IDs
 * with bounded concurrency, live progress callback, and graceful cancellation.
 */
async function syncPoiDropStatistics(options = {}) {
  const {
    shipIds = [],
    existingData = null,
    rank = 'SAB',
    concurrency = 6,
    signal = null,
    onProgress = null,
  } = options;

  let indexInfo = {
    activeEventWorldId: existingData?.activeEventWorldId || null,
    eventWorlds: existingData?.eventWorlds || {},
    availableShipIds: existingData?.availableShipIds || [],
    limitedShips: existingData?.limitedShips || [],
    limitedShipIds: existingData?.limitedShipIds || [],
  };

  try {
    const freshIdx = await fetchPoiDropIndex(signal);
    indexInfo = {
      activeEventWorldId: freshIdx.activeEventWorldId || indexInfo.activeEventWorldId,
      eventWorlds: Object.keys(freshIdx.eventWorlds).length > 0 ? freshIdx.eventWorlds : indexInfo.eventWorlds,
      availableShipIds: freshIdx.availableShipIds.length > 0 ? freshIdx.availableShipIds : indexInfo.availableShipIds,
      limitedShips: freshIdx.limitedShips.length > 0 ? freshIdx.limitedShips : indexInfo.limitedShips,
      limitedShipIds: freshIdx.limitedShipIds.length > 0 ? freshIdx.limitedShipIds : indexInfo.limitedShipIds,
    };
  } catch (err) {
    if (signal?.aborted) throw err;
    // Keep going even if index HTML failed
  }

  // Build deduplicated target ship ID list
  const targetSet = new Set();
  for (const id of shipIds) {
    const n = Number(id);
    if (Number.isInteger(n) && n > 0) targetSet.add(n);
  }
  for (const id of indexInfo.limitedShipIds || []) {
    const n = Number(id);
    if (Number.isInteger(n) && n > 0) targetSet.add(n);
  }
  const queue = [...targetSet];

  const ships = { ...(existingData?.ships || {}) };
  let timeRange = existingData?.timeRange || [];
  let generateTime = existingData?.generateTime || '';
  let done = 0;
  let withDrops = 0;
  let errors = 0;
  let aborted = false;
  let cursor = 0;

  if (typeof onProgress === 'function') {
    onProgress({ done: 0, total: queue.length, withDrops: 0, errors: 0 });
  }

  async function worker() {
    while (cursor < queue.length) {
      if (signal?.aborted) {
        aborted = true;
        return;
      }
      const idx = cursor++;
      const sid = queue[idx];
      try {
        const rec = await fetchPoiShipDropStats(sid, rank, signal);
        ships[String(sid)] = rec;
        if (rec.drops.length > 0) withDrops += 1;
        if (rec.timeRange && rec.timeRange.length >= 2 && !timeRange.length) {
          timeRange = rec.timeRange;
        } else if (rec.timeRange && rec.timeRange.length >= 2 && rec.generateTime > generateTime) {
          timeRange = rec.timeRange;
          generateTime = rec.generateTime;
        }
        if (rec.generateTime && rec.generateTime > generateTime) {
          generateTime = rec.generateTime;
        }
      } catch (err) {
        if (signal?.aborted || err.message === 'Aborted') {
          aborted = true;
          return;
        }
        errors += 1;
      } finally {
        if (!aborted) {
          done += 1;
          if (typeof onProgress === 'function') {
            onProgress({ done, total: queue.length, withDrops, errors, currentId: sid });
          }
        }
      }
    }
  }

  const workerCount = Math.max(1, Math.min(concurrency, queue.length || 1));
  await Promise.all(Array.from({ length: workerCount }, () => worker()));

  return {
    syncedAt: Date.now(),
    rank,
    timeRange,
    generateTime,
    activeEventWorldId: indexInfo.activeEventWorldId,
    eventWorlds: indexInfo.eventWorlds,
    availableShipIds: indexInfo.availableShipIds,
    limitedShips: indexInfo.limitedShips,
    limitedShipIds: indexInfo.limitedShipIds,
    ships,
    summary: {
      requested: queue.length,
      synced: done,
      withDrops,
      errors,
      aborted,
    },
  };
}

/**
 * Look up the best synced poi drop rate for a given ship on a given map.
 */
function getPoiStatsForShipOnMap(poiStatsData, baseId, mapId, scope, eventWorldId) {
  if (!poiStatsData?.ships || !baseId) return null;
  const rec = poiStatsData.ships[String(baseId)];
  if (!rec || !Array.isArray(rec.drops) || rec.drops.length === 0) return null;

  const matched = rec.drops.filter((d) => {
    if (scope === 'regular') {
      return d.scope === 'regular' && d.mapId === mapId;
    }
    if (scope === 'event') {
      if (d.scope !== 'event') return false;
      if (eventWorldId && d.eventWorldId && Number(d.eventWorldId) !== Number(eventWorldId)) {
        return false;
      }
      return d.mapId === mapId || d.fullMapId === mapId;
    }
    return d.mapId === mapId || d.fullMapId === mapId;
  });

  if (matched.length === 0) return null;
  // matched is already sorted by rate desc
  const best = matched[0];
  return {
    rate: best.rate,
    totalCount: best.totalCount,
    node: best.node,
    difficulty: best.difficulty,
    url: best.url,
    drops: matched,
  };
}

/**
 * Resolve event world number matching a KCWiki event title (e.g. "2026年夏季活动" -> 62).
 */
function matchEventWorldId(eventTitle, poiStatsData, eventMaps) {
  // 1) Try dropStatId directly from parsed KCWiki event drops (most accurate, e.g. "621/4/X-S" -> 62)
  for (const m of eventMaps || []) {
    for (const s of m.ships || []) {
      for (const ds of s.dropStatIds || []) {
        const dm = String(ds).match(/^(\d{2})(\d)\//);
        if (dm) return Number(dm[1]);
      }
    }
  }
  // 2) Match label in poiStatsData.eventWorlds
  if (eventTitle && poiStatsData?.eventWorlds) {
    for (const info of Object.values(poiStatsData.eventWorlds)) {
      if (info.label && (info.label === eventTitle || eventTitle.includes(info.label))) {
        return Number(info.worldId);
      }
    }
  }
  // 3) Fallback to activeEventWorldId
  return poiStatsData?.activeEventWorldId || null;
}

/**
 * Aggregate synced db.kcwiki.cn ship drops into map-centric buckets compatible
 * with ZaimaApp & generateRecommendations.
 */
function buildPoiStatsMaps(poiStatsData, catalog, ownership, options = {}) {
  const { scopeFilter = 'all' } = options; // 'all' | 'regular' | 'event'
  if (!poiStatsData?.ships) return [];

  const limitedSet = new Set((poiStatsData.limitedShipIds || []).map(Number));
  const eventWorlds = poiStatsData.eventWorlds || {};
  const mapBuckets = new Map();

  for (const rec of Object.values(poiStatsData.ships)) {
    if (!rec || !Array.isArray(rec.drops) || rec.drops.length === 0) continue;
    const baseId = Number(rec.baseId);
    const charObj = catalog?.byBaseId?.get(baseId) || catalog?.byMstId?.get(baseId) || null;
    const own = charObj ? ownership?.byBaseId?.get(charObj.baseId) : null;
    const key = charObj ? `id:${charObj.baseId}` : `id:${baseId}`;

    // Group drops of this ship by map bucket
    const perMap = new Map();
    for (const d of rec.drops) {
      if (scopeFilter !== 'all' && d.scope !== scopeFilter) continue;
      const bucketKey = d.scope === 'event' ? `event:${d.eventWorldId}:${d.mapId}` : `regular:${d.mapId}`;
      if (!perMap.has(bucketKey)) {
        perMap.set(bucketKey, { dropMeta: d, drops: [] });
      }
      perMap.get(bucketKey).drops.push(d);
    }

    for (const [bucketKey, { dropMeta, drops }] of perMap.entries()) {
      if (!mapBuckets.has(bucketKey)) {
        const evInfo = dropMeta.eventWorldId ? eventWorlds[dropMeta.eventWorldId] : null;
        mapBuckets.set(bucketKey, {
          bucketKey,
          mapId: dropMeta.mapId,
          fullMapId: dropMeta.fullMapId,
          scope: dropMeta.scope,
          eventWorldId: dropMeta.eventWorldId,
          eventLabel: evInfo ? evInfo.label : dropMeta.eventWorldId ? `活动#${dropMeta.eventWorldId}` : '',
          phase: dropMeta.scope === 'event' ? (dropMeta.mapNum <= 2 ? '前段' : '后段') : '',
          world: dropMeta.world || 0,
          mapNum: dropMeta.mapNum || 0,
          shipsByKey: new Map(),
        });
      }

      const bucket = mapBuckets.get(bucketKey);
      drops.sort((a, b) => b.rate - a.rate || b.totalCount - a.totalCount);
      const best = drops[0];
      const uniqueNodes = [...new Set(drops.map((d) => d.node).filter(Boolean))];
      const isLimited = limitedSet.has(baseId);
      const primaryTag =
        dropMeta.scope === 'event'
          ? isLimited
            ? 'event-new'
            : 'event'
          : isLimited
          ? 'festival'
          : 'limited';

      bucket.shipsByKey.set(key, {
        key,
        baseId: charObj ? charObj.baseId : baseId,
        baseSortNo: charObj ? charObj.baseSortNo : null,
        displayName: charObj ? charObj.displayName : `#${baseId}`,
        jaName: charObj ? charObj.jaName : `#${baseId}`,
        zhName: charObj ? charObj.zhName : `#${baseId}`,
        stype: charObj ? charObj.stype : 0,
        stypeZh: charObj ? charObj.stypeZh : '未知',
        owned: own ? own.owned : false,
        ownedCount: own ? own.count : 0,
        maxLv: own ? own.maxLv : 0,
        onlyUnlocked: own ? own.onlyUnlocked : false,
        nodes: uniqueNodes.join('/'),
        isBoss: drops.some((d) => d.isBossHint),
        primaryTag,
        tags: [primaryTag, 'poi-db'],
        verifiedByPoi: true,
        unverified: false,
        isNewShip: dropMeta.scope === 'event' && isLimited,
        sources: ['poi-db'],
        poiRate: best.rate,
        poiTotalCount: best.totalCount,
        poiBestNode: best.node,
        poiBestDiff: best.difficulty,
        poiUrl: best.url,
        poiDrops: drops,
      });
    }
  }

  const maps = [];
  for (const bucket of mapBuckets.values()) {
    const ships = [...bucket.shipsByKey.values()];
    ships.sort(
      (a, b) =>
        Number(a.owned) - Number(b.owned) ||
        (b.poiRate || 0) - (a.poiRate || 0) ||
        (a.baseSortNo || 9999) - (b.baseSortNo || 9999)
    );
    maps.push({
      mapId: bucket.scope === 'event' && bucket.eventWorldId ? `${bucket.mapId}` : bucket.mapId,
      fullMapId: bucket.fullMapId,
      scope: bucket.scope,
      eventWorldId: bucket.eventWorldId,
      eventLabel: bucket.eventLabel,
      phase: bucket.phase,
      world: bucket.world,
      mapNum: bucket.mapNum,
      ships,
    });
  }

  // Sort: regular maps 1-1..7-5 first, then event maps newest world first E-1..E-N
  maps.sort((a, b) => {
    if (a.scope !== b.scope) return a.scope === 'regular' ? -1 : 1;
    if (a.scope === 'regular') {
      return a.world - b.world || a.mapNum - b.mapNum;
    }
    return (b.eventWorldId || 0) - (a.eventWorldId || 0) || a.mapNum - b.mapNum;
  });

  return maps;
}

/**
 * Build a complete cross-source drop profile for any clicked/selected ship.
 */
function buildShipDropProfile(options = {}) {
  const {
    ship = null,
    baseId = null,
    catalog = null,
    ownership = null,
    regularMaps = [],
    eventMaps = [],
    eventTitle = '',
    eventWorldId = null,
    poiStatsData = null,
  } = options;

  const resolvedBaseId = Number(baseId || ship?.baseId || 0) || null;
  const charObj =
    (resolvedBaseId && catalog?.byBaseId?.get(resolvedBaseId)) ||
    (resolvedBaseId && catalog?.byMstId?.get(resolvedBaseId)) ||
    null;
  const own = charObj && ownership?.byBaseId ? ownership.byBaseId.get(charObj.baseId) : null;

  const key = charObj ? `id:${charObj.baseId}` : ship?.key || (resolvedBaseId ? `id:${resolvedBaseId}` : '');
  const effectiveBaseId = charObj ? charObj.baseId : resolvedBaseId;

  const wikiRegularDrops = [];
  for (const m of regularMaps || []) {
    const hit = (m.ships || []).find((s) => (effectiveBaseId && s.baseId === effectiveBaseId) || (key && s.key === key));
    if (hit) {
      const poiMatch = getPoiStatsForShipOnMap(poiStatsData, effectiveBaseId, m.mapId, 'regular', null);
      wikiRegularDrops.push({
        mapId: m.mapId,
        scope: 'regular',
        nodes: hit.nodes || '',
        isBoss: Boolean(hit.isBoss),
        primaryTag: hit.primaryTag,
        tags: hit.tags || [],
        sources: hit.sources || [],
        verifiedByPoi: Boolean(hit.verifiedByPoi || poiMatch),
        unverified: Boolean(hit.unverified && !poiMatch),
        poiRate: poiMatch ? poiMatch.rate : null,
        poiTotalCount: poiMatch ? poiMatch.totalCount : null,
        poiUrl: poiMatch
          ? poiMatch.url
          : buildPoiMapStatsUrl({ mapId: m.mapId, scope: 'regular', nodes: hit.nodes }),
      });
    }
  }

  const wikiEventDrops = [];
  for (const m of eventMaps || []) {
    const hit = (m.ships || []).find((s) => (effectiveBaseId && s.baseId === effectiveBaseId) || (key && s.key === key));
    if (hit) {
      const poiMatch = getPoiStatsForShipOnMap(poiStatsData, effectiveBaseId, m.mapId, 'event', eventWorldId);
      wikiEventDrops.push({
        mapId: m.mapId,
        scope: 'event',
        phase: m.phase || '活动',
        eventTitle,
        nodes: hit.nodes || '',
        isBoss: Boolean(hit.isBoss),
        isNewShip: Boolean(hit.isNewShip),
        primaryTag: hit.primaryTag,
        dropStatIds: hit.dropStatIds || [],
        poiRate: poiMatch ? poiMatch.rate : null,
        poiTotalCount: poiMatch ? poiMatch.totalCount : null,
        poiUrl: poiMatch
          ? poiMatch.url
          : buildPoiMapStatsUrl({
              mapId: m.mapId,
              scope: 'event',
              dropStatId: hit.dropStatIds?.[0] || '',
              eventWorldId,
            }),
      });
    }
  }

  const poiRecord = effectiveBaseId && poiStatsData?.ships ? poiStatsData.ships[String(effectiveBaseId)] || null : null;

  return {
    key,
    baseId: effectiveBaseId,
    baseSortNo: charObj ? charObj.baseSortNo : ship?.baseSortNo || null,
    displayName: charObj ? charObj.displayName : ship?.displayName || ship?.zhName || '',
    zhName: charObj ? charObj.zhName : ship?.zhName || ship?.displayName || '',
    jaName: charObj ? charObj.jaName : ship?.jaName || '',
    stypeZh: charObj ? charObj.stypeZh : ship?.stypeZh || '',
    owned: own ? own.owned : Boolean(ship?.owned),
    ownedCount: own ? own.count : ship?.ownedCount || 0,
    maxLv: own ? own.maxLv : ship?.maxLv || 0,
    poiShipUrl: buildPoiShipStatsUrl(effectiveBaseId),
    poiRecord,
    wikiRegularDrops,
    wikiEventDrops,
  };
}

module.exports = {
  POI_DB_ORIGIN,
  POI_DB_HOME_URL,
  LIMITED_DROP_GADGET_URL,
  difficultyToCode,
  buildPoiStatsHomeUrl,
  buildPoiShipStatsUrl,
  parsePoiDropPointKey,
  buildPoiMapStatsUrl,
  parsePoiDropIndexHtml,
  parseLimitedDropGadget,
  parsePoiShipDropResponse,
  fetchPoiDropIndex,
  fetchPoiShipDropStats,
  syncPoiDropStatistics,
  getPoiStatsForShipOnMap,
  matchEventWorldId,
  buildPoiStatsMaps,
  buildShipDropProfile,
};
