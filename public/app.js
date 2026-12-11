const C = window.VAN, $ = s => document.querySelector(s);
function el(t, p = {}, ...k) { const e = document.createElement(t); for (const a in p) { if (a === 'class') e.className = p[a]; else if (a.startsWith('on')) e[a] = p[a]; else e.setAttribute(a, p[a]) } k.flat().forEach(c => e.append(c)); return e }
const pad = n => String(n).padStart(2, '0'), iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const parse = s => new Date(s + 'T00:00:00'), fmt = s => parse(s).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '');
const range = b => b.start === b.end ? fmt(b.start) : fmt(b.start) + ' a ' + fmt(b.end);
const today = iso(new Date());
let cur = new Date(); cur.setDate(1);
let ready = false, bookings = [], media = [];
const store = { get(k) { try { return localStorage.getItem(k) } catch (e) { return null } }, set(k, v) { try { localStorage.setItem(k, v) } catch (e) { } } };
async function api(path, opt) { const r = await fetch(path, opt); const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.error || 'Erro'), { status: r.status }); return j }
const post = (path, body) => api(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const pend = b => b.status === 'pendente';

const ag = $('#agencia'); ag.append(el('option', { value: '', disabled: '', selected: '' }, 'Selecione')); C.AGENCIAS.forEach(a => ag.append(el('option', { value: a }, a)));

/* Agenda */
function renderCal() {
  $('#mes').textContent = cur.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  const g = $('#grid'); g.replaceChildren();
  ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].forEach(x => g.append(el('span', { class: 'wd', 'aria-hidden': 'true' }, x)));
  const y = cur.getFullYear(), m = cur.getMonth(), first = new Date(y, m, 1).getDay(), n = new Date(y, m + 1, 0).getDate();
  for (let i = 0; i < first; i++) g.append(el('span'));
  const a = $('#start').value, z = $('#end').value;
  for (let d = 1; d <= n; d++) {
    const s = iso(new Date(y, m, d)), b = bookings.find(b => s >= b.start && s <= b.end);
    const c = 'd' + (b ? (pend(b) ? ' pend' : ' busy') : '') + (s === today ? ' today' : '') + (a && s >= a && s <= (z || a) ? ' sel' : '');
    const x = el('button', { type: 'button', class: c, 'aria-label': d + ' de ' + cur.toLocaleDateString('pt-BR', { month: 'long' }) + (b ? (pend(b) ? ', em análise' : ', reservada') : ', livre') }, String(d));
    if (s < today && !b) x.disabled = true;
    x.onclick = () => pick(s, b); g.append(x);
  }
}
function pick(s, b) {
  const inf = $('#info');
  if (b) { inf.textContent = pend(b) ? 'Este período está em análise para outra solicitação.' : 'Reservada: ' + b.evento + ' (' + b.agencia + '), ' + b.local + ', ' + range(b) + '.'; return }
  inf.textContent = '';
  const a = $('#start'), z = $('#end');
  if (!a.value || a.value !== z.value || s <= a.value) { a.value = s; z.value = s } else z.value = s;
  renderCal();
}
function renderList() {
  const ul = $('#lista'); ul.replaceChildren();
  const up = bookings.filter(b => b.end >= today);
  if (!up.length) { ul.append(el('li', {}, el('span', {}, ready ? 'Nenhuma reserva futura. A van está livre.' : 'Carregando agenda…'))); return }
  up.forEach(b => ul.append(el('li', {}, el('span', {}, el('b', {}, range(b) + ' · ' + (pend(b) ? 'Em análise' : b.evento)), el('small', {}, b.agencia + ' · ' + b.local)))));
}
function renderHero() {
  const nx = bookings.filter(b => b.status === 'aprovada' && b.end >= today)[0];
  $('#prox').replaceChildren(...(!ready ? [] : nx ? ['Próximo evento: ', el('b', {}, nx.evento), ' · ' + range(nx)] : ['Nenhum evento agendado no momento.']));
}

