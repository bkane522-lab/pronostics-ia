// Shared by activation and analysis: never trust the browser's PRO flag.
function productConfigured() {
  return Boolean(String(process.env.GUMROAD_PRODUCT_ID || '').trim());
}
function unavailable(code, error, status = 503) {
  // null means the licence could not be checked, rather than confirmed invalid.
  return { status, ok: false, valid: null, code, error };
}
async function verifyLicense(body = {}) {
  const key = String(body.license_key || body.licenseKey || '').trim();
  const email = String(body.email || '').trim().toLowerCase();
  if (!key || !email || key.length > 512 || email.length > 254) {
    return { status: 400, ok: false, valid: false, error: 'Renseigne ton e-mail d’achat et ta clé de licence.' };
  }
  const ownerEmail = String(process.env.OWNER_TEST_EMAIL || '').trim().toLowerCase();
  const ownerKey = String(process.env.ADMIN_TEST_KEY || '').trim();
  if (ownerEmail && ownerKey && email === ownerEmail && key === ownerKey) {
    return { status: 200, ok: true, valid: true, test_mode: true };
  }
  if (!productConfigured()) {
    return unavailable('PRO_NOT_CONFIGURED', 'Activation PRO non configurée : vérifier GUMROAD_PRODUCT_ID dans Vercel.');
  }
  try {
    const response = await fetch('https://api.gumroad.com/v2/licenses/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ product_id: String(process.env.GUMROAD_PRODUCT_ID).trim(), license_key: key, increment_uses_count: 'false' }).toString(),
      signal: AbortSignal.timeout(8000)
    });
    if (!response.ok) {
      if (response.status === 404 || response.status === 400) {
        return { status: 403, ok: false, valid: false, code: 'LICENSE_NOT_FOUND',
          error: 'Licence introuvable pour ce produit. Vérifie la clé et le produit Gumroad configuré.' };
      }
      if (response.status === 401 || response.status === 403) {
        return unavailable('GUMROAD_REQUEST_REJECTED', 'Gumroad refuse la vérification. Vérifie la configuration du produit.', 502);
      }
      if (response.status === 429) {
        return unavailable('GUMROAD_RATE_LIMIT', 'Gumroad reçoit trop de requêtes. Réessaie dans quelques instants.');
      }
      return unavailable('GUMROAD_UNAVAILABLE', 'Vérification Gumroad temporairement indisponible.');
    }
    let data;
    try { data = await response.json(); }
    catch (_) { return unavailable('GUMROAD_BAD_RESPONSE', 'Réponse de vérification Gumroad illisible. Réessaie dans quelques instants.', 502); }
    if (!data || typeof data !== 'object') return unavailable('GUMROAD_BAD_RESPONSE', 'Réponse de vérification Gumroad illisible.', 502);
    const purchase = data.purchase || {};
    const invalid = data.success !== true || String(purchase.email || '').trim().toLowerCase() !== email ||
      purchase.refunded || purchase.disputed || purchase.chargebacked || purchase.chargeback_date || purchase.subscription_ended_at ||
      purchase.subscription_cancelled_at || purchase.subscription_failed_at;
    if (invalid) return { status: 403, ok: false, valid: false, error: 'Licence invalide, inactive ou associée à un autre e-mail.' };
    return { status: 200, ok: true, valid: true };
  } catch (_) {
    return unavailable('GUMROAD_UNAVAILABLE', 'Vérification Gumroad temporairement indisponible.');
  }
}

// Explicit allowlist: newly added premium fields stay private by default.
function freeAnalysis(data) {
  return {
    match: data.match, competition: data.competition, date_info: data.date_info,
    group: data.group, is_world_cup: data.is_world_cup,
    niveau_confiance_global: data.niveau_confiance_global,
    pari_du_jour: data.pari_du_jour, verdict: data.verdict,
    avertissement: data.avertissement, data_context: data.data_context || null, fixture: data.fixture || null, forecast: data.forecast || null, ledger: data.ledger || null, access: 'free'
  };
}
module.exports = { verifyLicense, freeAnalysis, productConfigured };
