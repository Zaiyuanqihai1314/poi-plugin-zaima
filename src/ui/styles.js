'use strict';

/**
 * Yahagi-toned responsive CSS for #poi-plugin-zaima.
 * Adapts cleanly from poi's narrow embedded pane (320px-450px)
 * up to the standalone secondary window (800px-1100px+).
 */
const STYLES = `
#poi-plugin-zaima {
  --z-bg: #0c1219;
  --z-surface: #131c27;
  --z-surface-2: #182331;
  --z-border: rgba(114, 148, 184, 0.18);
  --z-border-hover: rgba(138, 176, 214, 0.38);
  --z-text: #e6eef7;
  --z-muted: #7b90a7;
  --z-gold: #e3b55a;
  --z-gold-border: rgba(227, 181, 90, 0.58);
  --z-gold-bg: rgba(227, 181, 90, 0.14);
  --z-red: #f27480;
  --z-red-border: rgba(242, 116, 128, 0.45);
  --z-red-bg: rgba(242, 116, 128, 0.12);
  --z-cyan: #48c9e0;
  --z-cyan-border: rgba(72, 201, 224, 0.46);
  --z-cyan-bg: rgba(72, 201, 224, 0.12);
  --z-green: #2ecc71;
  --z-green-bg: rgba(46, 204, 113, 0.12);
  --z-green-border: rgba(46, 204, 113, 0.4);

  container-type: inline-size;
  container-name: zaima;

  position: relative;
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
  width: 5px;
  height: 5px;
}
#poi-plugin-zaima ::-webkit-scrollbar-track {
  background: transparent;
}
#poi-plugin-zaima ::-webkit-scrollbar-thumb {
  background: rgba(118, 139, 162, 0.28);
  border-radius: 3px;
}

/* ================= TOP HEADER ================= */
#poi-plugin-zaima .z-head {
  flex: 0 0 auto;
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 8px 10px;
  background: #0f1620;
  border-bottom: 1px solid var(--z-border);
  position: relative;
  z-index: 20;
}

#poi-plugin-zaima .z-head-row1 {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-width: 0;
  width: 100%;
  flex-wrap: wrap;
}

#poi-plugin-zaima .z-head-left {
  display: flex;
  align-items: center;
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
  flex-wrap: wrap;
  justify-content: flex-end;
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
  flex-wrap: wrap;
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

#poi-plugin-zaima .z-tab.active.cyan {
  background: var(--z-cyan-bg);
  border-color: var(--z-cyan-border);
  color: var(--z-cyan);
}

#poi-plugin-zaima .z-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--z-gold);
  flex-shrink: 0;
}
#poi-plugin-zaima .z-dot.blue { background: #38a3f1; }
#poi-plugin-zaima .z-dot.cyan { background: var(--z-cyan); }

#poi-plugin-zaima .z-pill-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 8px;
  border-radius: 7px;
  background: var(--z-surface);
  border: 1px solid var(--z-border);
  color: #b7c8da;
  font-size: 11.5px;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.14s ease;
}

#poi-plugin-zaima .z-pill-btn:hover:not(:disabled) {
  color: #ffffff;
  border-color: var(--z-border-hover);
  background: var(--z-surface-2);
}

#poi-plugin-zaima .z-pill-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

#poi-plugin-zaima .z-pill-btn.active {
  background: var(--z-gold-bg);
  border-color: var(--z-gold-border);
  color: var(--z-gold);
  font-weight: 600;
}

#poi-plugin-zaima .z-pill-btn.cyan {
  border-color: var(--z-cyan-border);
  color: var(--z-cyan);
}

#poi-plugin-zaima .z-pill-btn.cyan:hover:not(:disabled),
#poi-plugin-zaima .z-pill-btn.cyan.active {
  background: var(--z-cyan-bg);
  color: #8ae7f5;
}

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
  max-width: 135px;
  outline: none;
  cursor: pointer;
}

#poi-plugin-zaima .z-select option {
  background: #131c27;
  color: #e6eef7;
}

/* ================= QUICK SHIP SEARCH ================= */
#poi-plugin-zaima .z-search-wrap {
  position: relative;
  flex: 1 1 150px;
  max-width: 240px;
  min-width: 120px;
}

#poi-plugin-zaima .z-search-input {
  width: 100%;
  background: var(--z-surface);
  color: var(--z-text);
  border: 1px solid var(--z-border);
  border-radius: 7px;
  padding: 3px 24px 3px 8px;
  font-size: 11.5px;
  outline: none;
  user-select: text;
  transition: border-color 0.14s ease;
}

#poi-plugin-zaima .z-search-input::placeholder {
  color: var(--z-muted);
}

#poi-plugin-zaima .z-search-input:focus {
  border-color: var(--z-gold-border);
}

#poi-plugin-zaima .z-search-clear {
  position: absolute;
  right: 4px;
  top: 50%;
  transform: translateY(-50%);
  background: transparent;
  border: none;
  color: var(--z-muted);
  font-size: 12px;
  line-height: 1;
  padding: 2px 4px;
  cursor: pointer;
}
#poi-plugin-zaima .z-search-clear:hover {
  color: #ffffff;
}

#poi-plugin-zaima .z-search-pop {
  position: absolute;
  top: calc(100% + 4px);
  left: 0;
  right: 0;
  min-width: 230px;
  max-height: 300px;
  overflow-y: auto;
  background: #101924;
  border: 1px solid var(--z-border-hover);
  border-radius: 9px;
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.55);
  z-index: 60;
  padding: 4px;
}

#poi-plugin-zaima .z-search-item {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 5px 8px;
  border-radius: 6px;
  background: transparent;
  border: none;
  color: var(--z-text);
  font-size: 11.5px;
  text-align: left;
  cursor: pointer;
}

#poi-plugin-zaima .z-search-item:hover {
  background: rgba(114, 148, 184, 0.14);
}

#poi-plugin-zaima .z-search-name {
  display: flex;
  align-items: baseline;
  gap: 5px;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

#poi-plugin-zaima .z-search-meta {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex-shrink: 0;
  font-size: 10.5px;
}

#poi-plugin-zaima .z-badge-miss {
  color: var(--z-red);
  font-weight: 600;
}

#poi-plugin-zaima .z-badge-owned {
  color: var(--z-muted);
}

#poi-plugin-zaima .z-badge-poi {
  color: var(--z-cyan);
  font-variant-numeric: tabular-nums;
}

#poi-plugin-zaima .z-spin {
  display: inline-block;
  animation: z-spin 0.9s linear infinite;
}

@keyframes z-spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

/* ================= POI SYNC PROGRESS BAR ================= */
#poi-plugin-zaima .z-sync-bar {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 5px 12px;
  background: rgba(72, 201, 224, 0.08);
  border-bottom: 1px solid rgba(72, 201, 224, 0.2);
  font-size: 11px;
  color: #a8e8f3;
}

#poi-plugin-zaima .z-sync-track {
  flex: 1 1 100px;
  height: 4px;
  background: rgba(114, 148, 184, 0.2);
  border-radius: 3px;
  overflow: hidden;
}

#poi-plugin-zaima .z-sync-fill {
  height: 100%;
  background: var(--z-cyan);
  transition: width 0.15s ease;
}

/* ================= MAIN SCROLL AREA ================= */
#poi-plugin-zaima .z-main {
  flex: 1 1 auto;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 10px 10px 20px;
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
  flex-wrap: wrap;
}

#poi-plugin-zaima .z-section-title {
  font-size: 12.5px;
  font-weight: 700;
  color: #ffffff;
  display: flex;
  align-items: baseline;
  gap: 7px;
  min-width: 0;
  flex-wrap: wrap;
}

#poi-plugin-zaima .z-section-title.gold {
  color: var(--z-gold);
}

#poi-plugin-zaima .z-section-title.cyan {
  color: var(--z-cyan);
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

/* ================= 1. DROP LIST ================= */
#poi-plugin-zaima .z-drop-scroll {
  max-height: 360px;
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
  background: rgba(227, 181, 90, 0.13);
}

#poi-plugin-zaima .z-map-label {
  display: flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
  flex-wrap: wrap;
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

#poi-plugin-zaima .z-map-sub {
  font-size: 10px;
  color: var(--z-cyan);
  opacity: 0.85;
}

#poi-plugin-zaima .z-poi-mini {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 1px 5px;
  border-radius: 5px;
  background: rgba(72, 201, 224, 0.08);
  border: 1px solid rgba(72, 201, 224, 0.28);
  color: var(--z-cyan);
  font-size: 10px;
  line-height: 1.3;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.12s ease;
}

#poi-plugin-zaima .z-poi-mini:hover {
  background: rgba(72, 201, 224, 0.2);
  border-color: var(--z-cyan);
  color: #b7f4ff;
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
  padding: 2px 6px;
  border-radius: 5px;
  font-size: 11.5px;
  line-height: 1.4;
  white-space: nowrap;
  font-family: inherit;
  cursor: pointer;
  transition: transform 0.1s ease, border-color 0.12s ease, background 0.12s ease, box-shadow 0.12s ease;
}

#poi-plugin-zaima .z-ship:hover {
  transform: translateY(-1px);
  filter: brightness(1.12);
}

#poi-plugin-zaima .z-ship.selected {
  box-shadow: 0 0 0 1.5px var(--z-cyan);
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
  background: rgba(114, 148, 184, 0.05);
  border: 1px solid rgba(114, 148, 184, 0.12);
  color: #71879d;
  padding: 2px 5px;
}

#poi-plugin-zaima .z-ship.owned:hover {
  color: #bfd1e3;
  border-color: var(--z-border-hover);
}

#poi-plugin-zaima .z-ship-node {
  font-size: 9.5px;
  opacity: 0.7;
}

#poi-plugin-zaima .z-ship-rate {
  font-size: 9.5px;
  color: var(--z-cyan);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  padding-left: 2px;
}

/* ================= 2. RECOMMENDED MAPS ================= */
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
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 3px 4px;
  font-size: 11.5px;
  color: #c2d3e5;
  line-height: 1.5;
}

#poi-plugin-zaima .z-rec-ship-btn {
  background: transparent;
  border: none;
  padding: 0 3px;
  border-radius: 4px;
  color: #c2d3e5;
  font-size: 11.5px;
  font-family: inherit;
  cursor: pointer;
  transition: background 0.12s, color 0.12s;
}

#poi-plugin-zaima .z-rec-ship-btn:hover {
  background: rgba(72, 201, 224, 0.16);
  color: #ffffff;
  text-decoration: underline;
}

#poi-plugin-zaima .z-rec-ship-btn.u {
  color: var(--z-gold);
  font-weight: 600;
}

#poi-plugin-zaima .z-more {
  margin-top: 4px;
  text-align: center;
}

#poi-plugin-zaima .z-empty {
  text-align: center;
  padding: 24px 12px;
  color: var(--z-muted);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}

#poi-plugin-zaima .z-empty-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  justify-content: center;
}

/* ================= SHIP DROP DETAIL DRAWER ================= */
#poi-plugin-zaima .z-drawer-backdrop {
  position: absolute;
  inset: 0;
  background: rgba(5, 9, 14, 0.56);
  z-index: 80;
  display: flex;
  justify-content: flex-end;
}

#poi-plugin-zaima .z-drawer {
  width: min(440px, 100%);
  height: 100%;
  background: #0f1722;
  border-left: 1px solid var(--z-border-hover);
  box-shadow: -10px 0 32px rgba(0, 0, 0, 0.55);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

#poi-plugin-zaima .z-drawer-head {
  flex: 0 0 auto;
  padding: 12px 14px 10px;
  background: #131e2c;
  border-bottom: 1px solid var(--z-border);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

#poi-plugin-zaima .z-drawer-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}

#poi-plugin-zaima .z-drawer-title {
  font-size: 15px;
  font-weight: 700;
  color: #ffffff;
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
}

#poi-plugin-zaima .z-drawer-sub {
  font-size: 11px;
  color: var(--z-muted);
  margin-top: 2px;
}

#poi-plugin-zaima .z-status-pill {
  font-size: 10.5px;
  font-weight: 600;
  padding: 1px 7px;
  border-radius: 999px;
  border: 1px solid transparent;
}

#poi-plugin-zaima .z-status-pill.miss {
  background: var(--z-red-bg);
  border-color: var(--z-red-border);
  color: #ffadb5;
}

#poi-plugin-zaima .z-status-pill.owned {
  background: var(--z-green-bg);
  border-color: var(--z-green-border);
  color: #7ee8a9;
}

#poi-plugin-zaima .z-drawer-close {
  background: transparent;
  border: 1px solid var(--z-border);
  color: var(--z-muted);
  border-radius: 7px;
  width: 26px;
  height: 26px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
  font-size: 13px;
}

#poi-plugin-zaima .z-drawer-close:hover {
  color: #ffffff;
  border-color: var(--z-border-hover);
  background: rgba(114, 148, 184, 0.14);
}

#poi-plugin-zaima .z-drawer-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

#poi-plugin-zaima .z-drawer-body {
  flex: 1 1 auto;
  overflow-y: auto;
  padding: 12px 14px 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

#poi-plugin-zaima .z-drawer-sec-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  font-size: 12px;
  font-weight: 700;
  color: #ffffff;
  margin-bottom: 6px;
}

#poi-plugin-zaima .z-drawer-sec-title.cyan { color: var(--z-cyan); }
#poi-plugin-zaima .z-drawer-sec-title.gold { color: var(--z-gold); }

#poi-plugin-zaima .z-drop-item-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

#poi-plugin-zaima .z-drop-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 7px 10px;
  border-radius: 8px;
  background: var(--z-surface);
  border: 1px solid var(--z-border);
  transition: border-color 0.12s ease, background 0.12s ease;
}

#poi-plugin-zaima .z-drop-item:hover {
  border-color: var(--z-border-hover);
  background: var(--z-surface-2);
}

#poi-plugin-zaima .z-drop-item-left {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  flex: 1 1 auto;
}

#poi-plugin-zaima .z-drop-item-top {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

#poi-plugin-zaima .z-drop-map-btn {
  background: transparent;
  border: none;
  padding: 0;
  color: var(--z-gold);
  font-size: 13px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
}

#poi-plugin-zaima .z-drop-map-btn:hover {
  text-decoration: underline;
}

#poi-plugin-zaima .z-node-pill {
  font-size: 10.5px;
  padding: 0 5px;
  border-radius: 4px;
  background: rgba(114, 148, 184, 0.16);
  color: #d6e4f2;
  font-weight: 600;
}

#poi-plugin-zaima .z-diff-pill {
  font-size: 10px;
  padding: 0 5px;
  border-radius: 4px;
  font-weight: 700;
}
#poi-plugin-zaima .z-diff-pill.d-甲 { background: rgba(242, 116, 128, 0.22); color: #ffb3ba; }
#poi-plugin-zaima .z-diff-pill.d-乙 { background: rgba(227, 181, 90, 0.22); color: #fce0a2; }
#poi-plugin-zaima .z-diff-pill.d-丙 { background: rgba(72, 201, 224, 0.22); color: #9be8f7; }
#poi-plugin-zaima .z-diff-pill.d-丁 { background: rgba(46, 204, 113, 0.2); color: #8cf0b4; }

#poi-plugin-zaima .z-tag-pill {
  font-size: 10px;
  padding: 0 5px;
  border-radius: 4px;
  background: rgba(114, 148, 184, 0.14);
  color: #a9bed4;
}
#poi-plugin-zaima .z-tag-pill.urgent {
  background: var(--z-gold-bg);
  color: var(--z-gold);
}
#poi-plugin-zaima .z-tag-pill.limited {
  background: var(--z-red-bg);
  color: #ffadb5;
}

#poi-plugin-zaima .z-drop-item-meta {
  font-size: 10.5px;
  color: var(--z-muted);
  font-variant-numeric: tabular-nums;
}

#poi-plugin-zaima .z-drop-item-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

#poi-plugin-zaima .z-rate-big {
  font-size: 13px;
  font-weight: 700;
  color: var(--z-cyan);
  font-variant-numeric: tabular-nums;
}

/* ================= WIDE PANE / SECONDARY WINDOW (>= 560px) ================= */
@container zaima (min-width: 560px) {
  #poi-plugin-zaima .z-head {
    padding: 9px 14px;
  }

  #poi-plugin-zaima .z-main {
    padding: 12px 16px 22px;
    gap: 14px;
  }

  #poi-plugin-zaima .z-drop-scroll {
    max-height: 440px;
  }

  #poi-plugin-zaima .z-map-row {
    display: grid;
    grid-template-columns: 122px minmax(0, 1fr);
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
    flex: 0 0 140px;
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
