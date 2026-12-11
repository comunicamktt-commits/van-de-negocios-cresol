const crypto = require('crypto');
const { d1, parseImage, photoMeta, photoSpaceError } = require('./_lib');

// POST: gerente envia uma foto (já reduzida pelo navegador). Fica fora da página até o painel publicar.
module.exports = async (req, res) => {
  try {
    if (req.method !== 'POST') return res.status(405).end();
    const b = req.body || {};
    const img = parseImage(b.image);
    if (!img) return res.status(400).json({ error: 'Imagem inválida ou muito grande.' });
    const n = (await d1(`SELECT COUNT(*) AS n FROM photos WHERE status='pendente'`)).results[0].n;
    if (n >= 200) return res.status(429).json({ error: 'Muitos envios pendentes. Tente novamente mais tarde.' });
    const full = await photoSpaceError();
    if (full) return res.status(507).json({ error: 'O espaço para fotos está cheio. Avise a equipe de comunicação.' });
    const v = photoMeta(b);
    await d1(`INSERT INTO photos (id,nome,evento,local,data_inicio,data_fim,mime,data) VALUES (?,?,?,?,?,?,?,?)`,
      [crypto.randomUUID(), v.nome, v.evento, v.local, v.ini, v.fim, img.mime, img.data]);
    res.status(201).json({ ok: true });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Erro interno.' }); }
};
