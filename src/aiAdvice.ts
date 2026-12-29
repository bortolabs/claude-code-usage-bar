import * as vscode from "vscode";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import * as https from "https";
import * as http from "http";
import { tr } from "./i18n";
import { DashboardData } from "./dashboard";
import { AiApiStyle, DEFAULT_AI_MODEL } from "./aiPresets";

/**
 * "AI advice" — relatório de coaching gerado por LLM (opt-in, BYO key).
 *
 * Envia os AGREGADOS do dashboard + uma AMOSTRA de prompts do próprio usuário pra
 * um endpoint configurável (Anthropic /v1/messages por padrão; estilo
 * OpenAI-compatível opcional) e abre o Markdown retornado num editor. A chave fica
 * no SecretStorage (nunca em setting). Confirmação explícita antes de enviar —
 * isto SAI da máquina, ao contrário do resto do plugin.
 *
 * Endpoint/headers/modelo conferidos com a skill claude-api (não de memória):
 *   POST https://api.anthropic.com/v1/messages
 *   headers: x-api-key, anthropic-version: 2023-06-01, content-type: application/json
 *   body: { model, max_tokens, system, messages:[{role:'user',content}] }
 *   modelo padrão: DEFAULT_AI_MODEL (aiPresets.ts) ; resposta: content[].text (blocos type:'text')
 */

const SECRET_KEY = "claudeUsageBar.aiAdviceApiKey";

interface AiAdviceConfig {
  endpoint: string;
  /** Vazio = ver `modelField`. */
  model: string;
  style: AiApiStyle;
  promptWindowDays: number;
  maxPrompts: number;
}

function readConfig(): AiAdviceConfig {
  const c = vscode.workspace.getConfiguration("claudeUsageBar");
  const style = (c.get<string>("aiAdviceApiStyle") || "anthropic") === "openai" ? "openai" : "anthropic";
  return {
    endpoint:
      (c.get<string>("aiAdviceEndpoint") || "").trim() ||
      "https://api.anthropic.com/v1/messages",
    model: (c.get<string>("aiAdviceModel") || "").trim(),
    style,
    promptWindowDays: c.get<number>("aiAdvicePromptWindowDays") ?? 30,
    maxPrompts: c.get<number>("aiAdviceMaxPrompts") ?? 40,
  };
}

/** Comando: grava/atualiza a chave da API no SecretStorage. */
export async function setAiAdviceKey(context: vscode.ExtensionContext): Promise<void> {
  const key = await vscode.window.showInputBox({
    title: tr("Chave de API do AI advice"),
    prompt: tr(
      "API key paga do provedor (Anthropic sk-ant-… ou OpenAI-compatível) — separada da sua assinatura do Claude Code. Fica no cofre seguro (SecretStorage), nunca num setting."
    ),
    password: true,
    ignoreFocusOut: true,
  });
  if (key === undefined) {
    return; // cancelado
  }
  if (key.trim() === "") {
    await context.secrets.delete(SECRET_KEY);
    vscode.window.showInformationMessage(tr("Chave do AI advice removida."));
    return;
  }
  await context.secrets.store(SECRET_KEY, key.trim());
  vscode.window.showInformationMessage(tr("Chave do AI advice salva."));
}

/** Coleta uma amostra dos prompts do usuário (mensagens role:user) na janela. */
function sampleUserPrompts(windowDays: number, maxPrompts: number): string[] {
  const root = path.join(os.homedir(), ".claude", "projects");
  const cutoff = Date.now() - windowDays * 24 * 3600 * 1000;
  const out: string[] = [];
  let dirs: fs.Dirent[];
  try {
    dirs = fs.readdirSync(root, { withFileTypes: true });
  } catch {
    return out;
  }
  const files: { full: string; mtimeMs: number }[] = [];
  const walk = (dir: string) => {
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) {
        walk(full);
      } else if (e.name.endsWith(".jsonl")) {
        try {
          const st = fs.statSync(full);
          if (st.mtimeMs >= cutoff) {
            files.push({ full, mtimeMs: st.mtimeMs });
          }
        } catch {
          /* ignora */
        }
      }
    }
  };
  for (const d of dirs) {
    if (d.isDirectory()) {
      walk(path.join(root, d.name));
    }
  }
  // Mais recentes primeiro.
  files.sort((a, b) => b.mtimeMs - a.mtimeMs);
  for (const f of files) {
    if (out.length >= maxPrompts) {
      break;
    }
    let content: string;
    try {
      content = fs.readFileSync(f.full, "utf8");
    } catch {
      continue;
    }
    for (const line of content.split("\n")) {
      if (out.length >= maxPrompts) {
        break;
      }
      if (!line || line.indexOf('"role":"user"') === -1) {
        continue;
      }
      let o: any;
      try {
        o = JSON.parse(line);
      } catch {
        continue;
      }
      if (o?.isSidechain === true) {
        continue; // ignora prompts de subagentes (ruído)
      }
      const msg = o?.message;
      if (!msg || msg.role !== "user") {
        continue;
      }
      let text = "";
      if (typeof msg.content === "string") {
        text = msg.content;
      } else if (Array.isArray(msg.content)) {
        for (const b of msg.content) {
          if (b && b.type === "text" && typeof b.text === "string") {
            text += (text ? "\n" : "") + b.text;
          }
        }
      }
      text = text.trim();
      // Ignora resultados de tool e mensagens vazias/curtas.
      if (text.length < 12 || text.startsWith("<")) {
        continue;
      }
      out.push(text.length > 600 ? text.slice(0, 600) + "…" : text);
    }
  }
  return out;
}

