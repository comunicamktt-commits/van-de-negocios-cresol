const crypto = require('crypto');
const { d1, dbSize, DB_MAX, PHOTO_LIMIT, clean, insertBooking, sendImage, isAdmin, makeToken, checkPassword,
  parseImage, photoMeta, photoSpaceError, ROI_FIELDS, ROI_MONEY, cleanRoi } = require('./_lib');
const COOKIE = 'HttpOnly; Secure; SameSite=Strict; Path=/';

// Todas as ações do painel: /api/admin?action=...
module.exports = async (req, res) => {
  const a = req.query.action, m = req.method, b = req.body || {};
  try {
    if (a === 'login' && m === 'POST') {
      if (!process.env.ADMIN_PASSWORD || !process.env.SESSION_SECRET) return res.status(500).json({ error: 'Servidor sem senha configurada.' });
      if (!checkPassword(b.senha || '')) { await new Promise(r => setTimeout(r, 800)); return res.status(401).json({ error: 'Senha incorreta.' }); }
      res.setHeader('Set-Cookie', `van_admin=${makeToken()}; ${COOKIE}; Max-Age=43200`);
      return res.json({ ok: true });
    }
    if (a === 'logout') { res.setHeader('Set-Cookie', `van_admin=; ${COOKIE}; Max-Age=0`); return res.json({ ok: true }); }
    if (!isAdmin(req)) return res.status(401).json({ error: 'Não autorizado.' });
    res.setHeader('Cache-Control', 'no-store');

    if (a === 'me') return res.json({ ok: true });
    if (a === 'list') {
      const r = await d1(`SELECT b.id, b.data_inicio AS start, b.data_fim AS "end", b.gerente, b.agencia, b.contato, b.evento, b.local, b.obs, b.status, b.manual,
        r.status AS roi_status FROM bookings b LEFT JOIN roi r ON r.booking_id = b.id ORDER BY b.data_inicio`);
      return res.json(r.results);
    }
    if (a === 'add' && m === 'POST') {
      const { v, error } = clean(b);
      if (error) return res.status(400).json({ error });
      const id = await insertBooking(v, 'aprovada', true);
      return id ? res.status(201).json({ ok: true }) : res.status(409).json({ error: 'Conflito com outra reserva (aprovada ou em análise).' });
    }
    // Recusa é definitiva: uma reserva recusada não volta a ser aprovada (o gerente faz um novo pedido).
    // Só se aprova o que está em análise. Recusar vale para pedidos em análise e para eventos aprovados (cancelamento).
    if (a === 'status' && m === 'POST') {
      if (!['aprovada', 'recusada'].includes(b.status)) return res.status(400).json({ error: 'Situação inválida.' });
      const r = b.status === 'aprovada'
        ? await d1(`UPDATE bookings SET status='aprovada' WHERE id=? AND status='pendente' AND NOT EXISTS (
            SELECT 1 FROM bookings o WHERE o.id != bookings.id AND o.status='aprovada'
            AND o.data_inicio <= bookings.data_fim AND o.data_fim >= bookings.data_inicio)`, [b.id])
        : await d1(`UPDATE bookings SET status='recusada' WHERE id=? AND status!='recusada'`, [b.id]);
      if (r.meta.changes) return res.json({ ok: true });
      const cur = (await d1('SELECT status FROM bookings WHERE id=?', [b.id])).results[0];
      if (!cur) return res.status(404).json({ error: 'Reserva não encontrada. Ela pode ter sido excluída.' });
      if (cur.status === 'recusada') return res.status(409).json({ error: 'Esta reserva foi recusada e não pode ser reaberta. O gerente precisa fazer uma nova solicitação.' });
      if (cur.status === 'aprovada') return res.status(409).json({ error: 'Esta reserva já está aprovada.' });
      return res.status(409).json({ error: 'Conflito com um evento já aprovado.' });
    }
    if (a === 'remove' && m === 'POST') {
      await d1('DELETE FROM bookings WHERE id=?', [b.id]);
      await d1('DELETE FROM roi WHERE booking_id=?', [b.id]);
      return res.json({ ok: true });
    }

    // ROI do evento
    if (a === 'roi-get') {
      const ev = (await d1(`SELECT id, data_inicio AS start, data_fim AS "end", gerente, agencia, contato, evento, local, obs, status FROM bookings WHERE id=?`, [req.query.id])).results[0];
      if (!ev) return res.status(404).json({ error: 'Evento não encontrado. Ele pode ter sido excluído.' });
      const r = (await d1('SELECT custos, negocios, retorno, status, updated_at, finalized_at FROM roi WHERE booking_id=?', [ev.id])).results[0];
      const roi = r ? { custos: JSON.parse(r.custos), negocios: JSON.parse(r.negocios), retorno: JSON.parse(r.retorno), status: r.status, updated_at: r.updated_at, finalized_at: r.finalized_at }
        : { custos: [], negocios: {}, retorno: ROI_MONEY.slice(), status: 'novo' };
      return res.json({ evento: ev, roi, campos: ROI_FIELDS });
    }
    if (a === 'roi-save' && m === 'POST') {
      const ev = (await d1('SELECT id, status FROM bookings WHERE id=?', [b.id])).results[0];
      if (!ev) return res.status(404).json({ error: 'Evento não encontrado. Ele pode ter sido excluído.' });
      if (ev.status !== 'aprovada') return res.status(409).json({ error: 'O ROI só pode ser registrado para eventos aprovados.' });
      const { v, error } = cleanRoi(b);
      if (error) return res.status(400).json({ error });
      const fin = b.finalizar ? 'finalizado' : 'rascunho';
      await d1(`INSERT INTO roi (booking_id, custos, negocios, retorno, status, updated_at, finalized_at)
        VALUES (?,?,?,?,?,datetime('now'), CASE WHEN ?='finalizado' THEN datetime('now') END)
        ON CONFLICT(booking_id) DO UPDATE SET custos=excluded.custos, negocios=excluded.negocios, retorno=excluded.retorno,
          status=excluded.status, updated_at=excluded.updated_at, finalized_at=excluded.finalized_at`,
        [ev.id, JSON.stringify(v.custos), JSON.stringify(v.negocios), JSON.stringify(v.retorno), fin, fin]);
      return res.json({ ok: true, status: fin });
    }

    // Fotos da galeria
    if (a === 'photos') {
      const r = await d1(`SELECT id, nome, evento, local, data_inicio, data_fim, ordem, status, created_at FROM photos
        ORDER BY status DESC, ordem, data_inicio DESC, created_at DESC LIMIT 300`);
      return res.json(r.results);
    }
    if (a === 'storage') {
      const used = await dbSize();
      return res.json({ used, max: DB_MAX, photoLimit: PHOTO_LIMIT });
    }
    if (a === 'photo') return await sendImage(res, req.query.id, false);
    // Publicar direto pelo painel (entra no início do carrossel).
    if (a === 'photo-upload' && m === 'POST') {
      const img = parseImage(b.image);
      if (!img) return res.status(400).json({ error: 'Imagem inválida ou muito grande.' });
      const full = await photoSpaceError();
      if (full) return res.status(507).json({ error: full });
      const v = photoMeta(b);
      await d1(`INSERT INTO photos (id,nome,evento,local,data_inicio,data_fim,ordem,mime,data,status)
        VALUES (?,?,?,?,?,?,(SELECT COALESCE(MIN(ordem),0)-1 FROM photos WHERE status='publicada'),?,?,'publicada')`,
        [crypto.randomUUID(), v.nome || 'Painel', v.evento, v.local, v.ini, v.fim, img.mime, img.data]);
      return res.status(201).json({ ok: true });
    }
    if (a === 'photo-update' && m === 'POST') {
      const v = photoMeta(b);
      const r = await d1('UPDATE photos SET evento=?, local=?, data_inicio=?, data_fim=? WHERE id=?', [v.evento, v.local, v.ini, v.fim, b.id]);
      return r.meta.changes ? res.json({ ok: true }) : res.status(404).json({ error: 'Foto não encontrada.' });
    }
    if (a === 'photo-publish' && m === 'POST') {
      await d1(`UPDATE photos SET status='publicada', ordem=(SELECT COALESCE(MIN(ordem),0)-1 FROM photos WHERE status='publicada') WHERE id=?`, [b.id]);
      return res.json({ ok: true });
    }
    if (a === 'photo-hide' && m === 'POST') { await d1(`UPDATE photos SET status='pendente' WHERE id=?`, [b.id]); return res.json({ ok: true }); }
    if (a === 'photo-remove' && m === 'POST') { await d1('DELETE FROM photos WHERE id=?', [b.id]); return res.json({ ok: true }); }
    // Nova ordem do carrossel: lista de ids na ordem desejada.
    if (a === 'photo-order' && m === 'POST') {
      const ids = Array.isArray(b.ids) ? b.ids.filter(x => /^[\w-]{1,64}$/.test(x)).slice(0, 300) : [];
      if (!ids.length) return res.status(400).json({ error: 'Ordem inválida.' });
      await d1(`UPDATE photos SET ordem = instr(?, ',' || id || ',') WHERE status='publicada'`, [',' + ids.join(',') + ',']);
      return res.json({ ok: true });
    }
    res.status(404).json({ error: 'Ação desconhecida.' });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Erro interno.' }); }
};