/* Galeria e tutoriais */
const ICON_PIN = '<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>';
const ICON_CAL = '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>';
const icon = p => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = p; return s };
const fmtLong = s => parse(s).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }).replace(/\./g, '');
function periodo(a, z) {
  if (!a) return ''; if (!z || z === a) return fmtLong(a);
  const A = parse(a), Z = parse(z);
  if (A.getFullYear() !== Z.getFullYear()) return fmtLong(a) + ' a ' + fmtLong(z);
  if (A.getMonth() === Z.getMonth()) return pad(A.getDate()) + ' a ' + fmtLong(z);
  return fmt(a) + ' a ' + fmtLong(z);
}
// Carrossel: fotos publicadas pelo painel. Enquanto nenhuma foto for publicada, mostra as fotos fixas do config.js.
function renderMedia() {
  const g = $('#gal'); g.replaceChildren();
  // Fotos fixas do config.js só aparecem enquanto nada foi publicado; vídeos do config.js aparecem sempre, no fim.
  const fotos = media.length ? media.map(m => ({ url: '/api/media?id=' + encodeURIComponent(m.id), type: 'image', title: m.title, local: m.local, inicio: m.data_inicio, fim: m.data_fim }))
    : C.EVENTOS.filter(e => e.type !== 'video');
  const all = fotos.concat(C.EVENTOS.filter(e => e.type === 'video'));
  if (!all.length) { g.append(el('div', { class: 'empty' }, 'Em breve, as fotos e os vídeos dos eventos aparecem aqui.')); navUpdate(); return }
  all.forEach(m => {
    const cap = el('figcaption', {}, el('b', {}, m.title || 'Van de Negócios Cresol'));
    if (m.local) cap.append(el('span', {}, icon(ICON_PIN), m.local));
    if (m.inicio) cap.append(el('span', {}, icon(ICON_CAL), periodo(m.inicio, m.fim)));
    g.append(el('figure', {}, m.type === 'video' ? el('video', { src: m.url, controls: '', preload: 'metadata' }) : el('img', { src: m.url, alt: m.title ? 'Foto do evento ' + m.title : 'Van de Negócios em evento', loading: 'lazy' }), cap));
  });
  g.scrollLeft = 0; navUpdate();
}
function navUpdate() {
  const g = $('#gal'), over = g.scrollWidth > g.clientWidth + 4;
  $('#gnav').hidden = !over;
  $('#gp').disabled = g.scrollLeft < 4; $('#gn').disabled = g.scrollLeft + g.clientWidth >= g.scrollWidth - 4;
}
function slide(dir) { const g = $('#gal'), f = g.querySelector('figure'); if (!f) return; g.scrollBy({ left: dir * (f.getBoundingClientRect().width + 16), behavior: 'smooth' }) }
$('#gp').onclick = () => slide(-1); $('#gn').onclick = () => slide(1);
$('#gal').addEventListener('scroll', navUpdate, { passive: true });
$('#gal').addEventListener('keydown', e => { if (e.key === 'ArrowRight') { e.preventDefault(); slide(1) } if (e.key === 'ArrowLeft') { e.preventDefault(); slide(-1) } });
const galRO = new ResizeObserver(navUpdate); galRO.observe($('#gal'));
function renderTuts() {
  const g = $('#tut'); g.replaceChildren();
  if (!C.TUTORIAIS.length) { g.append(el('div', { class: 'empty' }, 'Os vídeos tutoriais, como o de abertura do toldo, serão publicados aqui.')); return }
  C.TUTORIAIS.forEach(t => {
    const isL = /^https:\/\//.test(t.url);
    const b = el('div', { class: 'b' }, el('b', {}, t.title), el('div', { style: 'color:var(--mu)' }, t.desc || ''));
    if (isL) b.append(el('a', { href: t.url, target: '_blank', rel: 'noopener' }, t.yt ? 'Assistir no YouTube' : 'Assistir ao vídeo'));
    let top = '';
    if (!isL) top = el('video', { src: t.url, controls: '', preload: 'metadata' });
    else if (t.yt) { top = el('a', { class: 'poster', href: t.url, target: '_blank', rel: 'noopener', 'aria-label': 'Assistir: ' + t.title }); top.innerHTML = '<svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="44" fill="none" stroke="#F58220" stroke-width="10"/><path d="M50 40 80 60 50 80z" fill="#fff"/></svg>' }
    g.append(el('div', {}, top, b));
  });
}
function renderAll() { renderCal(); renderList(); renderHero(); renderMedia(); renderTuts() }
async function load() {
  const av = $('#aviso');
  try { [bookings, media] = await Promise.all([api('/api/bookings'), api('/api/media')]); ready = true; av.hidden = true }
  catch (e) { av.hidden = false; av.textContent = 'Não foi possível carregar a agenda agora. Você pode enviar o pedido por e-mail para ' + C.EMAIL + '.' }
  renderAll();
}
$('#prev').onclick = () => { cur.setMonth(cur.getMonth() - 1); renderCal() };
$('#next').onclick = () => { cur.setMonth(cur.getMonth() + 1); renderCal() };
['start', 'end'].forEach(i => $('#' + i).addEventListener('change', () => { const a = $('#start').value; if (a) cur = new Date(parse(a).getFullYear(), parse(a).getMonth(), 1); renderCal() }));
['gerente', 'agencia', 'contato'].forEach(i => { const v = store.get('van_' + i); if (v) $('#' + i).value = v });
$('#start').min = $('#end').min = $('#qs').min = $('#qe').min = today;

