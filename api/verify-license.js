const { verifyLicense, productConfigured } = require('../lib/license');
module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET') return res.status(200).json({ ok: true, route: '/api/verify-license', product_configured: productConfigured() });
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ ok: false, error: 'Méthode non autorisée.' });
  }
  let body = req.body;
  try { if (typeof body === 'string') body = JSON.parse(body); }
  catch (_) { return res.status(400).json({ ok: false, error: 'Corps JSON invalide.' }); }
  const { status, ...result } = await verifyLicense(body || {});
  return res.status(status).json(result);
};
