-- Rode no Console do D1 SOMENTE se o banco foi criado com uma versão anterior do schema.sql.
-- Rode um comando por vez. Se algum responder "duplicate column name", essa coluna já existe: siga para o próximo.

ALTER TABLE photos ADD COLUMN data_inicio TEXT NOT NULL DEFAULT '';
ALTER TABLE photos ADD COLUMN data_fim TEXT NOT NULL DEFAULT '';
ALTER TABLE photos ADD COLUMN local TEXT NOT NULL DEFAULT '';
ALTER TABLE photos ADD COLUMN ordem INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS roi (
  booking_id TEXT PRIMARY KEY,
  custos TEXT NOT NULL DEFAULT '[]',
  negocios TEXT NOT NULL DEFAULT '{}',
  retorno TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'rascunho' CHECK (status IN ('rascunho','finalizado')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  finalized_at TEXT
);
