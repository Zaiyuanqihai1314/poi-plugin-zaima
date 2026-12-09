'use strict';

const fs = require('node:fs');
const path = require('node:path');

const CACHE_VERSION = 1;
const POI_STATS_CACHE_VERSION = 1;
const PREFS_VERSION = 1;

function getDataDir() {
  if (typeof window !== 'undefined' && window.APPDATA_PATH) {
    return path.join(window.APPDATA_PATH, 'poi-plugin-zaima');
  }
  return path.join(__dirname, '..', '..', '.cache');
}

function getCacheFilePath() {
  return path.join(getDataDir(), 'wiki-cache.json');
}

function getPoiStatsCacheFilePath() {
  return path.join(getDataDir(), 'poi-stats-cache.json');
}

function getPrefsFilePath() {
  return path.join(getDataDir(), 'prefs.json');
}

function readJsonVersioned(file, expectedVersion, label) {
  try {
    if (!fs.existsSync(file)) return null;
    const raw = fs.readFileSync(file, 'utf8');
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== expectedVersion) return null;
    return parsed.data || null;
  } catch (err) {
    console.warn(`[poi-plugin-zaima] Failed to load ${label}:`, err.message);
    return null;
  }
}

function writeJsonVersioned(file, version, data, label) {
  try {
    const dir = getDataDir();
    fs.mkdirSync(dir, { recursive: true });
    const payload = {
      version,
      savedAt: Date.now(),
      data,
    };
    fs.writeFileSync(file, JSON.stringify(payload), 'utf8');
    return true;
  } catch (err) {
    console.warn(`[poi-plugin-zaima] Failed to save ${label}:`, err.message);
    return false;
  }
}

function loadCache() {
  return readJsonVersioned(getCacheFilePath(), CACHE_VERSION, 'wiki cache');
}

function saveCache(data) {
  return writeJsonVersioned(getCacheFilePath(), CACHE_VERSION, data, 'wiki cache');
}

function loadPoiStatsCache() {
  return readJsonVersioned(getPoiStatsCacheFilePath(), POI_STATS_CACHE_VERSION, 'poi stats cache');
}

function savePoiStatsCache(data) {
  return writeJsonVersioned(getPoiStatsCacheFilePath(), POI_STATS_CACHE_VERSION, data, 'poi stats cache');
}

function loadPrefs() {
  return readJsonVersioned(getPrefsFilePath(), PREFS_VERSION, 'prefs') || { alwaysOnTop: false };
}

function savePrefs(prefs) {
  return writeJsonVersioned(getPrefsFilePath(), PREFS_VERSION, prefs || {}, 'prefs');
}

module.exports = {
  getDataDir,
  getCacheFilePath,
  getPoiStatsCacheFilePath,
  getPrefsFilePath,
  loadCache,
  saveCache,
  loadPoiStatsCache,
  savePoiStatsCache,
  loadPrefs,
  savePrefs,
};
