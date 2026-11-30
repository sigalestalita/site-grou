/* Painel de acessos do grougp.com.br (/gestao/acessos/): Google (Search Console), site (Analytics) e anúncios (Meta).
   Mesmo modelo do painel do Lumi. Credenciais só por variáveis de ambiente na Vercel, nada de chave no código:
     GOOGLE_SERVICE_ACCOUNT_JSON  JSON da conta de serviço do Google (inteiro ou em base64), com acesso de leitor no GA4 e no Search Console
     GA4_PROPERTY_ID              número da propriedade GA4 da Grou (Admin → Detalhes da propriedade)
     GSC_SITE                     propriedade do Search Console (padrão: sc-domain:grougp.com.br)
     META_ACCESS_TOKEN            token da Meta só com ads_read, gerado no Business Manager da Grou
     META_AD_ACCOUNT_ID           número da conta de anúncios da Grou (com ou sem "act_")
   Cada parte carrega sozinha: se uma faltar ou falhar, as outras aparecem. */
const { createSign } = require('crypto');
const { env } = require('./_comum');

const DATA = /^\d{4}-\d{2}-\d{2}$/;
const hojeBR = (agora = new Date()) => new Date(agora.getTime() - 3 * 3600e3).toISOString().slice(0, 10);
const somaDias = (d, n) => { const t = new Date(d + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };

/* período pedido: datas reais, em ordem, até hoje e no máximo 16 meses (limite do Search Console) */
function validarPeriodo(de, ate, agora = new Date()) {
  const a = String(de || ''), b = String(ate || '');
  if (!DATA.test(a) || !DATA.test(b) || Number.isNaN(Date.parse(a)) || Number.isNaN(Date.parse(b))) return { erro: 'Período inválido' };
  if (a > b) return { erro: 'A data inicial é depois da final' };
  if (b > hojeBR(agora)) return { erro: 'A data final é depois de hoje' };
  if (a < somaDias(hojeBR(agora), -490)) return { erro: 'O Google guarda só os últimos 16 meses' };
  return { de: a, ate: b };
}

const n = (v) => (v == null || v === '' ? 0 : Number(v) || 0);

/* ---------- Google Analytics ---------- */
function linhasGA(r) {
  const dims = ((r && r.dimensionHeaders) || []).map((h) => h.name);
  const mets = ((r && r.metricHeaders) || []).map((h) => h.name);
  return ((r && r.rows) || []).map((row) => {
    const o = {};
    dims.forEach((d, i) => { o[d] = (row.dimensionValues && row.dimensionValues[i] && row.dimensionValues[i].value) || ''; });
    mets.forEach((m, i) => { o[m] = n(row.metricValues && row.metricValues[i] && row.metricValues[i].value); });
    return o;
  });
}
const dataGA = (d) => (/^\d{8}$/.test(d) ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}` : d);
const FONTE_IA = /chatgpt|openai|perplexity|gemini|bard|copilot|claude\.ai|anthropic|you\.com|phind|deepseek|meta\.ai/i;
const CANAIS = {
  'Organic Search': 'Busca orgânica', Direct: 'Acesso direto', Referral: 'Outros sites', 'Organic Social': 'Redes sociais',
  'Paid Social': 'Anúncios em redes', 'Paid Search': 'Anúncios no Google', Email: 'E-mail', Unassigned: 'Não identificado',
  'Organic Video': 'Vídeo', Display: 'Display', 'Cross-network': 'Várias redes', 'Paid Other': 'Outros anúncios', 'Organic Shopping': 'Compras',
};
function montarSite(relatorios) {
  const [dia, canal, fonte, pagina] = relatorios.map(linhasGA);
  const porDia = (dia || []).map((r) => ({ data: dataGA(String(r.date)), visitas: n(r.sessions), pessoas: n(r.totalUsers), paginas: n(r.screenPageViews) }))
    .sort((a, b) => a.data.localeCompare(b.data));
  const canais = (canal || []).map((r) => ({ canal: CANAIS[String(r.sessionDefaultChannelGroup)] || String(r.sessionDefaultChannelGroup || 'Não identificado'), visitas: n(r.sessions) }))
    .sort((a, b) => b.visitas - a.visitas);
  const fontesIa = (fonte || []).filter((r) => FONTE_IA.test(String(r.sessionSource))).map((r) => ({ fonte: String(r.sessionSource), visitas: n(r.sessions) }))
    .sort((a, b) => b.visitas - a.visitas);
  const paginas = (pagina || []).map((r) => ({ pagina: String(r.pagePath), visualizacoes: n(r.screenPageViews) }))
    .sort((a, b) => b.visualizacoes - a.visualizacoes).slice(0, 20);
  const total = {
    visitas: porDia.reduce((s, d) => s + d.visitas, 0),
    pessoas: porDia.reduce((s, d) => s + d.pessoas, 0),
    paginas: porDia.reduce((s, d) => s + d.paginas, 0),
  };
  return { porDia, canais, ia: { visitas: fontesIa.reduce((s, f) => s + f.visitas, 0), fontes: fontesIa }, paginas, total };
}

/* ---------- Search Console ---------- */
function montarGoogle(dias, buscas, paginas) {
  const linha = (r) => ({ cliques: n(r.clicks), aparicoes: n(r.impressions), posicao: Math.round(n(r.position) * 10) / 10 });
  const porDia = dias.map((r) => Object.assign({ data: (r.keys && r.keys[0]) || '' }, linha(r))).sort((a, b) => a.data.localeCompare(b.data));
  const aparicoes = porDia.reduce((s, d) => s + d.aparicoes, 0);
  const cliques = porDia.reduce((s, d) => s + d.cliques, 0);
  const posicao = aparicoes ? Math.round((dias.reduce((s, r) => s + n(r.position) * n(r.impressions), 0) / aparicoes) * 10) / 10 : null;
  return {
    porDia,
    buscas: buscas.map((r) => Object.assign({ busca: (r.keys && r.keys[0]) || '' }, linha(r))).sort((a, b) => b.aparicoes - a.aparicoes),
    paginas: paginas.map((r) => Object.assign({ pagina: (r.keys && r.keys[0]) || '' }, linha(r))).sort((a, b) => b.aparicoes - a.aparicoes),
    total: { cliques, aparicoes, posicao },
  };
}

/* ---------- Meta Ads ---------- */
const acao = (r, tipo) => n(((r.actions || []).find((a) => a.action_type === tipo) || {}).value);
function montarAnuncios(dias, campanhas) {
  const porDia = dias.map((r) => ({ data: r.date_start || '', investimento: n(r.spend), impressoes: n(r.impressions), cliques: n(r.inline_link_clicks) }))
    .sort((a, b) => a.data.localeCompare(b.data));
  const lista = campanhas.map((r) => ({
    campanha: r.campaign_name || '', investimento: n(r.spend), alcance: n(r.reach), cliques: n(r.inline_link_clicks),
    visitasSite: acao(r, 'landing_page_view'), leads: acao(r, 'lead'),
  })).sort((a, b) => b.investimento - a.investimento);
  const total = {
    investimento: Math.round(lista.reduce((s, c) => s + c.investimento, 0) * 100) / 100,
    cliques: lista.reduce((s, c) => s + c.cliques, 0),
    visitasSite: lista.reduce((s, c) => s + c.visitasSite, 0),
    leads: lista.reduce((s, c) => s + c.leads, 0),
  };
  return { porDia, campanhas: lista, total };
}

/* ---------- acesso às APIs ---------- */
let tokenGoogle = null;
function contaServico() {
  const cru = env('GOOGLE_SERVICE_ACCOUNT_JSON');
  if (!cru) throw new Error('Falta configurar a conta de serviço do Google (GOOGLE_SERVICE_ACCOUNT_JSON)');
  const j = JSON.parse(cru.startsWith('{') ? cru : Buffer.from(cru, 'base64').toString('utf8'));
  if (!j.client_email || !j.private_key) throw new Error('A conta de serviço do Google está incompleta (falta client_email ou private_key)');
  return { client_email: j.client_email, private_key: String(j.private_key).replace(/\\n/g, '\n') };
}
async function tokenDoGoogle() {
  if (tokenGoogle && tokenGoogle.expira > Date.now() + 60e3) return tokenGoogle.valor;
  const sa = contaServico();
  const agora = Math.floor(Date.now() / 1000);
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const corpo = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({
    iss: sa.client_email, aud: 'https://oauth2.googleapis.com/token', iat: agora, exp: agora + 3600,
    scope: 'https://www.googleapis.com/auth/analytics.readonly https://www.googleapis.com/auth/webmasters.readonly',
  })}`;
  const assinatura = createSign('RSA-SHA256').update(corpo).sign(sa.private_key).toString('base64url');
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${corpo}.${assinatura}` }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) throw new Error(`O Google recusou a conta de serviço: ${j.error_description || r.status}`);
  tokenGoogle = { valor: j.access_token, expira: Date.now() + (j.expires_in || 3600) * 1000 };
  return j.access_token;
}
async function pedirJson(url, init, quem) {
  const r = await fetch(url, init);
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const msg = typeof j.error === 'string' ? j.error : j.error && j.error.message;
    throw new Error(`${quem}: ${msg || `erro ${r.status}`}`);
  }
  return j;
}
async function relatoriosAnalytics(de, ate) {
  const prop = env('GA4_PROPERTY_ID').replace(/\D/g, '');
  if (!prop) throw new Error('Falta configurar a propriedade do Google Analytics da Grou (GA4_PROPERTY_ID)');
  const token = await tokenDoGoogle();
  const datas = [{ startDate: de, endDate: ate }];
  const j = await pedirJson(`https://analyticsdata.googleapis.com/v1beta/properties/${prop}:batchRunReports`, {
    method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ requests: [
      { dateRanges: datas, dimensions: [{ name: 'date' }], metrics: [{ name: 'sessions' }, { name: 'totalUsers' }, { name: 'screenPageViews' }], limit: 1000 },
      { dateRanges: datas, dimensions: [{ name: 'sessionDefaultChannelGroup' }], metrics: [{ name: 'sessions' }], limit: 50 },
      { dateRanges: datas, dimensions: [{ name: 'sessionSource' }], metrics: [{ name: 'sessions' }], limit: 250, orderBys: [{ metric: { metricName: 'sessions' }, desc: true }] },
      { dateRanges: datas, dimensions: [{ name: 'pagePath' }], metrics: [{ name: 'screenPageViews' }], limit: 20, orderBys: [{ metric: { metricName: 'screenPageViews' }, desc: true }] },
    ] }),
  }, 'Google Analytics');
  return j.reports || [];
}
async function consultasSearchConsole(de, ate) {
  const site = encodeURIComponent(env('GSC_SITE') || 'sc-domain:grougp.com.br');
  const token = await tokenDoGoogle();
  const pedir = (dimensions, rowLimit) => pedirJson(
    `https://searchconsole.googleapis.com/webmasters/v3/sites/${site}/searchAnalytics/query`,
    { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ startDate: de, endDate: ate, dimensions, rowLimit }) },
    'Search Console',
  ).then((j) => j.rows || []);
  return Promise.all([pedir(['date'], 1000), pedir(['query'], 30), pedir(['page'], 30)]);
}
async function insightsMeta(de, ate) {
  const token = env('META_ACCESS_TOKEN');
  const conta = env('META_AD_ACCOUNT_ID').replace(/^act_/, '').replace(/\D/g, '');
  if (!token || !conta) throw new Error('Falta configurar a Meta da Grou (META_ACCESS_TOKEN e META_AD_ACCOUNT_ID)');
  const base = `https://graph.facebook.com/v21.0/act_${conta}/insights`;
  const comum = { time_range: JSON.stringify({ since: de, until: ate }), limit: '500' };
  const pedir = async (extra) => {
    const linhas = [];
    let url = `${base}?${new URLSearchParams(Object.assign({}, comum, extra))}`;
    for (let pagina = 0; url && pagina < 5; pagina++) {
      const j = await pedirJson(url, { headers: { Authorization: `Bearer ${token}` } }, 'Meta Ads');
      linhas.push(...(j.data || []));
      url = (j.paging && j.paging.next) || null;
    }
    return linhas;
  };
  return Promise.all([
    pedir({ level: 'account', time_increment: '1', fields: 'spend,impressions,inline_link_clicks' }),
    pedir({ level: 'campaign', fields: 'campaign_name,spend,impressions,reach,inline_link_clicks,actions' }),
  ]);
}