/* Barra rápida de datas no topo */
$('#qs').onchange = () => { const z = $('#qe'); z.min = $('#qs').value || today; if (!z.value || z.value < $('#qs').value) z.value = $('#qs').value };
$('#qgo').onclick = () => {
  const a = $('#qs').value;
  if (a) { $('#start').value = a; $('#end').value = $('#qe').value || a; $('#start').dispatchEvent(new Event('change')) }
  $('#agenda').scrollIntoView();
};

/* Pedido de reserva */
$('#f').addEventListener('submit', async e => {
  e.preventDefault(); const msg = $('#msg'); msg.className = 'msg err';
  const v = {}; ['gerente', 'agencia', 'contato', 'evento', 'local', 'start', 'end', 'obs'].forEach(k => v[k] = $('#' + k).value.trim());
  if (!v.gerente || !v.agencia || !v.contato || !v.evento || !v.local || !v.start || !v.end) { msg.textContent = 'Preencha todos os campos, exceto observações.'; return }
  if (v.end < v.start) { msg.textContent = 'A data final não pode ser anterior à data inicial.'; return }
  if (v.start < today) { msg.textContent = 'Escolha uma data a partir de hoje.'; return }
  const h = bookings.find(b => !(v.end < b.start || v.start > b.end));
  if (h) { msg.textContent = 'A van já está reservada ou em análise em ' + range(h) + '. Escolha outro período.'; return }
  ['gerente', 'agencia', 'contato'].forEach(k => store.set('van_' + k, v[k]));
  $('#go').disabled = true;
  try {
    await post('/api/bookings', v);
    msg.className = 'msg ok'; msg.textContent = 'Solicitação enviada para aprovação. O período aparece como "em análise" até a confirmação.';
    $('#f').reset(); $('#start').value = $('#end').value = ''; ['gerente', 'agencia', 'contato'].forEach(k => { const x = store.get('van_' + k); if (x) $('#' + k).value = x });
    await load();
  } catch (x) { msg.textContent = x.status ? x.message : 'Não foi possível enviar. Tente novamente ou escreva para ' + C.EMAIL + '.'; if (x.status === 409) load() }
  $('#go').disabled = false;
});

