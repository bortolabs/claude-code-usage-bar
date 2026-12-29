import { describe, expect, it } from "vitest";
import {
  buildAuthHeaders,
  CancelledError,
  isCancellation,
  modelField,
  outputLimit,
  pickRequestTimeoutMs,
  requiresApiKey,
} from "../src/aiAdvice";
import { DEFAULT_AI_MODEL } from "../src/aiPresets";

/**
 * O timeout do request ao LLM é a única coisa entre "modelo local demorando o que ele
 * demora" e "Falha no AI advice: timeout". Como a chamada não usa streaming, o socket fica
 * ocioso o tempo inteiro da geração — daí os 10min locais. Este teste trava os dois valores
 * e, sobretudo, o reconhecimento do host local (que já errou o IPv6 uma vez).
 */
describe("pickRequestTimeoutMs", () => {
  const t = (u: string) => pickRequestTimeoutMs(new URL(u));

  it("endpoint local → 10min (geração no LM Studio/Ollama leva minutos)", () => {
    expect(t("http://localhost:11434/v1/chat/completions")).toBe(600000);
    expect(t("http://127.0.0.1:11434/v1/chat/completions")).toBe(600000);
    expect(t("http://localhost/v1/chat/completions")).toBe(600000);
    expect(t("https://127.0.0.1:8443/v1/chat/completions")).toBe(600000);
  });

  it("IPv6 local conta como local — `URL.hostname` devolve com colchetes", () => {
    // new URL("http://[::1]:11434/").hostname === "[::1]", não "::1". Comparar com
    // "::1" puro nunca casa, e o endpoint caía no timeout do remoto.
    expect(new URL("http://[::1]:11434/v1/chat/completions").hostname).toBe("[::1]");
    expect(t("http://[::1]:11434/v1/chat/completions")).toBe(600000);
    expect(t("http://[::1]/v1/chat/completions")).toBe(600000);
  });

  it("endpoint remoto → 5min (os modelos atuais pensam antes de responder)", () => {
    expect(t("https://api.anthropic.com/v1/messages")).toBe(300000);
    expect(t("https://api.openai.com/v1/chat/completions")).toBe(300000);
  });

  it("LLM em outra máquina da LAN conta como remoto (decisão, não descuido)", () => {
    // O timeout longo existe para geração na PRÓPRIA máquina. Um Ollama na LAN passa
    // por rede e cai nos 5min; se um dia isso incomodar, vira setting — não regra implícita.
    expect(t("http://192.168.1.50:11434/v1/chat/completions")).toBe(300000);
    expect(t("http://meu-mac.local:11434/v1/chat/completions")).toBe(300000);
  });
});

/**
 * O raciocínio conta no teto de saída, e a OpenAI recusa `max_tokens` nos modelos de
 * raciocínio: errar aqui dá relatório vazio ou HTTP 400, e nenhum tipo pega.
 */
describe("outputLimit", () => {
  const l = (u: string) => outputLimit(new URL(u));

  it("OpenAI usa max_completion_tokens, e só ele", () => {
    expect(l("https://api.openai.com/v1/chat/completions")).toEqual({ max_completion_tokens: 16000 });
  });

  it("Groq fica abaixo do limite de tokens por minuto", () => {
    expect(l("https://api.groq.com/openai/v1/chat/completions")).toEqual({ max_tokens: 4096 });
  });

  it("os demais têm folga para o modelo pensar e ainda escrever", () => {
    expect(l("https://api.anthropic.com/v1/messages")).toEqual({ max_tokens: 16000 });
    expect(l("http://localhost:11434/v1/chat/completions")).toEqual({ max_tokens: 16000 });
    expect(l("https://openrouter.ai/api/v1/chat/completions")).toEqual({ max_tokens: 16000 });
  });
});

describe("modelField", () => {
  const field = (model: string, style: "anthropic" | "openai", url: string) =>
    modelField(model, style, new URL(url));

  it("modelo preenchido vai como está, em qualquer endpoint", () => {
    expect(field("gemma4", "openai", "http://localhost:11434/v1/chat/completions")).toEqual({
      model: "gemma4",
    });
  });

  it("vazio usa o padrão só quando quem responde é a Anthropic", () => {
    const padrao = { model: DEFAULT_AI_MODEL };
    expect(field("", "anthropic", "https://api.anthropic.com/v1/messages")).toEqual(padrao);
    expect(field("", "anthropic", "http://localhost:8080/v1/messages")).toEqual(padrao);
    expect(field("", "openai", "https://api.anthropic.com/v1/chat/completions")).toEqual(padrao);
  });

  it("vazio em outro provedor omite o campo, em vez de pedir um modelo da Claude", () => {
    expect(field("", "openai", "http://localhost:1234/v1/chat/completions")).toEqual({});
    expect(field("", "openai", "https://api.groq.com/openai/v1/chat/completions")).toEqual({});
  });
});

describe("requiresApiKey", () => {
  it("endpoint local dispensa a chave (Ollama/LM Studio não autenticam)", () => {
    expect(requiresApiKey("http://127.0.0.1:11434/v1/chat/completions")).toBe(false);
    expect(requiresApiKey("http://localhost:1234/v1/chat/completions")).toBe(false);
    expect(requiresApiKey("http://[::1]:11434/v1/chat/completions")).toBe(false);
  });

  it("endpoint remoto continua exigindo chave", () => {
    expect(requiresApiKey("https://api.anthropic.com/v1/messages")).toBe(true);
    expect(requiresApiKey("http://192.168.1.50:11434/v1/chat/completions")).toBe(true);
  });

  it("endpoint inválido ou vazio exige chave (no escuro, o padrão é o remoto)", () => {
    expect(requiresApiKey("")).toBe(true);
    expect(requiresApiKey("nem-url")).toBe(true);
  });
});

describe("buildAuthHeaders", () => {
  it("com chave, manda o header do estilo certo", () => {
    expect(buildAuthHeaders("anthropic", "sk-ant-123")).toEqual({
      "anthropic-version": "2023-06-01",
      "x-api-key": "sk-ant-123",
    });
    expect(buildAuthHeaders("openai", "sk-123")).toEqual({
      authorization: "Bearer sk-123",
    });
  });

  it("sem chave, NENHUM header de auth — nada de `Bearer ` vazio", () => {
    // Servidor estrito responde 401 a um Bearer vazio em vez de ignorar o header.
    expect(buildAuthHeaders("openai", "")).toEqual({});
    expect(buildAuthHeaders("anthropic", "")).toEqual({
      "anthropic-version": "2023-06-01",
    });
  });

  it("`anthropic-version` é protocolo, não auth: vai mesmo sem chave", () => {
    expect(buildAuthHeaders("anthropic", "")["anthropic-version"]).toBe("2023-06-01");
  });
});

describe("isCancellation", () => {
  it("separa cancelamento do usuário de falha de verdade", () => {
    expect(isCancellation(new CancelledError())).toBe(true);
    expect(isCancellation(new Error("timeout"))).toBe(false);
    expect(isCancellation(new Error("HTTP 500: ..."))).toBe(false);
    expect(isCancellation(undefined)).toBe(false);
  });

  it("sobrevive ao erro que volta do `req.destroy` (só o name preservado)", () => {
    // O destroy propaga o erro pelo evento 'error'; dependendo do caminho, o que chega
    // pode ser um objeto sem a cadeia de protótipos — por isso o fallback pelo `name`.
    const cru = Object.assign(new Error("cancelled"), { name: "CancelledError" });
    expect(isCancellation(cru)).toBe(true);
  });
});
