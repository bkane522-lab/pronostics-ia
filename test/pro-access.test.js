const { test, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { verifyLicense, freeAnalysis } = require('../lib/license');
const originalFetch = global.fetch;
afterEach(() => { global.fetch = originalFetch; delete process.env.OWNER_TEST_EMAIL; delete process.env.ADMIN_TEST_KEY; delete process.env.GUMROAD_PRODUCT_ID; });
function gumroad(purchase, success = true) {
  process.env.GUMROAD_PRODUCT_ID = 'test-product';
  global.fetch = async () => ({ ok: true, json: async () => ({ success, purchase }) });
}
test('requires credentials; owner bypass requires both server secrets', async () => {
  assert.equal((await verifyLicense({ pro: true })).valid, false);
  process.env.OWNER_TEST_EMAIL = 'owner@example.test';
  process.env.ADMIN_TEST_KEY = 'test-only';
  assert.equal((await verifyLicense({ email: 'owner@example.test', licenseKey: 'test-only' })).valid, true);
  assert.equal((await verifyLicense({ email: 'other@example.test', licenseKey: 'test-only' })).valid, false);
});
test('valid purchase works, mismatching email does not', async () => {
  gumroad({ email: 'buyer@example.test' });
  assert.equal((await verifyLicense({ email: 'BUYER@example.test', licenseKey: 'test' })).valid, true);
  assert.equal((await verifyLicense({ email: 'other@example.test', licenseKey: 'test' })).status, 403);
});
test('rejects invalid, refunded, disputed and inactive purchases', async () => {
  for (const flag of ['refunded', 'disputed', 'chargeback_date', 'subscription_ended_at', 'subscription_cancelled_at', 'subscription_failed_at']) {
    gumroad({ email: 'buyer@example.test', [flag]: true });
    assert.equal((await verifyLicense({ email: 'buyer@example.test', licenseKey: 'test' })).valid, false, flag);
  }
  gumroad({ email: 'buyer@example.test' }, false);
  assert.equal((await verifyLicense({ email: 'buyer@example.test', licenseKey: 'test' })).valid, false);
});
test('provider errors fail closed', async () => {
  process.env.GUMROAD_PRODUCT_ID = 'test';
  global.fetch = async () => { throw new Error('timeout'); };
  assert.equal((await verifyLicense({ email: 'buyer@example.test', licenseKey: 'test' })).status, 503);
});
function response() {
  return { headers: {}, setHeader(k,v) { this.headers[k]=v; }, status(s) { this.code=s; return this; }, json(data) { this.data=data; return this; } };
}
test('activation and chat reject invalid licenses before loading football data', async () => {
  gumroad({ email: 'buyer@example.test', refunded: true });
  for (const handler of [require('../api/verify-license'), require('../api/chat')]) {
    const res=response();
    await handler({ method:'POST', url:'/api/chat', body:{ match:'PSG vs Marseille', email:'buyer@example.test', licenseKey:'test', pro:true } },res);
    assert.equal(res.code,403);
    assert.equal(res.headers['Cache-Control'],'no-store');
    assert.equal(res.data.analysis,undefined);
  }
});
test('free response excludes all premium and newly introduced fields', () => {
  const data = freeAnalysis({ match: 'A - B', pari_du_jour:{ valeur:'A' }, analysis:{ private:true }, buteurs_potentiels:['secret'], pronostics:{}, futurePremium:'secret' });
  assert.equal(data.access,'free');
  assert.equal(data.match,'A - B');
  for (const key of ['analysis','buteurs_potentiels','pronostics','futurePremium']) assert.equal(key in data,false);
});
test('chat returns free allowlist to guests and full analysis to verified owners', async () => {
  const football = require('../api/api-football');
  const originals = { ...football };
  Object.assign(football, { getStandings: async () => [], getSeasonFixtures: async () => [], filterRecentFixtures: () => [], filterUpcomingFixtures: () => [] });
  delete require.cache[require.resolve('../api/chat')];
  try {
    const chat = require('../api/chat');
    const guest = response();
    await chat({ method:'POST', url:'/api/chat', body:{ match:'PSG vs Marseille', pro:true } },guest);
    assert.equal(guest.data.access,'free');
    assert.equal(guest.data.analysis,undefined);
    assert.equal(guest.data.buteurs_potentiels,undefined);
    process.env.OWNER_TEST_EMAIL='owner@example.test';
    process.env.ADMIN_TEST_KEY='test';
    const pro=response();
    await chat({ method:'POST', url:'/api/chat', body:{ match:'PSG vs Marseille', email:'owner@example.test', licenseKey:'test' } },pro);
    assert.equal(pro.data.access,'pro');
    assert.ok(pro.data.analysis);
    assert.ok(pro.data.pronostics);
  } finally { Object.assign(football, originals); delete require.cache[require.resolve('../api/chat')]; }
});
