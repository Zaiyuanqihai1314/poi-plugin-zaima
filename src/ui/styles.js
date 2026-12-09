'use strict';

/**
 * Narrow-first Yahagi-toned CSS for #poi-plugin-zaima.
 * Built specifically for poi's narrow embedded plugin pane (320px-450px),
 * and progressively expands via @container when widened (>= 560px) or popped out.
 */
const STYLES = `
#poi-plugin-zaima {
  --z-bg: #0c1219;
  --z-surface: #131c27;
  --z-border: rgba(114, 148, 184, 0.18);
  --z-border-hover: rgba(138, 176, 214, 0.36);
  --z-text: #e6eef7;
  --z-muted: #768ba2;
  --z-gold: #e3b55a;
  --z-gold-border: rgba(227, 181, 90, 0.58);
  --z-gold-bg: rgba(227, 181, 90, 0.14);
  --z-red: #f27480;
  --z-red-border: rgba(242, 116, 128, 0.45);
  --z-red-bg: rgba(242, 116, 128, 0.12);
  --z-green: #2ecc71;

  container-type: inline-size;
  container-name: zaima;

  height: 100%;
  width: 100%;
  display: flex;
  flex-direction: column;
  background: var(--z-bg);
  color: var(--z-text);
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei UI", "PingFang SC", sans-serif;
  font-size: 12px;
  line-height: 1.4;
  overflow: hidden;
  box-sizing: border-box;
  user-select: none;
}

#poi-plugin-zaima * {
  box-sizing: border-box;
}

#poi-plugin-zaima ::-webkit-scrollbar {
  width: 4px;
  height: 4px;
}
#poi-plugin-zaima ::-webkit-scrollbar-track {
  background: transparent;
}
#poi-plugin-zaima ::-webkit-scrollbar-thumb {
  background: rgba(118, 139, 162, 0.28);
  border-radius: 2px;
}

/* ================= TOP HEADER (NARROW-FIRST: CLEAN 2 ROWS) ================= */
#poi-plugin-zaima .z-head {
  flex: 0 0 auto;
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 8px 10px;
  background: #0f1620;
  border-bottom: 1px solid var(--z-border);
}

#poi-plugin-zaima .z-head-row1 {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  min-width: 0;
  width: 100%;
}

#poi-plugin-zaima .z-head-left {
  display: flex;
  align-items: baseline;
  gap: 7px;
  min-width: 0;
}

#poi-plugin-zaima .z-title {
  font-size: 14px;
  font-weight: 700;
  color: #ffffff;
  white-space: nowrap;
}

#poi-plugin-zaima .z-progress {
  font-size: 11px;
  color: var(--z-muted);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

#poi-plugin-zaima .z-head-actions {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

#poi-plugin-zaima .z-head-row2 {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  min-width: 0;
  width: 100%;
  flex-wrap: wrap;
}

#poi-plugin-zaima .z-seg {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

#poi-plugin-zaima .z-tab {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 10px;
  border-radius: 8px;
  background: transparent;
  border: 1px solid var(--z-border);
  color: #9cb0c5;
  font-size: 11.5px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.14s ease;
  white-space: nowrap;
}

#poi-plugin-zaima .z-tab:hover {
  color: #ffffff;
  border-color: var(--z-border-hover);
}

#poi-plugin-zaima .z-tab.active {
  background: var(--z-gold-bg);
  border-color: var(--z-gold-border);
  color: var(--z-gold);
  font-weight: 600;
}

#poi-plugin-zaima .z-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--z-gold);
  flex-shrink: 0;
}
#poi-plugin-zaima .z-dot.blue { background: #38a3f1; }

#poi-plugin-zaima .z-text-btn {
  background: transparent;
  border: none;
  color: var(--z-muted);
  font-size: 11.5px;
  padding: 3px 6px;
  border-radius: 6px;
  cursor: pointer;
  white-space: nowrap;
  transition: color 0.14s, background 0.14s;
}

#poi-plugin-zaima .z-text-btn:hover {
  color: #ffffff;
  background: rgba(114, 148, 184, 0.12);
}

#poi-plugin-zaima .z-text-btn.active {
  color: var(--z-gold);
  font-weight: 600;
}

#poi-plugin-zaima .z-select {
  background: var(--z-surface);
  color: var(--z-text);
  border: 1px solid var(--z-border);
  border-radius: 7px;
  padding: 3px 6px;
  font-size: 11.5px;
  max-width: 120px;
  outline: none;
  cursor: pointer;
}

#poi-plugin-zaima .z-select option {
  background: #131c27;
  color: #e6eef7;
}

#poi-plugin-zaima .z-spin {
  display: inline-block;
  animation: z-spin 0.9s linear infinite;
}

@keyframes z-spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

/* ================= MAIN SCROLL AREA ================= */
#poi-plugin-zaima .z-main {
  flex: 1 1 auto;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 10px 10px 18px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

#poi-plugin-zaima .z-error {
  padding: 6px 9px;
  border-radius: 8px;
  background: var(--z-red-bg);
  color: #ffadb5;
  font-size: 11px;
  word-break: break-word;
}

#poi-plugin-zaima .z-section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  margin-bottom: 6px;
}

#poi-plugin-zaima .z-section-title {
  font-size: 12.5px;
  font-weight: 700;
  color: #ffffff;
  display: flex;
  align-items: baseline;
  gap: 6px;
  min-width: 0;
  white-space: nowrap;
}

#poi-plugin-zaima .z-section-title.gold {
  color: var(--z-gold);
}

#poi-plugin-zaima .z-subtle {
  font-size: 11px;
  font-weight: 400;
  color: var(--z-muted);
}

#poi-plugin-zaima .z-card {
  border-radius: 10px;
  background: var(--z-surface);
  border: 1px solid var(--z-border);
  overflow: hidden;
}

/* ================= 1. DROP LIST (NARROW-FIRST: STACKED PER MAP) ================= */
#poi-plugin-zaima .z-drop-scroll {
  max-height: 320px;
  overflow-y: auto;
}

#poi-plugin-zaima .z-map-row {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 8px 10px;
  border-bottom: 1px solid rgba(114, 148, 184, 0.1);
  transition: background 0.14s ease;
}

#poi-plugin-zaima .z-map-row:last-child {
  border-bottom: none;
}

#poi-plugin-zaima .z-map-row:hover {
  background: rgba(114, 148, 184, 0.05);
}

#poi-plugin-zaima .z-map-row.highlight {
  background: rgba(227, 181, 90, 0.11);
}

#poi-plugin-zaima .z-map-label {
  display: flex;
  align-items: baseline;
  gap: 6px;
  white-space: nowrap;
}

#poi-plugin-zaima .z-map-id {
  font-size: 13px;
  font-weight: 700;
  color: var(--z-gold);
  font-variant-numeric: tabular-nums;
}

#poi-plugin-zaima .z-map-miss {
  font-size: 10.5px;
  color: var(--z-muted);
}

#poi-plugin-zaima .z-ships {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 5px;
  min-width: 0;
}

#poi-plugin-zaima .z-ship {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 1px 6px;
  border-radius: 5px;
  font-size: 11.5px;
  line-height: 1.45;
  white-space: nowrap;
}

#poi-plugin-zaima .z-ship.missing {
  background: var(--z-red-bg);
  border: 1px solid var(--z-red-border);
  color: #ffe3e6;
  font-weight: 500;
}

#poi-plugin-zaima .z-ship.missing.urgent {
  background: var(--z-gold-bg);
  border: 1px solid var(--z-gold-border);
  color: #fce0a2;
  font-weight: 600;
}

#poi-plugin-zaima .z-ship.owned {
  background: transparent;
  border: 1px solid transparent;
  color: #5b7086;
  padding: 1px 4px;
}

#poi-plugin-zaima .z-ship-node {
  font-size: 9.5px;
  opacity: 0.65;
}

/* ================= 2. RECOMMENDED MAPS (NARROW-FIRST: 2-LINE FULL READABLE) ================= */
#poi-plugin-zaima .z-rec-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

#poi-plugin-zaima .z-rec-row {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px 10px;
  border-radius: 9px;
  background: var(--z-surface);
  border: 1px solid var(--z-border);
  cursor: pointer;
  transition: border-color 0.14s, background 0.14s;
}

#poi-plugin-zaima .z-rec-row:hover {
  border-color: var(--z-gold-border);
  background: #172230;
}

#poi-plugin-zaima .z-rec-row.top {
  border-color: rgba(227, 181, 90, 0.36);
}

#poi-plugin-zaima .z-rec-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

#poi-plugin-zaima .z-rec-id-group {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
}

#poi-plugin-zaima .z-rec-rank {
  font-size: 12px;
  font-weight: 800;
  color: var(--z-muted);
  font-variant-numeric: tabular-nums;
}

#poi-plugin-zaima .z-rec-row.top .z-rec-rank {
  color: var(--z-gold);
}

#poi-plugin-zaima .z-rec-map {
  font-size: 13.5px;
  font-weight: 700;
  color: #ffffff;
  font-variant-numeric: tabular-nums;
}

#poi-plugin-zaima .z-rec-cost {
  font-size: 11px;
  color: var(--z-muted);
}

#poi-plugin-zaima .z-rec-right {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-shrink: 0;
  font-size: 11.5px;
}

#poi-plugin-zaima .z-rec-add {
  color: var(--z-red);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

#poi-plugin-zaima .z-chevron {
  color: var(--z-gold);
  font-size: 13px;
  font-weight: 700;
}

#poi-plugin-zaima .z-rec-ships {
  font-size: 11.5px;
  color: #c2d3e5;
  line-height: 1.5;
  word-break: break-word;
}

#poi-plugin-zaima .z-rec-ships .u {
  color: var(--z-gold);
  font-weight: 600;
}

#poi-plugin-zaima .z-more {
  margin-top: 4px;
  text-align: center;
}

#poi-plugin-zaima .z-empty {
  text-align: center;
  padding: 22px 10px;
  color: var(--z-muted);
}

/* ================= WIDE PANE ENHANCEMENT (>= 560px) ================= */
@container zaima (min-width: 560px) {
  #poi-plugin-zaima .z-head {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
    padding: 10px 16px;
  }
  #poi-plugin-zaima .z-head-row1 {
    display: contents;
  }
  #poi-plugin-zaima .z-head-row2 {
    display: contents;
  }
  #poi-plugin-zaima .z-head-left { order: 1; }
  #poi-plugin-zaima .z-seg-tabs { order: 2; }
  #poi-plugin-zaima .z-head-subctl { order: 3; }
  #poi-plugin-zaima .z-head-actions { order: 4; }

  #poi-plugin-zaima .z-main {
    padding: 14px 16px 20px;
    gap: 14px;
  }

  #poi-plugin-zaima .z-map-row {
    display: grid;
    grid-template-columns: 72px minmax(0, 1fr);
    align-items: baseline;
    gap: 10px;
    padding: 9px 14px;
  }

  #poi-plugin-zaima .z-rec-row {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 9px 14px;
  }
  #poi-plugin-zaima .z-rec-top {
    display: contents;
  }
  #poi-plugin-zaima .z-rec-id-group {
    order: 1;
    flex: 0 0 132px;
  }
  #poi-plugin-zaima .z-rec-ships {
    order: 2;
    flex: 1 1 auto;
    min-width: 0;
  }
  #poi-plugin-zaima .z-rec-right {
    order: 3;
  }
}
`;

module.exports = { STYLES };
