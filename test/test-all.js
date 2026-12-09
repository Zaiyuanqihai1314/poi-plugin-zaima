'use strict';

const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const {
  parseKcwikiShipDataLua,
  parseKcwikiBanner,
  parseKcwikiRegularDrops,
  parseZekamashiLimitedDrops,
  parseKcwikiEventDrops,
} = require('../src/lib/parsers');
const {
  buildShipCatalog,
  computeOwnership,
  mergeRegularDrops,
  enrichEventDrops,
} = require('../src/lib/ship-matcher');
const { generateRecommendations } = require('../src/lib/recommender');

// Real captured fixtures directory (optional, skipped if absent)
const FIXTURE_DIR =
  process.env.ZAIMA_FIXTURE_DIR ||
  path.join(__dirname, 'fixtures');

function loadIfExists(filename) {
  const full = path.join(FIXTURE_DIR, filename);
  return fs.existsSync(full) ? fs.readFileSync(full, 'utf8') : null;
}

console.log('=== 1. Unit tests on synthetic parser fixtures ===');
{
  const banner = parseKcwikiBanner('[[季节性/2026年秋刀鱼祭典|Banner]]');
  assert.strictEqual(banner.activeEventTitle, null);
  assert.strictEqual(banner.seasonalEventTitle, '2026年秋刀鱼祭典');

  const majorBanner = parseKcwikiBanner('<!-- old 2025年秋季活动 --> [[2026年冬季活动|进入活动]]');
  assert.strictEqual(majorBanner.activeEventTitle, '2026年冬季活动');

  const zHtml = `
    <h2>2026秋刀魚祭り</h2>
    <table><tr><th>海域・マス</th><th>艦名</th></tr>
      <tr><th>1-3-J（ボス）</th><td><div class="kancolle-drop-names">Jervis</div></td></tr>
    </table>
    <h2>継続中の期間限定ドロップ</h2>
    <table><tr><th>海域</th><th>艦名</th></tr>
      <tr><td>1-2</td><td><div class="kancolle-drop-names"><del>天霧</del> / Salmon / <del>長鯨</del></div></td></tr>
      <tr><td>7-3-2</td><td><div class="kancolle-drop-names">Mogador / Thonburi</div><div class="kancolle-drop-note">※未照合</div></td></tr>
    </table>
  `;
  const zParsed = parseZekamashiLimitedDrops(zHtml);
  assert.strictEqual(zParsed.festivalTitle, '2026秋刀魚祭り');
  assert.strictEqual(zParsed.entries.filter((e) => e.category === 'festival').length, 1);
  assert.strictEqual(zParsed.entries.find((e) => e.rawName === '天霧')?.ended, true);
  assert.strictEqual(zParsed.entries.find((e) => e.rawName === 'Salmon')?.ended, false);
  assert.strictEqual(zParsed.entries.find((e) => e.rawName === 'Mogador')?.unverified, true);
  console.log('  Synthetic parser tests PASSED.');
}

console.log('\n=== 2. Real fixture end-to-end integration tests ===');
const masterRaw = loadIfExists(path.join('navy-album', 'master.json'));
const liveShipsRaw = loadIfExists('live-ships.json');
const kcRegRaw = loadIfExists('probe_kcwiki_regular.txt');
const zekaRaw = loadIfExists('zekamashi-drops.html');
const kcEventRaw = loadIfExists('probe_kcwiki_summer2026.txt');
const kcShipDictRaw = loadIfExists('probe_kcwiki_shipdata.txt');
const kcBannerRaw = loadIfExists('probe_kcwiki_banner.txt');