/* ---------- rota: GET /api/gestao?recurso=acessos&de=AAAA-MM-DD&ate=AAAA-MM-DD ---------- */
const cache = new Map();
const VALIDADE = 10 * 60e3;
const parte = async (f) => {
  try { return Object.assign({ ok: true }, await f()); } catch (e) {
    const erro = String((e && e.message) || e);
    return { ok: false, erro, configurar: /Falta configurar/.test(erro) };
  }
};

async function trata(req, res, responde) {
  if (req.method !== 'GET') return responde(res, 405, { erro: 'Use GET' });
  const q = new URL(req.url, 'https://grougp.com.br').searchParams;
  const p = validarPeriodo(q.get('de'), q.get('ate'));
  if (p.erro) return responde(res, 400, { erro: p.erro });
  const chave = `${p.de}|${p.ate}`;
  const guardado = cache.get(chave);
  if (guardado && Date.now() - guardado.em < VALIDADE && q.get('atualizar') !== '1') return responde(res, 200, guardado.dados);
  const [google, site, anuncios] = await Promise.all([
    parte(async () => { const [d, b, pg] = await consultasSearchConsole(p.de, p.ate); return montarGoogle(d, b, pg); }),
    parte(async () => montarSite(await relatoriosAnalytics(p.de, p.ate))),
    parte(async () => { const [d, c] = await insightsMeta(p.de, p.ate); return montarAnuncios(d, c); }),
  ]);
  const dados = { periodo: p, atualizado: new Date().toISOString(), google, site, anuncios };
  if (google.ok || site.ok || anuncios.ok) cache.set(chave, { em: Date.now(), dados });
  if (cache.size > 50) cache.delete(cache.keys().next().value);
  return responde(res, 200, dados);
}

module.exports = { trata, validarPeriodo, montarSite, montarGoogle, montarAnuncios, linhasGA, FONTE_IA };
