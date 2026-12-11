const crypto = require('crypto');
const { CF_ACCOUNT_ID, CF_D1_DATABASE_ID, CF_API_TOKEN, ADMIN_PASSWORD, SESSION_SECRET } = process.env;

// Executa uma consulta no D1 pela API REST da Cloudflare.
async function d1(sql, params = []) {
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${CF_ACCOUNT_ID}/d1/database/${CF_D1_DATABASE_ID}/query`, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + CF_API_TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify({ sql, params }),
  });
  const j = await r.json();
  if (!j.success) throw new Error('D1: ' + JSON.stringify(j.errors));
  return j.result[0]; // { results, meta }
}

// Tamanho atual do banco em bytes (o D1 informa em meta.size_after). null se não vier na resposta.
async function dbSize() {
  const r = await d1('SELECT 1');
  return typeof r.meta?.size_after === 'number' ? r.meta.size_after : null;
}
// Limite do plano gratuito do D1 é 500 MB. Paramos de aceitar fotos antes disso para sobrar espaço para as reservas.
const MB = 1024 * 1024;
const DB_MAX = 500 * MB;
const PHOTO_LIMIT = (Number(process.env.PHOTO_DB_LIMIT_MB) || 450) * MB;

const sign = (p) => crypto.createHmac('sha256', SESSION_SECRET).update(p).digest('hex');
const makeToken = () => { const p = String(Date.now() + 12 * 3600e3); return p + '.' + sign(p); };
function isAdmin(req) {
  const m = /(?:^|;\s*)van_admin=([^;]+)/.exec(req.headers.cookie || '');
  if (!m || !SESSION_SECRET) return false;
  const [p, s] = m[1].split('.');
  if (!p || !s || +p < Date.now()) return false;
  const a = Buffer.from(s), b = Buffer.from(sign(p));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
const hash = (x) => crypto.createHash('sha256').update(String(x)).digest();
const checkPassword = (x) => !!ADMIN_PASSWORD && crypto.timingSafeEqual(hash(x), hash(ADMIN_PASSWORD));

const todayBR = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const MAX = { gerente: 100, agencia: 100, contato: 120, evento: 150, local: 200, obs: 500 };
function clean(b = {}) {
  const v = {};
  for (const k in MAX) {
    v[k] = String(b[k] ?? '').trim();
    if (v[k].length > MAX[k]) return { error: 'Texto muito longo no campo ' + k + '.' };
  }
  v.start = String(b.start || ''); v.end = String(b.end || '');
  if (!v.gerente || !v.agencia || !v.contato || !v.evento || !v.local) return { error: 'Preencha todos os campos obrigatórios.' };
  if (!DATE.test(v.start) || !DATE.test(v.end) || v.end < v.start) return { error: 'Período inválido.' };
  if (Date.parse(v.end) - Date.parse(v.start) > 31 * 864e5) return { error: 'O período máximo é de 31 dias.' };
  return { v };
}

// Insere só se não houver conflito (atômico). Retorna o id ou null.
async function insertBooking(v, status, manual) {
  const id = crypto.randomUUID();
  const r = await d1(
    `INSERT INTO bookings (id,data_inicio,data_fim,gerente,agencia,contato,evento,local,obs,status,manual)
     SELECT ?,?,?,?,?,?,?,?,?,?,?
     WHERE NOT EXISTS (SELECT 1 FROM bookings WHERE status!='recusada' AND data_inicio<=? AND data_fim>=?)`,
    [id, v.start, v.end, v.gerente, v.agencia, v.contato, v.evento, v.local, v.obs, status, manual ? 1 : 0, v.end, v.start]);
  return r.meta.changes > 0 ? id : null;
}

async function sendImage(res, id, onlyPublished) {
  const r = await d1(`SELECT mime,data FROM photos WHERE id=?${onlyPublished ? " AND status='publicada'" : ''}`, [id]);
  const p = r.results[0];
  if (!p) return res.status(404).end();
  res.setHeader('Content-Type', p.mime);
  res.setHeader('Cache-Control', onlyPublished ? 'public, max-age=86400' : 'private, no-store');
  res.status(200).send(Buffer.from(p.data, 'base64'));
}

// Imagem enviada como data URL (JPEG/PNG/WebP, já reduzida no navegador). Retorna { mime, data } ou null.
function parseImage(x) {
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(x || '');
  return m && m[2].length <= 700e3 ? { mime: m[1], data: m[2] } : null;
}
// Legenda da foto: evento, local/cidade e período.
function photoMeta(b = {}) {
  const ini = DATE.test(b.inicio || '') ? b.inicio : '';
  const fim = ini && DATE.test(b.fim || '') && b.fim >= ini ? b.fim : ini;
  return { nome: String(b.nome || '').trim().slice(0, 100), evento: String(b.evento || '').trim().slice(0, 150), local: String(b.local || '').trim().slice(0, 150), ini, fim };
}
async function photoSpaceError() {
  const used = await dbSize();
  return used !== null && used >= PHOTO_LIMIT ? 'O espaço para fotos está cheio. Remova fotos antigas no painel.' : '';
}

// ROI: campos de negócios. money = valor em reais; os demais são quantidades.
const ROI_FIELDS = [
  ['visitantes', 'Número estimado de visitantes', 'int'],
  ['contas', 'Número de abertura de contas', 'int'],
  ['consorcios', 'Valor total em consórcios', 'money'],
  ['protocolado', 'Valor total protocolado', 'money'],
  ['credito_comercial', 'Crédito comercial', 'money'],
  ['credito_repasse', 'Crédito de repasse', 'money'],
  ['propostas', 'Número de propostas protocoladas', 'int'],
  ['leads', 'Quantidade de leads coletados', 'int'],
];
const ROI_MONEY = ROI_FIELDS.filter(f => f[2] === 'money').map(f => f[0]);
const num = (x, int) => { const n = Number(x); return Number.isFinite(n) && n >= 0 && n < 1e12 ? (int ? Math.round(n) : Math.round(n * 100) / 100) : 0; };
function cleanRoi(b = {}) {
  if (!Array.isArray(b.custos) || b.custos.length > 60) return { error: 'Lista de custos inválida.' };
  const custos = b.custos.map(c => ({ desc: String(c && c.desc || '').trim().slice(0, 120), valor: num(c && c.valor) }))
    .filter(c => c.desc || c.valor);
  if (custos.some(c => !c.desc)) return { error: 'Informe a descrição de todos os custos.' };
  const negocios = {};
  for (const [k, , t] of ROI_FIELDS) negocios[k] = num(b.negocios && b.negocios[k], t === 'int');
  const retorno = Array.isArray(b.retorno) ? ROI_MONEY.filter(k => b.retorno.includes(k)) : ROI_MONEY.slice();
  return { v: { custos, negocios, retorno } };
}

module.exports = { d1, dbSize, DB_MAX, PHOTO_LIMIT, clean, insertBooking, sendImage, isAdmin, makeToken, checkPassword, todayBR,
  parseImage, photoMeta, photoSpaceError, ROI_FIELDS, ROI_MONEY, cleanRoi };
