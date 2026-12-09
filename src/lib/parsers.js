'use strict';

/**
 * Clean wikilink / HTML markup into plain text.
 */
function stripHtml(str) {
  return String(str || '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Parse KCWiki Module:舰娘数据 (Lua) into a compact lookup dictionary.
 * Returns array of { mstId, sortNo, jaName, zhName, kana }.
 */
function parseKcwikiShipDataLua(luaText) {
  if (!luaText || typeof luaText !== 'string') return [];
  const results = [];

  // Split shipDataTb entries: each starts with `\t["..."] = {`
  const mainEnd = luaText.indexOf('d["图鉴补充"]');
  const mainPart = mainEnd >= 0 ? luaText.slice(0, mainEnd) : luaText;
  const blocks = mainPart.split(/\n\t\["[^"]+"\]\s*=\s*\{/);

  for (let i = 1; i < blocks.length; i++) {
    const b = blocks[i];
    const idM = b.match(/\["ID"\]\s*=\s*(\d+)/);
    const noM = b.match(/\["图鉴号"\]\s*=\s*(\d+)/);
    const jaM = b.match(/\["日文名"\]\s*=\s*"([^"]*)"/);
    const zhM = b.match(/\["中文名"\]\s*=\s*"([^"]*)"/);
    const kanaM = b.match(/\["假名"\]\s*=\s*"([^"]*)"/);
    const albumNameM = b.match(/\["图鉴名"\]\s*=\s*"([^"]*)"/);
    const albumLinkM = b.match(/\["图鉴链接"\]\s*=\s*"([^"]*)"/);
    if (idM || noM) {
      const altNames = [];
      if (albumNameM && albumNameM[1].trim()) altNames.push(albumNameM[1].trim());
      if (albumLinkM && albumLinkM[1].trim()) altNames.push(albumLinkM[1].trim());
      results.push({
        mstId: idM ? Number(idM[1]) : null,
        sortNo: noM ? Number(noM[1]) : null,
        jaName: jaM ? jaM[1].trim() : '',
        zhName: zhM ? zhM[1].trim() : (albumNameM ? albumNameM[1].trim() : ''),
        kana: kanaM ? kanaM[1].trim() : '',
        altNames,
      });
    }
  }

  // Also parse supplemental table d["图鉴补充"]
  if (mainEnd >= 0) {
    const supPart = luaText.slice(mainEnd);
    const supBlocks = supPart.split(/\["(\d+)"\]\s*=\s*\{/);
    for (let i = 1; i < supBlocks.length; i += 2) {
      const b = supBlocks[i + 1] || '';
      const noM = b.match(/\["图鉴号"\]\s*=\s*(\d+)/);
      const jaM = b.match(/\["日文名"\]\s*=\s*"([^"]*)"/);
      const zhM = b.match(/\["中文名"\]\s*=\s*"([^"]*)"/);
      const sortNo = noM ? Number(noM[1]) : Number(supBlocks[i]);
      if (sortNo) {
        results.push({
          mstId: null,
          sortNo,
          jaName: jaM ? jaM[1].trim() : '',
          zhName: zhM ? zhM[1].trim() : '',
          kana: '',
        });
      }
    }
  }

  return results;
}

/**
 * Parse KCWiki Template:首页Banner to detect ongoing major event or seasonal mini-event.
 */
