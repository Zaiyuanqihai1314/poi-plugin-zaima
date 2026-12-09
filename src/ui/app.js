'use strict';

const React = require('react');
const { useState, useEffect, useMemo, useCallback, useRef } = React;
const { useSelector } = require('react-redux');
const { shipsSelector, constSelector } = require('views/utils/selectors');

const { STYLES } = require('./styles');
const { loadCache, saveCache } = require('../lib/cache');
const { syncAllWikiData, fetchKcwikiEventDrops } = require('../lib/wiki-fetcher');
const {
  buildShipCatalog,
  computeOwnership,
  mergeRegularDrops,
  enrichEventDrops,
} = require('../lib/ship-matcher');
const { generateRecommendations } = require('../lib/recommender');

const h = React.createElement;
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;

function isUrgent(ship) {
  return ship.primaryTag === 'festival' || ship.primaryTag === 'event-new';
}

function shortName(ship) {
  return ship.zhName || ship.displayName;
}

function ZaimaApp() {
  const liveShips = useSelector(shipsSelector);
  const gameConst = useSelector(constSelector);

  const [wikiData, setWikiData] = useState(() => loadCache());
  const [loading, setLoading] = useState(false);
  const [eventLoading, setEventLoading] = useState(false);

  const [tab, setTab] = useState('regular'); // 'regular' | 'event'
  const [limitedOnly, setLimitedOnly] = useState(true);
  const [onlyMissing, setOnlyMissing] = useState(false);
  const [recMode, setRecMode] = useState('balanced'); // 'balanced' | 'coverage' | 'lowcost'
  const [showAllRecs, setShowAllRecs] = useState(false);
  const [highlightedMap, setHighlightedMap] = useState('');

  const mapRowRefs = useRef({});
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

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

  const scopedMaps = useMemo(() => {
    if (tab === 'event') return eventEnriched.maps;
    if (!limitedOnly) return regularMerged.maps;
    return regularMerged.maps
      .map((m) => ({ ...m, ships: m.ships.filter((s) => s.primaryTag !== 'permanent') }))
      .filter((m) => m.ships.length > 0);
  }, [tab, limitedOnly, regularMerged.maps, eventEnriched.maps]);

  const displayMaps = useMemo(() => {
    return scopedMaps
      .map((m) => {
        const missingCount = m.ships.filter((s) => !s.owned).length;
        if (missingCount === 0) return null;
        const ships = onlyMissing ? m.ships.filter((s) => !s.owned) : m.ships;
        return { ...m, missingCount, visibleShips: ships };
      })
      .filter(Boolean);
  }, [scopedMaps, onlyMissing]);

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

  const handleJumpMap = useCallback((mapId) => {
    setHighlightedMap(mapId);
    const el = mapRowRefs.current[mapId];
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, []);

  const visibleRecs = showAllRecs
    ? recommendation.recommended
    : recommendation.recommended.slice(0, 5);

  const hasGameData = ownership.totalCharacters > 0;

  return h(
    'div',
    { id: 'poi-plugin-zaima' },
    h('style', null, STYLES),

    /* ============== NARROW-FIRST HEADER (2 ROWS ON NARROW, 1 ROW ON WIDE) ============== */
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
            h('span', { className: 'z-progress' }, `${ownership.ownedCharacters}/${ownership.totalCharacters}`)
        ),
        h(
          'div',
          { className: 'z-head-actions' },
          h(
            'button',
            {
              type: 'button',
              className: `z-text-btn ${onlyMissing ? 'active' : ''}`,
              onClick: () => setOnlyMissing((v) => !v),
            },
            onlyMissing ? '✓ 仅缺' : '仅缺'
          ),
          h(
            'button',
            {
              type: 'button',
              className: 'z-text-btn',
              disabled: loading,
              onClick: handleRefresh,
              title: '重新拉取 Wiki 掉落数据',
            },
            h('span', { className: loading ? 'z-spin' : '' }, '↻'),
            loading ? '' : ' 刷新'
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
          )
        ),
        h(
          'div',
          { className: 'z-seg z-head-subctl' },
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
            : (wikiData?.availableEvents?.length || 0) > 0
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
        )
      )
    ),

    /* ============== MAIN BODY ============== */
    h(
      'div',
      { className: 'z-main' },

      wikiData?.errors?.length > 0 &&
        h('div', { className: 'z-error' }, wikiData.errors.join(' · ')),

      /* ============== 1. WIKI DROPS ============== */
      h(
        'section',
        null,
        h(
          'div',
          { className: 'z-section-head' },
          h(
            'div',
            { className: 'z-section-title' },
            h('span', null, tab === 'event' ? (wikiData?.eventDrops?.eventTitle || '活动掉落').replace(/^20/, '') : 'Wiki 掉落'),
            h('span', { className: 'z-subtle' }, `缺 ${recommendation.totalFarmableMissingCount}`)
          ),
          h('span', { className: 'z-subtle' }, '金当期 · 红未持')
        ),

        h(
          'div',
          { className: 'z-card' },
          displayMaps.length === 0
            ? h(
                'div',
                { className: 'z-empty' },
                loading ? '正在拉取 Wiki 数据...' : '当前范围已全部持有'
              )
            : h(
                'div',
                { className: 'z-drop-scroll' },
                displayMaps.map((m) =>
                  h(
                    'div',
                    {
                      key: `${m.scope}:${m.mapId}`,
                      ref: (el) => {
                        mapRowRefs.current[m.mapId] = el;
                      },
                      className: `z-map-row ${highlightedMap === m.mapId ? 'highlight' : ''}`,
                    },
                    h(
                      'div',
                      { className: 'z-map-label' },
                      h('span', { className: 'z-map-id' }, m.mapId),
                      h('span', { className: 'z-map-miss' }, `缺${m.missingCount}`)
                    ),
                    h(
                      'div',
                      { className: 'z-ships' },
                      m.visibleShips.map((ship) => {
                        const cls = ship.owned
                          ? 'z-ship owned'
                          : isUrgent(ship)
                          ? 'z-ship missing urgent'
                          : 'z-ship missing';
                        const tip = [
                          ship.displayName,
                          ship.stypeZh,
                          ship.nodes ? `点位 ${ship.nodes}` : '',
                          ship.owned ? `已持有 Lv.${ship.maxLv}` : '未持有',
                          ship.unverified ? '未照合' : '',
                        ]
                          .filter(Boolean)
                          .join(' · ');

                        return h(
                          'span',
                          { key: ship.key, className: cls, title: tip },
                          shortName(ship),
                          !ship.owned && ship.nodes && h('span', { className: 'z-ship-node' }, ship.nodes)
                        );
                      })
                    )
                  )
                )
              )
        )
      ),

      /* ============== 2. RECOMMENDED MAPS (BELOW) ============== */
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
                        h('span', { className: 'z-rec-add' }, `+${rec.newShips.length}`),
                        h('span', { className: 'z-chevron' }, '›')
                      )
                    ),
                    h(
                      'div',
                      {
                        className: 'z-rec-ships',
                        title: rec.newShips.map((s) => s.displayName).join('、'),
                      },
                      rec.newShips.map((s, idx) =>
                        h(
                          React.Fragment,
                          { key: s.key },
                          idx > 0 ? ' · ' : '',
                          isUrgent(s) ? h('span', { className: 'u' }, shortName(s)) : shortName(s)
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
    )
  );
}

module.exports = { ZaimaApp };
