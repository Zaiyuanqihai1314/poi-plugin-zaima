'use strict';

const assert = require('node:assert');
const { syncAllWikiData } = require('../src/lib/wiki-fetcher');

(async () => {
  const t0 = Date.now();
  const data = await syncAllWikiData({ includeShipDict: true });
  const elapsed = Date.now() - t0;
  console.log(`Live sync finished in ${elapsed}ms`);
  console.log('Status:', data.status);
  console.log('Errors:', data.errors);
  console.log('Banner:', data.banner);
  console.log('Available events (top 5):', data.availableEvents.slice(0, 5));
  console.log('KCWiki regular entries:', data.kcwikiRegular.entries.length, 'range:', data.kcwikiRegular.dateRange);
  console.log('Zekamashi entries:', data.zekamashi.entries.length, 'festival:', data.zekamashi.festivalTitle);
  console.log('Event:', data.eventDrops.eventTitle, 'entries:', data.eventDrops.entries.length);
  console.log('Ship dict entries:', data.shipDict ? data.shipDict.length : 0);

  assert.strictEqual(data.status.kcwikiRegular, 'ok');
  assert.strictEqual(data.status.zekamashi, 'ok');
  assert.strictEqual(data.status.kcwikiEvent, 'ok');
  assert.strictEqual(data.status.shipDict, 'ok');
  assert(data.kcwikiRegular.entries.length > 150);
  assert(data.zekamashi.entries.length > 100);
  assert(data.eventDrops.entries.length > 100);
  assert(data.shipDict.length > 800);
  console.log('LIVE WIKI SYNC TEST PASSED!');
})();