/** Monta o conteúdo enviado ao LLM a partir dos agregados + amostra de prompts. */
function buildPrompt(d: DashboardData, prompts: string[]): { system: string; user: string } {
  const k = d.kpis;
  const lines: string[] = [];
  lines.push(`Window: ${d.window}`);
  lines.push(
    `Cost (approx, USD): ${k.costUSD.toFixed(2)} | Messages: ${k.messages} | ` +
      `Cache hit rate: ${Math.round(k.cacheHitRate)}%`
  );
  lines.push(
    `Tokens — input: ${k.input}, output: ${k.output}, cache_read: ${k.cacheRead}, cache_write: ${k.cacheWrite}`
  );
  const cb = d.costByType;
  lines.push(
    `Cost by token type (USD) — input: ${cb.input.toFixed(2)}, output: ${cb.output.toFixed(2)}, ` +
      `cache_read: ${cb.cacheRead.toFixed(2)}, cache_write: ${cb.cacheWrite.toFixed(2)}`
  );
  const top = <T,>(arr: T[], f: (x: T) => string, n = 5) => arr.slice(0, n).map(f).join("; ");
  if (d.byModel.length) {
    lines.push("By model: " + top(d.byModel, (m) => `${m.model}=$${m.costUSD.toFixed(2)}`));
  }
  if (d.byProject.length) {
    lines.push("By project: " + top(d.byProject, (p) => `${p.project}=$${p.costUSD.toFixed(2)}`));
  }
  if (d.byContext.length) {
    lines.push("By context size: " + top(d.byContext, (b) => `${b.bucket}=$${b.costUSD.toFixed(2)}`));
  }
  if (d.bySkill.length) {
    lines.push("Top skills: " + top(d.bySkill, (s) => `${s.name}×${s.calls}`));
  }
  if (d.byMcp.length) {
    lines.push("MCP servers: " + top(d.byMcp, (s) => `${s.name}×${s.calls}`));
  }
  if (d.insights.length) {
    lines.push("Local insights: " + d.insights.map((i) => i.text).join(" | "));
  }

  const promptBlock = prompts.length
    ? prompts.map((p, i) => `${i + 1}. ${p}`).join("\n")
    : "(no prompts sampled)";

  const system =
    "You are a coding-usage coach for a developer using Claude Code. You receive " +
    "aggregated, approximate usage stats and a sample of the developer's own prompts. " +
    "Write a concise, prioritized coaching report in Markdown that helps them reduce cost " +
    "and work more effectively. Be specific and actionable: cite the numbers, point at the " +
    "biggest cost drivers (output tokens, large context, Opus share, cache misses, fan-out), " +
    "and give concrete habits (/compact, /clear, model choice, prompt hygiene). " +
    "Respond in the same language as the sampled prompts. Do not invent data beyond what is given.";

  const user =
    "## Usage aggregates (approximate, local)\n" +
    lines.join("\n") +
    "\n\n## Sample of my recent prompts\n" +
    promptBlock +
    "\n\nWrite the coaching report now.";

  return { system, user };
}

/**
 * Timeout do request ao LLM, em ms. **Local ganha 10min, remoto 5min.**
 *
 * POR QUE a diferença: a chamada não usa streaming, então nada chega até o modelo terminar
 * de gerar — e um modelo grande no LM Studio/Ollama pode levar vários minutos legitimamente.
 * Remoto fica em 5min: os modelos atuais pensam antes de responder (Opus 5.6 e Gemini 4 nem
 * deixam desligar), e com o teto de `outputLimit` os 2min de antes cortavam resposta boa.
 *
 * Cuidado com o IPv6: `new URL("http://[::1]:11434/").hostname` devolve `"[::1]"` **com os
 * colchetes** — por isso as duas formas estão na lista. IP de LAN (`192.168.x.x`) é
 * deliberadamente "remoto": o timeout longo existe para geração na própria máquina.
 */
export function isLocalEndpoint(url: URL): boolean {
  return ["localhost", "127.0.0.1", "::1", "[::1]"].includes(url.hostname);
}