function parseKcwikiBanner(wikitext) {
  const info = {
    activeEventTitle: null,
    seasonalEventTitle: null,
    seasonalEventPage: null,
  };
  if (!wikitext) return info;

  // Strip HTML comments
  const clean = wikitext.replace(/<!--[\s\S]*?-->/g, '');

  // Look for major event page links like 2026年冬季活动, 2027年春季活动, 2026年早春活动
  const majorMatch = clean.match(/(20\d{2}年(?:早春|初夏|晩秋|晚秋|春|夏|秋|冬)季?活动)/);
  if (majorMatch) {
    info.activeEventTitle = majorMatch[1];
  }

  // Look for seasonal mini-event like 季节性/2026年秋刀鱼祭典
  const seasonalMatch = clean.match(/季节性\/([^|\s\]}"']+)/);
  if (seasonalMatch) {
    info.seasonalEventPage = `季节性/${seasonalMatch[1]}`;
    info.seasonalEventTitle = seasonalMatch[1];
  }

  return info;
}

/**
 * Parse KCWiki Template:常规图稀有掉落 wikitext.
 * Format:
 *   数据区间：26/11/25~26/11/29
 *   [[1-4|海域1-4 L]] [[File:Boss点图标.png|12px|link=1-4]]
 *   [[File:KanMusu613HDBanner.png|80px|link=独立]] [[独立]](仅L)
 */
function parseKcwikiRegularDrops(wikitext) {
  const result = {
    source: 'kcwiki',
    dateRange: '',
    entries: [],
  };
  if (!wikitext) return result;

  const dateM = wikitext.match(/数据区间[：:]\s*([^\n<]+)/);
  if (dateM) {
    result.dateRange = dateM[1].trim();
  }

  const lines = wikitext.split(/\r?\n/);
  let currentMap = null;
  let currentNodes = '';
  let currentIsBoss = false;
  let currentBossNodes = new Set();

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    // Detect map header line, e.g.:
    // [[1-4|海域1-4 L]] [[File:Boss点图标.png|12px|link=1-4]]<br/>
    // [[3-5|海域3-5 H]] [[File:战斗点图标.png|12px|link=3-5]]/[[3-5|K]] [[File:Boss点图标.png|12px|link=3-5]]<br/>
    const mapHeaderM = line.match(/\[\[(\d+-\d+)\|海域\1\s+([^\]]+)\]\]/);
    if (mapHeaderM) {
      currentMap = mapHeaderM[1];
      currentBossNodes = new Set();

      // Extract all node tokens and whether each segment is marked Boss
      const segments = line.split('/');
      const nodeParts = [];
      let anyBoss = false;
      for (const seg of segments) {
        const isSegBoss = seg.includes('Boss点图标');
        if (isSegBoss) anyBoss = true;
        const m1 = seg.match(/\[\[\d+-\d+\|(?:海域\d+-\d+\s+)?([^\]]+)\]\]/);
        if (m1) {
          const n = m1[1].trim();
          nodeParts.push(n);
          if (isSegBoss) {
            n.split('/').forEach((x) => currentBossNodes.add(x.trim()));
          }
        }
      }
      currentNodes = nodeParts.length > 0 ? nodeParts.join('/') : mapHeaderM[2].trim();
      currentIsBoss = anyBoss;
      continue;
    }

    if (!currentMap) continue;

    // Detect ship drop line:
    // [[File:KanMusu613HDBanner.png|80px|link=独立]] [[独立]](仅K)<br/>
    const shipM = line.match(
      /\[\[File:KanMusu(\d+)(?:HD)?Banner\.png[^\]]*\]\]\s*\[\[([^\]|]+)(?:\|[^\]]+)?\]\](?:\s*[（(]([^）)]+)[）)])?/i
    );
    if (shipM) {
      const sortNo = Number(shipM[1]);
      const rawName = shipM[2].trim();
      const noteText = shipM[3] ? shipM[3].trim() : '';

      let effectiveNodes = currentNodes;
      let isBoss = currentIsBoss;

      // Handle "(仅K)" or "(仅B/D/J)" node restriction
      const onlyM = noteText.match(/仅([A-Z0-9/、,，\s]+)/i);
      if (onlyM) {
        effectiveNodes = onlyM[1].replace(/[、,，\s]+/g, '/').replace(/^\/|\/$/g, '');
        if (currentBossNodes.size > 0) {
          const shipNodes = effectiveNodes.split('/');
          isBoss = shipNodes.some((n) => currentBossNodes.has(n));
        }
      }

      // Normalize sub-map labels for multi-boss maps (7-2, 7-3, 7-5, 5-6)
      let displayMapId = currentMap;
      if (currentMap === '7-3') {
        if (effectiveNodes === 'E') displayMapId = '7-3-1';
        else if (effectiveNodes === 'P') displayMapId = '7-3-2';
      } else if (currentMap === '7-2') {
        if (effectiveNodes === 'G') displayMapId = '7-2-1';
        else if (effectiveNodes === 'M') displayMapId = '7-2-2';
      }

      result.entries.push({
        mapId: currentMap,
        subMapId: displayMapId,
        nodes: effectiveNodes,
        isBoss,
        sortNo,
        rawName,
        nodeNote: noteText,
        source: 'kcwiki',
      });
    }
  }

  return result;
}

/**
 * Parse Zekamashi regularmaps-limited-drops HTML.
 * Extracts:
 *  1) Current seasonal/mini-event table (first H2 before 継続中の期間限定ドロップ)
 *  2) 継続中の期間限定ドロップ (preserving <del> ended status and ※未照合 note)
 *  3) 5-6の主なドロップ
 */
