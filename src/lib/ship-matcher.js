'use strict';

// Japanese shinjitai / variant / traditional <-> simplified Chinese normalization map
// for KanColle ship names when matching across JP/CN/EN Wikis.
const CHAR_NORM_MAP = {
  '霧': '雾', '雲': '云', '風': '风', '鯨': '鲸', '蔵': '藏', '倉': '仓',
  '鵜': '鹈', '進': '进', '島': '岛', '艦': '舰', '號': '号', '巻': '卷',
  '涼': '凉', '浜': '滨', '濱': '滨', '沖': '冲', '桜': '樱', '櫻': '樱',
  '龍': '龙', '鳳': '凤', '鶴': '鹤', '鷹': '鹰', '陽': '阳', '暁': '晓',
  '曉': '晓', '響': '响', '電': '电', '穂': '穗', '峯': '峰', '対': '对',
  '對': '对', '馬': '马', '鳥': '鸟', '飛': '飞', '蒼': '苍', '長': '长',
  '門': '门', '陸': '陆', '奧': '奥', '嵐': '岚', '萩': '萩', '親': '亲',
  '黒': '黑', '黑': '黑', '満': '满', '滿': '满', '関': '关', '關': '关',
  '鈴': '铃', '熊': '熊', '筑': '筑', '愛': '爱', '鳥': '鸟', '綾': '绫',
  '敷': '敷', '磯': '矶', '浦': '浦', '谷': '谷', '野': '野', '埼': '埼',
  '崎': '埼', '﨑': '埼', '㭴': '樫', '樫': '樫', '澤': '泽', '沢': '泽',
  '廣': '广', '広': '广', '東': '东', '國': '国', '後': '后', '択': '择',
  '擇': '择', '隱': '隐', '隠': '隐', '壽': '寿', '寿': '寿', '艦': '舰',
  '輸': '输', '輸': '输', '送': '送', '衛': '卫', '護': '护', '補': '补',
  '給': '给', '練': '练', '習': '习', '戦': '战', '戰': '战', '駆': '驱',
  '驅': '驱', '軽': '轻', '輕': '轻', '重': '重', '裝': '装', '装': '装',
  '潜': '潜', '潛': '潜', '揚': '扬', '艦': '舰', '雙': '双', '双': '双',
  '〇': '0', '０': '0', '１': '1', '２': '2', '３': '3', '４': '4',
  '５': '5', '６': '6', '７': '7', '８': '8', '９': '9',
  '·': '', '・': '', '･': '', '.': '', ' ': '', '　': '', '-': '', '_': '',
};

