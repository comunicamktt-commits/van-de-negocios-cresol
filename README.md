# Van de Negócios Cresol: agenda online

Site estático (pasta `public/`) com funções da Vercel (`api/`) que gravam as reservas no **Cloudflare D1**.

- `/` página pública: calendário, solicitação de reserva, estrutura da van, galeria de eventos, envio de fotos, tutoriais, manual (PDF) e checklist.
- `/admin` painel protegido por senha: aprovar ou recusar solicitações, ver todos os usos, adicionar uso manual, controlar as fotos do carrossel da página e registrar o ROI de cada evento.
- `/relatorio?id=...` relatório de ROI do evento, pronto para imprimir ou salvar em PDF (abre pelo painel; exige login).

Fluxo: o gerente envia uma solicitação (fica **em análise** e já bloqueia o período). Você aprova ou recusa em `/admin`. A recusa é definitiva: a reserva recusada libera o período e não pode ser reaberta; o gerente faz uma nova solicitação. Um evento aprovado pode ser cancelado (vira recusado). Só as aprovadas contam como "próximo evento". Os contatos dos gerentes nunca saem da API pública.

## Passo a passo

### 1. Cloudflare (banco de dados)
1. No painel da Cloudflare: **Storage & Databases > D1 > Create database** (nome sugerido: `van-cresol`).
2. Abra o banco, aba **Console**, cole o conteúdo de `schema.sql` e execute.
3. Anote o **Database ID** (na página do banco) e o **Account ID** (na página inicial da conta, coluna da direita).
4. **My Profile > API Tokens > Create Token > Custom token**. Permissão: **Account · D1 · Edit**, restrita à sua conta. Copie o token.

### 2. GitHub
Crie um repositório e envie esta pasta inteira (`git init`, `git add .`, `git commit`, `git push`). O arquivo `.env` não deve ir para o GitHub (já está no `.gitignore`).

### 3. Vercel
1. **Add New > Project** e importe o repositório. Framework Preset: **Other**. Sem build command.
2. Em **Environment Variables**, cadastre:

| Variável | Valor |
|---|---|
| `CF_ACCOUNT_ID` | Account ID da Cloudflare |
| `CF_D1_DATABASE_ID` | Database ID do D1 |
| `CF_API_TOKEN` | Token criado no passo 1 |
| `ADMIN_PASSWORD` | Senha do painel (use uma forte) |
| `SESSION_SECRET` | Texto aleatório com 32 caracteres ou mais |

3. Clique em **Deploy**.

### 4. Teste
1. Abra o site e envie uma solicitação de teste.
2. Abra `/admin`, entre com a senha, aprove a solicitação e confira o calendário e o "próximo evento".
3. Exclua o teste.

## Personalizar
- `public/config.js`: lista de agências, e-mail, fotos fixas da galeria (`EVENTOS`) e vídeos tutoriais (`TUTORIAIS`, aceita link do YouTube).
- `public/media/`: imagens do site. `hero-van.jpg` é a foto do topo; `evento-1.jpg` a `evento-4.jpg` são as fotos fixas da galeria. Para trocar, substitua o arquivo mantendo o nome, ou adicione novos e liste em `EVENTOS`.
- `public/site.css`: cores e estilo (usado pela página e pelo painel).
- Manual em PDF: substitua `public/manual-van-de-negocios.pdf` mantendo o nome.

### Já criou o banco com uma versão anterior do `schema.sql`?
Não rode o `schema.sql` de novo. Abra o arquivo `migracao.sql`, copie um comando por vez e rode no Console do D1.
Se algum responder "duplicate column name", essa coluna já existe: siga para o próximo.

## Fotos da página (carrossel)
- O carrossel "Eventos da van" mostra as fotos publicadas no painel, cada uma com evento, local/cidade e data embaixo.
- Enquanto nenhuma foto estiver publicada, a página mostra as 4 fotos fixas de `public/media/`. No painel, o botão **Trazer as fotos atuais para o painel** copia essas fotos para o banco. A partir daí você controla tudo pelo painel: publicar, editar a legenda, mudar a ordem (Subir/Descer), tirar da página ou excluir.
- Fotos enviadas pelos gerentes ficam em "Fora da página" até você publicar.

## ROI por evento
- Nos eventos aprovados, o botão **ROI** abre três etapas: **Custos** (lista livre de despesas), **Negócios** (visitantes, contas abertas, consórcios, protocolado, crédito comercial, crédito de repasse, propostas e leads) e **Relatório**.
- Dá para salvar e voltar depois. Ao fechar a janela, o que foi digitado é salvo.
- **Cálculo:** Retorno = soma dos valores marcados em "Valores que entram no retorno". ROI = (retorno − investimento) ÷ investimento × 100.
  Desmarque um valor que já esteja somado em outro (por exemplo, crédito comercial dentro do protocolado) para não contar duas vezes.
- O retorno é o **volume de negócios**, não a margem. Por isso o ROI costuma dar números altos (milhares por cento). O relatório também traz "retorno para cada R$ 1 investido" e custos por visitante, lead, conta aberta e proposta.
- Excluir um evento também exclui o ROI dele.

## Rodar localmente (opcional)
Copie `.env.example` para `.env`, preencha e rode `npx vercel dev`.

## Observações
- **Fotos enviadas pelos gerentes** são reduzidas no navegador (máx. 1280 px, cerca de 300 a 500 KB cada) e guardadas no D1. O gerente informa as datas de início e fim do evento. Vídeos não são aceitos nesse envio (o site orienta a mandar por e-mail); para publicar um vídeo, coloque o arquivo MP4 em `public/media/` e liste-o em `EVENTOS` com `type: 'video'` (vídeos listados ali aparecem sempre, no fim do carrossel).
- **Espaço:** o plano gratuito do D1 permite 500 MB por banco, o que dá cerca de 1.000 fotos. O painel mostra o espaço usado e avisa a partir de 80%. Ao chegar a 450 MB, o site para de aceitar fotos (as reservas continuam funcionando). Para liberar espaço, exclua fotos antigas no painel (tirar da página não libera espaço). O limite pode ser ajustado com a variável opcional `PHOTO_DB_LIMIT_MB`.
- **Fotos de iPhone (HEIC):** enviadas pelo próprio iPhone, são convertidas para JPG automaticamente. Arquivos HEIC copiados para um computador Windows não abrem no Chrome/Edge; o site avisa o gerente e explica como resolver.
- **Datas** seguem o horário de Brasília na validação de "a partir de hoje".
- **Segurança:** a senha do painel gera um cookie `HttpOnly` de 12 horas. O formulário público tem um campo-isca contra robôs. Se houver spam, ative o Cloudflare Turnstile (gratuito) no formulário.
