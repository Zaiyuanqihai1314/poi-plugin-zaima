'use strict';

const https = require('node:https');
const http = require('node:http');
const zlib = require('node:zlib');
const {
  parseKcwikiShipDataLua,
  parseKcwikiBanner,
  parseKcwikiRegularDrops,
  parseZekamashiLimitedDrops,
  parseKcwikiEventDrops,
} = require('./parsers');

const KCWIKI_API = 'https://zh.kcwiki.cn/api.php';
const ZEKAMASHI_REGULAR_URL = 'https://zekamashi.net/kancolle-kouryaku/regularmaps-limited-drops/';
const USER_AGENT = 'poi-plugin-zaima/1.0 (+https://github.com/poooi/poi)';

/**
 * Low-level Node https/http GET with redirect & gzip/deflate/br support.
 * Bypasses renderer CORS restrictions when running inside Electron.
 */
function nodeHttpGet(urlStr, timeoutMs = 15000, redirectsLeft = 5) {
  return new Promise((resolve, reject) => {
    let parsed;
    try {
      parsed = new URL(urlStr);
    } catch (e) {
      reject(e);
      return;
    }

    const client = parsed.protocol === 'http:' ? http : https;
    const req = client.get(
      {
        hostname: parsed.hostname,
        port: parsed.port || (parsed.protocol === 'http:' ? 80 : 443),
        path: parsed.pathname + parsed.search,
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
          nodeHttpGet(nextUrl, timeoutMs, redirectsLeft - 1).then(resolve, reject);
          return;
        }
        if (res.statusCode < 200 || res.statusCode >= 300) {
          res.resume();
          reject(new Error(`HTTP ${res.statusCode} for ${parsed.hostname}`));
          return;
        }

        let stream = res;
        const enc = (res.headers['content-encoding'] || '').toLowerCase();
        if (enc === 'gzip') stream = res.pipe(zlib.createGunzip());
        else if (enc === 'deflate') stream = res.pipe(zlib.createInflate());
        else if (enc === 'br' && zlib.createBrotliDecompress) stream = res.pipe(zlib.createBrotliDecompress());

        const chunks = [];
        stream.on('data', (c) => chunks.push(c));
        stream.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
        stream.on('error', reject);
      }
    );

    req.on('timeout', () => {
      req.destroy(new Error(`Timeout after ${timeoutMs}ms for ${parsed.hostname}`));
    });
    req.on('error', reject);
  });
}

/**
 * Dual-transport HTTP GET:
 * 1) Try global fetch first (uses Chromium/Electron proxy automatically inside poi).
 *    For MediaWiki API URLs we pass origin=* so CORS succeeds cleanly.
 * 2) Fall back to Node https (zero CORS restriction for HTML sites like zekamashi.net).
 */
async function fetchText(url, timeoutMs = 15000) {
  let fetchErr = null;
  if (typeof globalThis.fetch === 'function') {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const res = await globalThis.fetch(url, {
          headers: { 'User-Agent': USER_AGENT },
          signal: controller.signal,
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return await res.text();
      } finally {
        clearTimeout(timer);
      }
    } catch (err) {
      fetchErr = err;
    }
  }

  try {
    return await nodeHttpGet(url, timeoutMs);
  } catch (nodeErr) {
    throw fetchErr ? new Error(`${fetchErr.message} / ${nodeErr.message}`) : nodeErr;
  }
}

async function fetchKcwikiApi(params, timeoutMs = 15000) {
  const qs = new URLSearchParams({ ...params, format: 'json', origin: '*' });
  const text = await fetchText(`${KCWIKI_API}?${qs.toString()}`, timeoutMs);
  const data = JSON.parse(text);
  if (data.error) {
    throw new Error(`KCWiki API error: ${data.error.info || data.error.code}`);
  }
  return data;
}

/**
 * Fetch KCWiki ship dictionary from Module:舰娘数据.
 */
