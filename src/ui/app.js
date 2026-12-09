'use strict';

const React = require('react');
const { useState, useEffect, useMemo, useCallback, useRef } = React;
const { useSelector } = require('react-redux');
const { shipsSelector, constSelector } = require('views/utils/selectors');

const { STYLES } = require('./styles');
const {
  loadCache,
  saveCache,
  loadPoiStatsCache,
  savePoiStatsCache,
  loadPrefs,
  savePrefs,
} = require('../lib/cache');
const { syncAllWikiData, fetchKcwikiEventDrops } = require('../lib/wiki-fetcher');
const {
  normalizeKey,
  buildShipCatalog,
  computeOwnership,
  mergeRegularDrops,
  enrichEventDrops,
} = require('../lib/ship-matcher');
const { generateRecommendations } = require('../lib/recommender');
const {
  buildPoiStatsHomeUrl,
  buildPoiMapStatsUrl,
  fetchPoiShipDropStats,
  syncPoiDropStatistics,
  getPoiStatsForShipOnMap,
  matchEventWorldId,
  buildPoiStatsMaps,
  buildShipDropProfile,
} = require('../lib/poi-stats');
const {
  getWindowAlwaysOnTop,
  setWindowAlwaysOnTop,
  subscribeWindowAlwaysOnTop,
  openExternalUrl,
} = require('../lib/window-bridge');

const h = React.createElement;
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const MAX_POI_BATCH_SHIPS = 180;

const TAG_LABELS = {
  'event-new': '活动新船',
  festival: '当期限定',
  limited: '限时',
  eo56: '5-6 EO',
  event: '活动',
  permanent: '常驻',
};

function isUrgent(ship) {
  return ship.primaryTag === 'festival' || ship.primaryTag === 'event-new';
}

function shortName(ship) {
  return ship.zhName || ship.displayName;
}

function formatShortRange(timeRange) {
  if (!Array.isArray(timeRange) || timeRange.length < 2) return '';
  const fmt = (s) => {
    const m = String(s || '').match(/\d{4}-(\d{2}-\d{2})/);
    return m ? m[1].replace('-', '/') : String(s || '').split(' ')[0];
  };
  return `${fmt(timeRange[0])}~${fmt(timeRange[1])}`;
}

