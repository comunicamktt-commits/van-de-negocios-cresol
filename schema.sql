-- Banco novo: rode este arquivo inteiro no Console do D1.
-- Banco já criado com uma versão anterior: rode o arquivo migracao.sql (veja o README).

CREATE TABLE IF NOT EXISTS bookings (
  id TEXT PRIMARY KEY,
  data_inicio TEXT NOT NULL,
  data_fim TEXT NOT NULL,
  gerente TEXT NOT NULL,
  agencia TEXT NOT NULL,
  contato TEXT NOT NULL,
  evento TEXT NOT NULL,
  local TEXT NOT NULL,
  obs TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente','aprovada','recusada')),
  manual INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_bookings_datas ON bookings (data_inicio, data_fim);

-- Fotos da galeria. status 'publicada' = aparece no carrossel; 'pendente' = fora da página
-- (enviada por gerente aguardando análise, ou retirada da página pelo painel).
CREATE TABLE IF NOT EXISTS photos (
  id TEXT PRIMARY KEY,
  nome TEXT NOT NULL DEFAULT '',
  evento TEXT NOT NULL DEFAULT '',
  local TEXT NOT NULL DEFAULT '',
  data_inicio TEXT NOT NULL DEFAULT '',
  data_fim TEXT NOT NULL DEFAULT '',
  ordem INTEGER NOT NULL DEFAULT 0,
  mime TEXT NOT NULL,
  data TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente','publicada')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ROI por evento: custos (lista), negócios gerados e quais valores entram no retorno.
CREATE TABLE IF NOT EXISTS roi (
  booking_id TEXT PRIMARY KEY,
  custos TEXT NOT NULL DEFAULT '[]',
  negocios TEXT NOT NULL DEFAULT '{}',
  retorno TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'rascunho' CHECK (status IN ('rascunho','finalizado')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  finalized_at TEXT
);