// Built-in fallback foreign/special ship aliases -> Japanese/English master base name
// (used if KCWiki Module:舰娘数据 hasn't loaded yet; supplements live shipDict)
const BUILTIN_ALIASES = {
  '杰维斯': 'Jervis',
  '雅努斯': 'Janus',
  '标枪': 'Javelin',
  '独立': 'Independence',
  '印第安纳': 'Indiana',
  '光荣': 'Glorious',
  '让巴尔': 'Jean Bart',
  '黎塞留': 'Richelieu',
  '阿尔及利亚': 'Algérie',
  '秃鹫': 'Vautour',
  '莫加多尔': 'Mogador',
  '贝阿恩': 'Béarn',
  '贝亚恩': 'Béarn',
  '维斯比': 'Visby',
  '明尼阿波利斯': 'Minneapolis',
  '北安普顿': 'Northampton',
  '休斯敦': 'Houston',
  '塔斯卡卢萨': 'Tuscaloosa',
  '亚特兰大': 'Atlanta',
  '海伦娜': 'Helena',
  '里诺': 'Reno',
  '菲尼克斯': 'Phoenix',
  '弗莱彻': 'Fletcher',
  '约翰斯顿': 'Johnston',
  '塞缪尔b罗伯茨': 'Samuel B.Roberts',
  '理查德p利里': 'Richard P.Leary',
  '海伍德': 'Heywood L.E.',
  '南达科他': 'South Dakota',
  '马里兰': 'Maryland',
  '华盛顿': 'Washington',
  '科罗拉多': 'Colorado',
  '内华达': 'Nevada',
  '衣阿华': 'Iowa',
  '马萨诸塞': 'Massachusetts',
  '萨拉托加': 'Saratoga',
  '大黄蜂': 'Hornet',
  '突击者': 'Ranger',
  '无畏': 'Intrepid',
  '列克星敦': 'Lexington',
  '胡蜂': 'Wasp',
  '兰利': 'Langley',
  '甘比尔湾': 'Gambier Bay',
  '鲑鱼': 'Salmon',
  '鼓鱼': 'Drum',
  '刺鲅': 'Wahoo',
  '雅罗鱼': 'Dace',
  '巫喙鲈': 'Scamp',
  '利托里奥': 'Littorio',
  '罗马': 'Roma',
  '扎拉': 'Zara',
  '波拉': 'Pola',
  '加富尔伯爵': 'Conte di Cavour',
  '天鹰': 'Aquila',
  '西北风': 'Maestrale',
  '东北风': 'Grecale',
  '西南风': 'Libeccio',
  '东南风': 'Scirocco',
  '加里波第': 'G.Garibaldi',
  'g加里波第': 'G.Garibaldi',
  '朱塞佩加里波第': 'G.Garibaldi',
  '阿布鲁齐': 'L.d.S.D.d. Abruzzi',
  '阿布鲁齐公爵': 'L.d.S.D.d. Abruzzi',
  '厌战': 'Warspite',
  '皇家方舟': 'Ark Royal',
  '胡德': 'Hood',
  '比睿': '比叡',
  'c卡佩里尼': 'C.Cappellini',
  '卡佩里尼': 'C.Cappellini',
  '路易吉托雷利': 'Luigi Torelli',
  '托雷利': 'Luigi Torelli',
  '塔斯特司令官': 'Commandant Teste',
  '吞武里': 'Thonburi',
  '挪威': 'Norge',
  '埃兹沃尔德': 'Eidsvold',
  '德鲁伊特': 'De Ruyter',
  '珀斯': 'Perth',
  '谢菲尔德': 'Sheffield',
  '纳尔逊': 'Nelson',
  '罗德尼': 'Rodney',
  '勇敢': 'Valiant',
  '胜利': 'Victorious',
  '齐柏林伯爵': 'Graf Zeppelin',
  '欧根亲王': 'Prinz Eugen',
  '哥特兰': 'Gotland',
  '格卢瓦尔': 'Gloire',
  '塔什干': 'Ташкент',
  'tashkent': 'Ташкент',
  '基洛夫': 'Киров',
  'kirov': 'Киров',
  '岛根丸': 'しまね丸',
  '马路友': 'まるゆ',
  '丸输': 'まるゆ',
  '野埼': '南海',
  '云鹰': '八幡丸',
  '大鹰': '春日丸',
};

const STYPE_ZH_MAP = {
  1: '海防',
  2: '驱逐',
  3: '轻巡',
  4: '雷巡',
  5: '重巡',
  6: '航巡',
  7: '轻母',
  8: '高战',
  9: '战舰',
  10: '航战',
  11: '正母',
  12: '超战',
  13: '潜艇',
  14: '潜母',
  15: '补给',
  16: '水母',
  17: '扬陆',
  18: '装母',
  19: '工作',
  20: '潜母舰',
  21: '练巡',
  22: '补给',
};

function normalizeKey(str) {
  if (!str) return '';
  // Remove diacritics (Algérie -> Algerie, Béarn -> Bearn) and normalize width
  let s = String(str)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  let out = '';
  for (const ch of s) {
    out += Object.prototype.hasOwnProperty.call(CHAR_NORM_MAP, ch) ? CHAR_NORM_MAP[ch] : ch;
  }
  return out.trim();
}

/**
 * Normalize poi's $ships (object or array) into a map of friendly ships (api_id <= 1500).
 */
function extractFriendlyMasterShips(rawMasterShips) {
  const friendly = new Map();
  if (!rawMasterShips) return friendly;
  const list = Array.isArray(rawMasterShips) ? rawMasterShips : Object.values(rawMasterShips);
  for (const s of list) {
    if (!s || typeof s.api_id !== 'number') continue;
    if (s.api_id <= 1500 && (s.api_sortno || 0) > 0 && 'api_aftershipid' in s) {
      friendly.set(s.api_id, s);
    }
  }
  return friendly;
}

