'use strict';

const PLUGIN_ID = 'poi-plugin-zaima';

function getElectronRemote() {
  try {
    return require('@electron/remote');
  } catch (_) {
    try {
      const electron = require('electron');
      return electron && electron.remote ? electron.remote : null;
    } catch (__) {
      return null;
    }
  }
}

/**
 * Locate the dedicated Electron BrowserWindow created by poi's PluginWindowWrap
 * for poi-plugin-zaima. Never returns poi's main BrowserWindow so toggling
 * always-on-top only ever affects the standalone secondary window.
 */
function findPluginBrowserWindow(pluginId = PLUGIN_ID) {
  const remote = getElectronRemote();
  if (!remote || !remote.BrowserWindow) return null;

  let mainWinId = null;
  try {
    const mainWin = typeof remote.getGlobal === 'function' ? remote.getGlobal('mainWindow') : null;
    if (mainWin && !mainWin.isDestroyed()) {
      mainWinId = mainWin.id;
    }
  } catch (_) {
    // ignore
  }

  try {
    const allWins = remote.BrowserWindow.getAllWindows();
    if (Array.isArray(allWins)) {
      const suffix = `?${pluginId}`;
      const found = allWins.find((w) => {
        if (!w || (typeof w.isDestroyed === 'function' && w.isDestroyed())) return false;
        if (mainWinId != null && w.id === mainWinId) return false;
        try {
          const url = w.webContents?.getURL?.() || '';
          return url.endsWith(suffix) || url.endsWith(pluginId) || url.includes(`${suffix}&`) || url.includes(`${suffix}#`);
        } catch (_) {
          return false;
        }
      });
      if (found) return found;
    }
  } catch (_) {
    // ignore
  }

  // Fallback if running directly inside a dedicated standalone renderer
  try {
    if (typeof window !== 'undefined' && window.isWindowMode && typeof remote.getCurrentWindow === 'function') {
      const cur = remote.getCurrentWindow();
      if (cur && !cur.isDestroyed() && (mainWinId == null || cur.id !== mainWinId)) {
        return cur;
      }
    }
  } catch (_) {
    // ignore
  }

  return null;
}

function getWindowAlwaysOnTop(pluginId = PLUGIN_ID) {
  const win = findPluginBrowserWindow(pluginId);
  if (!win) return { isWindow: false, alwaysOnTop: false };
  try {
    return {
      isWindow: true,
      alwaysOnTop: Boolean(typeof win.isAlwaysOnTop === 'function' ? win.isAlwaysOnTop() : false),
    };
  } catch (_) {
    return { isWindow: false, alwaysOnTop: false };
  }
}

function setWindowAlwaysOnTop(enabled, pluginId = PLUGIN_ID) {
  const win = findPluginBrowserWindow(pluginId);
  if (!win) return { ok: false, isWindow: false, alwaysOnTop: false };
  try {
    const target = Boolean(enabled);
    if (typeof win.setAlwaysOnTop === 'function') {
      win.setAlwaysOnTop(target);
    }
    const actual = typeof win.isAlwaysOnTop === 'function' ? Boolean(win.isAlwaysOnTop()) : target;
    return { ok: true, isWindow: true, alwaysOnTop: actual };
  } catch (err) {
    console.warn('[poi-plugin-zaima] Failed to toggle alwaysOnTop:', err.message);
    return { ok: false, isWindow: true, alwaysOnTop: false };
  }
}

function subscribeWindowAlwaysOnTop(onChange, pluginId = PLUGIN_ID) {
  const win = findPluginBrowserWindow(pluginId);
  if (!win || typeof win.on !== 'function' || typeof win.removeListener !== 'function') {
    return () => {};
  }
  const handler = (_event, isAlwaysOnTop) => {
    if (typeof onChange === 'function') onChange(Boolean(isAlwaysOnTop));
  };
  try {
    win.on('always-on-top-changed', handler);
  } catch (_) {
    return () => {};
  }
  return () => {
    try {
      if (!win.isDestroyed()) {
        win.removeListener('always-on-top-changed', handler);
      }
    } catch (_) {
      // ignore
    }
  };
}

/**
 * Open an http(s) URL in the user's default external browser safely.
 */
function openExternalUrl(url) {
  if (!url || !/^https?:\/\//i.test(String(url))) return false;
  try {
    const electron = require('electron');
    if (electron?.shell?.openExternal) {
      electron.shell.openExternal(url);
      return true;
    }
  } catch (_) {
    // fallback
  }
  try {
    const remote = getElectronRemote();
    if (remote?.shell?.openExternal) {
      remote.shell.openExternal(url);
      return true;
    }
  } catch (_) {
    // fallback
  }
  try {
    if (typeof window !== 'undefined' && typeof window.open === 'function') {
      window.open(url, '_blank', 'noopener,noreferrer');
      return true;
    }
  } catch (_) {
    // ignore
  }
  return false;
}

module.exports = {
  PLUGIN_ID,
  findPluginBrowserWindow,
  getWindowAlwaysOnTop,
  setWindowAlwaysOnTop,
  subscribeWindowAlwaysOnTop,
  openExternalUrl,
};
