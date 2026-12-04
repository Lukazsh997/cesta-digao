# Cesta Digão

Sistema web interno para cadastro de produtos e montagem de cestas de café da
manhã, com precificação da composição. Instalável como PWA no Android e no iOS.

Ferramenta interna: **nada é acessível sem login** (`AUTH_MODE=all`, o padrão).

## Stack

| Camada | Escolha |
| --- | --- |
| Runtime | Node.js 22 LTS com Fastify |
| Banco | SQLite via `better-sqlite3`, arquivo único em volume |
| Frontend | Vite com React e TypeScript |
| PWA | `vite-plugin-pwa`, sobre Workbox |
| Imagens | `sharp`, WebP em 400px e 1200px |
| Senhas | Argon2id |

O backend é JavaScript puro em ESM, sem transpilação: o container roda
`node src/index.js` direto. O frontend é compilado e servido pelo próprio
backend, na mesma origem — sem CORS e com o escopo do service worker inteiro.

## Rodar em desenvolvimento

```bash
# 1. dependências
cd server && npm install
cd ../web && npm install

# 2. primeiro administrador (cria o banco e aplica as migrations)
cd ../server
ADMIN_LOGIN=seu.login ADMIN_SENHA='uma senha forte' npm run seed

# 3. dois processos, em terminais separados
npm run dev            # servidor em :3000
cd ../web && npm run dev   # interface em :5173, com proxy para o :3000
```

Abra `http://localhost:5173`. O service worker fica desligado em
desenvolvimento, de propósito: cache em dev confunde mais do que ajuda.

## Rodar como produção

```bash
cd web && npm run build          # gera web/dist
cd ../server && NODE_ENV=production COOKIE_SECRET=$(openssl rand -hex 32) npm start
```

Com `web/dist` presente o servidor passa a servir a interface em `/`, e
qualquer rota de tela cai no `index.html`.

## Windows

Roda nativamente, em qualquer Node a partir da 22. Os três módulos nativos
(`better-sqlite3`, `sharp` e `argon2`) usam N-API e trazem o binário de
Windows x64 dentro do próprio pacote, então o `npm install` não baixa nem
compila nada — não precisa de Visual Studio Build Tools.

> Versões antigas do `better-sqlite3` (até a 12) compilavam por ABI do Node, e
> em Node mais novo que os binários publicados a instalação falhava calada: o
> erro só aparecia ao abrir o banco, como `Could not locate the bindings file`.
> A 13 resolveu isso. Se você vir esse erro, está com `node_modules` antigo —
> rode `npm ci` dentro de `server/`.

O `openssl` não existe por padrão no Windows. Para gerar o segredo:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

E no PowerShell as variáveis vão antes, não na mesma linha do comando:

```powershell
$env:NODE_ENV = "production"
$env:COOKIE_SECRET = "<o hex gerado acima>"
npm start
```

Dois cuidados:

- **Não aponte `DATA_DIR` para pasta de rede.** O bloqueio de arquivo do SQLite
  não é confiável sobre SMB e o banco corrompe. Disco local, sempre.
- `SIGTERM` não existe no Windows, então o encerramento limpo só acontece com
  Ctrl+C no console. Rodando como serviço, o processo é morto direto — o WAL do
  SQLite recupera sozinho, mas o backup deve usar `sqlite3 .backup`, nunca cópia
  do arquivo.

## Variáveis de ambiente

| Variável | Padrão | Para quê |
| --- | --- | --- |
| `PORT` | `3000` | Porta do servidor |
| `HOST` | `0.0.0.0` | Interface de escuta |
| `DATA_DIR` | `./data` | Banco e fotos. É o que vai no volume do Docker |
| `AUTH_MODE` | `all` | `all` exige login em tudo; `admin` abre o catálogo |
| `COOKIE_SECRET` | — | Obrigatório em produção. `openssl rand -hex 32` |
| `COOKIE_SECURE` | `true` em produção | Cookie só por HTTPS |
| `SESSAO_DIAS` | `30` | Validade da sessão |
| `FOTO_MAX_BYTES` | `12582912` | Limite por foto enviada |
| `ADMIN_LOGIN` / `ADMIN_SENHA` / `ADMIN_NOME` | — | Só para `npm run seed` |

**HTTPS não é opcional.** Service worker não registra em HTTP, e sem ele não há
instalação na tela inicial. Em produção o Caddy fica na frente resolvendo TLS
(Fase 4).

## Decisões que o código assume

**Dinheiro é `INTEGER` em centavos, do banco à tela.** `Number("12.50") * 100`
devolve `1249.9999999999998` em alguns valores, e o erro se acumula no total da
cesta. A conversão de `"12,50"` é feita sobre o texto, em
`server/src/lib/dinheiro.js` e `web/src/dinheiro.ts`.

**`cesta_itens` congela preço e nome do produto no momento da inclusão.** Uma
cesta orçada em março continua mostrando o custo de março depois de um reajuste.
Sem isso o histórico se reescreveria sozinho a cada atualização de preço.

