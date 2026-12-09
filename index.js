'use strict';

const { ZaimaApp } = require('./src/ui/app');

exports.reactClass = ZaimaApp;

exports.pluginDidLoad = () => {
  // Data loading & caching are managed cleanly inside the React component lifecycle.
};

exports.pluginWillUnload = () => {
  // Nothing to tear down globally.
};
