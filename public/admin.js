const C = window.VAN, R = window.ROI, $ = s => document.querySelector(s);
function el(t, p = {}, ...k) { const e = document.createElement(t); for (const a in p) { if (a === 'class') e.className = p[a]; else if (a.startsWith('on')) e[a] = p[a]; else e.setAttribute(a, p[a]) } k.flat().forEach(c => c !== '' && c != null && e.append(c)); return e }
const parse = s => new Date(s + 'T00:00:00');
const fmt = s => parse(s).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '');
const fmtY = s => parse(s).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }).replace(/\./g, '');
const range = b => b.start === b.end ? fmt(b.start) : fmt(b.start) + ' a ' + fmt(b.end);
const periodo = (a, z) => !a ? '' : (!z || z === a) ? fmtY(a) : fmt(a) + ' a ' + fmtY(z);
async function api(action, body, q = '') {
  const r = await fetch('/api/admin?action=' + action + q, body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.error || 'Erro'), { status: r.status }); return j;
}
const btn = (t, f, cls = '') => el('button', { class: 'btn s ' + cls, type: 'button', onclick: f }, t);
let bookings = [], photos = [], confirmId = null, editId = null;

/* ---------- Reservas ---------- */
const FD = [['gerente', 'Gerente ou responsável', 'text'], ['agencia', 'Agência', 'sel'], ['contato', 'Telefone ou e-mail', 'text'], ['evento', 'Nome da ação ou evento', 'text'], ['local', 'Local (cidade e endereço)', 'text'], ['obs', 'Observações', 'text'], ['start', 'Data inicial', 'date'], ['end', 'Data final', 'date']];
FD.forEach(([k, l, t]) => {
  const i = t === 'sel' ? el('select', { id: 'm_' + k }, el('option', { value: '', disabled: '', selected: '' }, 'Selecione'), C.AGENCIAS.map(a => el('option', { value: a }, a)))
    : el('input', { id: 'm_' + k, type: t === 'date' ? 'date' : 'text' });
  $('#mf').append(el('div', {}, el('label', { for: 'm_' + k }, l), i));
});
const tag = b => el('span', { class: 'tag' + (b.status === 'pendente' ? ' p' : b.status === 'recusada' ? ' r' : '') }, b.status === 'pendente' ? 'Em análise' : b.status === 'recusada' ? 'Recusada' : 'Aprovada');
async function act(fn, out = '#pmsg') { const m = $(out); m.className = 'msg'; m.textContent = ''; try { await fn(); await load() } catch (e) { if (e.status === 401) return showLogin(); m.className = 'msg err'; m.textContent = e.message } }
function row(b) {
  const info = [b.agencia, b.gerente, b.local, b.contato].filter(Boolean).join(' · ') + (b.obs ? ' · Obs.: ' + b.obs : '');
  const a = el('span', { class: 'row' });
  if (b.status === 'aprovada') a.append(btn(b.roi_status === 'finalizado' ? 'ROI · relatório' : b.roi_status === 'rascunho' ? 'ROI · rascunho' : 'ROI', () => openRoi(b), 'roi' + (b.roi_status === 'finalizado' ? ' ok' : '')));
  // Recusa é definitiva: reservas recusadas não têm botão de aprovar.
  if (b.status === 'pendente') a.append(btn('Aprovar', () => act(() => api('status', { id: b.id, status: 'aprovada' }))));
  if (b.status !== 'recusada') a.append(btn(b.status === 'aprovada' ? 'Cancelar evento' : 'Recusar', () => act(() => api('status', { id: b.id, status: 'recusada' }))));
  const c = confirmId === b.id;
  a.append(btn(c ? 'Confirmar exclusão' : 'Excluir', () => { if (!c) { confirmId = b.id; render(); return } confirmId = null; act(() => api('remove', { id: b.id })) }));
  return el('li', {}, el('span', {}, el('b', {}, range(b) + ' · ' + b.evento), tag(b), el('small', {}, info)), a);
}
function renderBookings() {
  const p = $('#pend'); p.replaceChildren();
  const pl = bookings.filter(b => b.status === 'pendente');
  if (!pl.length) p.append(el('li', {}, 'Nenhuma solicitação aguardando aprovação.')); pl.forEach(b => p.append(row(b)));
  const f = $('#flt').value, t = $('#todos'); t.replaceChildren();
  const al = bookings.filter(b => f === 'all' || b.status === f);
  if (!al.length) t.append(el('li', {}, 'Nenhum uso cadastrado.')); al.forEach(b => t.append(row(b)));
}

