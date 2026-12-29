/**
 * Modelos e endpoints sugeridos do AI advice — fonte ÚNICA. O painel injeta
 * `AI_PRESETS` no webview e `aiAdvice.ts` usa `DEFAULT_AI_MODEL`; os READMEs e os
 * `package.nls*` repetem os nomes em texto, e `test/settingsDocs.test.ts` quebra se
 * divergirem.
 *
 * Provedor desliga modelo sem avisar o plugin (o preset do Groq passou meses apontando
 * para um modelo fora do ar). Ao revisar, conferir na página de cada provedor, não de
 * memória. Última conferência: 2026-12-29.
 *
 * Sem `vscode` aqui: o módulo é puro para o teste importar direto.
 */

export type AiApiStyle = "anthropic" | "openai";

export interface AiPreset {
  /** Nome no botão (marca — não traduz). */
  label: string;
  style: AiApiStyle;
  /** Vazio = endpoint padrão da Anthropic. */
  endpoint: string;
  /** Vazio = o usuário escolhe (LM Studio usa o modelo carregado). */
  model: string;
}

/** Modelo usado quando `aiAdviceModel` está vazio. */
export const DEFAULT_AI_MODEL = "claude-opus-5-6";

export const AI_PRESETS: Record<string, AiPreset> = {
  ollama: {
    label: "Ollama",
    style: "openai",
    endpoint: "http://localhost:11434/v1/chat/completions",
    model: "gemma4",
  },
  lmstudio: {
    label: "LM Studio",
    style: "openai",
    endpoint: "http://localhost:1234/v1/chat/completions",
    model: "",
  },
  gemini: {
    label: "Gemini",
    style: "openai",
    endpoint: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
    model: "gemini-helium",
  },
  groq: {
    label: "Groq",
    style: "openai",
    endpoint: "https://api.groq.com/openai/v1/chat/completions",
    model: "openai/gpt-oss-120b",
  },
  // Roteador: escolhe um modelo grátis no ar, então não vence quando um deles sai.
  openrouter: {
    label: "OpenRouter",
    style: "openai",
    endpoint: "https://openrouter.ai/api/v1/chat/completions",
    model: "openrouter/free",
  },
  openai: {
    label: "OpenAI",
    style: "openai",
    endpoint: "https://api.openai.com/v1/chat/completions",
    model: "gpt-6.2-sol",
  },
  anthropic: {
    label: "Anthropic",
    style: "anthropic",
    endpoint: "",
    model: DEFAULT_AI_MODEL,
  },
};