/**
 * Build remodel-chain catalog & multi-language resolver from poi's $ships and KCWiki shipDict.
 */
function buildShipCatalog(rawMasterShips, rawShipTypes, shipDict) {
  const friendly = extractFriendlyMasterShips(rawMasterShips);
  const stypeNames = new Map();
  if (rawShipTypes) {
    const tList = Array.isArray(rawShipTypes) ? rawShipTypes : Object.values(rawShipTypes);
    for (const t of tList) {
      if (t && typeof t.api_id === 'number') {
        stypeNames.set(t.api_id, t.api_name);
      }
    }
  }

  // Build undirected remodel graph + in-degree map
  const adj = new Map();
  const inDeg = new Map();
  for (const sid of friendly.keys()) {
    adj.set(sid, new Set());
    inDeg.set(sid, 0);
  }
  for (const [sid, s] of friendly.entries()) {
    const afterStr = s.api_aftershipid;
    if (afterStr && String(afterStr) !== '0') {
      const aid = Number(afterStr);
      if (friendly.has(aid)) {
        adj.get(sid).add(aid);
        adj.get(aid).add(sid);
        inDeg.set(aid, (inDeg.get(aid) || 0) + 1);
      }
    }
  }

  // Index KCWiki shipDict by mstId and sortNo for Chinese names
  const dictByMstId = new Map();
  const dictBySortNo = new Map();
  if (Array.isArray(shipDict)) {
    for (const row of shipDict) {
      if (row.mstId) dictByMstId.set(row.mstId, row);
      if (row.sortNo) dictBySortNo.set(row.sortNo, row);
    }
  }

  // Find weakly connected components (distinct ship characters)
  const visited = new Set();
  const characters = [];
  const byBaseId = new Map();
  const byMstId = new Map();
  const bySortNo = new Map();
  const byNameKey = new Map();

  const sortedIds = [...friendly.keys()].sort((a, b) => a - b);
  for (const startId of sortedIds) {
    if (visited.has(startId)) continue;
    const comp = [];
    const queue = [startId];
    visited.add(startId);
    while (queue.length > 0) {
      const u = queue.shift();
      comp.push(u);
      for (const v of adj.get(u)) {
        if (!visited.has(v)) {
          visited.add(v);
          queue.push(v);
        }
      }
    }
    comp.sort((a, b) => a - b);

    // Pick base form: prefer in-degree 0, fallback to min api_sortno
    const roots = comp.filter((id) => (inDeg.get(id) || 0) === 0);
    const baseId =
      roots.length === 1
        ? roots[0]
        : (roots.length > 0 ? roots : comp).reduce((best, id) => {
            const sb = friendly.get(best).api_sortno || 999999;
            const sc = friendly.get(id).api_sortno || 999999;
            return sc < sb ? id : best;
          });

    const baseShip = friendly.get(baseId);
    const baseDict = dictByMstId.get(baseId) || dictBySortNo.get(baseShip.api_sortno);
    let zhName = baseDict?.zhName || '';
    if (!zhName) {
      for (const id of comp) {
        const d = dictByMstId.get(id) || dictBySortNo.get(friendly.get(id).api_sortno);
        if (d?.zhName) {
          zhName = d.zhName;
          break;
        }
      }
    }

    const jaName = baseShip.api_name || '';
    const displayName = zhName && zhName !== jaName && !/^[A-Za-z0-9\s.'-]+$/.test(zhName)
      ? /^[A-Za-zÀ-ÿА-я0-9\s.'-]+$/.test(jaName)
        ? `${zhName} (${jaName})`
        : zhName
      : jaName;

    const charObj = {
      baseId,
      baseSortNo: baseShip.api_sortno,
      sortId: baseShip.api_sort_id || baseShip.api_sortno || baseId,
      jaName,
      zhName: zhName || jaName,
      displayName,
      yomi: baseShip.api_yomi || '',
      stype: baseShip.api_stype,
      stypeJa: stypeNames.get(baseShip.api_stype) || String(baseShip.api_stype),
      stypeZh: STYPE_ZH_MAP[baseShip.api_stype] || stypeNames.get(baseShip.api_stype) || '其他',
      allMstIds: comp,
      allSortNos: comp.map((id) => friendly.get(id).api_sortno).filter(Boolean),
      allFormNames: comp.map((id) => friendly.get(id).api_name),
    };

    characters.push(charObj);
    byBaseId.set(baseId, charObj);

    for (const id of comp) {
      const fs = friendly.get(id);
      byMstId.set(id, charObj);
      if (fs.api_sortno) bySortNo.set(fs.api_sortno, charObj);

      const nkJa = normalizeKey(fs.api_name);
      if (nkJa && !byNameKey.has(nkJa)) byNameKey.set(nkJa, charObj);

      const d = dictByMstId.get(id) || dictBySortNo.get(fs.api_sortno);
      if (d?.zhName) {
        const nkZh = normalizeKey(d.zhName);
        if (nkZh && !byNameKey.has(nkZh)) byNameKey.set(nkZh, charObj);
      }
      if (d?.jaName) {
        const nkDictJa = normalizeKey(d.jaName);
        if (nkDictJa && !byNameKey.has(nkDictJa)) byNameKey.set(nkDictJa, charObj);
      }
    }
  }

  // Register any extra entries from shipDict (e.g. 图鉴补充 or alt forms)
  if (Array.isArray(shipDict)) {
    for (const row of shipDict) {
      const target = (row.mstId && byMstId.get(row.mstId)) || (row.sortNo && bySortNo.get(row.sortNo));
      if (!target) continue;
      const names = [row.zhName, row.jaName, ...(row.altNames || [])];
      for (const nm of names) {
        const k = normalizeKey(nm);
        if (k && !byNameKey.has(k)) byNameKey.set(k, target);
      }
    }
  }

  // Register built-in fallback aliases
  for (const [alias, canonical] of Object.entries(BUILTIN_ALIASES)) {
    const target = byNameKey.get(normalizeKey(canonical));
    if (target) {
      const ak = normalizeKey(alias);
      if (ak && !byNameKey.has(ak)) byNameKey.set(ak, target);
    }
  }

  function resolve(rawName, sortNo) {
    if (sortNo && bySortNo.has(Number(sortNo))) {
      return bySortNo.get(Number(sortNo));
    }
    if (!rawName) return null;

    const cleaned = String(rawName)
      .replace(/[（(][^）)]*[）)]/g, '')
      .trim();

    const k1 = normalizeKey(rawName);
    if (byNameKey.has(k1)) return byNameKey.get(k1);

    const k2 = normalizeKey(cleaned);
    if (k2 && byNameKey.has(k2)) return byNameKey.get(k2);

    // Strip common remodel suffixes if someone linked directly to a Kai form
    const stripped = cleaned.replace(/(改二[甲乙丙丁戊特護护補补]?|改三[護护]?|改|zwei|drei|due|nuovo|andra|mk\.?ii|mod\.?2|flight\s*ii|amélioration)$/i, '').trim();
    const k3 = normalizeKey(stripped);
    if (k3 && byNameKey.has(k3)) return byNameKey.get(k3);

    return null;
  }

  return {
    characters,
    byBaseId,
    byMstId,
    bySortNo,
    byNameKey,
    resolve,
  };
}

/**
 * Compute ownership across all characters from poi's live ships object.
 */
function computeOwnership(catalog, liveShips, options = {}) {
  const { lockedOnly = false } = options;
  const shipList = liveShips ? (Array.isArray(liveShips) ? liveShips : Object.values(liveShips)) : [];

  const instancesByBase = new Map();
  let totalPortShips = 0;
  let lockedPortShips = 0;

  for (const s of shipList) {
    if (!s || typeof s.api_ship_id !== 'number') continue;
    totalPortShips += 1;
    const isLocked = s.api_locked === 1;
    if (isLocked) lockedPortShips += 1;
    if (lockedOnly && !isLocked) continue;

    const charObj = catalog.byMstId.get(s.api_ship_id);
    if (!charObj) continue;
    if (!instancesByBase.has(charObj.baseId)) {
      instancesByBase.set(charObj.baseId, []);
    }
    instancesByBase.get(charObj.baseId).push(s);
  }

  const byBaseId = new Map();
  let ownedCharacters = 0;
  let missingCharacters = 0;

  for (const c of catalog.characters) {
    const insts = instancesByBase.get(c.baseId) || [];
    const owned = insts.length > 0;
    if (owned) ownedCharacters += 1;
    else missingCharacters += 1;

    let maxLv = 0;
    let lockedCount = 0;
    for (const inst of insts) {
      if ((inst.api_lv || 0) > maxLv) maxLv = inst.api_lv;
      if (inst.api_locked === 1) lockedCount += 1;
    }

    byBaseId.set(c.baseId, {
      owned,
      count: insts.length,
      lockedCount,
      maxLv,
      onlyUnlocked: owned && lockedCount === 0,
    });
  }

  return {
    totalCharacters: catalog.characters.length,
    ownedCharacters,
    missingCharacters,
    totalPortShips,
    lockedPortShips,
    byBaseId,
  };
}

/**
 * Merge KCWiki regular drops + Zekamashi limited-time regular drops into unified per-map records.
 */
function mergeRegularDrops(kcwikiRegular, zekamashi, catalog, ownership) {
  const mapBuckets = new Map();
  const endedRecords = [];
  const unmatched = [];

  function ensureMap(mapId) {
    if (!mapBuckets.has(mapId)) {
      mapBuckets.set(mapId, {
        mapId,
        scope: 'regular',
        shipsByKey: new Map(),
      });
    }
    return mapBuckets.get(mapId);
  }

  function addEntry(mapId, charObj, rawName, info) {
    const bucket = ensureMap(mapId);
    const key = charObj ? `id:${charObj.baseId}` : `raw:${normalizeKey(rawName)}`;
    const own = charObj ? ownership.byBaseId.get(charObj.baseId) : null;

    if (!bucket.shipsByKey.has(key)) {
      bucket.shipsByKey.set(key, {
        key,
        baseId: charObj ? charObj.baseId : null,
        baseSortNo: charObj ? charObj.baseSortNo : info.sortNo || null,
        displayName: charObj ? charObj.displayName : rawName,
        jaName: charObj ? charObj.jaName : rawName,
        zhName: charObj ? charObj.zhName : rawName,
        stype: charObj ? charObj.stype : 0,
        stypeZh: charObj ? charObj.stypeZh : '未知',
        owned: own ? own.owned : false,
        ownedCount: own ? own.count : 0,
        maxLv: own ? own.maxLv : 0,
        onlyUnlocked: own ? own.onlyUnlocked : false,
        nodes: new Set(),
        isBoss: false,
        tags: new Set(), // 'festival', 'limited', 'eo56', 'permanent'
        verifiedByPoi: false,
        unverified: false,
        isNewShip: false,
        sources: new Set(),
      });
    }

    const rec = bucket.shipsByKey.get(key);
    if (info.nodes) {
      info.nodes.split('/').forEach((n) => {
        const t = n.trim();
        if (t) rec.nodes.add(t);
      });
    }
    if (info.isBoss) rec.isBoss = true;
    if (info.tag) rec.tags.add(info.tag);
    if (info.verifiedByPoi) rec.verifiedByPoi = true;
    if (info.unverified) rec.unverified = true;
    if (info.source) rec.sources.add(info.source);
  }

  // 1) Process KCWiki Poi-stat-backed regular rare drops first
  const kcSeenPairs = new Set();
  for (const e of kcwikiRegular?.entries || []) {
    const charObj = catalog.resolve(e.rawName, e.sortNo);
    if (!charObj) unmatched.push({ source: 'kcwiki', mapId: e.mapId, rawName: e.rawName, sortNo: e.sortNo });
    const pairKey = `${e.mapId}|${charObj ? charObj.baseId : normalizeKey(e.rawName)}`;
    kcSeenPairs.add(pairKey);

    addEntry(e.mapId, charObj, e.rawName, {
      nodes: e.nodes,
      isBoss: e.isBoss,
      sortNo: e.sortNo,
      tag: e.mapId === '5-6' ? 'eo56' : 'permanent',
      verifiedByPoi: true,
      source: 'kcwiki',
    });
  }

  // 2) Process Zekamashi limited-time drops (festival, ongoing limited, 5-6)
  for (const e of zekamashi?.entries || []) {
    const charObj = catalog.resolve(e.rawName, null);
    if (!charObj) unmatched.push({ source: 'zekamashi', mapId: e.mapId, rawName: e.rawName });
    const pairKey = `${e.mapId}|${charObj ? charObj.baseId : normalizeKey(e.rawName)}`;

    if (e.ended) {
      // If Zekamashi struck it out AND KCWiki's recent Poi stats don't confirm it, treat as ended!
      if (!kcSeenPairs.has(pairKey)) {
        endedRecords.push({
          mapId: e.mapId,
          displayName: charObj ? charObj.displayName : e.rawName,
          owned: charObj ? Boolean(ownership.byBaseId.get(charObj.baseId)?.owned) : false,
        });
        continue;
      }
    }

    addEntry(e.mapId, charObj, e.rawName, {
      nodes: e.nodes,
      isBoss: e.isBoss,
      tag: e.category, // 'festival' | 'limited' | 'eo56'
      verifiedByPoi: false,
      unverified: Boolean(e.unverified),
      source: 'zekamashi',
    });
  }

  // Finalize maps & resolve primary tag + POI confirmation upgrade
  const maps = [];
  for (const bucket of mapBuckets.values()) {
    const ships = [];
    for (const rec of bucket.shipsByKey.values()) {
      // Determine primary drop category
      let primaryTag = 'permanent';
      if (rec.tags.has('festival')) primaryTag = 'festival';
      else if (rec.tags.has('limited')) primaryTag = 'limited';
      else if (rec.tags.has('eo56')) primaryTag = 'eo56';

      // If KCWiki Poi statistics verified it, clear unverified flag!
      const effectiveUnverified = rec.unverified && !rec.verifiedByPoi;

      ships.push({
        key: rec.key,
        baseId: rec.baseId,
        baseSortNo: rec.baseSortNo,
        displayName: rec.displayName,
        jaName: rec.jaName,
        zhName: rec.zhName,
        stype: rec.stype,
        stypeZh: rec.stypeZh,
        owned: rec.owned,
        ownedCount: rec.ownedCount,
        maxLv: rec.maxLv,
        onlyUnlocked: rec.onlyUnlocked,
        nodes: [...rec.nodes].join('/'),
        isBoss: rec.isBoss,
        primaryTag,
        tags: [...rec.tags],
        verifiedByPoi: rec.verifiedByPoi,
        unverified: effectiveUnverified,
        isNewShip: false,
        sources: [...rec.sources],
      });
    }

    // Sort ships inside map: missing first, then urgency (festival > limited > eo56 > permanent), then sortNo
    const tagRank = { festival: 0, limited: 1, eo56: 2, permanent: 3 };
    ships.sort(
      (a, b) =>
        Number(a.owned) - Number(b.owned) ||
        (tagRank[a.primaryTag] ?? 9) - (tagRank[b.primaryTag] ?? 9) ||
        (a.baseSortNo || 9999) - (b.baseSortNo || 9999)
    );

    maps.push({
      mapId: bucket.mapId,
      scope: 'regular',
      ships,
    });
  }

  // Natural map order: 1-1 .. 1-6, 2-1 .. 2-5, ..., 7-5
  maps.sort((a, b) => {
    const [aw, am] = a.mapId.split('-').map(Number);
    const [bw, bm] = b.mapId.split('-').map(Number);
    return aw - bw || am - bm;
  });

  return { maps, endedRecords, unmatched };
}

/**
 * Enrich parsed KCWiki Event drops with ship catalog & live ownership state.
 */
function enrichEventDrops(eventDrops, catalog, ownership) {
  const mapBuckets = new Map();
  const unmatched = [];

  for (const e of eventDrops?.entries || []) {
    const charObj = catalog.resolve(e.rawName, e.sortNo);
    if (!charObj) unmatched.push({ source: 'kcwiki-event', mapId: e.mapId, rawName: e.rawName });

    if (!mapBuckets.has(e.mapId)) {
      mapBuckets.set(e.mapId, {
        mapId: e.mapId,
        phase: e.phase || '活动',
        scope: 'event',
        shipsByKey: new Map(),
      });
    }
    const bucket = mapBuckets.get(e.mapId);
    const key = charObj ? `id:${charObj.baseId}` : `raw:${normalizeKey(e.rawName)}`;
    const own = charObj ? ownership.byBaseId.get(charObj.baseId) : null;

    if (!bucket.shipsByKey.has(key)) {
      bucket.shipsByKey.set(key, {
        key,
        baseId: charObj ? charObj.baseId : null,
        baseSortNo: charObj ? charObj.baseSortNo : e.sortNo || null,
        displayName: charObj ? charObj.displayName : e.rawName,
        jaName: charObj ? charObj.jaName : e.rawName,
        zhName: charObj ? charObj.zhName : e.rawName,
        stype: charObj ? charObj.stype : 0,
        stypeZh: charObj ? charObj.stypeZh : '未知',
        owned: own ? own.owned : false,
        ownedCount: own ? own.count : 0,
        maxLv: own ? own.maxLv : 0,
        onlyUnlocked: own ? own.onlyUnlocked : false,
        nodes: new Set(),
        dropStatIds: new Set(),
        isBoss: false,
        isNewShip: false,
        primaryTag: 'event',
        tags: new Set(['event']),
        verifiedByPoi: true,
        unverified: false,
        sources: new Set(['kcwiki-event']),
      });
    }

    const rec = bucket.shipsByKey.get(key);
    if (e.nodes) rec.nodes.add(e.nodes);
    if (e.dropStatId) rec.dropStatIds.add(e.dropStatId);
    if (e.isBoss) rec.isBoss = true;
    if (e.isNewShip) {
      rec.isNewShip = true;
      rec.primaryTag = 'event-new';
      rec.tags.add('event-new');
    }
  }

  const maps = [];
  for (const bucket of mapBuckets.values()) {
    const ships = [...bucket.shipsByKey.values()].map((rec) => ({
      ...rec,
      nodes: [...rec.nodes].join(' / '),
      dropStatIds: [...rec.dropStatIds],
      tags: [...rec.tags],
      sources: [...rec.sources],
    }));

    ships.sort(
      (a, b) =>
        Number(a.owned) - Number(b.owned) ||
        Number(b.isNewShip) - Number(a.isNewShip) ||
        (a.baseSortNo || 9999) - (b.baseSortNo || 9999)
    );

    maps.push({
      mapId: bucket.mapId,
      phase: bucket.phase,
      scope: 'event',
      ships,
    });
  }

  maps.sort((a, b) => {
    const na = Number((a.mapId.match(/\d+/) || [99])[0]);
    const nb = Number((b.mapId.match(/\d+/) || [99])[0]);
    return na - nb;
  });

  // Also enrich newShips summary table (distinguishing reward vs drop)
  const newShipsSummary = (eventDrops?.newShips || []).map((ns) => {
    const charObj = catalog.resolve(ns.rawName, ns.sortNo);
    const own = charObj ? ownership.byBaseId.get(charObj.baseId) : null;
    return {
      ...ns,
      baseId: charObj ? charObj.baseId : null,
      displayName: charObj ? charObj.displayName : ns.rawName,
      stypeZh: charObj ? charObj.stypeZh : '',
      owned: own ? own.owned : false,
      maxLv: own ? own.maxLv : 0,
    };
  });

  return {
    eventTitle: eventDrops?.eventTitle || '',
    newShipsSummary,
    maps,
    unmatched,
  };
}

module.exports = {
  STYPE_ZH_MAP,
  normalizeKey,
  buildShipCatalog,
  computeOwnership,
  mergeRegularDrops,
  enrichEventDrops,
};