/* Envio de fotos (popup). Reduzidas no navegador (máx. 1280 px, ~500 KB) para economizar o espaço do banco. */
async function shrink(f) {
  const bm = await createImageBitmap(f), s = Math.min(1, 1280 / Math.max(bm.width, bm.height));
  const c = document.createElement('canvas'); c.width = Math.round(bm.width * s); c.height = Math.round(bm.height * s);
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bm, 0, 0, c.width, c.height);
  for (const q of [.8, .7, .6, .5, .4]) { const u = c.toDataURL('image/jpeg', q); if (u.length < 680e3) return u }
  throw new Error('grande');
}
const isHeic = f => /image\/hei[cf]/i.test(f.type) || /\.hei[cf]$/i.test(f.name);
const isVid = f => /^video\//.test(f.type) || /\.(mp4|webm|mov|m4v)$/i.test(f.name);
$('#sbo').onclick = () => { $('#sm').textContent = ''; $('#dlg').showModal() };
$('#sx').onclick = () => $('#dlg').close();
$('#sd').onchange = () => { const e = $('#sd2'); e.min = $('#sd').value; if (!e.value || e.value < $('#sd').value) e.value = $('#sd').value };
$('#sb').onclick = async () => {
  const m = $('#sm'), fs = [...$('#sf').files]; m.className = 'msg';
  if (!fs.length) { m.textContent = 'Selecione ao menos uma foto.'; return }
  const di = $('#sd').value, df = $('#sd2').value || di;
  if (di && df < di) { m.className = 'msg err'; m.textContent = 'A data final do evento não pode ser anterior à data de início.'; return }
  $('#sb').disabled = true;
  const ok = [], heic = [], vid = [], falha = []; let parar = '';
  for (const f of fs) {
    if (isVid(f)) { vid.push(f.name); continue }
    m.textContent = 'Enviando ' + f.name + '…';
    let img;
    try { img = await shrink(f) } catch (x) { (isHeic(f) ? heic : falha).push(f.name); continue }
    try { await post('/api/photos', { nome: $('#sn').value.trim(), evento: $('#se').value.trim(), local: $('#sl').value.trim(), inicio: di, fim: di ? df : '', image: img }); ok.push(f.name) }
    catch (x) { if (x.status === 507 || x.status === 429) { parar = x.message; break } falha.push(f.name) }
  }
  const t = [];
  if (ok.length) t.push(ok.length === 1 ? 'Recebemos 1 foto. Ela será analisada antes de aparecer na galeria.' : 'Recebemos ' + ok.length + ' fotos. Elas serão analisadas antes de aparecer na galeria.');
  if (heic.length) t.push('Não foi possível abrir ' + heic.join(', ') + ': fotos de iPhone em formato HEIC não abrem neste navegador. Envie essas fotos direto pelo iPhone ou, no iPhone, ative Ajustes > Câmera > Formatos > Mais Compatível.');
  if (vid.length) t.push(vid.join(', ') + ': vídeos não são enviados por aqui. Mande o arquivo para ' + C.EMAIL + '.');
  if (falha.length) t.push('Não foi possível enviar ' + falha.join(', ') + '. Use fotos nos formatos JPG, PNG ou WebP.');
  if (parar) t.push(parar);
  const erro = heic.length || vid.length || falha.length || parar;
  m.className = 'msg ' + (erro ? 'err' : 'ok'); m.textContent = t.join(' ');
  if (!erro) { $('#sf').value = '';['sn', 'se', 'sl', 'sd', 'sd2'].forEach(i => $('#' + i).value = ''); setTimeout(() => $('#dlg').close(), 2200) }
  $('#sb').disabled = false;
};

/* Checklist */
const items = [['4x', 'WindBanners (base, hastes e tecido)'], ['1x', 'Balão inflável'], ['2x', 'Extensões elétricas de 5 m'], ['1x', 'Extensão elétrica de 10 m'], ['1x', 'Controles do ar-condicionado e da TV'], ['1x', 'Antena Starlink'], ['2x', 'Mesas de madeira'], ['8x', 'Cadeiras de madeira'], ['2x', 'Poltronas'], ['1x', 'Cadeira de rodinhas'], ['1x', 'Kit de primeiros socorros (ao lado do micro-ondas)']];
let done = {}; try { done = JSON.parse(store.get('van_ck') || '{}') } catch (e) { }
function renderCk() {
  const ul = $('#ck'); ul.replaceChildren();
  items.forEach((it, i) => { const cb = el('input', { type: 'checkbox' }); cb.checked = !!done[i]; cb.onchange = () => { done[i] = cb.checked; store.set('van_ck', JSON.stringify(done)); prog() }; ul.append(el('li', {}, el('label', {}, cb, el('em', {}, it[0]), el('span', {}, it[1])))) });
  prog();
}
function prog() { const n = items.filter((_, i) => done[i]).length; $('#prog').textContent = n + ' de ' + items.length + ' itens conferidos'; $('#pb').style.width = (n / items.length * 100) + '%' }
$('#rst').onclick = () => { done = {}; store.set('van_ck', '{}'); renderCk() };
renderCk(); renderAll(); load(); setInterval(load, 60000);