/* ---------- Fotos da página ---------- */
const pub = () => photos.filter(x => x.status === 'publicada'), off = () => photos.filter(x => x.status !== 'publicada');
const thumb = x => el('img', { class: 'thumb', src: '/api/admin?action=photo&id=' + encodeURIComponent(x.id), alt: '', loading: 'lazy' });
function capInfo(x) {
  return el('span', { class: 'info' }, el('b', {}, x.evento || 'Sem nome do evento'),
    x.status === 'publicada' ? '' : el('span', { class: 'tag ' + (x.nome === 'Painel' ? 'o' : 'p') }, x.nome === 'Painel' ? 'Retirada da página' : 'Enviada por gerente'),
    el('small', {}, [x.local || 'Sem local', x.data_inicio ? periodo(x.data_inicio, x.data_fim) : 'Sem data'].join(' · ') + (x.nome && x.nome !== 'Painel' ? ' · Enviada por ' + x.nome : '')));
}
function editBox(x) {
  const f = (k, l, v, t = 'text') => el('div', {}, el('label', { for: 'e_' + k }, l), el('input', { id: 'e_' + k, type: t, value: v || '' }));
  return el('span', { class: 'edit' }, el('div', { class: 'fgrid' }, f('evento', 'Evento', x.evento), f('local', 'Local / cidade', x.local), f('inicio', 'Data de início', x.data_inicio, 'date'), f('fim', 'Data final', x.data_fim, 'date')),
    el('span', { class: 'row' }, btn('Salvar', () => act(async () => { await api('photo-update', { id: x.id, evento: $('#e_evento').value, local: $('#e_local').value, inicio: $('#e_inicio').value, fim: $('#e_fim').value }); editId = null }, '#phm')),
      btn('Cancelar', () => { editId = null; renderPhotos() })));
}
async function move(i, d) {
  const ids = pub().map(x => x.id); const j = i + d; if (j < 0 || j >= ids.length) return;
  [ids[i], ids[j]] = [ids[j], ids[i]];
  await act(() => api('photo-order', { ids }), '#phm');
}
function photoRow(x, i, n) {
  if (editId === x.id) return el('li', {}, thumb(x), editBox(x));
  const a = el('span', { class: 'row' });
  if (x.status === 'publicada') {
    const up = btn('Subir', () => move(i, -1)), dn = btn('Descer', () => move(i, 1));
    up.disabled = i === 0; dn.disabled = i === n - 1; a.append(up, dn);
  }
  a.append(btn('Editar', () => { editId = x.id; renderPhotos(); setTimeout(() => $('#e_evento')?.focus()) }));
  a.append(x.status === 'publicada' ? btn('Tirar da página', () => act(() => api('photo-hide', { id: x.id }), '#phm')) : btn('Publicar', () => act(() => api('photo-publish', { id: x.id }), '#phm')));
  const c = confirmId === x.id;
  a.append(btn(c ? 'Confirmar exclusão' : 'Excluir', () => { if (!c) { confirmId = x.id; renderPhotos(); return } confirmId = null; act(() => api('photo-remove', { id: x.id }), '#phm') }));
  return el('li', {}, thumb(x), capInfo(x), a);
}
function renderPhotos() {
  const P = pub(), O = off();
  $('#pubn').textContent = '(' + P.length + ')'; $('#offn').textContent = '(' + O.length + ')';
  const a = $('#pub'); a.replaceChildren(); if (!P.length) a.append(el('li', {}, 'Nenhuma foto publicada pelo painel.')); P.forEach((x, i) => a.append(photoRow(x, i, P.length)));
  const b = $('#off'); b.replaceChildren(); if (!O.length) b.append(el('li', {}, 'Nenhuma foto fora da página.')); O.forEach((x, i) => b.append(photoRow(x, i, O.length)));
  $('#imp').hidden = P.length > 0 || !C.EVENTOS.length;
}
function renderStorage(st) {
  const box = $('#esp'); if (!st || typeof st.used !== 'number') { box.hidden = true; return }
  const mb = x => (x / 1048576).toLocaleString('pt-BR', { maximumFractionDigits: 0 });
  const pct = st.used / st.max, full = st.used >= st.photoLimit;
  box.hidden = false; box.className = 'msg' + (full || pct >= .8 ? ' err' : '');
  box.textContent = 'Espaço do banco: ' + mb(st.used) + ' MB de ' + mb(st.max) + ' MB (' + Math.round(pct * 100) + '%).'
    + (full ? ' Novos envios de fotos estão bloqueados. Exclua fotos antigas para liberar espaço.' : pct >= .8 ? ' Está ficando cheio: exclua fotos que não precisa mais.' : '');
}
// Reduz a foto no navegador (máx. 1280 px, ~500 KB), como no envio dos gerentes.
async function shrink(blob) {
  const bm = await createImageBitmap(blob), s = Math.min(1, 1280 / Math.max(bm.width, bm.height));
  const c = document.createElement('canvas'); c.width = Math.round(bm.width * s); c.height = Math.round(bm.height * s);
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bm, 0, 0, c.width, c.height);
  for (const q of [.8, .7, .6, .5, .4]) { const u = c.toDataURL('image/jpeg', q); if (u.length < 680e3) return u }
  throw new Error('grande');
}
const isHeic = f => /image\/hei[cf]/i.test(f.type) || /\.hei[cf]$/i.test(f.name);
$('#pi').onchange = () => { const e = $('#pf'); e.min = $('#pi').value; if (!e.value || e.value < $('#pi').value) e.value = $('#pi').value };
$('#pup').onclick = async () => {
  const m = $('#pum'), fs = [...$('#pfile').files]; m.className = 'msg';
  if (!fs.length) { m.textContent = 'Selecione ao menos uma foto.'; return }
  if (!$('#pe').value.trim()) { m.className = 'msg err'; m.textContent = 'Informe o nome do evento para a legenda.'; return }
  const meta = { evento: $('#pe').value.trim(), local: $('#pl').value.trim(), inicio: $('#pi').value, fim: $('#pf').value || $('#pi').value };
  $('#pup').disabled = true; let ok = 0; const bad = [];
  // Cada foto nova entra no início do carrossel: envia de trás para frente para manter a ordem escolhida.
  for (const f of fs.reverse()) {
    m.textContent = 'Publicando ' + f.name + '…';
    try { await api('photo-upload', { ...meta, image: await shrink(f) }); ok++ }
    catch (x) { if (x.status === 401) return showLogin(); bad.push(f.name + (isHeic(f) ? ' (HEIC não abre neste navegador)' : x.status === 507 ? ' (espaço cheio)' : '')) }
  }
  m.className = 'msg ' + (bad.length ? 'err' : 'ok');
  m.textContent = (ok ? ok + (ok === 1 ? ' foto publicada.' : ' fotos publicadas.') : '') + (bad.length ? ' Não foi possível publicar: ' + bad.join(', ') + '.' : '');
  if (!bad.length) ['pe', 'pl', 'pi', 'pf', 'pfile'].forEach(i => $('#' + i).value = '');
  $('#pup').disabled = false; await load();
};
// Importa as fotos fixas do config.js para o banco, uma vez.
$('#impb').onclick = async () => {
  const m = $('#impm'); $('#impb').disabled = true; let ok = 0;
  for (const e of [...C.EVENTOS].reverse().filter(e => e.type !== 'video')) {
    m.className = 'msg'; m.textContent = 'Trazendo ' + (ok + 1) + ' de ' + C.EVENTOS.length + '…';
    try { const r = await fetch(e.url); await api('photo-upload', { evento: e.title || '', local: e.local || '', inicio: e.inicio || '', fim: e.fim || '', image: await shrink(await r.blob()) }); ok++ }
    catch (x) { if (x.status === 401) return showLogin() }
  }
  m.className = 'msg ok'; m.textContent = ok + ' fotos trazidas. Agora edite a legenda de cada uma em "No carrossel".';
  $('#impb').disabled = false; await load();
};

