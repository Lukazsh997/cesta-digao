-- Fase 1 - schema inicial.
-- Regra do projeto: todo valor monetario e INTEGER em centavos, nunca float.

CREATE TABLE usuarios (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  nome        TEXT    NOT NULL,
  login       TEXT    NOT NULL UNIQUE,
  senha_hash  TEXT    NOT NULL,
  papel       TEXT    NOT NULL DEFAULT 'operador' CHECK (papel IN ('admin', 'operador')),
  ativo       INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0, 1)),
  criado_em   TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- Sessoes ficam no banco, nao em memoria: sobrevivem ao restart do container.
CREATE TABLE sessoes (
  id          TEXT    PRIMARY KEY,
  usuario_id  INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  criado_em   TEXT    NOT NULL DEFAULT (datetime('now')),
  expira_em   TEXT    NOT NULL
);
CREATE INDEX idx_sessoes_usuario ON sessoes(usuario_id);
CREATE INDEX idx_sessoes_expira ON sessoes(expira_em);

CREATE TABLE categorias (
  id     INTEGER PRIMARY KEY AUTOINCREMENT,
  nome   TEXT    NOT NULL UNIQUE,
  ordem  INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE produtos (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  categoria_id    INTEGER REFERENCES categorias(id) ON DELETE SET NULL,
  nome            TEXT    NOT NULL,
  descricao       TEXT    NOT NULL DEFAULT '',
  unidade         TEXT    NOT NULL DEFAULT 'un',
  preco_centavos  INTEGER NOT NULL DEFAULT 0 CHECK (preco_centavos >= 0),
  foto_path       TEXT,
  ativo           INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0, 1)),
  criado_em       TEXT    NOT NULL DEFAULT (datetime('now')),
  atualizado_em   TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_produtos_categoria ON produtos(categoria_id);
CREATE INDEX idx_produtos_ativo ON produtos(ativo);

CREATE TABLE cestas (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  usuario_id     INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
  nome           TEXT    NOT NULL,
  status         TEXT    NOT NULL DEFAULT 'rascunho' CHECK (status IN ('rascunho', 'finalizada')),
  margem_pct     INTEGER NOT NULL DEFAULT 0 CHECK (margem_pct >= 0),
  observacoes    TEXT    NOT NULL DEFAULT '',
  criado_em      TEXT    NOT NULL DEFAULT (datetime('now')),
  atualizado_em  TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_cestas_status ON cestas(status);

-- preco_unit_centavos e nome_snapshot congelam o produto no momento em que ele
-- entrou na cesta. Sem isso um reajuste de preco reescreveria o historico.
CREATE TABLE cesta_itens (
  id                   INTEGER PRIMARY KEY AUTOINCREMENT,
  cesta_id             INTEGER NOT NULL REFERENCES cestas(id) ON DELETE CASCADE,
  produto_id           INTEGER REFERENCES produtos(id) ON DELETE SET NULL,
  nome_snapshot        TEXT    NOT NULL,
  quantidade           REAL    NOT NULL CHECK (quantidade > 0),
  preco_unit_centavos  INTEGER NOT NULL CHECK (preco_unit_centavos >= 0)
);
CREATE INDEX idx_cesta_itens_cesta ON cesta_itens(cesta_id);

-- O que separa "subtotal dos itens" de "custo total da composicao":
-- embalagem, cesta de vime, laco, mao de obra, frete.
CREATE TABLE custos_extras (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  cesta_id        INTEGER NOT NULL REFERENCES cestas(id) ON DELETE CASCADE,
  descricao       TEXT    NOT NULL,
  valor_centavos  INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX idx_custos_extras_cesta ON custos_extras(cesta_id);