export function pickRequestTimeoutMs(url: URL): number {
  return isLocalEndpoint(url) ? 600000 : 300000;
}

/**
 * Teto de saída do request: o NOME do campo e o valor dependem do provedor.
 *
 * - O raciocínio conta no teto. Com 4096, um modelo que pensa podia gastar tudo antes de
 *   escrever o relatório, que chegava cortado ou vazio — daí os 16000.
 * - A OpenAI recusa `max_tokens` nos modelos de raciocínio; lá é `max_completion_tokens`.
 * - O Groq publica 8 mil tokens por minuto para os modelos de texto; pedir um teto maior
 *   que isso arrisca a recusa antes de gerar.
 */
export function outputLimit(url: URL): Record<string, number> {
  switch (url.hostname) {
    case "api.openai.com":
      return { max_completion_tokens: 16000 };
    case "api.groq.com":
      return { max_tokens: 4096 };
    default:
      return { max_tokens: 16000 };
  }
}

/**
 * Campo `model` do request. Vazio só vira `DEFAULT_AI_MODEL` quando quem responde é a
 * Anthropic (ou um proxy no estilo dela). Nos demais o campo é omitido: um id da Claude não
 * existe lá, e o erro do provedor falaria de um modelo que o usuário nunca escolheu.
 *
 * No LM Studio (0.4.28, testado em 29/12/2026) omitir é o caso normal do preset: ele usa o
 * modelo carregado, e sem nenhum carregado responde "No models loaded".
 */
export function modelField(
  model: string,
  style: AiApiStyle,
  url: URL
): { model?: string } {
  if (model) {
    return { model };
  }
  return style === "anthropic" || url.hostname === "api.anthropic.com"
    ? { model: DEFAULT_AI_MODEL }
    : {};
}

/**
 * O endpoint configurado exige chave de API?
 *
 * Ollama e LM Studio não autenticam nada — exigir chave ali obrigava o usuário a
 * inventar uma string qualquer só para destravar o comando. Endpoint local dispensa.
 * Endpoint inválido/vazio responde `true` de propósito: no escuro, o padrão seguro é
 * o do provedor remoto.
 */
export function requiresApiKey(endpoint: string): boolean {
  try {
    return !isLocalEndpoint(new URL(endpoint));
  } catch {
    return true;
  }
}

/**
 * Headers de autenticação. Sem chave (só acontece em endpoint local), nenhum header de
 * auth é enviado — mandar `Bearer ` vazio faz servidor estrito responder 401 em vez de
 * simplesmente ignorar. `anthropic-version` fica de fora dessa regra: é protocolo, não
 * autenticação, e vale mesmo para um proxy local no estilo anthropic.
 */
export function buildAuthHeaders(
  style: AiAdviceConfig["style"],
  apiKey: string
): Record<string, string> {
  const headers: Record<string, string> = {};
  if (style === "anthropic") {
    headers["anthropic-version"] = "2023-06-01";
    if (apiKey) {
      headers["x-api-key"] = apiKey;
    }
  } else if (apiKey) {
    headers["authorization"] = "Bearer " + apiKey;
  }
  return headers;
}

/** Erro que marca "o usuário cancelou" — o chamador trata diferente de falha. */
export class CancelledError extends Error {
  constructor() {
    super("cancelled");
    this.name = "CancelledError";
  }
}

/** Cancelamento do usuário, ou falha de verdade? */
export function isCancellation(e: unknown): boolean {
  return e instanceof CancelledError || (e as Error)?.name === "CancelledError";
}

/**
 * Chamada HTTP ao endpoint do LLM. Retorna o texto da resposta.
 *
 * `token` derruba o socket na hora do cancelamento. Sem isso, cancelar o progresso só
 * escondia a barra: a requisição seguia viva, e num endpoint local ela pode segurar até
 * 10min (o timeout longo) antes de morrer sozinha.
 */
