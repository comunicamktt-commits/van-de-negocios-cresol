const { d1, sendImage } = require('./_lib');

// GET /api/media → fotos publicadas, na ordem do carrossel. GET /api/media?id=... → a imagem.
module.exports = async (req, res) => {
  try {
    if (req.method !== 'GET') return res.status(405).end();
    if (req.query.id) return await sendImage(res, req.query.id, true);
    const r = await d1(`SELECT id, evento AS title, local, data_inicio, data_fim FROM photos
      WHERE status='publicada' ORDER BY ordem, data_inicio DESC, created_at DESC`);
    res.setHeader('Cache-Control', 'no-store');
    res.json(r.results);
  } catch (e) { console.error(e); res.status(500).json({ error: 'Erro interno.' }); }
};
