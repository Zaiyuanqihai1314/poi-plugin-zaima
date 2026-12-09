'use strict';

const fs = require('node:fs');
const path = require('node:path');

const CACHE_VERSION = 1;

function getDataDir() {
  if (typeof window !== 'undefined' && window.APPDATA_PATH) {
    return path.join(window.APPDATA_PATH, 'poi-plugin-zaima');
  }
  return path.join(__dirname, '..', '..', '.cache');
}

function getCacheFilePath() {
  return path.join(getDataDir(), 'wiki-cache.json');
}

function loadCache() {
  try {
    const file = getCacheFilePath();
    if (!fs.existsSync(file)) return null;
    const raw = fs.readFileSync(file, 'utf8');
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== CACHE_VERSION) return null;
    return parsed.data || null;
  } catch (err) {
    console.warn('[poi-plugin-zaima] Failed to load cache:', err.message);
    return null;
  }
}

function saveCache(data) {
  try {
    const dir = getDataDir();
    fs.mkdirSync(dir, { recursive: true });
    const payload = {
      version: CACHE_VERSION,
      savedAt: Date.now(),
      data,
    };
    fs.writeFileSync(getCacheFilePath(), JSON.stringify(payload), 'utf8');
    return true;
  } catch (err) {
    console.warn('[poi-plugin-zaima] Failed to save cache:', err.message);
    return false;
  }
}

module.exports = {
  getDataDir,
  getCacheFilePath,
  loadCache,
  saveCache,
};