function parseZekamashiLimitedDrops(htmlText) {
  const result = {
    source: 'zekamashi',
    festivalTitle: '',
    festivalNote: '',
    updatedNote: '',
    entries: [],
  };
  if (!htmlText) return result;

  // Locate H2 headings
  const h2Regex = /<h2[^>]*>([\s\S]*?)<\/h2>/gi;
  const headings = [];
  let hm;
  while ((hm = h2Regex.exec(htmlText)) !== null) {
    headings.push({
      title: stripHtml(hm[1]),
      start: hm.index,
      end: h2Regex.lastIndex,
    });
  }

  function getSectionBetween(idx) {
    const start = headings[idx].end;
    const end = idx + 1 < headings.length ? headings[idx + 1].start : htmlText.length;
    return htmlText.slice(start, end);
  }

  function parseDropTable(tableHtml, category) {
    const rows = [];
    const trRegex = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
    let trm;
    while ((trm = trRegex.exec(tableHtml)) !== null) {
      const trHtml = trm[1];
      const cellMatches = [...trHtml.matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/gi)];
      if (cellMatches.length < 2) continue;

      const rawMapCol = stripHtml(cellMatches[0][1]);
      if (!rawMapCol || /^(海域|ボスマス)/.test(rawMapCol)) continue;

      // Extract base mapId & optional node from e.g. "1-4-L（ボス）", "7-3-2", "5-6-3-Z"
      const mapM = rawMapCol.match(/^(\d+-\d+)(?:-([123]))?(?:-([A-Z]\d?))?/i);
      if (!mapM) continue;

      const mapId = mapM[1];
      const subPhase = mapM[2] || '';
      const subMapId = subPhase ? `${mapId}-${subPhase}` : mapId;
      const colNode = mapM[3] || '';
      const isBossCol = rawMapCol.includes('ボス') || !colNode;

      const cellHtml = cellMatches[1][1];
      const noteM = cellHtml.match(/<div[^>]*class="[^"]*kancolle-drop-note[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
      const note = noteM ? stripHtml(noteM[1]) : '';
      const unverified = note.includes('未照合');

      const namesM = cellHtml.match(/<div[^>]*class="[^"]*kancolle-drop-names[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
      let namesHtml = namesM ? namesM[1] : cellHtml;

      // IMPORTANT: Replace <del>...</del> and <s>...</s> BEFORE splitting on '/'
      // so closing tags like </del> never get split!
      const delTokens = [];
      namesHtml = namesHtml.replace(/<(del|s)\b[^>]*>([\s\S]*?)<\/\1>/gi, (_, _tag, inner) => {
        const token = `__DEL_${delTokens.length}__`;
        delTokens.push(stripHtml(inner));
        return token;
      });

      const plainNames = stripHtml(namesHtml);
      const parts = plainNames.split(/\s*\/\s*/);

      for (let part of parts) {
        part = part.trim();
        if (!part) continue;

        let ended = false;
        const delM = part.match(/^__DEL_(\d+)__$/);
        if (delM) {
          ended = true;
          part = delTokens[Number(delM[1])] || '';
        } else if (part.includes('__DEL_')) {
          ended = true;
          part = part.replace(/__DEL_(\d+)__/g, (_, idx) => delTokens[Number(idx)] || '');
        }

        // Handle inline "?" uncertain suffix
        let uncertain = false;
        if (part.endsWith('?') || part.endsWith('？')) {
          uncertain = true;
          part = part.slice(0, -1).trim();
        }

        // Extract optional per-ship node list like "狭霧(C, D, F)"
        let shipNodes = colNode;
        let isBoss = isBossCol;
        const nodeParenM = part.match(/\s*[（(]([A-Z0-9,\s/]+)[）)]$/i);
        if (nodeParenM) {
          shipNodes = nodeParenM[1].replace(/[,\s]+/g, '/').replace(/^\/|\/$/g, '');
          part = part.slice(0, nodeParenM.index).trim();
          isBoss = false;
        }

        // Skip stray annotations
        part = part.replace(/（継続）|\(継続\)/g, '').trim();
        if (!part) continue;

        rows.push({
          mapId,
          subMapId,
          nodes: shipNodes,
          isBoss,
          rawName: part,
          category,
          ended,
          unverified: unverified || uncertain,
          note,
          source: 'zekamashi',
        });
      }
    }
    return rows;
  }

  const contIdx = headings.findIndex((h) => h.title.includes('継続中の期間限定ドロップ'));
  const m56Idx = headings.findIndex((h) => h.title.includes('5-6'));

  // 1) Current seasonal / mini-event section (first H2 before 継続中の期間限定ドロップ)
  if (contIdx > 0) {
    const festIdx = 0;
    result.festivalTitle = headings[festIdx].title;
    const secHtml = getSectionBetween(festIdx);
    const firstTableM = secHtml.match(/<table[^>]*>[\s\S]*?<\/table>/i);
    if (firstTableM) {
      result.entries.push(...parseDropTable(firstTableM[0], 'festival'));
      const afterTable = secHtml.slice(firstTableM.index + firstTableM[0].length, firstTableM.index + firstTableM[0].length + 400);
      const noteM = afterTable.match(/※[^\n<]+/);
      if (noteM) result.festivalNote = stripHtml(noteM[0]);
    }
  }

  // 2) Ongoing limited drops section
  if (contIdx >= 0) {
    const secHtml = getSectionBetween(contIdx);
    const tableM = secHtml.match(/<table[^>]*>[\s\S]*?<\/table>/i);
    if (tableM) {
      result.entries.push(...parseDropTable(tableM[0], 'limited'));
      const afterTable = secHtml.slice(tableM.index + tableM[0].length, tableM.index + tableM[0].length + 600);
      const updM = afterTable.match(/※[^。]+確認[^。]*/);
      if (updM) result.updatedNote = stripHtml(updM[0]);
    }
  }

  // 3) 5-6 EO drops section
  if (m56Idx >= 0) {
    const secHtml = getSectionBetween(m56Idx);
    const tableM = secHtml.match(/<table[^>]*>[\s\S]*?<\/table>/i);
    if (tableM) {
      result.entries.push(...parseDropTable(tableM[0], 'eo56'));
    }
  }

  return result;
}

/**
 * Parse KCWiki Event page wikitext (e.g. "2026年夏季活动").
 * Reads ===新舰娘获取===, ===前段稀有掉落===, ===后段稀有掉落=== (or generic 掉落 tables).
 */
function parseKcwikiEventDrops(wikitext, eventTitle) {
  const result = {
    eventTitle: eventTitle || '',
    newShips: [],
    entries: [],
  };
  if (!wikitext) return result;

  // 1) Parse ===新舰娘获取=== table to identify new event ships (and sortNo!)
  const newShipSortByName = new Map();
  const newShipSecM = wikitext.match(/===\s*新舰娘获取\s*===([\s\S]*?)(?:\n===|\n==|$)/);
  if (newShipSecM) {
    const tableStr = newShipSecM[1];
    const rowParts = tableStr.split(/\n\|-/);
    let lastNewShip = null;
    for (const row of rowParts) {
      const bannerM = row.match(/KanMusu(\d+)(?:HD)?Banner\.png/i);
      const mapM = row.match(/\[\[[^\]|]+\|(E-?\d+)\]\]/i);
      const obtainM = row.match(/\|\s*(打捞|奖励|过关奖励|通关奖励)/);

      if (bannerM) {
        const sortNo = Number(bannerM[1]);
        // Find Chinese ship name link (the first [[...]] after File:...)
        const afterFile = row.slice(row.indexOf(']]') + 2);
        const nameM = afterFile.match(/\[\[([^\]|#:]+)(?:\|[^\]]+)?\]\]/);
        const name = nameM ? nameM[1].trim() : '';
        const obtainType = obtainM ? obtainM[1] : '打捞';
        const maps = mapM ? [mapM[1].toUpperCase().replace(/^E(\d)/, 'E-$1')] : [];
        lastNewShip = { sortNo, rawName: name, obtainType, maps };
        result.newShips.push(lastNewShip);
        if (name) newShipSortByName.set(name, sortNo);
      } else if (lastNewShip && mapM) {
        const mId = mapM[1].toUpperCase().replace(/^E(\d)/, 'E-$1');
        if (!lastNewShip.maps.includes(mId)) lastNewShip.maps.push(mId);
      }
    }
  }

  // 2) Parse drop tables under 前段稀有掉落 / 后段稀有掉落 / 稀有掉落
  const dropSectionRegex = /===\s*([^=\n]*掉落[^=\n]*)\s*===([\s\S]*?)(?=\n===|\n==[^=]|$)/g;
  let secM;
  while ((secM = dropSectionRegex.exec(wikitext)) !== null) {
    const secTitle = secM[1].trim();
    const secBody = secM[2];
    const phase = secTitle.includes('后段') ? '后段' : secTitle.includes('前段') ? '前段' : '活动';

    // Find all wikitables in this section
    const tableRegex = /\{\|[\s\S]*?\|\}/g;
    let tblM;
    while ((tblM = tableRegex.exec(secBody)) !== null) {
      const rows = tblM[0].split(/\n\|-/);
      let currentMap = '';

      for (const rawRow of rows) {
        const row = rawRow.trim();
        if (!row) continue;

        // Check for map header in a `!` line: e.g. ! rowspan="4" |[[File:...]]<br/>'''[[2026年夏季活动/E-1|E-1]]'''
        const mapHeaderM = row.match(/\[\[[^\]|]+\|(E-?\d+)\]\]/i) || row.match(/'''\s*(E-?\d+)\s*'''/i);
        if (mapHeaderM && (row.startsWith('!') || row.includes('MapHD') || row.includes('rowspan'))) {
          currentMap = mapHeaderM[1].toUpperCase().replace(/^E(\d)/, 'E-$1');
        }
        if (!currentMap) continue;

        // Ignore divider rows (colspan="10" etc.) or table header rows
        if (/colspan="\d+"\s+style="border-bottom/i.test(row)) continue;
        if (row.includes("'''海图'''") || row.includes("'''点位'''")) continue;

        // Extract node info from {{drop|621/4/X-S|{{Red|X<br/>(P3 Boss)}}}} or plain first cell
        let nodeLabel = '';
        let dropStatId = '';
        let isBoss = false;

        const dropTplM = row.match(/\{\{\s*drop\s*\|\s*([^|}]*)\|\s*([\s\S]*?)\}\}(?:\}\})?/i);
        let contentAfterNode = row;

        if (dropTplM) {
          dropStatId = dropTplM[1].trim();
          let rawNodeText = dropTplM[2];
          // Handle nested {{Red|...}} inside {{drop|...}}
          rawNodeText = rawNodeText.replace(/\{\{\s*(?:Red|Blue|Green|Color)\s*\|\s*([\s\S]*?)(?:\}\}|$)/gi, '$1');
          nodeLabel = stripHtml(rawNodeText.replace(/\}\}/g, '')).trim();
          isBoss = /boss/i.test(nodeLabel) || row.includes('{{Red|' + nodeLabel.split(' ')[0]);
          contentAfterNode = row.slice(dropTplM.index + dropTplM[0].length);
        } else {
          // Fallback: first `|` line after any `!` map header line
          const lines = row.split(/\r?\n/).filter((l) => l.trim().startsWith('|') && !l.trim().startsWith('|}'));
          if (lines.length === 0) continue;
          const firstCell = stripHtml(lines[0].replace(/^\|/, ''));
          if (!/^[A-Z]\d?(?:\s|\(|$)/i.test(firstCell)) continue;
          nodeLabel = firstCell;
          isBoss = /boss/i.test(nodeLabel);
          contentAfterNode = lines.slice(1).join('\n');
        }

        // Remove map header lines if still present
        const shipCellLines = contentAfterNode
          .split(/\r?\n/)
          .filter((l) => !l.trim().startsWith('!') && !l.includes('MapHD'))
          .join('\n');

        // Extract all ship wikilinks: [[舰名]] or [[舰名|{{Red|舰名}}]] or [[舰名|显示名]]
        const linkRegex = /\[\[([^\]|#:]+)(?:\|([^\]]+))?\]\]/g;
        let lm;
        while ((lm = linkRegex.exec(shipCellLines)) !== null) {
          const target = lm[1].trim();
          const label = lm[2] ? lm[2].trim() : '';
          if (!target || /^(File|Image|Category|Special|Template|文件|分类|模板)/i.test(target)) continue;
          if (/^\d{4}年.*活动/.test(target)) continue;

          const isRed = /\{\{\s*Red\s*\|/i.test(label);
          const sortNo = newShipSortByName.get(target) || null;
          const isNewShip = isRed || newShipSortByName.has(target);

          result.entries.push({
            mapId: currentMap,
            subMapId: currentMap,
            phase,
            nodes: nodeLabel,
            isBoss,
            dropStatId,
            rawName: target,
            sortNo,
            isNewShip,
            source: 'kcwiki-event',
          });
        }
      }
    }
  }

  return result;
}

module.exports = {
  stripHtml,
  parseKcwikiShipDataLua,
  parseKcwikiBanner,
  parseKcwikiRegularDrops,
  parseZekamashiLimitedDrops,
  parseKcwikiEventDrops,
};