if (masterRaw && liveShipsRaw && kcRegRaw && zekaRaw && kcEventRaw && kcShipDictRaw) {
  const master = JSON.parse(masterRaw);
  const liveShips = JSON.parse(liveShipsRaw);

  // Convert api_mst_ship array into poi's $ships map shape
  const $ships = {};
  for (const s of master.api_mst_ship) $ships[s.api_id] = s;
  const $shipTypes = {};
  for (const t of master.api_mst_stype) $shipTypes[t.api_id] = t;

  // Parse shipDict Lua
  const sdPages = JSON.parse(kcShipDictRaw).query.pages;
  const luaText = Object.values(sdPages)[0].revisions[0]['*'];
  const shipDict = parseKcwikiShipDataLua(luaText);
  console.log(`  Parsed KCWiki Module:舰娘数据 entries: ${shipDict.length}`);
  assert(shipDict.length > 800, 'Expected >800 entries in shipDict');

  // Parse banner
  const bannerWiki = JSON.parse(kcBannerRaw).parse.wikitext['*'];
  const banner = parseKcwikiBanner(bannerWiki);
  console.log('  Banner detected:', banner);
  assert.strictEqual(banner.seasonalEventTitle, '2026年秋刀鱼祭典');

  // Build catalog & ownership
  const catalog = buildShipCatalog($ships, $shipTypes, shipDict);
  const ownership = computeOwnership(catalog, liveShips, { lockedOnly: false });
  console.log(
    `  Catalog: ${ownership.totalCharacters} characters | Owned: ${ownership.ownedCharacters} | Missing: ${ownership.missingCharacters}`
  );
  assert.strictEqual(ownership.totalCharacters, 332);
  assert.strictEqual(ownership.ownedCharacters, 241);
  assert.strictEqual(ownership.missingCharacters, 91);

  // Parse regular drops from both sources
  const kcRegWiki = JSON.parse(kcRegRaw).parse.wikitext['*'];
  const kcReg = parseKcwikiRegularDrops(kcRegWiki);
  const zeka = parseZekamashiLimitedDrops(zekaRaw);
  console.log(`  KCWiki regular entries: ${kcReg.entries.length} (dateRange: ${kcReg.dateRange})`);
  console.log(`  Zekamashi regular entries: ${zeka.entries.length} (festival: ${zeka.festivalTitle})`);
  assert(kcReg.entries.length > 150, 'Expected >150 KCWiki regular drop entries');
  assert(zeka.entries.length > 100, 'Expected >100 Zekamashi drop entries');

  // Merge regular drops
  const merged = mergeRegularDrops(kcReg, zeka, catalog, ownership);
  console.log(`  Merged regular maps: ${merged.maps.length} | Ended filtered: ${merged.endedRecords.length} | Unmatched: ${merged.unmatched.length}`);
  if (merged.unmatched.length > 0) {
    console.error('  UNMATCHED REGULAR SHIPS:', merged.unmatched);
  }
  assert.strictEqual(merged.unmatched.length, 0, 'Every regular drop ship must resolve cleanly!');

  // Verify Poi stats upgraded 7-3 Mogador/Thonburi from unverified -> verifiedByPoi
  const map73 = merged.maps.find((m) => m.mapId === '7-3');
  const mogador = map73?.ships.find((s) => s.jaName === 'Mogador');
  assert(mogador, 'Mogador should be present in 7-3');
  assert.strictEqual(mogador.verifiedByPoi, true, 'Mogador should be verified by KCWiki Poi stats');
  assert.strictEqual(mogador.unverified, false, 'Unverified flag should clear when Poi stats confirms drop');

  // Parse event drops (2026年夏季活动)
  const evWiki = JSON.parse(kcEventRaw).parse.wikitext['*'];
  const evParsed = parseKcwikiEventDrops(evWiki, '2026年夏季活动');
  const evEnriched = enrichEventDrops(evParsed, catalog, ownership);
  console.log(
    `  Event (${evEnriched.eventTitle}): ${evEnriched.maps.length} maps | ${evParsed.entries.length} entries | ${evEnriched.newShipsSummary.length} new ships | Unmatched: ${evEnriched.unmatched.length}`
  );
  if (evEnriched.unmatched.length > 0) {
    console.error('  UNMATCHED EVENT SHIPS:', evEnriched.unmatched);
  }
  assert.strictEqual(evEnriched.unmatched.length, 0, 'Every event drop ship must resolve cleanly!');
  assert.strictEqual(evEnriched.maps.length, 5, '2026年夏季活动 should parse E-1 through E-5');

  // Test recommender on Regular (Limited + 5-6)
  const limitedMaps = merged.maps
    .map((m) => ({
      ...m,
      ships: m.ships.filter((s) => s.primaryTag === 'festival' || s.primaryTag === 'limited' || s.primaryTag === 'eo56'),
    }))
    .filter((m) => m.ships.length > 0);

  const recReg = generateRecommendations(limitedMaps, {
    mode: 'balanced',
    festivalTitle: zeka.festivalTitle,
    maxMaps: 10,
  });
  console.log(
    `\n  === Recommended Regular Limited Farming Route (${recReg.coveredByRouteCount}/${recReg.totalFarmableMissingCount} covered) ===`
  );
  for (const r of recReg.recommended) {
    console.log(
      `    #${r.rank} ${r.mapId.padEnd(4)} [${r.costLabel}] score=${r.score} | +${r.newShips.length} new (${r.newShips
        .map((s) => s.displayName)
        .join(', ')})`
    );
  }
  assert(recReg.recommended.length >= 5, 'Should produce multi-step recommended route');

  // Test recommender on Event (2026年夏季活动)
  const recEv = generateRecommendations(evEnriched.maps, { mode: 'balanced', maxMaps: 5 });
  console.log(
    `\n  === Recommended Event Farming Route (${recEv.coveredByRouteCount}/${recEv.totalFarmableMissingCount} covered) ===`
  );
  for (const r of recEv.recommended) {
    console.log(
      `    #${r.rank} ${r.mapId.padEnd(4)} [${r.costLabel}] score=${r.score} | +${r.newShips.length} new (${r.newShips
        .map((s) => s.displayName)
        .join(', ')})`
    );
  }
  assert(recEv.recommended.length === 5, 'Should recommend across E-1..E-5');

  // Also test built-in fallback matcher WITHOUT shipDict (offline fallback resilience)
  const fallbackCatalog = buildShipCatalog($ships, $shipTypes, null);
  const fallbackMerged = mergeRegularDrops(kcReg, zeka, fallbackCatalog, ownership);
  console.log(`\n  Offline fallback (without Module:舰娘数据) unmatched regular ships: ${fallbackMerged.unmatched.length}`);
  assert.strictEqual(fallbackMerged.unmatched.length, 0, 'Even without shipDict, regular drops must match 100%!');
} else {
  console.log('  Skipped real fixture integration tests (fixtures not found).');
}

