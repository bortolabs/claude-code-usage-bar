# Roadmap

Ideias de features para o Claude Code Usage & Status. Marcadas conforme o status.

## ✅ Feito

| Feature | O que faz | Versão |
| --- | --- | --- |
| Indicador na status bar | Anel/percentual da sessão, 4 estilos (ring/bar/number/icon) | 0.1–0.3 |
| Fonte ccusage | Sessão de 5h derivada dos transcripts (sempre disponível) | 0.4 |
| Painel com anel SVG | Círculo de progresso real estilo app do Claude | 0.3 |
| Ícone na Activity Bar | View dedicada na lateral esquerda | 0.6 |
| Alerta de burn rate | Avisa quando projeta estourar antes do reset | 0.5 |
| Liga/desliga do alerta | Toggle no painel, comando e botão na notificação | 0.8 |
| Custo correto p/ assinatura | `$` vira "equivalente API" (referência), sem teto/alerta | 0.7 |
| Cor por projeção | Anel colore pela projeção de estouro, não só valor atual | 0.9 |
| Sparkline de histórico | Mini-gráfico dos últimos dias no painel | 0.10 |
| Modelo atual correto | Lê o modelo do transcript (não o array misto do ccusage) | 0.10 |
| ETA até estourar | "no ritmo atual, 100% em ~Xmin" no painel/tooltip e na notificação | 0.11 |
| Aviso de fim de janela | Notifica quando falta pouco pro reset da sessão de 5h | 0.11 |
| Estouro de tokens da sessão | Projeta tokens (ritmo × tempo) vs teto configurável; cor + alerta + ETA | 0.12 |
| Tooltip do hover resumido | Popover enxuto (sessão 5h + reset, alerta se houver) com link pro painel | 0.13 |
| Cota real via oauth/usage | Anel = cota real da sessão 5h (igual /usage) no app/IDE, via api/oauth/usage | 0.14 |
| Cross-platform (Win/Linux/mac) | Token lido de env / .credentials.json / Keychain; HTTP via https nativo | 0.14.1 |
| Tempo pela janela real | "Tempo da sessão 5h" calculado pelo reset do oauth (não pelo bloco fixo do ccusage) | 0.15 |
| Layout em cards | Sessão, histórico e controles em cards separados | 0.15 |
| Alerta de projeção em amarelo | Vermelho só p/ estouro consumado; projeção fica warning | 0.15.1 |
| "Atualizado há Xs" | Cronômetro vivo ao lado do botão Atualizar | 0.16 |
| Subtítulo do anel em 2 linhas | "sessão 5h" / "reseta Xh" sem estourar sobre o anel | 0.16.1 |
| Uso com "% · tokens" + card do alerta | 1ª barra mostra % e tokens; alerta em card próprio | 0.16.2 |
| Tema do anel | Cor configurável: semáforo / claude (laranja) / mono / custom; crítico sempre vermelho | 0.17 |
| Resumo ao fechar o bloco | Notifica o consumo (cota/tokens/custo) quando a sessão de 5h reseta | 0.18 |
| Painel em abas | Sessão · Histórico · Config (aba ativa persiste) | 0.19 |
| Breakdown por projeto | Card "Projetos nesta sessão (5h)" — uso por projeto, dos transcripts | 0.19 |
| Aba de Configurações visual | Edita os settings + botões de comando + link settings.json | 0.19 |
| Aba Status + aviso de incidentes | status.claude.com: status geral, componentes, incidentes, histórico; badge + notificação | 0.20 |
| Fix: Config salva de verdade | Form só remonta ao entrar na aba — não pisa mais no foco/edições em andamento | 0.20.1 |
| Multi-idioma (i18n) | Segue o idioma do VS Code: pt (base) + en/es/fr/de, em todo o painel/notificações/manifesto | 0.21 |
| Screenshots no Marketplace/README | Galeria do painel (Sessão/Status/Config/Histórico) + bandeiras de idioma | 0.21.1 |
| Fixes de robustez | "Silenciar 1h" absoluto; refetch ao focar/abrir; botão ↻ enxuto; disclaimer de não-afiliação | 0.21.2 |
| Fonte de dados visível | Mostra a fonte ativa (oauth/statusline/ccusage) e o motivo do fallback; ccusage rotulado "≈ tempo"; publica no **Open VSX** | 0.21.3 |
| Export de uso (p/ agentes) | JSON local com cota restante/fonte/confiabilidade — pra um agente parar/avisar quando a cota cair | 0.22 |
| Alerta nativo de cota baixa | Avisa quando resta < X% (5h/7d), só com cota real; 1×/janela, re-arma sozinho | 0.23 |
| Backoff no oauth/usage | Corrige o "Quota reached" falso (429 de rate-limit, não de cota) com recuo exponencial | 0.23.1 |
| Fim do 429 ao reabrir o VS Code | Mata o burst de startup (guard de concorrência + coalescência de foco + backoff gentil); painel reorganizado | 0.24 |
| Config repaginada | Cards de seção colapsáveis, booléanos viram toggle, file picker (📁), placeholders | 0.25 |
| Créditos no rodapé da Sessão | Linha discreta com a versão + link do repositório | 0.25.1 |
| Fix do tooltip de reset | Tooltip usa o reset do oauth (não a statusline velha) — fim do "reseta em 0m" divergente | 0.25.2 |
| **Motor de custo + custos hoje/mês** | Tabela de preços local (`pricing.ts`); custo de hoje/mês/projeção (ccusage); orçamento mensal com alerta; modo "custo" na status bar | 0.26 |
| **Aba "Custos" + Insights/Dicas** | Quebra por modelo/projeto/contexto + contagem de MCP/subagentes; dicas de economia heurísticas (local, sem LLM); export v2 | 0.27 |
| Performance do agregador | Cache por mtime (tick ocioso ~230ms → ~0,3ms) + fim de uma varredura de disco redundante | 0.27.1 |
| Contexto ao vivo do transcript | Contexto% calculado direto do último turno (tokens ÷ janela do modelo), não mais preso na statusline velha | 0.28.1 |
| Janela configurável das quebras | Seletor **5h · Hoje · 7d · 30d** para as quebras (modelo/projeto/contexto, MCP/subagentes, dicas); comando dedicado `setCostWindow` | 0.28.1 |
| Sparklines de custo e tokens/dia | Mini-gráficos de `$`/dia e tokens/dia na aba Custos, com tooltip de valor absoluto | 0.28.1 |
| Limiares das Dicas como settings | Os 5 gatilhos do motor de dicas viram settings (`tipsContextBigPct`, `tipsCacheReadPct`, `tipsOpusPct`, `tipsMcpCalls`, `tipsSubagentPct`) | 0.28.1 |
| Cor da status bar = uso, não tempo | No fallback do ccusage a cor reflete custo/uso de tokens, nunca o tempo decorrido (tempo acabando é bom: vem reset) | 0.28.2 |
| Custo por turno por contexto | Cada faixa de tamanho de contexto mostra o custo médio `~$X/turno`, não só o total | 0.28.2 |
| Cards colapsáveis em tudo | Todos os cards de conteúdo recolhem/expandem e lembram o estado — aba Custos bem mais enxuta | 0.28.2 |
| Idioma por bandeiras 🇧🇷🇬🇧🇪🇸🇫🇷🇩🇪 | Card "Idioma" troca o idioma de todo o plugin na hora, independente do VS Code; persiste no globalState | 0.29.0 |
| Dica de ritmo no alerta | Quando projeta estourar a sessão 5h / teto de custo, o banner sugere quanto pausar ou reduzir o ritmo (local, sem rede) | 0.29.3 |
| Tooltips dos gráficos no webview | Tooltip flutuante próprio (o `title` nativo não renderiza) com o valor absoluto do dia | 0.29.2 |
| Alertas seguem a bandeira | Banner de burn rate (e a dica de ritmo) migrados pro `tr()` — seguem o idioma escolhido, não o do VS Code | 0.29.4 |
| **Dashboard completo + export HTML** | Comando que abre **tudo de uma vez** numa aba do editor (grid responsivo, seções expandidas, ao vivo) + export de um **`.html` autocontido** pro navegador (snapshot com tema próprio) | 0.30.0 |
| **Dashboard de analytics** | Renderer dedicado: KPIs (incl. **cache hit rate**), composição de custo por tipo de token, gráfico temporal empilhado, **insights** locais, tabelas e breakdowns (modelo/projeto/sessão/contexto/skills/plugins/MCP/subagentes); janela Hoje/Semana/Mês/Tudo | 0.31.0 |
| **AI advice (LLM, opt-in)** | Relatório de coaching em Markdown gerado por LLM (BYO key, Anthropic `/v1/messages` ou OpenAI-compatível), a partir dos agregados + amostra de prompts; chave no SecretStorage, com confirmação | 0.31.0 |
| **Cotas 7d por modelo (Sonnet/Opus)** | Janelas semanais dedicadas do oauth/usage viram rows na Sessão, linhas no hover card e campos no export JSON; card de créditos extras; tempos relativos nos incidentes | 0.35.0 |
| **Export CSV** (#18) | Comando + botão no dashboard: quebra por modelo/projeto/dia/sessão/contexto em CSV | 0.35.0 |
| **Histórico persistente + heatmap** (#15) | Agregados por dia/hora que sobrevivem à limpeza de transcripts; heatmap semana×hora no dashboard | 0.35.0 |
| **Comparativo de janelas** (#14) | "Hoje vs média 7d" e "semana vs anterior" no dashboard | 0.35.0 |
| **Resumo semanal opt-in** (#17) | Notificação às segundas com a semana vs a anterior | 0.35.0 |
| **Metas por token** (#16) | `tokenGoalFiveHour`/`tokenGoalDaily` com barra de progresso + aviso | 0.35.0 |
| **Copiloto de cota** | Conselhos locais contínuos (Opus→Sonnet, o que cabe até o reset, melhor janela) com histerese; notificação opt-in | 0.35.0 |
| **Base técnica** | vitest (70 testes) + CI em PR + bundle esbuild + backoff do oauth persistido | 0.35.0 |
| **Detector de anomalias/desperdício** (#4) | Motor local `anomalies.ts`: loop de tool (name+input), contexto inflado, cache hit baixo, MCP disparado; card no painel + seção no dashboard + notificação opt-in (só crítico); 6 settings i18n | 0.36.0 |
| **Hierarquia de 3 tiers (anomalias/dicas/burn rate)** | Anomalia crítica ⛔ sobe pro banner global; anomalias ⚠ warn entram no Copiloto (aba Sessão); escalonamento suprime a dica coberta (`mcpRunaway`→mcp, `ctxInflated`→contexto); burn rate ativo some o "Cabem ~X" | 0.37.0 |
| **Previsão estatística de fim-de-cota** (#12) | Motor puro `core/forecast.ts`: projeção da janela 5h ponderada pela curva histórica de uso (heatmap semana×hora), não linear; refina o alerta de burn rate ("no seu padrão: ~X%") e sugere a hora mais leve p/ tarefa pesada. Local, sem LLM | 0.38.0 |
| **Card "Contexto" na aba Sessão** | Card dedicado com uso da janela do último turno — usado/janela (`142.5k / 1M`) + % + espaço livre + barra; fiel ao topo do `/context` (soma input+cache). Motor puro `contextFromUsage`; tokens/janela também no export JSON | 0.39.0 |
| **Custo por branch/PR** (#13) | Cruza timestamp dos turnos com `git reflog` (checkouts): custo ≈ por branch/tarefa. Card "Por branch" na aba Custos + breakdown no dashboard + `byProject`/`byBranch` no export JSON | 0.40.0 |
| **Dedup de turnos (correção)** | Transcripts gravam snapshots de streaming do mesmo turno (`message.id`+`requestId`, output crescendo); somar todos inflava as quebras ~3x. Fica valendo a última ocorrência — o total passa a bater com o ccusage (0,5%) | 0.41.0 |
| **Contexto por projeto (multi-janela)** | A busca do turno atual é restrita aos transcripts do workspace da janela; antes, 2 janelas em projetos distintos mostravam o mesmo contexto. Sem transcript do projeto, o card some em vez de mostrar o de outro | 0.41.0 |
| **Aviso de versão nova** | Checagem diária no Open VSX (`updateCheckEnabled`, opt-out): quem instala pelo `.vsix` não recebe atualização automática nem aviso | 0.41.0 |
| **README em inglês + pt-BR** | `README.md` passa a ser em inglês (é o que o Open VSX renderiza, do pacote) e o conteúdo em português vira `README.pt-BR.md`, linkados entre si | 0.41.1 |
| **Verificar atualização agora** | Comando que pergunta ao Open VSX na hora, em vez de esperar a checagem diária; sempre responde (versão nova / já está na última / não deu para verificar). Junto: o aviso deixa de ser gravado antes de aparecer, então um toast perdido volta em vez de sumir para sempre | 0.42.0 |
| **AI advice local sem atrito** | Progresso cancelável (cancelar derruba a conexão, não só a barra) e chave de API dispensada em endpoint local — Ollama/LM Studio não autenticam nada | 0.42.0 |
| **Contexto da sessão certa (correção)** | Com vários chats no mesmo projeto, o card exibia o contexto de outra sessão (447k × 138k do `/context`). O anti-colisão de slug passa a conferir a `cwd` de **origem** (não a do último turno, que muda com `cd`), e o desempate é pelo `timestamp` do turno (metadados anexados a sessões ociosas mexem no `mtime`). O card mostra o nome da sessão; a leitura é pelo fim do arquivo | 0.43.2 |
| **Tabela de preços v2 (correção)** | Com o `claude-opus-5-5` a atribuição local ficou 68–103% acima do ccusage: faixa genérica por família (`opus` = 5/25) e leitura de cache a 10% fixo do input. Agora há linha por versão (Opus 5.5, Sonnet 5.5/5, Haiku 5.5, Fable/Mythos 5.1), taxa de leitura **por modelo** e id normalizado. Bate com o ccusage na 4ª casa decimal em 40 dias reais | 0.43.3 |
| **Backfill do histórico fora da thread** | A varredura de 90 dias, 15s após ativar, segurava o host por 630–670 ms. Virou uma varredura assíncrona (um arquivo por vez) em vez de duas síncronas; maior bloqueio de 27 ms. Guardas de gravação testadas em `history/recorder.ts` | 0.43.3 |
| **Tabela de preços v3 (correção)** | Opus 5.6, Sonnet 5.6, Fable 5.2 e Mythos 5.2 com linha própria (caíam na faixa genérica: +74% no Opus 5.6, mais que o dobro no Fable 5.2). 28 dias reais sem divergência contra o ccusage. Junto: janela de 1M do Haiku 5.5 e versão no rótulo do Fable | 0.43.4 |
| **Histórico que se corrige** | Dia antigo gravado com preço velho ou pela metade é refeito na varredura de 90 dias, se os transcripts ainda cobrem os mesmos tokens; as horas gravadas ficam | 0.43.4 |
| **Dedup de turnos entre arquivos (correção)** | Sessão retomada copia turnos para outro `.jsonl`; a dedup deixou de ser por arquivo e passou a valer para a varredura toda, como no ccusage | 0.43.4 |
| **Presets do AI advice em dia** | O modelo do preset do Groq foi desligado e o do OpenRouter saiu do catálogo. Os presets foram revistos, OpenAI e OpenRouter ganharam botão, e o padrão da Anthropic passou para o Opus 5.6. Fonte única em `src/aiPresets.ts`, com teste que quebra se os READMEs divergirem | 0.44.0 |
| **Aviso de preço estimado** | Modelo sem linha própria na tabela local aparece com "⚠" no painel, no dashboard e no tooltip, e com `estimated: true` no export JSON | 0.44.0 |
| **Selo dos 10 mil downloads** | O anel do plugin em miniatura, completo, no rodapé da aba Sessão. Fixo, sem rede; abre a página do Open VSX | 0.44.0 |

## 💡 Próximas ideias

| # | Feature | O que faz | Esforço | Viável? |
| --- | --- | --- | --- | --- |
| 10 | **Multi-conta / perfis** | Alternar entre contas (pessoal vs trabalho): token/transcripts por perfil. Mexe em fonte de dados, oauth e persistência — fechar escopo antes | Alto | ⚠️ depende do setup |
| 11 | **Auto-piloto de cota (ações reais)** | Fecha o loop: quando a cota 5h/7d cai, troca de modelo (Opus→Sonnet) e/ou pausa via hook `Stop`, revertendo no reset. "Modo economia" com 1 clique. Escrita segura de settings/hooks, com opt-in explícito | Médio-alto | ⚠️ precisa consentimento + reversão garantida |
| 14 | **Benchmark anônimo comunitário** | Percentil opt-in e anonimizado vs comunidade ("top 15% do plano Max"). Só percentis agregados, zero conteúdo de prompt. Vantagem de rede | Alto | ⚠️ exige backend + política de privacidade |

## 🔧 Validação em app

As 5 pendências de código achadas rodando o plugin na S8 (28/07) foram **todas corrigidas na
0.42.0** — progresso cancelável, chave opcional em local, as duas ordens de gravação da
checagem de versão e o `tooltipDetail` na aba Config. Duas viraram trava de CI, para não
voltarem em silêncio.

A **validação em app fechou em 23/08** (S10). O que a destravou foi trocar o modelo real por um
**stub HTTP local** que segura o socket e loga a desconexão do cliente: a prova do cancelamento
está no log do servidor, não na tela.

| O quê | Estado |
| --- | --- |
| ~~Notificação de versão nova **vista na tela**~~ | ✅ **fechado (17/08)** — `Verificar atualização agora` respondeu _"você já está na versão mais recente (0.42.0)"_ na 0.42.0 instalada. Pendência arrastada desde a S6 |
| ~~Cancelamento do AI advice~~ | ✅ **fechado (23/08)** — cancelado aos 12,2s, o stub registrou o FIN no mesmo instante, ainda com 108s de espera pela frente; a tela mostrou _"AI advice cancelado."_, não erro. Antes da 0.42.0 a requisição sobreviveria até os 600s |
| ~~Chave em endpoint local~~ | ✅ **fechado (23/08)** — `authorization` chegou **presente** ao endpoint `127.0.0.1` (a regressão do LM Studio com auth). O caminho **sem chave** ficou com a cobertura unitária de `test/aiAdvice.test.ts`: provar em app exigiria apagar a chave real do cofre, que o SecretStorage não devolve |
| ~~Campo `tooltipDetail` na aba Config~~ | ✅ **fechado (23/08)** — aparece **com valor** (`full`, o default), o oposto do sintoma da 0.41.2 |

~~Achado lateral (backlog, cosmético): os `<select>` da aba Config exibem o **valor cru** da opção~~
✅ **fechado (06/09)** — os 7 selects da aba Config passaram a exibir rótulo traduzido, atacando
todos de uma vez como o achado previa. O render de `type: 'enum'` consulta o mapa `L.enumOpt`
(mesmo padrão de `L.comp`/`L.indicator`, com fallback para o valor cru), e os rótulos trazem uma
dica curta onde o valor era ambíguo — `Assinante (cota)`, `Semáforo (verde→vermelho)`. Travado por
`test/settingsDocs.test.ts`, que também passou a comparar as `options` do painel com o `enum` do
manifesto. **Complemento na 0.43.1 (12/09):** o rótulo traduzido ainda era cortado, porque o cap de
190px foi medido no alemão e o francês (`Personnalisé (couleur ci-dessous)`, 33 chars) é maior.
O cap fixo saiu: o `<select>` se dimensiona pela opção mais longa e a `.cfg-row` ganhou
`flex-wrap` — em barra estreita o controle desce para a própria linha em vez de espremer.

## 🐞 Bugs abertos (reportados por usuários)

| # | O quê | Estado |
| --- | --- | --- |
| [32](https://github.com/bortolabs/claude-code-usage-bar/issues/32) | **Crash do extension host (exit code 5)** no Antigravity IDE (fork do VS Code), macOS ARM, v0.43.0. ~4-5s após a ativação, em loop; após 3 crashes a IDE desativa o host inteiro e leva todas as extensões junto (inclusive o `vscode.git`). Confirmado por Extension Bisect | 🔍 **triagem feita (12/09)**; avisado da 0.43.2 em 09/10, aguardando o reporter |

Descartados com evidência (não refazer): Keychain (`exec`, fora do processo), módulo nativo
(`dependencies: {}`), janela em epoch 0 (o fallback de "5h" é `now - 5h`), OOM do ccusage
(`maxBuffer` de 8MB), loop de `ready` no webview (`render()` faz `postMessage`, não re-seta o
HTML). **Suspeito:** o caminho síncrono `refreshCcusage → refreshStats → readTranscriptStats`,
que aterrissa exatamente nos +4-5s — `readdirSync`/`statSync` recursivos, `readFileSync` +
`JSON.parse` por linha e **`execFileSync` de git na thread do extension host**. Buraco na
teoria: host bloqueado costuma virar "unresponsive", não `crashed with code 5`. O teste A/B
pedido ao reporter é `insightsEnabled: false`, gate único desse caminho.

**Três defeitos reais achados na triagem**, independentes do crash — ✅ **corrigidos na 0.43.2
(26/09)**, sem resposta do reporter:
- `execFileSync` de git na thread do host → `execFile` assíncrono numa fila serial; o resolver
  responde do cache e avisa (`onUpdate`/`version`) quando o git traz novidade. Medido com 7d de
  transcripts reais: 570 ms síncronos → 200 ms, sem git na thread.
- `buildBranchResolver()` como default de parâmetro → `sharedBranchResolver()` que vive a sessão
  (reflog relido a cada 60s; "não é repo" expira em 10 min). O histórico passa `null`.
- `onReady = refreshAll` sem throttle → `autoRefresh(15s)`; `refreshAll` carimba o throttle e a
  ativação usa o próprio `refreshAll`. Vale também para o `onReady` do dashboard.

**Backfill do histórico fora da thread** (0.43.3): 15s após a ativação, o
`recordHistory(90, true)` seguido do `recordHistory(2)` segurava o host num bloco só — 630–670 ms
medidos nesta máquina (178 arquivos, 316 MB em 90 dias). Agora é **uma** varredura assíncrona
(`readTranscriptStatsAsync`: `fs.promises.readFile`, um arquivo por vez, sem tocar o `statsCache`),
que preenche os dias ausentes e regrava os 3 mais recentes; o maior bloqueio caiu para ~27 ms (um
transcript de 20 MB). A regra de gravação e as guardas (uma varredura por vez, nada gravado depois
do descarte) saíram do closure de `activate` para `src/history/recorder.ts`, com teste. O tick de
15 min usa o mesmo caminho e deixou de despejar o cache do refresh de 60s.

O que sobra síncrono é a varredura do refresh de 60s e do dashboard (~200 ms/7d nesta máquina;
a janela padrão, de 5h, é bem menor).

## 🌐 Externo / operacional (fora do código)

- **VS Code Marketplace:** publisher `bortolabs` em revisão pela Microsoft. Enquanto isso, a
  publicação no Marketplace falha de propósito (passo `continue-on-error`) e a instalação no
  VS Code é via **`.vsix` da Release** do GitHub. Depende do appeal junto à Microsoft.
- **Open VSX:** ✅ ativo (namespace `bortolabs`), publicação automática a cada release.
- **Ruído do `create-namespace` na CI:** ✅ **fechado (06/09)** — confirmado no run da 0.43.0
  ([34064719854](https://github.com/bortolabs/claude-code-usage-bar/actions/runs/34064719854)):
  o passo saiu como `::notice::Namespace 'bortolabs' já existia — nada a fazer.` e o run inteiro
  terminou com **zero** `##[error]`. Antes da correção da S10, todo release pintava um vermelho
  ali — e um vermelho que sempre aparece é um vermelho que ninguém lê no dia em que for real.

## Notas técnicas

- **Fontes, em ordem de prioridade**:
  1. **`api/oauth/usage`** (v0.14) — cota REAL do plano (5h/7d), igual ao `/usage`. Lê o
     token OAuth (env / `.credentials.json` / Keychain do macOS, bloco `claudeAiOauth.accessToken`)
     e faz `GET https://api.anthropic.com/api/oauth/usage` com header `anthropic-beta: oauth-2025-04-20`.
     Campos: `five_hour.utilization`/`resets_at`, `seven_day`, `seven_day_sonnet`, `extra_usage`.
     Cross-platform desde a 0.14.1 (antes era só macOS). Resolveu a antiga limitação de não ter a cota real fora do terminal.
  2. **statusline** (`~/.claude/usage-state.json`) — só dispara no Claude Code TUI do terminal.
  3. **ccusage** (`blocks --active --json`) — sessão de 5h derivada dos transcripts; usada
     para a **barra de tempo** e como fallback. Funciona em qualquer ambiente.
- O **anel** mostra a cota real (oauth) quando disponível; a **barra de tempo** vem do ccusage.
- **Modelo atual**: lido do `.jsonl` mais recente em `~/.claude/projects/` (`src/transcript.ts`),
  porque o ccusage só expõe a lista de modelos do bloco inteiro (mistura opus/haiku/etc).
- **Custo**: em assinatura é só equivalente de preço de API (não cobrança). Setting `accountType`.
  Os números de custo de hoje/mês vêm do **ccusage** (oficiais); a quebra por modelo/projeto/contexto
  vem de uma **tabela de preços local** (`src/pricing.ts`, `tabela vX`), sempre rotulada
  **"≈ aproximado"** — atribuição, nunca contradiz o número oficial do ccusage.
- **Tabela de preços v2 (0.43.3)**: a v1 casava por faixa genérica (`opus` =
  5/25) e cobrava leitura de cache a 10% fixo do input. Desde 23/09, com o `claude-opus-5-5`
  (4/20, leitura a 5%), a atribuição local ficou **68% a 103% acima do ccusage**. A v2 tem linha
  própria para Opus 5.5, Sonnet 5.5/5, Haiku 5.5 e Fable/Mythos 5.1, taxa de leitura **por
  modelo** e id normalizado (`opus-5.5` = `opus-5-5`). Conferido dia a dia em 40 dias de
  transcripts reais: todo modelo Claude bate com o ccusage na 4ª casa decimal.
  **Como conferir de novo** quando sair modelo: `ccusage daily --json` traz `modelBreakdowns`
  por dia — comparar com o `byDay` por modelo. Se um dia divergir e os tokens forem iguais, é preço.
- **Divergências conhecidas contra o ccusage** (medidas em 10/10, nenhuma é de preço):
  - **Dedup entre arquivos.** ✅ corrigido na 0.43.4: turno copiado para outro `.jsonl` por sessão
    retomada conta uma vez só, como no ccusage.
  - **Virada do dia.** 09/10 saiu US$ 0,16 abaixo e 10/10 US$ 0,16 acima: algum turno perto da
    meia-noite cai em dias diferentes nas duas contas. Soma zero; causa não investigada.
  - **Outros agentes.** O ccusage passou a somar uso que não é do Claude Code (um `gpt-5.6-terra`
    de US$ 0,24 em 26/09), que não está em `~/.claude/projects` e a extensão não lê.
  - **Não modelado na tabela:** Haiku 5.5 acima de 100K tokens de prompt (5× mais caro) e o
    fast mode do Opus 5/5.5 (2×). Sem turno real desses casos para conferir.
- **Modelos do AI advice** (`src/aiPresets.ts`), conferidos em 29/12/2026 nas páginas dos provedores.
  Provedor desliga modelo sem aviso, então vale revisar de tempos em tempos. No Groq, conferir a
  página de *deprecations*: a de modelos ainda listava como ativo um que já estava desligado.
  O teto de saída muda por provedor (`outputLimit`): a OpenAI exige `max_completion_tokens`, e o
  Groq fica em 4096 por causa do limite de 8 mil tokens por minuto.
- **Insights/Dicas** (`src/transcriptStats.ts`): agregação **local, sem rede e sem LLM** dos
  transcripts, com **cache por mtime** e gate por `insightsEnabled`.
