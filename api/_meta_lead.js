/* Lead da Meta pela API de Conversões (doc "Lead da Meta pela API de Conversões na Vercel", Douglas, 14/12/2026).
   Recebe os dados do formulário de /contato/, faz o hash SHA-256 e manda o Lead com o mesmo event_id do pixel,
   para a Meta juntar navegador e servidor num Lead só. O token fica só em META_CAPI_TOKEN, nas variáveis da Vercel.
   Servido em /api/meta-lead/ por um rewrite para /api/lead (o plano da Vercel limita o número de funções). */
const crypto = require('crypto');

const PIXEL_ID = '570597033128492';
const API = 'https://graph.facebook.com/v21.0/' + PIXEL_ID + '/events';
const ORIGENS = /^https:\/\/(www\.)?grougp\.com\.br$|\.vercel\.app$/;

const hash = (s) => crypto.createHash('sha256').update(s).digest('hex');
const lista = (s) => (s ? [hash(s)] : undefined);
const cookies = (h) => Object.fromEntries((h || '').split(';')
  .map((c) => c.trim().split('='))
  .filter((p) => p[0])
  .map(([k, ...v]) => [k, decodeURIComponent(v.join('='))]));

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();
  if (req.headers.origin && !ORIGENS.test(req.headers.origin)) return res.status(403).end();
  let b;
  try { b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {}); } catch (e) { return res.status(400).end(); }
  if (!b.event_id) return res.status(400).end();
  if (!process.env.META_CAPI_TOKEN) { console.error('meta-lead: falta META_CAPI_TOKEN'); return res.status(503).end(); }

  const ck = cookies(req.headers.cookie);
  const email = String(b.email || '').trim().toLowerCase();
  const phone = String(b.phone || '').replace(/\D/g, '');
  const fn = String(b.first_name || '').trim().toLowerCase();
  const ln = String(b.last_name || '').trim().toLowerCase();

  const payload = {
    data: [{
      event_name: 'Lead',
      event_time: Math.floor(Date.now() / 1000),
      event_id: String(b.event_id),
      action_source: 'website',
      event_source_url: b.event_source_url,
      user_data: {
        em: lista(email), ph: lista(phone), fn: lista(fn), ln: lista(ln),
        client_ip_address: String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || undefined,
        client_user_agent: req.headers['user-agent'],
        fbp: ck._fbp, fbc: ck._fbc
      }
    }],
    access_token: process.env.META_CAPI_TOKEN
  };
  if (process.env.META_TEST_EVENT_CODE) payload.test_event_code = process.env.META_TEST_EVENT_CODE;

  try {
    const r = await fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (!r.ok) console.error('meta-lead', r.status, await r.text());
    return res.status(r.ok ? 204 : 502).end();
  } catch (e) {
    console.error('meta-lead', e);
    return res.status(502).end();
  }
};