async function fetchKcwikiShipDict() {
  const data = await fetchKcwikiApi(
    {
      action: 'query',
      titles: '模块:舰娘数据',
      prop: 'revisions',
      rvprop: 'content',
    },
    25000
  );
  const pages = data?.query?.pages || {};
  const page = Object.values(pages)[0];
  const lua = page?.revisions?.[0]?.['*'] || '';
  return parseKcwikiShipDataLua(lua);
}

/**
 * Fetch KCWiki homepage banner to discover active event or seasonal festival.
 */
async function fetchKcwikiBanner() {
  const data = await fetchKcwikiApi({
    action: 'parse',
    page: 'Template:首页Banner',
    prop: 'wikitext',
  });
  const wikitext = data?.parse?.wikitext?.['*'] || '';
  return parseKcwikiBanner(wikitext);
}

/**
 * Discover available recent KCWiki major event pages (e.g. 2026年夏季活动, 2025年秋季活动...).
 */
async function fetchAvailableEventPages() {
  const seasons = ['冬季活动', '早春活动', '春季活动', '初夏活动', '夏季活动', '秋季活动'];
  const currentYear = new Date().getFullYear();
  const candidates = [];

  // Query Template:202*EventBanner to get exact years/seasons cleanly in one API call
  try {
    const data = await fetchKcwikiApi({
      action: 'query',
      list: 'allpages',
      apnamespace: '10',
      apprefix: '202',
      aplimit: '100',
    });
    const pages = data?.query?.allpages || [];
    const seen = new Set();
    const seasonMap = {
      Winter: '冬季活动',
      Spring: '春季活动',
      EarlySpring: '早春活动',
      Summer: '夏季活动',
      Autumn: '秋季活动',
      Fall: '秋季活动',
    };
    for (const p of pages) {
      const m = p.title.match(/Template:(20\d{2})(EarlySpring|Spring|Summer|Autumn|Fall|Winter)EventBanner/i);
      if (m) {
        const year = Number(m[1]);
        const sKey = Object.keys(seasonMap).find((k) => k.toLowerCase() === m[2].toLowerCase());
        const zhSeason = seasonMap[sKey];
        const title = `${year}年${zhSeason}`;
        if (!seen.has(title)) {
          seen.add(title);
          candidates.push({ year, season: sKey, title });
        }
      }
    }
  } catch (_) {
    // Fallback list if template query fails
    for (let y = currentYear; y >= currentYear - 2; y--) {
      for (const s of seasons) {
        candidates.push({ year: y, season: s, title: `${y}年${s}` });
      }
    }
  }

  // Sort newest first
  const seasonOrder = { Winter: 1, EarlySpring: 2, Spring: 3, Summer: 4, Autumn: 5, Fall: 5 };
  candidates.sort((a, b) => b.year - a.year || (seasonOrder[b.season] || 0) - (seasonOrder[a.season] || 0));
  return candidates.map((c) => c.title).slice(0, 12);
}

/**
 * Fetch regular rare drops from KCWiki (Poi statistics auto-generated).
 */
async function fetchKcwikiRegularDrops() {
  const data = await fetchKcwikiApi({
    action: 'parse',
    page: 'Template:常规图稀有掉落',
    prop: 'wikitext',
  });
  const wikitext = data?.parse?.wikitext?.['*'] || '';
  return parseKcwikiRegularDrops(wikitext);
}

/**
 * Fetch regular limited-time drops from Zekamashi.
 */
async function fetchZekamashiRegularDrops() {
  const htmlText = await fetchText(ZEKAMASHI_REGULAR_URL, 15000);
  return parseZekamashiLimitedDrops(htmlText);
}

/**
 * Fetch event drops for a specific KCWiki event page title (e.g. "2026年夏季活动").
 */
async function fetchKcwikiEventDrops(eventTitle) {
  if (!eventTitle) return { eventTitle: '', newShips: [], entries: [] };
  const data = await fetchKcwikiApi(
    {
      action: 'parse',
      page: eventTitle,
      prop: 'wikitext',
    },
    20000
  );
  const wikitext = data?.parse?.wikitext?.['*'] || '';
  return parseKcwikiEventDrops(wikitext, eventTitle);
}