/* ---------- ROI do evento ---------- */
let cur = null, step = 1, dirty = false;
const dlg = $('#roi');
function costRow(c = {}) {
  const d = el('input', { type: 'text', list: 'csug', placeholder: 'Ex.: Combustível', 'aria-label': 'Descrição do custo', value: c.desc || '' });
  const v = el('input', { type: 'text', inputmode: 'decimal', placeholder: '0,00', 'aria-label': 'Valor do custo em reais', value: c.valor ? R.money2(c.valor) : '' });
  v.addEventListener('blur', () => { const n = R.parseBRL(v.value); if (v.value.trim() && !Number.isNaN(n)) v.value = R.money2(n) });
  const r = el('div', { class: 'crow' }, d, el('div', { class: 'money' }, el('span', {}, 'R$'), v), el('button', { class: 'ib', type: 'button', 'aria-label': 'Remover custo', onclick: () => { r.remove(); if (!$('#clist').children.length) $('#clist').append(costRow()); dirty = true; totals() } }, '×'));
  return r;
}
function totals() { const t = readCosts(true).reduce((s, c) => s + (Number.isNaN(c.valor) ? 0 : c.valor), 0); $('#ctot').textContent = R.brl(t) }
function readCosts(loose) {
  return [...$('#clist').children].map(r => { const [d, v] = r.querySelectorAll('input'); return { desc: d.value.trim(), valor: R.parseBRL(v.value), raw: v.value } })
    .filter(c => loose || c.desc || c.raw.trim());
}
function buildNeg() {
  const box = $('#nlist'); box.replaceChildren();
  cur.campos.forEach(([k, l, t]) => {
    const v = cur.roi.negocios[k];
    const i = t === 'money' ? el('input', { id: 'n_' + k, type: 'text', inputmode: 'decimal', placeholder: '0,00', value: v ? R.money2(v) : '' })
      : el('input', { id: 'n_' + k, type: 'number', min: '0', step: '1', inputmode: 'numeric', placeholder: '0', value: v ? String(v) : '' });
    if (t === 'money') i.addEventListener('blur', () => { const n = R.parseBRL(i.value); if (i.value.trim() && !Number.isNaN(n)) i.value = R.money2(n) });
    box.append(el('div', {}, el('label', { for: 'n_' + k }, l + (t === 'money' ? ' (R$)' : '')), t === 'money' ? el('div', { class: 'money' }, el('span', {}, 'R$'), i) : i));
  });
  const rl = $('#rlist'); rl.replaceChildren();
  cur.campos.filter(c => c[2] === 'money').forEach(([k, l]) => {
    const cb = el('input', { type: 'checkbox', value: k }); cb.checked = cur.roi.retorno.includes(k);
    rl.append(el('label', {}, cb, l));
  });
}
function readAll() {
  const custos = readCosts(false);
  const badC = custos.findIndex(c => Number.isNaN(c.valor)), noDesc = custos.findIndex(c => !c.desc);
  if (badC >= 0) throw new Error('Valor inválido no custo ' + (badC + 1) + '. Use números, por exemplo 1.250,00.');
  if (noDesc >= 0) throw new Error('Informe a descrição do custo ' + (noDesc + 1) + '.');
  const negocios = {};
  for (const [k, l, t] of cur.campos) {
    const raw = $('#n_' + k).value.trim(), n = t === 'money' ? R.parseBRL(raw) : (raw === '' ? 0 : Number(raw));
    if (Number.isNaN(n) || n < 0 || (t === 'int' && !Number.isInteger(n))) throw new Error('Valor inválido em "' + l + '".');
    negocios[k] = n;
  }
  const retorno = [...$('#rlist').querySelectorAll('input:checked')].map(i => i.value);
  return { custos: custos.map(c => ({ desc: c.desc, valor: c.valor })), negocios, retorno };
}
function showStep(s) {
  step = s; dlg.querySelectorAll('.step').forEach(x => x.hidden = +x.dataset.s !== s);
  dlg.querySelectorAll('#steps li').forEach(li => { const n = +li.dataset.s; li.className = n === s ? 'on' : n < s ? 'done' : '' });
  dlg.querySelectorAll('[data-save]').forEach(b => b.textContent = cur.roi.status === 'finalizado' ? 'Salvar' : 'Salvar rascunho');
  if (s === 3) renderKpis();
  $('#rm').textContent = '';
}
function renderKpis() {
  const k = R.calc(cur.roi);
  const box = (l, v, big) => el('div', { class: big ? 'big' : '' }, el('span', {}, l), el('b', {}, v));
  $('#rk').replaceChildren(box('ROI do evento', k.roi === null ? '—' : R.pct(k.roi), true), box('Retorno para cada R$ 1 investido', k.mult === null ? '—' : R.brl(k.mult)),
    box('Investimento total', R.brl(k.custo)), box('Retorno (volume de negócios)', R.brl(k.retorno)));
  const f = cur.roi.finalized_at ? new Date(cur.roi.finalized_at.replace(' ', 'T') + 'Z').toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '';
  $('#rfin').textContent = 'Relatório finalizado' + (f ? ' em ' + f : '') + '. Você pode editar os dados a qualquer momento: o relatório acompanha.';
  $('#rrep').href = '/relatorio?id=' + encodeURIComponent(cur.evento.id);
}
async function save(finalizar) {
  const v = readAll();
  const fin = finalizar || cur.roi.status === 'finalizado';
  if (fin) { const k = R.calc(v); if (k.custo <= 0) { showStep(1); throw new Error('Registre ao menos um custo com valor para calcular o ROI.') } }
  const r = await api('roi-save', { id: cur.evento.id, ...v, finalizar: fin });
  const g = await api('roi-get', undefined, '&id=' + encodeURIComponent(cur.evento.id));
  cur.roi = g.roi; dirty = false; load().catch(() => { });
  return r;
}
async function run(fn) { const m = $('#rm'); m.className = 'msg'; m.textContent = ''; try { await fn() } catch (e) { if (e.status === 401) { dlg.close(); return showLogin() } m.className = 'msg err'; m.textContent = e.message } }
async function openRoi(b) {
  await run(async () => {
    cur = await api('roi-get', undefined, '&id=' + encodeURIComponent(b.id));
    const e = cur.evento;
    $('#rt').textContent = 'ROI · ' + e.evento;
    $('#rsub').textContent = [periodo(e.start, e.end), e.agencia, e.local].filter(Boolean).join(' · ');
    const cl = $('#clist'); cl.replaceChildren(); (cur.roi.custos.length ? cur.roi.custos : [{}, {}]).forEach(c => cl.append(costRow(c)));
    buildNeg(); totals(); dirty = false;
    showStep(cur.roi.status === 'finalizado' ? 3 : 1);
    if (!dlg.open) dlg.showModal();
  });
  if (!dlg.open) { const m = $('#pmsg'); m.className = 'msg err'; m.textContent = $('#rm').textContent }
}
$('#clist').addEventListener('input', () => { dirty = true; totals() });
$('#nlist').addEventListener('input', () => dirty = true);
$('#rlist').addEventListener('change', () => dirty = true);
$('#cadd').onclick = () => { const r = costRow(); $('#clist').append(r); r.querySelector('input').focus() };
$('#r1n').onclick = () => run(async () => { await save(false); showStep(2) });
$('#r2b').onclick = () => showStep(1);
$('#r2n').onclick = () => run(async () => { await save(true); showStep(3) });
$('#r3b').onclick = () => showStep(1);
dlg.querySelectorAll('[data-save]').forEach(b => b.onclick = () => run(async () => { await save(false); const m = $('#rm'); m.className = 'msg ok'; m.textContent = 'Salvo.' }));
// Ao fechar, salva o que foi digitado para não perder nada.
async function closeRoi() { if (dirty) { let ok = false; await run(async () => { await save(false); ok = true }); if (!ok) return } dlg.close() }
$('#rx').onclick = closeRoi;
dlg.addEventListener('cancel', e => { e.preventDefault(); closeRoi() });

