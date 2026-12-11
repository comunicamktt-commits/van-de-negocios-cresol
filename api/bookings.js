const { d1, clean, insertBooking, todayBR } = require('./_lib');

// GET: agenda pública (sem dados de contato). POST: nova solicitação (fica "pendente").
module.exports = async (req, res) => {
  try {
    if (req.method === 'GET') {
      const r = await d1(`SELECT id, data_inicio AS start, data_fim AS "end", status, agencia, local,
          CASE WHEN status='aprovada' THEN evento END AS evento
        FROM bookings WHERE status!='recusada' AND data_fim >= date('now','-60 day') ORDER BY data_inicio`);
      res.setHeader('Cache-Control', 'no-store');
      return res.json(r.results);
    }
    if (req.method === 'POST') {
      const b = req.body || {};
      if (b.empresa) return res.json({ ok: true }); // campo isca contra robôs
      const { v, error } = clean(b);
      if (error) return res.status(400).json({ error });
      if (v.start < todayBR()) return res.status(400).json({ error: 'Escolha uma data a partir de hoje.' });
      const id = await insertBooking(v, 'pendente', false);
      if (!id) return res.status(409).json({ error: 'Esse período já está reservado ou em análise.' });
      return res.status(201).json({ ok: true });
    }
    res.status(405).end();
  } catch (e) { console.error(e); res.status(500).json({ error: 'Erro interno. Tente novamente.' }); }
};