function formatTimeHm(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '';
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function formatRate(rate) {
  if (rate == null || Number.isNaN(Number(rate))) return '';
  const n = Number(rate);
  return n >= 10 ? `${n.toFixed(1)}%` : `${n.toFixed(2)}%`;
}

function ZaimaApp() {
  const liveShips = useSelector(shipsSelector);
  const gameConst = useSelector(constSelector);

  const [wikiData, setWikiData] = useState(() => loadCache());
  const [poiStatsData, setPoiStatsData] = useState(() => loadPoiStatsCache());
  const [loading, setLoading] = useState(false);
  const [eventLoading, setEventLoading] = useState(false);

  // Manual poi statistics sync state
  const [poiSyncing, setPoiSyncing] = useState(false);
  const [poiProgress, setPoiProgress] = useState(null);
  const [poiSyncError, setPoiSyncError] = useState('');
  const poiAbortRef = useRef(null);

  // Standalone window always-on-top state
  const [isWindowMode, setIsWindowMode] = useState(() => getWindowAlwaysOnTop().isWindow);
  const [alwaysOnTop, setAlwaysOnTopState] = useState(() => Boolean(loadPrefs().alwaysOnTop));

  // Main view filters
  const [tab, setTab] = useState('regular'); // 'regular' | 'event' | 'poidb'
  const [limitedOnly, setLimitedOnly] = useState(true);
  const [poiScopeFilter, setPoiScopeFilter] = useState('all'); // 'all' | 'regular' | 'event'
  const [onlyMissing, setOnlyMissing] = useState(false);
  const [recMode, setRecMode] = useState('balanced'); // 'balanced' | 'coverage' | 'lowcost'
  const [showAllRecs, setShowAllRecs] = useState(false);
  const [highlightedMap, setHighlightedMap] = useState('');

  // Quick ship search & Ship drop detail drawer
  const [searchText, setSearchText] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [selectedShip, setSelectedShip] = useState(null); // { key, baseId, displayName, ... }
  const [singleShipLoading, setSingleShipLoading] = useState(false);
  const [singleShipError, setSingleShipError] = useState('');

  const rootRef = useRef(null);
  const mapRowRefs = useRef({});
  const mountedRef = useRef(true);
  const singleShipReqRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (poiAbortRef.current) {
        poiAbortRef.current.abort();
        poiAbortRef.current = null;
      }
    };
  }, []);

  // Sync independent BrowserWindow always-on-top state & restore saved preference
  useEffect(() => {
    const savedPin = Boolean(loadPrefs().alwaysOnTop);
    let unsub = () => {};

    const attach = () => {
      const info = getWindowAlwaysOnTop();
      if (!mountedRef.current) return false;
      setIsWindowMode(info.isWindow);
      if (info.isWindow) {
        if (savedPin && !info.alwaysOnTop) {
          const applied = setWindowAlwaysOnTop(true);
          setAlwaysOnTopState(applied.alwaysOnTop);
        } else {
          setAlwaysOnTopState(info.alwaysOnTop);
        }
        unsub();
        unsub = subscribeWindowAlwaysOnTop((flag) => {
          if (mountedRef.current) {
            setAlwaysOnTopState(flag);
            savePrefs({ alwaysOnTop: flag });
          }
        });
        return true;
      }
      return false;
    };

    const timers = [];
    if (!attach()) {
      // PluginWindowWrap finishes binding window URL right after portal mount
      [120, 450, 1000].forEach((ms) => {
        timers.push(
          setTimeout(() => {
            if (mountedRef.current) attach();
          }, ms)
        );
      });
    }

    return () => {
      timers.forEach((t) => clearTimeout(t));
      unsub();
    };
  }, []);

  // Close drawer on Escape inside whichever document hosts the portal
  useEffect(() => {
    const doc = rootRef.current?.ownerDocument || (typeof document !== 'undefined' ? document : null);
    if (!doc || typeof doc.addEventListener !== 'function') return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setSelectedShip(null);
        setSearchFocused(false);
      }
    };
    doc.addEventListener('keydown', onKeyDown);
    return () => doc.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleToggleAlwaysOnTop = useCallback(() => {
    const next = !alwaysOnTop;
    const res = setWindowAlwaysOnTop(next);
    if (res.isWindow) {
      setIsWindowMode(true);
      setAlwaysOnTopState(res.alwaysOnTop);
      savePrefs({ alwaysOnTop: res.alwaysOnTop });
    } else {
      setIsWindowMode(false);
    }
  }, [alwaysOnTop]);

  const handleRefresh = useCallback(async () => {
    setLoading(true);
    try {
      const hasDict = Boolean(wikiData?.shipDict && wikiData.shipDict.length > 200);
      const fresh = await syncAllWikiData({
        includeShipDict: !hasDict,
        requestedEventTitle: wikiData?.eventDrops?.eventTitle || '',
      });
      if (!fresh.shipDict && wikiData?.shipDict) fresh.shipDict = wikiData.shipDict;
      if (mountedRef.current) {
        setWikiData(fresh);
        saveCache(fresh);
      }
    } catch (err) {
      console.error('[poi-plugin-zaima] Sync failed:', err);
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, [wikiData]);

  const handleSelectEvent = useCallback(async (title) => {
    if (!title) return;
    setEventLoading(true);
    try {
      const evData = await fetchKcwikiEventDrops(title);
      if (mountedRef.current) {
        setWikiData((prev) => {
          const next = { ...(prev || {}), eventDrops: evData };
          saveCache(next);
          return next;
        });
      }
    } catch (err) {
      console.error('[poi-plugin-zaima] Event load failed:', err);
    } finally {
      if (mountedRef.current) setEventLoading(false);
    }
  }, []);

  useEffect(() => {
    const isStale = !wikiData || !wikiData.fetchedAt || Date.now() - wikiData.fetchedAt > CACHE_TTL_MS;
    if (isStale) handleRefresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const catalog = useMemo(
    () => buildShipCatalog(gameConst?.$ships, gameConst?.$shipTypes, wikiData?.shipDict),
    [gameConst?.$ships, gameConst?.$shipTypes, wikiData?.shipDict]
  );

  const ownership = useMemo(() => computeOwnership(catalog, liveShips), [catalog, liveShips]);

  const regularMerged = useMemo(
    () => mergeRegularDrops(wikiData?.kcwikiRegular, wikiData?.zekamashi, catalog, ownership),
    [wikiData?.kcwikiRegular, wikiData?.zekamashi, catalog, ownership]
  );

  const eventEnriched = useMemo(
    () => enrichEventDrops(wikiData?.eventDrops, catalog, ownership),
    [wikiData?.eventDrops, catalog, ownership]
  );

  const resolvedEventWorldId = useMemo(
    () => matchEventWorldId(wikiData?.eventDrops?.eventTitle, poiStatsData, eventEnriched.maps),
    [wikiData?.eventDrops?.eventTitle, poiStatsData, eventEnriched.maps]
  );

  const poiDbMaps = useMemo(
    () => buildPoiStatsMaps(poiStatsData, catalog, ownership, { scopeFilter: poiScopeFilter }),
    [poiStatsData, catalog, ownership, poiScopeFilter]
  );

  // Enhance Wiki maps with live synced poi drop rates where available
  const regularWithPoi = useMemo(() => {
    if (!poiStatsData?.ships) return regularMerged.maps;
    return regularMerged.maps.map((m) => ({
      ...m,
      ships: m.ships.map((s) => {
        const hit = getPoiStatsForShipOnMap(poiStatsData, s.baseId, m.mapId, 'regular', null);
        if (!hit) return s;
        return {
          ...s,
          poiRate: hit.rate,
          poiTotalCount: hit.totalCount,
          poiUrl: hit.url,
          verifiedByPoi: true,
          unverified: false,
        };
      }),
    }));
  }, [regularMerged.maps, poiStatsData]);

  const eventWithPoi = useMemo(() => {
    if (!poiStatsData?.ships) return eventEnriched.maps;
    return eventEnriched.maps.map((m) => ({
      ...m,
      ships: m.ships.map((s) => {
        const hit = getPoiStatsForShipOnMap(poiStatsData, s.baseId, m.mapId, 'event', resolvedEventWorldId);
        if (!hit) return s;
        return {
          ...s,
          poiRate: hit.rate,
          poiTotalCount: hit.totalCount,
          poiUrl: hit.url,
        };
      }),
    }));
  }, [eventEnriched.maps, poiStatsData, resolvedEventWorldId]);

  // Manual sync of poi drop statistics (db.kcwiki.cn)
  const handleManualPoiSync = useCallback(async () => {
    if (poiSyncing) {
      if (poiAbortRef.current) poiAbortRef.current.abort();
      return;
    }

    const controller = new AbortController();
    poiAbortRef.current = controller;
    setPoiSyncing(true);
    setPoiSyncError('');
    setPoiProgress({ done: 0, total: 0, withDrops: 0, errors: 0 });

    try {
      // Priority 1: All unowned characters in the Admiral's port
      // Priority 2: Unowned / limited ships present in regular & event Wiki drop lists
      const targetIds = [];
      const seen = new Set();
      const pushId = (id) => {
        const n = Number(id);
        if (Number.isInteger(n) && n > 0 && !seen.has(n)) {
          seen.add(n);
          targetIds.push(n);
        }
      };

      const missingChars = [];
      for (const c of catalog.characters || []) {
        const own = ownership.byBaseId.get(c.baseId);
        if (!own || !own.owned) missingChars.push(c.baseId);
      }

      // If Admiral has <= MAX_POI_BATCH_SHIPS missing, sync EVERY missing ship in full!
      if (missingChars.length > 0 && missingChars.length <= MAX_POI_BATCH_SHIPS) {
        missingChars.forEach(pushId);
      }

      // Always include missing/limited ships currently listed in Wiki regular & event drops
      for (const m of regularMerged.maps) {
        for (const s of m.ships) {
          if (!s.owned || s.primaryTag !== 'permanent') pushId(s.baseId);
        }
      }
      for (const m of eventEnriched.maps) {
        for (const s of m.ships) {
          if (!s.owned || s.isNewShip) pushId(s.baseId);
        }
      }

      // If still short (e.g. brand-new account with >180 missing), fill remaining missing up to cap
      for (const id of missingChars) {
        if (targetIds.length >= MAX_POI_BATCH_SHIPS) break;
        pushId(id);
      }

      const fresh = await syncPoiDropStatistics({
        shipIds: targetIds.slice(0, MAX_POI_BATCH_SHIPS),
        existingData: poiStatsData,
        rank: 'SAB',
        concurrency: 6,
        signal: controller.signal,
        onProgress: (p) => {
          if (mountedRef.current) setPoiProgress(p);
        },
      });

      if (mountedRef.current) {
        setPoiStatsData(fresh);
        savePoiStatsCache(fresh);
        if (fresh.summary.errors > 0 && fresh.summary.withDrops === 0 && fresh.summary.synced === fresh.summary.errors) {
          setPoiSyncError('连接 db.kcwiki.cn 失败，请检查网络或稍后重试');
        }
      }
    } catch (err) {
      if (err?.message !== 'Aborted' && mountedRef.current) {
        setPoiSyncError(`同步 poi 统计失败: ${err.message || err}`);
      }
    } finally {
      poiAbortRef.current = null;
      if (mountedRef.current) {
        setPoiSyncing(false);
      }
    }
  }, [poiSyncing, catalog.characters, ownership.byBaseId, regularMerged.maps, eventEnriched.maps, poiStatsData]);

  // Single-ship on-demand sync (when clicking a ship to inspect its drop maps)
  const handleSyncSingleShip = useCallback(async (baseId) => {
    const numId = Number(baseId);
    if (!Number.isInteger(numId) || numId <= 0) return;
    const reqId = ++singleShipReqRef.current;
    setSingleShipLoading(true);
    setSingleShipError('');
    try {
      const rec = await fetchPoiShipDropStats(numId, 'SAB');
      if (mountedRef.current) {
        setPoiStatsData((prev) => {
          const next = {
            ...(prev || {
              syncedAt: Date.now(),
              rank: 'SAB',
              timeRange: [],
              generateTime: '',
              activeEventWorldId: null,
              eventWorlds: {},
              availableShipIds: [],
              limitedShips: [],
              limitedShipIds: [],
              ships: {},
            }),
            syncedAt: prev?.syncedAt || Date.now(),
            timeRange: rec.timeRange?.length >= 2 ? rec.timeRange : prev?.timeRange || [],
            generateTime: rec.generateTime || prev?.generateTime || '',
            ships: {
              ...(prev?.ships || {}),
              [String(numId)]: rec,
            },
          };
          savePoiStatsCache(next);
          return next;
        });
      }
    } catch (err) {
      if (mountedRef.current && reqId === singleShipReqRef.current) {
        setSingleShipError(`拉取该舰娘 poi 统计失败: ${err.message || err}`);
      }
    } finally {
      if (mountedRef.current && reqId === singleShipReqRef.current) {
        setSingleShipLoading(false);
      }
    }
  }, []);

  const handleSelectShip = useCallback(
    (shipLike) => {
      if (!shipLike) return;
      setSelectedShip(shipLike);
      setSearchFocused(false);
      setSingleShipError('');
      const bid = Number(shipLike.baseId || 0);
      if (bid > 0 && !poiStatsData?.ships?.[String(bid)]) {
        handleSyncSingleShip(bid);
      }
    },
    [poiStatsData, handleSyncSingleShip]
  );

  // Scoped maps for active tab
  const scopedMaps = useMemo(() => {
    if (tab === 'event') return eventWithPoi;
    if (tab === 'poidb') return poiDbMaps;
    if (!limitedOnly) return regularWithPoi;
    return regularWithPoi
      .map((m) => ({ ...m, ships: m.ships.filter((s) => s.primaryTag !== 'permanent') }))
      .filter((m) => m.ships.length > 0);
  }, [tab, limitedOnly, regularWithPoi, eventWithPoi, poiDbMaps]);

  const displayMaps = useMemo(() => {
    return scopedMaps
      .map((m) => {
        const missingCount = m.ships.filter((s) => !s.owned).length;
        // In poi实测 tab, allow viewing maps even if all synced ships on that map are owned (unless 仅缺 is toggled)
        if (missingCount === 0 && (tab !== 'poidb' || onlyMissing)) return null;
        const ships = onlyMissing ? m.ships.filter((s) => !s.owned) : m.ships;
        if (ships.length === 0) return null;
        return { ...m, missingCount, visibleShips: ships };
      })
      .filter(Boolean);
  }, [scopedMaps, onlyMissing, tab]);

  const festivalMapsSet = useMemo(() => {
    const set = new Set();
    for (const e of wikiData?.zekamashi?.entries || []) {
      if (e.category === 'festival') set.add(e.mapId);
    }
    return set;
  }, [wikiData?.zekamashi?.entries]);

  const recommendation = useMemo(
    () =>
      generateRecommendations(scopedMaps, {
        mode: recMode,
        includeUnverified: true,
        maxMaps: 10,
        festivalTitle: wikiData?.zekamashi?.festivalTitle || wikiData?.banner?.seasonalEventTitle || '',
        festivalMaps: festivalMapsSet,
      }),
    [scopedMaps, recMode, wikiData?.zekamashi?.festivalTitle, wikiData?.banner?.seasonalEventTitle, festivalMapsSet]
  );

  const handleJumpMap = useCallback((mapId, targetScope = null, ensurePermanentVisible = false) => {
    if (targetScope === 'regular' || targetScope === 'event' || targetScope === 'poidb') {
      setTab(targetScope);
    }
    if (ensurePermanentVisible) {
      setLimitedOnly(false);
    }
    setHighlightedMap(mapId);
    setTimeout(() => {
      const el = mapRowRefs.current[mapId];
      if (el && typeof el.scrollIntoView === 'function') {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 30);
  }, []);

  // Build quick search candidates across full catalog + drop pools
  const searchResults = useMemo(() => {
    const q = searchText.trim();
    if (!q) return [];
    const nq = normalizeKey(q);
    const lq = q.toLowerCase();

    // Count known drop maps per baseId for quick preview
    const dropCountByBase = new Map();
    const bump = (bid) => {
      if (bid) dropCountByBase.set(bid, (dropCountByBase.get(bid) || 0) + 1);
    };
    for (const m of regularMerged.maps) m.ships.forEach((s) => bump(s.baseId));
    for (const m of eventEnriched.maps) m.ships.forEach((s) => bump(s.baseId));

    const pool = [];
    const seenBase = new Set();
    for (const c of catalog.characters || []) {
      seenBase.add(c.baseId);
      const hay = [c.zhName, c.jaName, c.displayName, c.yomi].filter(Boolean);
      const hit =
        hay.some((txt) => txt.toLowerCase().includes(lq)) ||
        (nq && hay.some((txt) => normalizeKey(txt).includes(nq)));
      if (!hit) continue;
      const own = ownership.byBaseId.get(c.baseId);
      const poiRec = poiStatsData?.ships?.[String(c.baseId)];
      pool.push({
        key: `id:${c.baseId}`,
        baseId: c.baseId,
        baseSortNo: c.baseSortNo,
        displayName: c.displayName,
        zhName: c.zhName,
        jaName: c.jaName,
        stypeZh: c.stypeZh,
        owned: own ? own.owned : false,
        ownedCount: own ? own.count : 0,
        maxLv: own ? own.maxLv : 0,
        wikiDropCount: dropCountByBase.get(c.baseId) || 0,
        poiDropCount: poiRec?.drops?.length || 0,
      });
    }

    // Fallback when game master data isn't loaded yet: search drop lists directly
    if (seenBase.size === 0) {
      const byKey = new Map();
      for (const m of [...regularMerged.maps, ...eventEnriched.maps]) {
        for (const s of m.ships) {
          if (byKey.has(s.key)) continue;
          const hay = [s.zhName, s.jaName, s.displayName].filter(Boolean);
          const hit =
            hay.some((txt) => txt.toLowerCase().includes(lq)) ||
            (nq && hay.some((txt) => normalizeKey(txt).includes(nq)));
          if (hit) byKey.set(s.key, { ...s, wikiDropCount: 1, poiDropCount: 0 });
        }
      }
      pool.push(...byKey.values());
    }

    pool.sort(
      (a, b) =>
        Number(a.owned) - Number(b.owned) ||
        b.wikiDropCount + b.poiDropCount - (a.wikiDropCount + a.poiDropCount) ||
        (a.baseSortNo || 9999) - (b.baseSortNo || 9999)
    );
    return pool.slice(0, 14);
  }, [searchText, catalog.characters, ownership.byBaseId, regularMerged.maps, eventEnriched.maps, poiStatsData]);

  // Selected ship complete drop profile
  const selectedProfile = useMemo(() => {
    if (!selectedShip) return null;
    return buildShipDropProfile({
      ship: selectedShip,
      baseId: selectedShip.baseId,
      catalog,
      ownership,
      regularMaps: regularMerged.maps,
      eventMaps: eventEnriched.maps,
      eventTitle: wikiData?.eventDrops?.eventTitle || '',
      eventWorldId: resolvedEventWorldId,
      poiStatsData,
    });
  }, [
    selectedShip,
    catalog,
    ownership,
    regularMerged.maps,
    eventEnriched.maps,
    wikiData?.eventDrops?.eventTitle,
    resolvedEventWorldId,
    poiStatsData,
  ]);

  const visibleRecs = showAllRecs
    ? recommendation.recommended
    : recommendation.recommended.slice(0, 5);

  const hasGameData = ownership.totalCharacters > 0;
  const poiSyncedCount = poiStatsData?.ships ? Object.keys(poiStatsData.ships).length : 0;
  const poiRangeLabel = formatShortRange(poiStatsData?.timeRange);

  const getMapPoiUrl = useCallback(
    (m) => {
      if (m.scope === 'event') {
        const firstStatId = (m.ships || []).flatMap((s) => s.dropStatIds || [])[0] || '';
        return buildPoiMapStatsUrl({
          mapId: m.mapId,
          scope: 'event',
          dropStatId: firstStatId,
          eventWorldId: m.eventWorldId || resolvedEventWorldId,
        });
      }
      return buildPoiMapStatsUrl({ mapId: m.mapId, scope: 'regular' });
    },
    [resolvedEventWorldId]
  );

  return h(
    'div',
    { id: 'poi-plugin-zaima', ref: rootRef },
    h('style', null, STYLES),

    /* ============== TOP HEADER ============== */
    h(
      'header',
      { className: 'z-head' },
      h(
        'div',
        { className: 'z-head-row1' },
        h(
          'div',
          { className: 'z-head-left' },
          h('span', { className: 'z-title' }, '在吗?'),
          hasGameData &&
            h('span', { className: 'z-progress' }, `${ownership.ownedCharacters}/${ownership.totalCharacters}`),
          poiSyncedCount > 0 &&
            h(
              'span',
              {
                className: 'z-progress',
                title: `poi统计区间 ${poiRangeLabel || '近期'} · 已同步 ${poiSyncedCount} 舰 (${formatTimeHm(poiStatsData?.syncedAt)})`,
              },
              `· poi ${poiRangeLabel || `${poiSyncedCount}舰`}`
            )
        ),
        h(
          'div',
          { className: 'z-head-actions' },
          h(
            'button',
            {
              type: 'button',
              className: `z-pill-btn ${alwaysOnTop && isWindowMode ? 'active' : ''}`,
              disabled: !isWindowMode,
              onClick: handleToggleAlwaysOnTop,
              title: isWindowMode
                ? alwaysOnTop
                  ? '点击取消窗口置顶'
                  : '将此独立窗口置顶显示'
                : '仅独立窗口模式支持置顶（可在 poi 扩展设置中切换为独立窗口）',
            },
            alwaysOnTop && isWindowMode ? '📌 已置顶' : '📌 置顶'
          ),
          h(
            'button',
            {
              type: 'button',
              className: `z-pill-btn cyan ${poiSyncing ? 'active' : ''}`,
              onClick: handleManualPoiSync,
              title: poiSyncing
                ? '点击取消本次 poi 掉落统计同步'
                : '手动同步 db.kcwiki.cn 近30天 poi 掉落统计数据（未持有舰娘 + 当期限定）',
            },
            h('span', { className: poiSyncing ? 'z-spin' : '' }, poiSyncing ? '↻' : '⚡'),
            poiSyncing
              ? poiProgress?.total
                ? ` ${poiProgress.done}/${poiProgress.total}`
                : ' 连接中...'
              : ' 同步poi'
          ),
          h(
            'button',
            {
              type: 'button',
              className: 'z-pill-btn cyan',
              onClick: () => openExternalUrl(buildPoiStatsHomeUrl()),
              title: '一键在浏览器打开 poi 掉落统计 (https://db.kcwiki.cn/drop/)',
            },
            'poi统计 ↗'
          ),
          h(
            'button',
            {
              type: 'button',
              className: 'z-pill-btn',
              disabled: loading,
              onClick: handleRefresh,
              title: '重新拉取 KCWiki 与 Zekamashi 掉落表',
            },
            h('span', { className: loading ? 'z-spin' : '' }, '↻'),
            loading ? '' : ' Wiki'
          )
        )
      ),

      h(
        'div',
        { className: 'z-head-row2' },
        h(
          'div',
          { className: 'z-seg z-seg-tabs' },
          h(
            'button',
            {
              type: 'button',
              className: `z-tab ${tab === 'regular' ? 'active' : ''}`,
              onClick: () => {
                setTab('regular');
                setHighlightedMap('');
              },
            },
            h('span', { className: 'z-dot' }),
            '常规图'
          ),
          h(
            'button',
            {
              type: 'button',
              className: `z-tab ${tab === 'event' ? 'active' : ''}`,
              onClick: () => {
                setTab('event');
                setHighlightedMap('');
              },
            },
            h('span', { className: `z-dot ${wikiData?.eventActive ? '' : 'blue'}` }),
            '活动图'
          ),
          h(
            'button',
            {
              type: 'button',
              className: `z-tab ${tab === 'poidb' ? 'active cyan' : ''}`,
              onClick: () => {
                setTab('poidb');
                setHighlightedMap('');
              },
              title: '查看已同步的 db.kcwiki.cn poi 实测掉落统计',
            },
            h('span', { className: 'z-dot cyan' }),
            poiDbMaps.length > 0 ? `poi实测 (${poiDbMaps.length})` : 'poi实测'
          )
        ),

        /* Quick ship lookup search box */
        h(
          'div',
          { className: 'z-search-wrap' },
          h('input', {
            type: 'text',
            className: 'z-search-input',
            value: searchText,
            placeholder: '🔍 查舰娘掉落地图...',
            onFocus: () => setSearchFocused(true),
            onBlur: () => setTimeout(() => mountedRef.current && setSearchFocused(false), 160),
            onChange: (e) => {
              setSearchText(e.target.value);
              setSearchFocused(true);
            },
          }),
          searchText &&
            h(
              'button',
              {
                type: 'button',
                className: 'z-search-clear',
                onMouseDown: (e) => e.preventDefault(),
                onClick: () => setSearchText(''),
                title: '清空搜索',
              },
              '×'
            ),
          searchFocused &&
            searchText.trim().length > 0 &&
            h(
              'div',
              { className: 'z-search-pop' },
              searchResults.length === 0
                ? h('div', { className: 'z-subtle', style: { padding: '8px' } }, '未找到匹配舰娘')
                : searchResults.map((item) =>
                    h(
                      'button',
                      {
                        key: item.key,
                        type: 'button',
                        className: 'z-search-item',
                        onMouseDown: (e) => {
                          e.preventDefault();
                          handleSelectShip(item);
                        },
                      },
                      h(
                        'span',
                        { className: 'z-search-name' },
                        h('strong', null, shortName(item)),
                        item.jaName && item.jaName !== shortName(item) && h('span', { className: 'z-subtle' }, item.jaName),
                        item.stypeZh && h('span', { className: 'z-subtle' }, item.stypeZh)
                      ),
                      h(
                        'span',
                        { className: 'z-search-meta' },
                        item.poiDropCount > 0 && h('span', { className: 'z-badge-poi' }, `poi ${item.poiDropCount}点`),
                        item.wikiDropCount > 0 && h('span', { className: 'z-subtle' }, `Wiki ${item.wikiDropCount}图`),
                        h(
                          'span',
                          { className: item.owned ? 'z-badge-owned' : 'z-badge-miss' },
                          item.owned ? `Lv.${item.maxLv}` : '未持'
                        )
                      )
                    )
                  )
            )
        ),

        h(
          'div',
          { className: 'z-seg z-head-subctl' },
          h(
            'button',
            {
              type: 'button',
              className: `z-text-btn ${onlyMissing ? 'active' : ''}`,
              onClick: () => setOnlyMissing((v) => !v),
            },
            onlyMissing ? '✓ 仅缺' : '仅缺'
          ),
          tab === 'regular'
            ? h(
                React.Fragment,
                null,
                h(
                  'button',
                  {
                    type: 'button',
                    className: `z-text-btn ${limitedOnly ? 'active' : ''}`,
                    onClick: () => setLimitedOnly(true),
                  },
                  '限时'
                ),
                h(
                  'button',
                  {
                    type: 'button',
                    className: `z-text-btn ${!limitedOnly ? 'active' : ''}`,
                    onClick: () => setLimitedOnly(false),
                  },
                  '全部'
                )
              )
            : tab === 'event'
            ? (wikiData?.availableEvents?.length || 0) > 0
              ? h(
                  'select',
                  {
                    className: 'z-select',
                    value: wikiData?.eventDrops?.eventTitle || '',
                    disabled: eventLoading,
                    onChange: (e) => handleSelectEvent(e.target.value),
                  },
                  wikiData.availableEvents.map((ev) => h('option', { key: ev, value: ev }, ev.replace(/^20/, '')))
                )
              : null
            : h(
                React.Fragment,
                null,
                [
                  { id: 'all', label: '全部' },
                  { id: 'regular', label: '常规' },
                  { id: 'event', label: '活动' },
                ].map((opt) =>
                  h(
                    'button',
                    {
                      key: opt.id,
                      type: 'button',
                      className: `z-text-btn ${poiScopeFilter === opt.id ? 'active' : ''}`,
                      onClick: () => setPoiScopeFilter(opt.id),
                    },
                    opt.label
                  )
                )
              )
        )
      )
    ),

    /* ============== LIVE POI SYNC PROGRESS BAR ============== */
    poiSyncing &&
      h(
        'div',
        { className: 'z-sync-bar' },
        h(
          'span',
          null,
          poiProgress?.total
            ? `正在同步 poi 统计: ${poiProgress.done}/${poiProgress.total} (已发现 ${poiProgress.withDrops} 舰有掉落)`
            : '正在读取 db.kcwiki.cn 索引...'
        ),
        h(
          'div',
          { className: 'z-sync-track' },
          h('div', {
            className: 'z-sync-fill',
            style: {
              width: poiProgress?.total
                ? `${Math.min(100, Math.round((poiProgress.done / poiProgress.total) * 100))}%`
                : '15%',
            },
          })
        ),
        h(
          'button',
          {
            type: 'button',
            className: 'z-text-btn',
            onClick: handleManualPoiSync,
          },
          '取消'
        )
      ),

    /* ============== MAIN BODY ============== */
    h(
      'div',
      { className: 'z-main' },

      wikiData?.errors?.length > 0 && h('div', { className: 'z-error' }, wikiData.errors.join(' · ')),
      poiSyncError && h('div', { className: 'z-error' }, poiSyncError),

      /* ============== 1. DROP MAPS ============== */
      h(
        'section',
        null,
        h(
          'div',
          { className: 'z-section-head' },
          h(
            'div',
            { className: `z-section-title ${tab === 'poidb' ? 'cyan' : ''}` },
            h(
              'span',
              null,
              tab === 'event'
                ? (wikiData?.eventDrops?.eventTitle || '活动掉落').replace(/^20/, '')
                : tab === 'poidb'
                ? 'poi 掉落统计实测'
                : 'Wiki 掉落'
            ),
            h('span', { className: 'z-subtle' }, `缺 ${recommendation.totalFarmableMissingCount}`),
            tab === 'poidb' &&
              poiRangeLabel &&
              h('span', { className: 'z-subtle' }, `统计区间 ${poiRangeLabel}`)
          ),
          h('span', { className: 'z-subtle' }, '点击任意舰娘查看全部掉落地图 · 金当期 · 红未持')
        ),

        h(
          'div',
          { className: 'z-card' },
          tab === 'poidb' && poiSyncedCount === 0
            ? h(
                'div',
                { className: 'z-empty' },
                h('div', null, '尚未同步 poi 掉落统计数据（db.kcwiki.cn 近 30 天实测掉率与样本）'),
                h(
                  'div',
                  { className: 'z-empty-actions' },
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'z-pill-btn cyan',
                      disabled: poiSyncing,
                      onClick: handleManualPoiSync,
                    },
                    poiSyncing ? '同步中...' : '⚡ 立即手动同步 poi 统计'
                  ),
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'z-pill-btn',
                      onClick: () => openExternalUrl(buildPoiStatsHomeUrl()),
                    },
                    '直接打开 poi 掉落统计 ↗'
                  )
                )
              )
            : displayMaps.length === 0
            ? h(
                'div',
                { className: 'z-empty' },
                loading ? '正在拉取 Wiki 数据...' : '当前范围暂无未持有掉落'
              )
            : h(
                'div',
                { className: 'z-drop-scroll' },
                displayMaps.map((m) =>
                  h(
                    'div',
                    {
                      key: `${m.scope}:${m.eventWorldId || ''}:${m.mapId}`,
                      ref: (el) => {
                        mapRowRefs.current[m.mapId] = el;
                      },
                      className: `z-map-row ${highlightedMap === m.mapId ? 'highlight' : ''}`,
                    },
                    h(
                      'div',
                      { className: 'z-map-label' },
                      h('span', { className: 'z-map-id' }, m.mapId),
                      h('span', { className: 'z-map-miss' }, `缺${m.missingCount}`),
                      m.eventLabel && tab === 'poidb' && h('span', { className: 'z-map-sub' }, m.eventLabel.replace(/^20/, '').replace('活动', '')),
                      h(
                        'button',
                        {
                          type: 'button',
                          className: 'z-poi-mini',
                          onClick: () => openExternalUrl(getMapPoiUrl(m)),
                          title: `一键直达 ${m.mapId} 的 poi 掉落统计页面`,
                        },
                        'poi↗'
                      )
                    ),
                    h(
                      'div',
                      { className: 'z-ships' },
                      m.visibleShips.map((ship) => {
                        const isSel =
                          selectedShip &&
                          ((ship.baseId && selectedShip.baseId === ship.baseId) || selectedShip.key === ship.key);
                        const cls = [
                          'z-ship',
                          ship.owned ? 'owned' : isUrgent(ship) ? 'missing urgent' : 'missing',
                          isSel ? 'selected' : '',
                        ]
                          .filter(Boolean)
                          .join(' ');
                        const tip = [
                          ship.displayName,
                          ship.stypeZh,
                          ship.nodes ? `点位 ${ship.nodes}` : '',
                          ship.poiRate != null
                            ? `poi实测 ${formatRate(ship.poiRate)}${ship.poiTotalCount ? ` (${ship.poiTotalCount}例)` : ''}`
                            : '',
                          ship.owned ? `已持有 Lv.${ship.maxLv}` : '未持有',
                          ship.unverified ? '未照合' : '',
                          '点击查看全部掉落地图',
                        ]
                          .filter(Boolean)
                          .join(' · ');

                        return h(
                          'button',
                          {
                            key: ship.key,
                            type: 'button',
                            className: cls,
                            title: tip,
                            onClick: () => handleSelectShip(ship),
                          },
                          shortName(ship),
                          (!ship.owned || tab === 'poidb') &&
                            ship.nodes &&
                            h('span', { className: 'z-ship-node' }, ship.nodes),
                          ship.poiRate != null &&
                            h('span', { className: 'z-ship-rate' }, formatRate(ship.poiRate))
                        );
                      })
                    )
                  )
                )
              )
        )
      ),

      /* ============== 2. RECOMMENDED MAPS ============== */
      h(
        'section',
        null,
        h(
          'div',
          { className: 'z-section-head' },
          h(
            'div',
            { className: 'z-section-title gold' },
            h('span', null, '推荐打捞'),
            h(
              'span',
              { className: 'z-subtle' },
              `${visibleRecs.length > 0 ? visibleRecs[visibleRecs.length - 1].cumulativeCoveredCount : 0}/${recommendation.totalFarmableMissingCount}`
            )
          ),
          h(
            'div',
            { className: 'z-seg' },
            [
              { id: 'balanced', label: '综合' },
              { id: 'coverage', label: '多捞' },
              { id: 'lowcost', label: '低耗' },
            ].map((m) =>
              h(
                'button',
                {
                  key: m.id,
                  type: 'button',
                  className: `z-text-btn ${recMode === m.id ? 'active' : ''}`,
                  onClick: () => setRecMode(m.id),
                },
                m.label
              )
            )
          )
        ),

        visibleRecs.length === 0
          ? h('div', { className: 'z-card z-empty' }, '当前范围已全部持有')
          : h(
              React.Fragment,
              null,
              h(
                'div',
                { className: 'z-rec-list' },
                visibleRecs.map((rec) =>
                  h(
                    'div',
                    {
                      key: `${rec.scope}:${rec.mapId}`,
                      className: `z-rec-row ${rec.rank <= 3 ? 'top' : ''}`,
                      onClick: () => handleJumpMap(rec.mapId),
                    },
                    h(
                      'div',
                      { className: 'z-rec-top' },
                      h(
                        'div',
                        { className: 'z-rec-id-group' },
                        h('span', { className: 'z-rec-rank' }, `#${rec.rank}`),
                        h('span', { className: 'z-rec-map' }, rec.mapId),
                        h('span', { className: 'z-rec-cost' }, rec.costLabel)
                      ),
                      h(
                        'div',
                        { className: 'z-rec-right' },
                        h(
                          'button',
                          {
                            type: 'button',
                            className: 'z-poi-mini',
                            onClick: (e) => {
                              e.stopPropagation();
                              const firstStat = rec.newShips.flatMap((s) => s.dropStatIds || [])[0] || '';
                              openExternalUrl(
                                buildPoiMapStatsUrl({
                                  mapId: rec.mapId,
                                  scope: rec.scope,
                                  dropStatId: firstStat,
                                  eventWorldId: resolvedEventWorldId,
                                })
                              );
                            },
                            title: `一键直达 ${rec.mapId} 的 poi 掉落统计`,
                          },
                          'poi↗'
                        ),
                        h('span', { className: 'z-rec-add' }, `+${rec.newShips.length}`),
                        h('span', { className: 'z-chevron' }, '›')
                      )
                    ),
                    h(
                      'div',
                      { className: 'z-rec-ships' },
                      rec.newShips.map((s, idx) =>
                        h(
                          React.Fragment,
                          { key: s.key },
                          idx > 0 ? h('span', { className: 'z-subtle' }, '·') : null,
                          h(
                            'button',
                            {
                              type: 'button',
                              className: `z-rec-ship-btn ${isUrgent(s) ? 'u' : ''}`,
                              title: `点击查看 ${s.displayName} 的全部掉落地图`,
                              onClick: (e) => {
                                e.stopPropagation();
                                handleSelectShip(s);
                              },
                            },
                            shortName(s),
                            s.poiRate != null ? ` ${formatRate(s.poiRate)}` : ''
                          )
                        )
                      )
                    )
                  )
                )
              ),
              recommendation.recommended.length > 5 &&
                h(
                  'div',
                  { className: 'z-more' },
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'z-text-btn',
                      onClick: () => setShowAllRecs((v) => !v),
                    },
                    showAllRecs ? '收起' : `展开其余 ${recommendation.recommended.length - 5} 站 ▾`
                  )
                )
            )
      )
    ),

    /* ============== SHIP DROP DETAIL DRAWER ============== */
    selectedProfile &&
      h(
        'div',
        {
          className: 'z-drawer-backdrop',
          onClick: () => setSelectedShip(null),
        },
        h(
          'aside',
          {
            className: 'z-drawer',
            onClick: (e) => e.stopPropagation(),
          },
          h(
            'div',
            { className: 'z-drawer-head' },
            h(
              'div',
              { className: 'z-drawer-top' },
              h(
                'div',
                null,
                h(
                  'div',
                  { className: 'z-drawer-title' },
                  h('span', null, shortName(selectedProfile)),
                  h(
                    'span',
                    { className: `z-status-pill ${selectedProfile.owned ? 'owned' : 'miss'}` },
                    selectedProfile.owned
                      ? `已持有 ×${selectedProfile.ownedCount} · Lv.${selectedProfile.maxLv}`
                      : '未持有'
                  )
                ),
                h(
                  'div',
                  { className: 'z-drawer-sub' },
                  [
                    selectedProfile.jaName && selectedProfile.jaName !== shortName(selectedProfile)
                      ? selectedProfile.jaName
                      : '',
                    selectedProfile.stypeZh,
                    selectedProfile.baseSortNo ? `No.${selectedProfile.baseSortNo}` : '',
                    selectedProfile.baseId ? `ID ${selectedProfile.baseId}` : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')
                )
              ),
              h(
                'button',
                {
                  type: 'button',
                  className: 'z-drawer-close',
                  onClick: () => setSelectedShip(null),
                  title: '关闭 (Esc)',
                },
                '✕'
              )
            ),
            h(
              'div',
              { className: 'z-drawer-actions' },
              h(
                'button',
                {
                  type: 'button',
                  className: 'z-pill-btn cyan',
                  onClick: () => openExternalUrl(selectedProfile.poiShipUrl),
                  title: `打开 ${shortName(selectedProfile)} 的 poi 掉落统计页面`,
                },
                '打开 poi 掉落统计 ↗'
              ),
              selectedProfile.baseId &&
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'z-pill-btn',
                    disabled: singleShipLoading,
                    onClick: () => handleSyncSingleShip(selectedProfile.baseId),
                    title: '从 db.kcwiki.cn 重新同步该舰娘实测掉落统计',
                  },
                  h('span', { className: singleShipLoading ? 'z-spin' : '' }, '↻'),
                  singleShipLoading ? ' 同步中...' : ' 同步此舰 poi 统计'
                )
            )
          ),

          h(
            'div',
            { className: 'z-drawer-body' },
            singleShipError && h('div', { className: 'z-error' }, singleShipError),

            /* Block A: Poi Drop Statistics (Live Measured) */
            h(
              'div',
              null,
              h(
                'div',
                { className: 'z-drawer-sec-title cyan' },
                h('span', null, 'poi 掉落统计实测 (db.kcwiki.cn)'),
                selectedProfile.poiRecord?.timeRange?.length >= 2 &&
                  h(
                    'span',
                    { className: 'z-subtle' },
                    `${formatShortRange(selectedProfile.poiRecord.timeRange)} · 共 ${selectedProfile.poiRecord.totalCount} 例`
                  )
              ),
              singleShipLoading && !selectedProfile.poiRecord
                ? h('div', { className: 'z-card z-empty' }, '正在同步 db.kcwiki.cn 实测掉率...')
                : !selectedProfile.poiRecord
                ? h(
                    'div',
                    { className: 'z-card z-empty' },
                    selectedProfile.baseId ? '尚未同步该舰娘的 poi 统计数据' : '未匹配到舰娘基础 ID，无法查询 poi 接口'
                  )
                : selectedProfile.poiRecord.drops.length === 0
                ? h('div', { className: 'z-card z-empty' }, '近 30 天 poi 掉落统计暂无该舰娘掉落记录')
                : h(
                    'div',
                    { className: 'z-drop-item-list' },
                    selectedProfile.poiRecord.drops.map((d) => {
                      const evInfo = d.eventWorldId ? poiStatsData?.eventWorlds?.[d.eventWorldId] : null;
                      return h(
                        'div',
                        { key: d.rawKey, className: 'z-drop-item' },
                        h(
                          'div',
                          { className: 'z-drop-item-left' },
                          h(
                            'div',
                            { className: 'z-drop-item-top' },
                            h(
                              'button',
                              {
                                type: 'button',
                                className: 'z-drop-map-btn',
                                onClick: () => {
                                  setSelectedShip(null);
                                  const wikiList = d.scope === 'event' ? eventWithPoi : regularWithPoi;
                                  const inWiki = wikiList.some(
                                    (m) => m.mapId === d.mapId && m.ships.some((s) => !s.owned)
                                  );
                                  if (inWiki) {
                                    handleJumpMap(d.mapId, d.scope === 'event' ? 'event' : 'regular', true);
                                  } else {
                                    setPoiScopeFilter('all');
                                    setOnlyMissing(false);
                                    handleJumpMap(d.mapId, 'poidb', false);
                                  }
                                },
                                title: '定位到列表中的该海域',
                              },
                              d.scope === 'event' ? `${d.mapId} (${d.fullMapId})` : d.mapId
                            ),
                            d.node && h('span', { className: 'z-node-pill' }, `${d.node}${d.isBossHint ? ' Boss' : ''}`),
                            d.difficulty &&
                              h('span', { className: `z-diff-pill d-${d.difficulty}` }, d.difficulty),
                            evInfo &&
                              h('span', { className: 'z-tag-pill' }, evInfo.label.replace(/^20/, '').replace('活动', ''))
                          ),
                          h(
                            'div',
                            { className: 'z-drop-item-meta' },
                            [
                              `样本 ${d.totalCount}`,
                              `S:${d.sCount} A:${d.aCount}${d.bCount ? ` B:${d.bCount}` : ''}`,
                              d.hqLv?.length >= 2 ? `Lv.${d.hqLv[0]}~${d.hqLv[1]}` : '',
                            ]
                              .filter(Boolean)
                              .join(' · ')
                          )
                        ),
                        h(
                          'div',
                          { className: 'z-drop-item-right' },
                          h('span', { className: 'z-rate-big' }, formatRate(d.rate)),
                          h(
                            'button',
                            {
                              type: 'button',
                              className: 'z-poi-mini',
                              onClick: () => openExternalUrl(d.url),
                              title: `一键直达 ${d.rawKey} 的 poi 统计明细`,
                            },
                            'poi↗'
                          )
                        )
                      );
                    })
                  )
            ),

            /* Block B: Wiki Regular & Event Drop Maps */
            h(
              'div',
              null,
              h(
                'div',
                { className: 'z-drawer-sec-title gold' },
                h('span', null, 'Wiki 收录掉落地图'),
                h(
                  'span',
                  { className: 'z-subtle' },
                  `常规 ${selectedProfile.wikiRegularDrops.length} · 活动 ${selectedProfile.wikiEventDrops.length}`
                )
              ),
              selectedProfile.wikiRegularDrops.length === 0 && selectedProfile.wikiEventDrops.length === 0
                ? h('div', { className: 'z-card z-empty' }, '当前常规图与已选活动图 Wiki 掉落表未收录该舰娘')
                : h(
                    'div',
                    { className: 'z-drop-item-list' },
                    [...selectedProfile.wikiRegularDrops, ...selectedProfile.wikiEventDrops].map((d) =>
                      h(
                        'div',
                        { key: `${d.scope}:${d.mapId}`, className: 'z-drop-item' },
                        h(
                          'div',
                          { className: 'z-drop-item-left' },
                          h(
                            'div',
                            { className: 'z-drop-item-top' },
                            h(
                              'button',
                              {
                                type: 'button',
                                className: 'z-drop-map-btn',
                                onClick: () => {
                                  setSelectedShip(null);
                                  handleJumpMap(
                                    d.mapId,
                                    d.scope === 'event' ? 'event' : 'regular',
                                    d.scope === 'regular' && d.primaryTag === 'permanent'
                                  );
                                },
                                title: '跳转到主列表中该海域',
                              },
                              d.mapId
                            ),
                            d.nodes && h('span', { className: 'z-node-pill' }, d.nodes),
                            h(
                              'span',
                              {
                                className: `z-tag-pill ${
                                  d.primaryTag === 'festival' || d.primaryTag === 'event-new'
                                    ? 'urgent'
                                    : d.primaryTag === 'limited' || d.primaryTag === 'event'
                                    ? 'limited'
                                    : ''
                                }`,
                              },
                              TAG_LABELS[d.primaryTag] || (d.scope === 'event' ? '活动' : '常规')
                            )
                          ),
                          h(
                            'div',
                            { className: 'z-drop-item-meta' },
                            [
                              d.scope === 'event'
                                ? `${(d.eventTitle || '活动图').replace(/^20/, '')} ${d.phase || ''}`.trim()
                                : (d.sources || []).join(' + '),
                              d.isBoss ? '含Boss点' : '道中',
                              d.unverified ? '待确认' : '',
                            ]
                              .filter(Boolean)
                              .join(' · ')
                          )
                        ),
                        h(
                          'div',
                          { className: 'z-drop-item-right' },
                          d.poiRate != null && h('span', { className: 'z-rate-big' }, formatRate(d.poiRate)),
                          h(
                            'button',
                            {
                              type: 'button',
                              className: 'z-poi-mini',
                              onClick: () => openExternalUrl(d.poiUrl),
                              title: `一键直达 ${d.mapId} 的 poi 掉落统计`,
                            },
                            'poi↗'
                          )
                        )
                      )
                    )
                  )
            )
          )
        )
      )
  );
}

module.exports = { ZaimaApp };