/* ---------- Carregamento ---------- */
function render() { renderBookings(); renderPhotos() }
async function load() { let st; [bookings, photos, st] = await Promise.all([api('list'), api('photos'), api('storage').catch(() => null)]); render(); renderStorage(st) }
function showLogin() { $('#login').classList.remove('hide'); $('#app').classList.add('hide'); document.querySelectorAll('#out,.in').forEach(x => x.classList.add('hide')) }
async function showApp() { await load(); $('#login').classList.add('hide'); $('#app').classList.remove('hide'); document.querySelectorAll('#out,.in').forEach(x => x.classList.remove('hide')) }
$('#login').onsubmit = async e => {
  e.preventDefault(); const m = $('#lm'); m.textContent = '';
  try { await api('login', { senha: $('#pw').value }); $('#pw').value = ''; await showApp() } catch (x) { m.textContent = x.message }
};
$('#out').onclick = async e => { e.preventDefault(); await api('logout', {}); showLogin() };
$('#flt').onchange = renderBookings;
$('#madd').onclick = async () => {
  const m = $('#mm'); m.className = 'msg err'; const v = {}; FD.forEach(([k]) => v[k] = $('#m_' + k).value.trim());
  try { await api('add', v); m.className = 'msg ok'; m.textContent = 'Uso adicionado à agenda como aprovado.'; FD.forEach(([k]) => $('#m_' + k).value = ''); await load() }
  catch (x) { m.textContent = x.message }
};
api('me').then(showApp).catch(showLogin);
// Atualiza a cada minuto, mas não no meio de uma edição.
setInterval(() => { if (!$('#app').classList.contains('hide') && !dlg.open && !editId) load().catch(() => { }) }, 60000);
