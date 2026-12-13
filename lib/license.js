// Shared by activation and analysis: never trust the browser's PRO flag.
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
  if (!process.env.GUMROAD_PRODUCT_ID) {
    return { status: 503, ok: false, valid: false, error: 'Vérification PRO temporairement indisponible.' };
  }
  try {
    const response = await fetch('https://api.gumroad.com/v2/licenses/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ product_id: process.env.GUMROAD_PRODUCT_ID, license_key: key, increment_uses_count: 'false' }).toString(),
      signal: AbortSignal.timeout(8000)
    });
    const data = await response.json();
    if (!response.ok) return { status: 503, ok: false, valid: false, error: 'Vérification PRO temporairement indisponible.' };
    const purchase = data.purchase || {};
    const invalid = data.success !== true || String(purchase.email || '').trim().toLowerCase() !== email ||
      purchase.refunded || purchase.disputed || purchase.chargeback_date || purchase.subscription_ended_at ||
      purchase.subscription_cancelled_at || purchase.subscription_failed_at;
    if (invalid) return { status: 403, ok: false, valid: false, error: 'Licence invalide, inactive ou associée à un autre e-mail.' };
    return { status: 200, ok: true, valid: true };
  } catch (_) {
    return { status: 503, ok: false, valid: false, error: 'Vérification PRO temporairement indisponible.' };
  }
}

// Explicit allowlist: newly added premium fields stay private by default.
function freeAnalysis(data) {
  return {
    match: data.match, competition: data.competition, date_info: data.date_info,
    group: data.group, is_world_cup: data.is_world_cup,
    niveau_confiance_global: data.niveau_confiance_global,
    pari_du_jour: data.pari_du_jour, verdict: data.verdict,
    avertissement: data.avertissement, forecast: data.forecast || null, ledger: data.ledger || null, access: 'free'
  };
}
module.exports = { verifyLicense, freeAnalysis };
