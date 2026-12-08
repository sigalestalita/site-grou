/* Análise de atendimento das SDRs (grougp.com/analise-sdr/).
   Entrada: e-mail @grougp.com.br + a senha da análise, combinada com a gestão.
   Os dados (conversas de leads e avaliação de pessoas) ficam em api/_analise-sdr/dados.bin, cifrados com
   AES-256-GCM e chave derivada da senha (scrypt). O arquivo fica fora da pasta pública e o código não guarda
   a senha nem um hash dela: a senha certa é a que consegue abrir o arquivo. Para trocar a senha ou os dados,
   gere o arquivo de novo com scripts/cifrar-analise-sdr.mjs.
   Não é uma função própria (o plano da Vercel limita a 12): /api/analise-sdr/ é reescrito para
   /api/acesso?analise=sdr, e acesso.js repassa para cá. */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');
const c = require('./_comum');

const ARQ = path.join(__dirname, '_analise-sdr', 'dados.bin');
const MAGICO = Buffer.from('GSDR1');
const DOMINIO = /^[a-z0-9._%+-]+@grougp\.com\.br$/;
const MAX_FALHAS = 5, JANELA_MS = 15 * 60000;
const falhas = new Map(); // chave (ip ou e-mail) -> { n, ate }

function bloqueado(k) { const f = falhas.get(k); return f && f.n >= MAX_FALHAS && f.ate > Date.now(); }
function falhou(k) {
  const f = falhas.get(k);
  const n = f && f.ate > Date.now() ? f.n + 1 : 1;
  falhas.set(k, { n, ate: Date.now() + JANELA_MS });
}

function abre(senha) {
  const b = fs.readFileSync(ARQ);
  if (!b.subarray(0, 5).equals(MAGICO)) throw new Error('arquivo inválido');
  const sal = b.subarray(5, 21), iv = b.subarray(21, 33), tag = b.subarray(33, 49), cifrado = b.subarray(49);
  const chave = crypto.scryptSync(String(senha), sal, 32, { N: 16384, r: 8, p: 1 });
  const d = crypto.createDecipheriv('aes-256-gcm', chave, iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(cifrado), d.final()]); // JSON comprimido com gzip
}

module.exports = async (req, res) => {
  res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
  if (req.method !== 'POST') return c.responde(res, 405, { erro: 'Método não permitido.' });
  if (!c.origemPermitida(req)) return c.responde(res, 403, { erro: 'Origem não permitida.' });
  const b = c.corpoJson(req);
  const email = String(b.email || '').trim().toLowerCase().slice(0, 120);
  const senha = String(b.senha || '').slice(0, 200);
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'sem-ip';
  if (!email || !senha) return c.responde(res, 400, { erro: 'Informe e-mail e senha.' });
  if (!DOMINIO.test(email)) return c.responde(res, 403, { erro: 'Use o seu e-mail @grougp.com.br.' });
  if (bloqueado('ip:' + ip) || bloqueado('e:' + email)) return c.responde(res, 429, { erro: 'Muitas tentativas. Tente de novo em 15 minutos.' });
  let gz;
  try { gz = abre(senha); } catch (e) {
    falhou('ip:' + ip); falhou('e:' + email);
    return c.responde(res, 401, { erro: 'E-mail ou senha não conferem.' });
  }
  falhas.delete('e:' + email);
  console.log('analise-sdr: acesso de', email);
  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  // o arquivo já é gzip: vai comprimido, para ficar bem abaixo do limite de resposta da função (4,5 MB)
  const aceitaGzip = /\bgzip\b/.test(String(req.headers['accept-encoding'] || ''));
  if (aceitaGzip) { res.setHeader('Content-Encoding', 'gzip'); res.setHeader('Vary', 'Accept-Encoding'); return res.end(gz); }
  res.end(zlib.gunzipSync(gz));
};
/* usados pelo chat da análise (_analise_chat.js) */
module.exports.abre = abre;
module.exports.bloqueado = bloqueado;
module.exports.falhou = falhou;
module.exports.DOMINIO = DOMINIO;