console.log('\n=== 3. Syntax & export check for UI + index.js ===');
{
  const Module = require('node:module');
  const origResolve = Module._resolveFilename;
  const mockReact = {
    Component: class Component {
      constructor(props) {
        this.props = props;
        this.state = {};
      }
    },
    createElement: (...args) => ({ $$el: args }),
    Fragment: Symbol('Fragment'),
    useState: (init) => [typeof init === 'function' ? init() : init, () => {}],
    useEffect: () => {},
    useMemo: (fn) => fn(),
    useCallback: (fn) => fn,
    useRef: (v) => ({ current: v }),
  };
  const mocks = {
    react: mockReact,
    'react-redux': { useSelector: () => ({}) },
    'views/utils/selectors': {
      shipsSelector: (s) => s.ships,
      constSelector: (s) => s.const,
    },
    'views/components/etc/avatar': {
      Avatar: ({ mstId, height }) => ({ $$el: ['div', { 'data-avatar': mstId, style: { height } }] }),
    },
    electron: { shell: { openExternal: () => {} } },
  };
  const origLoad = Module._load;
  Module._load = function (request, parent, isMain) {
    if (Object.prototype.hasOwnProperty.call(mocks, request)) return mocks[request];
    return origLoad.apply(this, arguments);
  };
  try {
    const plugin = require('../index.js');
    assert.strictEqual(typeof plugin.reactClass, 'function', 'index.js must export reactClass');
    assert.strictEqual(typeof plugin.pluginDidLoad, 'function', 'index.js must export pluginDidLoad');
    assert.strictEqual(typeof plugin.pluginWillUnload, 'function', 'index.js must export pluginWillUnload');
    const rendered = plugin.reactClass();
    assert(rendered && rendered.$$el && rendered.$$el[0] === 'div', 'ZaimaApp should render cleanly');
    console.log('  index.js & ZaimaApp render smoke test PASSED.');
  } finally {
    Module._load = origLoad;
    Module._resolveFilename = origResolve;
  }
}

console.log('\nALL TESTS PASSED!');
