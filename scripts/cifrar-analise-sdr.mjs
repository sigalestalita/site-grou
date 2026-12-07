// Gera api/_analise-sdr/dados.bin a partir do JSON da análise (já comprimido com gzip).
// Uso: ANALISE_SDR_SENHA='...' node scripts/cifrar-analise-sdr.mjs <dados.json.gz>
// A senha vem só da variável de ambiente: não a escreva em arquivo nem no histórico do git.
import { readFileSync, writeFileSync } from 'node:fs';
import { randomBytes, scryptSync, createCipheriv } from 'node:crypto';

const senha = process.env.ANALISE_SDR_SENHA;
const origem = process.argv[2];
if (!senha || !origem) { console.error('uso: ANALISE_SDR_SENHA=... node scripts/cifrar-analise-sdr.mjs <dados.json.gz>'); process.exit(1); }
const gz = readFileSync(origem);
if (gz[0] !== 0x1f || gz[1] !== 0x8b) { console.error('o arquivo precisa estar em gzip'); process.exit(1); }
const sal = randomBytes(16), iv = randomBytes(12);
const chave = scryptSync(senha, sal, 32, { N: 16384, r: 8, p: 1 });
const cifra = createCipheriv('aes-256-gcm', chave, iv);
const corpo = Buffer.concat([cifra.update(gz), cifra.final()]);
writeFileSync('api/_analise-sdr/dados.bin', Buffer.concat([Buffer.from('GSDR1'), sal, iv, cifra.getAuthTag(), corpo]));
console.log('api/_analise-sdr/dados.bin gravado (' + Math.round(corpo.length / 1024) + ' KB)');