function callLLM(
  cfg: AiAdviceConfig,
  apiKey: string,
  system: string,
  user: string,
  token?: vscode.CancellationToken
): Promise<string> {
  return new Promise((resolveRaw, rejectRaw) => {
    // Toda saída passa por aqui para soltar o listener de cancelamento — inclusive as
    // que acontecem lá dentro dos handlers da resposta.
    let sub: vscode.Disposable | undefined;
    const resolve = (v: string) => {
      sub?.dispose();
      resolveRaw(v);
    };
    const reject = (e: Error) => {
      sub?.dispose();
      rejectRaw(e);
    };
    if (token?.isCancellationRequested) {
      reject(new CancelledError());
      return;
    }
    let url: URL;
    try {
      url = new URL(cfg.endpoint);
    } catch {
      reject(new Error("endpoint inválido"));
      return;
    }
    const isAnthropic = cfg.style === "anthropic";
    const body = isAnthropic
      ? JSON.stringify({
          ...modelField(cfg.model, cfg.style, url),
          ...outputLimit(url),
          system,
          messages: [{ role: "user", content: user }],
        })
      : JSON.stringify({
          ...modelField(cfg.model, cfg.style, url),
          ...outputLimit(url),
          messages: [
            { role: "system", content: system },
            { role: "user", content: user },
          ],
        });
    const headers: Record<string, string> = {
      "content-type": "application/json",
      "content-length": String(Buffer.byteLength(body)),
      ...buildAuthHeaders(cfg.style, apiKey),
    };
    // http p/ endpoints locais (Ollama/LM Studio em localhost), https p/ o resto.
    const lib = url.protocol === "http:" ? http : https;
    const req = lib.request(
      {
        method: "POST",
        hostname: url.hostname,
        port: url.port || (url.protocol === "http:" ? 80 : 443),
        path: url.pathname + url.search,
        headers,
        timeout: pickRequestTimeoutMs(url),
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () => {
          const raw = Buffer.concat(chunks).toString("utf8");
          if ((res.statusCode ?? 0) >= 400) {
            reject(new Error(`HTTP ${res.statusCode}: ${raw.slice(0, 300)}`));
            return;
          }
          try {
            const json = JSON.parse(raw);
            let text = "";
            if (isAnthropic) {
              // content: [{type:'text', text:'...'}]
              if (Array.isArray(json.content)) {
                for (const b of json.content) {
                  if (b && b.type === "text" && typeof b.text === "string") {
                    text += b.text;
                  }
                }
              }
            } else {
              text = json?.choices?.[0]?.message?.content || "";
            }
            if (!text) {
              reject(new Error("resposta vazia do modelo"));
            } else {
              resolve(text);
            }
          } catch (e) {
            reject(new Error("resposta não-JSON: " + raw.slice(0, 200)));
          }
        });
      }
    );
    // Derruba o socket quando o usuário cancela; o `error` que vem do destroy carrega
    // o CancelledError, então o chamador distingue cancelamento de falha.
    sub = token?.onCancellationRequested(() => req.destroy(new CancelledError()));
    req.on("error", reject);
    req.on("timeout", () => req.destroy(new Error("timeout")));
    req.write(body);
    req.end();
  });
}

/** Comando principal: gera o relatório de coaching e abre num editor Markdown. */
export async function runAiAdvice(
  context: vscode.ExtensionContext,
  data: DashboardData | undefined
): Promise<void> {
  if (!data) {
    vscode.window.showInformationMessage(tr("Aguardando dados do Claude Code…"));
    return;
  }
  const cfg = readConfig();
  let apiKey = await context.secrets.get(SECRET_KEY);
  // Chave configurada continua sendo usada em qualquer endpoint (tem quem rode LM Studio
  // com auth ligado). O que muda é ela deixar de ser OBRIGATÓRIA quando o endpoint é local.
  if (!apiKey && requiresApiKey(cfg.endpoint)) {
    const set = await vscode.window.showInformationMessage(
      tr("O AI advice precisa de uma chave de API (BYO). Configurar agora?"),
      tr("Configurar chave")
    );
    if (set) {
      await setAiAdviceKey(context);
      apiKey = await context.secrets.get(SECRET_KEY);
    }
    if (!apiKey) {
      return;
    }
  }

  // Confirmação explícita — isto envia dados pra fora da máquina.
  const proceed = await vscode.window.showWarningMessage(
    tr(
      "O AI advice vai ENVIAR seus agregados de uso + uma amostra dos seus prompts para {0}. Continuar?",
      cfg.endpoint
    ),
    { modal: true },
    tr("Enviar")
  );
  if (proceed !== tr("Enviar")) {
    return;
  }

  const prompts = sampleUserPrompts(cfg.promptWindowDays, cfg.maxPrompts);
  const { system, user } = buildPrompt(data, prompts);

  await vscode.window.withProgress(
    {
      location: vscode.ProgressLocation.Notification,
      title: tr("Gerando AI advice…"),
      cancellable: true,
    },
    async (_progress, token) => {
      try {
        const md = await callLLM(cfg, apiKey ?? "", system, user, token);
        const doc = await vscode.workspace.openTextDocument({
          language: "markdown",
          content: md,
        });
        await vscode.window.showTextDocument(doc, { preview: false });
      } catch (e) {
        // Cancelar é escolha do usuário, não erro: aviso curto, sem cara de falha.
        if (isCancellation(e)) {
          vscode.window.showInformationMessage(tr("AI advice cancelado."));
          return;
        }
        vscode.window.showErrorMessage(
          tr("Falha no AI advice: {0}", String((e as Error)?.message ?? e))
        );
      }
    }
  );
}