**`custos_extras` separa "subtotal dos itens" de "custo total da composição"**:
embalagem, cesta de vime, laço, mão de obra, frete.

**Produto se desativa, não se apaga.** `DELETE /api/produtos/:id` marca
`ativo = 0`; só com `?definitivo=true` o registro some de fato.

**Sessões ficam no banco, não em memória**, para sobreviverem ao restart do
container.

## Estrutura

```
server/
  src/
    index.js              servidor, estáticos e fallback de SPA
    config.js             variáveis de ambiente em um lugar só
    db.js                 conexão e runner de migrations
    auth.js               Argon2id, sessões e os guards de rota
    seed.js               primeiro administrador e categorias iniciais
    migrations/           arquivos .sql numerados, aplicados em transação
    routes/               auth, categorias, produtos, cestas
    lib/                  dinheiro (centavos), calculo (totais), imagens (WebP)
web/
  scripts/gerar-icones.mjs  ícones e splash do iOS a partir de um SVG
  src/
    App.tsx               sessão, abas e o gate de login
    api.ts                cliente HTTP
    offline.ts            estado da conexão, última sessão, limpeza ao sair
    calculo.ts            espelho do cálculo do servidor, para o total ao vivo
    cesta/contexto.tsx    cesta em montagem, compartilhada entre as telas
    cesta/rascunho.ts     rascunho da cesta no IndexedDB
    telas/                Login, Catálogo, Cesta, Histórico, Admin
    componentes/          BarraInferior, InstalarApp
```

## Testes

```bash
cd server && npm test
```

Cobrem as duas contas que não podem errar: a conversão de dinheiro e os
totais da cesta.

## Tabelas

Seis de domínio — `usuarios`, `categorias`, `produtos`, `cestas`,
`cesta_itens`, `custos_extras` — mais duas de infraestrutura: `sessoes` e
`_migrations`.

## Fases

1. ~~**Fundação** — schema, autenticação, CRUD de produtos, shell PWA instalável~~ ✔
2. ~~**Montagem** — catálogo, carrinho, custos extras, cálculo, salvar e histórico~~ ✔
3. ~~**Offline** — cache em runtime, rascunho no IndexedDB, splash do iOS~~ ✔
4. **Deploy** — Dockerfile, compose com Caddy, HTTPS e rotina de backup

### A cesta em montagem

Vive no aparelho (IndexedDB) até você tocar em Salvar, e só sai dele quando o
servidor confirma. Isso mantém o total respondendo a cada tecla sem ida ao
servidor e garante que nada se perde sem internet. Quem atualiza da Fase 2 tem
o rascunho do `localStorage` migrado sozinho na primeira abertura.

No momento em que um produto entra na cesta, o preço dele é **copiado**. A
partir daí a linha não muda mais, nem se o produto for reajustado. Reabrir uma
cesta do histórico devolve os preços daquela época.

Duplicar tem duas formas: **Duplicar** mantém os preços congelados do original;
**Duplicar com preços de hoje** vai ao cadastro buscar o valor atual de cada
produto. A segunda recusa a operação se algum produto da cesta tiver sido
apagado do cadastro, porque aí não há preço novo para buscar.

### Sem internet

O que funciona depende do que já foi aberto naquele aparelho com conexão:

| | Sem internet |
|---|---|
| Abrir o app | Sim, com o último usuário logado |
| Catálogo e fotos | Sim, a última versão vista |
| Montar a cesta, total e margem | Sim |
| Histórico | A lista e as cestas já abertas antes |
| Salvar, duplicar, excluir, cadastro | Não: o app avisa e o rascunho fica guardado |

Uma faixa no topo avisa quando o aparelho está sem rede. O login continua
valendo só no servidor: o app guarda apenas nome e papel de quem estava logado
para conseguir abrir, e qualquer requisição com internet é validada de novo.
Ao **sair**, o histórico em cache é apagado do aparelho; o catálogo fica, por
ser o mesmo para todos da loja.

Cache do service worker (`web/vite.config.ts`):

| Rota | Estratégia | Por quê |
|---|---|---|
| `/api/produtos`, `/api/categorias` | stale-while-revalidate | abre instantâneo, atualiza em segundo plano |
| `/api/cestas` | network-first, 4 s | muda a cada cesta salva; a cópia é só plano B |
| `/uploads/` | cache-first, 60 dias | o nome da foto muda a cada upload |

### Splash do iOS

O iOS ignora as cores e ícones do manifest ao abrir o app instalado: sem
`apple-touch-startup-image` a tela fica branca até carregar. São 20 imagens,
uma por tamanho de tela de iPhone e iPad, em `web/public/splash/`. Saem do mesmo
desenho dos ícones:

```bash
cd web && npm run icones
```

O script também reescreve os `<link>` correspondentes no `index.html`, entre
os marcadores `splash:inicio` e `splash:fim`. Aparelho novo da Apple: adicione
a tela na lista `TELAS` de `web/scripts/gerar-icones.mjs` e rode de novo.
