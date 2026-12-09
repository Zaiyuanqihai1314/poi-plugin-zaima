'use strict';

const { ZaimaApp } = require('./src/ui/app');

/**
 * Standard poi plugin exports.
 * windowMode = true opens a standalone secondary window when clicked,
 * with always-on-top pinning controlled inside the window header.
 */
exports.windowMode = true;
exports.windowOptions = {
  x: undefined,
  y: undefined,
  width: 920,
  height: 740,
  minWidth: 520,
  minHeight: 500,
};
exports.realClose = false;
exports.reactClass = ZaimaApp;

exports.pluginDidLoad = () => {
  // Data loading & caching are managed cleanly inside the React component lifecycle.
};

exports.pluginWillUnload = () => {
  // Nothing to tear down globally.
};