/**
 * Orchestrate full Wiki sync with graceful partial failure handling.
 */
async function syncAllWikiData(options = {}) {
  const {
    includeShipDict = true,
    requestedEventTitle = '',
  } = options;

  const errors = [];
  const status = {
    kcwikiRegular: 'pending',
    zekamashi: 'pending',
    kcwikiEvent: 'pending',
    shipDict: 'pending',
  };

  // Run independent fetches in parallel
  const [kcRegRes, zekaRes, bannerRes, availEventsRes, shipDictRes] = await Promise.allSettled([
    fetchKcwikiRegularDrops(),
    fetchZekamashiRegularDrops(),
    fetchKcwikiBanner(),
    fetchAvailableEventPages(),
    includeShipDict ? fetchKcwikiShipDict() : Promise.resolve(null),
  ]);

  let kcwikiRegular = { source: 'kcwiki', dateRange: '', entries: [] };
  if (kcRegRes.status === 'fulfilled') {
    kcwikiRegular = kcRegRes.value;
    status.kcwikiRegular = 'ok';
  } else {
    status.kcwikiRegular = 'error';
    errors.push(`KCWiki 常规掉落拉取失败: ${kcRegRes.reason?.message || kcRegRes.reason}`);
  }

  let zekamashi = { source: 'zekamashi', festivalTitle: '', festivalNote: '', updatedNote: '', entries: [] };
  if (zekaRes.status === 'fulfilled') {
    zekamashi = zekaRes.value;
    status.zekamashi = 'ok';
  } else {
    status.zekamashi = 'error';
    errors.push(`Zekamashi 限时掉落拉取失败: ${zekaRes.reason?.message || zekaRes.reason}`);
  }

  const banner =
    bannerRes.status === 'fulfilled'
      ? bannerRes.value
      : { activeEventTitle: null, seasonalEventTitle: null, seasonalEventPage: null };

  let availableEvents = availEventsRes.status === 'fulfilled' ? availEventsRes.value : [];
  if (banner.activeEventTitle && !availableEvents.includes(banner.activeEventTitle)) {
    availableEvents = [banner.activeEventTitle, ...availableEvents];
  }

  let shipDict = null;
  if (shipDictRes.status === 'fulfilled' && Array.isArray(shipDictRes.value)) {
    shipDict = shipDictRes.value;
    status.shipDict = 'ok';
  } else if (includeShipDict) {
    status.shipDict = 'error';
    errors.push(`KCWiki 舰娘字典拉取失败: ${shipDictRes.reason?.message || shipDictRes.reason}`);
  } else {
    status.shipDict = 'cached';
  }

  // Decide which event page to fetch
  const targetEventTitle = requestedEventTitle || banner.activeEventTitle || availableEvents[0] || '';
  let eventDrops = { eventTitle: targetEventTitle, newShips: [], entries: [] };
  if (targetEventTitle) {
    try {
      eventDrops = await fetchKcwikiEventDrops(targetEventTitle);
      status.kcwikiEvent = 'ok';
    } catch (err) {
      status.kcwikiEvent = 'error';
      errors.push(`活动「${targetEventTitle}」掉落拉取失败: ${err.message}`);
    }
  } else {
    status.kcwikiEvent = 'none';
  }

  return {
    fetchedAt: Date.now(),
    status,
    errors,
    banner,
    availableEvents,
    eventActive: Boolean(banner.activeEventTitle),
    kcwikiRegular,
    zekamashi,
    eventDrops,
    shipDict,
  };
}

module.exports = {
  fetchText,
  fetchKcwikiApi,
  fetchKcwikiShipDict,
  fetchKcwikiBanner,
  fetchAvailableEventPages,
  fetchKcwikiRegularDrops,
  fetchZekamashiRegularDrops,
  fetchKcwikiEventDrops,
  syncAllWikiData,
};
