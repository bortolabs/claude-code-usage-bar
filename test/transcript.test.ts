import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as fs from "fs";
import * as realOs from "os";
import * as path from "path";

/** Home temporário por teste (mesmo padrão de transcriptStats.test.ts). */
let home: string;

vi.mock("os", async (importOriginal) => {
  const actual = await importOriginal<typeof import("os")>();
  const patched = { ...actual, homedir: () => home };
  return { ...patched, default: patched };
});

import { contextFromUsage, prettyModel, projectSlug, readCurrentTurn } from "../src/transcript";

const turnLine = (o: {
  cwd: string;
  model?: string;
  tokens?: number;
  isSidechain?: boolean;
  timestamp?: string;
}) =>
  JSON.stringify({
    cwd: o.cwd,
    isSidechain: o.isSidechain ?? false,
    ...(o.timestamp ? { timestamp: o.timestamp } : {}),
    message: {
      model: o.model ?? "claude-opus-4-8",
      usage: { input_tokens: o.tokens ?? 100_000 },
    },
  }) + "\n";

/** Grava uma sessão no projeto do `cwd` e fixa o mtime (ordena os candidatos). */
function writeProject(cwd: string, session: string, content: string, mtimeSec: number) {
  const dir = path.join(home, ".claude", "projects", projectSlug(cwd));
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, session + ".jsonl");
  fs.writeFileSync(file, content);
  fs.utimesSync(file, mtimeSec, mtimeSec);
  return file;
}

const PROJ_A = "/Users/me/projeto-a";
const PROJ_B = "/Users/me/projeto-b";

describe("contextFromUsage", () => {
  it("soma input + cache_read + cache_creation; janela 1M p/ Opus", () => {
    const r = contextFromUsage(
      {
        input_tokens: 1_000,
        cache_read_input_tokens: 100_000,
        cache_creation_input_tokens: 41_500,
      },
      "claude-opus-4-8",
    );
    expect(r.tokens).toBe(142_500);
    expect(r.window).toBe(1_000_000);
    expect(r.pct).toBeCloseTo(14.25, 5);
  });

  it("janela 1M p/ Haiku 5.5, nas duas grafias", () => {
    expect(contextFromUsage({ input_tokens: 50_000 }, "claude-haiku-5-5").window).toBe(1_000_000);
    expect(contextFromUsage({ input_tokens: 50_000 }, "Haiku 5.5").window).toBe(1_000_000);
  });

  it("janela 200k p/ Haiku com a versão antes do nome ou só com data", () => {
    expect(contextFromUsage({}, "claude-3-5-haiku-20241022").window).toBe(200_000);
    expect(contextFromUsage({}, "claude-3-haiku-20240307").window).toBe(200_000);
  });

  it("janela 200k p/ Haiku 4.5", () => {
    const r = contextFromUsage({ input_tokens: 50_000 }, "claude-haiku-4-5");
    expect(r.window).toBe(200_000);
    expect(r.pct).toBeCloseTo(25, 5);
  });

  it("clampa em 100% quando o usado passa da janela", () => {
    const r = contextFromUsage(
      { input_tokens: 250_000 },
      "claude-haiku-4-5",
    );
    expect(r.tokens).toBe(250_000);
    expect(r.pct).toBe(100);
  });

  it("usage vazio/ausente → 0 tokens (UI esconde o card)", () => {
    expect(contextFromUsage({}, "claude-opus-4-8").tokens).toBe(0);
    expect(contextFromUsage(null, "claude-opus-4-8").tokens).toBe(0);
    expect(contextFromUsage(undefined, null).pct).toBe(0);
  });

  it("modelo desconhecido cai na janela padrão (1M)", () => {
    const r = contextFromUsage({ input_tokens: 10_000 }, null);
    expect(r.window).toBe(1_000_000);
  });
});

describe("prettyModel", () => {
  it("Fable e Mythos trazem a versão: 5.1 e 5.2 têm preços diferentes", () => {
    expect(prettyModel("claude-fable-5-2")).toBe("Fable 5.2");
    expect(prettyModel("claude-fable-5-1")).toBe("Fable 5.1");
    expect(prettyModel("claude-mythos-5-2")).toBe("Mythos 5.2");
    expect(prettyModel("Fable 5.2 (1M context)")).toBe("Fable 5.2");
  });

  it("sem versão menor fica só o nome da família", () => {
    expect(prettyModel("claude-fable-5")).toBe("Fable");
  });

  it("os demais seguem iguais", () => {
    expect(prettyModel("claude-opus-5-6")).toBe("Opus 5.6");
    expect(prettyModel("claude-haiku-4-5-20251001")).toBe("Haiku 4.5");
  });
});

describe("projectSlug", () => {
  it("troca cada caractere não alfanumérico por '-'", () => {
    expect(projectSlug("/Users/me/meu-app")).toBe("-Users-me-meu-app");
    expect(projectSlug("/Users/me/Claude Code/app")).toBe("-Users-me-Claude-Code-app");
    expect(projectSlug("/Users/me/my.app")).toBe("-Users-me-my-app");
  });
});

describe("readCurrentTurn — escopo por projeto", () => {
  beforeEach(() => {
    home = fs.mkdtempSync(path.join(realOs.tmpdir(), "usage-bar-ctx-"));
  });
  afterEach(() => {
    fs.rmSync(home, { recursive: true, force: true });
  });

  it("com 2 projetos, devolve o do WORKSPACE — não o globalmente mais recente", () => {
    writeProject(PROJ_A, "sa", turnLine({ cwd: PROJ_A, tokens: 111_000 }), 1000);
    // Projeto B é o mais recente da máquina (era o que vazava pra todas as janelas).
    writeProject(PROJ_B, "sb", turnLine({ cwd: PROJ_B, tokens: 999_000 }), 2000);

    const a = readCurrentTurn([PROJ_A]);
    expect(a.scoped).toBe(true);
    expect(a.contextTokens).toBe(111_000);

    const b = readCurrentTurn([PROJ_B]);
    expect(b.contextTokens).toBe(999_000);
  });

  it("projeto sem transcript → tudo null e scoped=true (card some)", () => {
    writeProject(PROJ_B, "sb", turnLine({ cwd: PROJ_B }), 2000);
    const r = readCurrentTurn([PROJ_A]);
    expect(r.scoped).toBe(true);
    expect(r.model).toBeNull();
    expect(r.contextTokens).toBeNull();
    expect(r.contextPct).toBeNull();
  });

  it("sem workspacePaths → global mais recente, como antes (scoped=false)", () => {
    writeProject(PROJ_A, "sa", turnLine({ cwd: PROJ_A, tokens: 111_000 }), 1000);
    writeProject(PROJ_B, "sb", turnLine({ cwd: PROJ_B, tokens: 999_000 }), 2000);
    for (const arg of [undefined, [] as string[]]) {
      const r = readCurrentTurn(arg);
      expect(r.scoped).toBe(false);
      expect(r.contextTokens).toBe(999_000);
    }
  });

  it("multi-root: pega a sessão mais recente entre as pastas do workspace", () => {
    writeProject(PROJ_A, "sa", turnLine({ cwd: PROJ_A, tokens: 111_000 }), 1000);
    writeProject(PROJ_B, "sb", turnLine({ cwd: PROJ_B, tokens: 222_000 }), 2000);
    const r = readCurrentTurn([PROJ_A, PROJ_B]);
    expect(r.contextTokens).toBe(222_000);
  });

  it("cd para subpasta ou /tmp no meio da sessão não descarta a sessão ativa", () => {
    // Regressão: o filtro olhava a cwd do ÚLTIMO turno e pulava a sessão ativa,
    // e o card exibia o contexto de uma sessão parada do mesmo projeto.
    writeProject(PROJ_A, "parada", turnLine({ cwd: PROJ_A, tokens: 447_438 }), 1000);
    writeProject(
      PROJ_A,
      "ativa",
      turnLine({ cwd: PROJ_A, tokens: 90_000 }) +
        turnLine({ cwd: PROJ_A + "/docs/atlas", tokens: 120_000 }) +
        turnLine({ cwd: "/private/tmp", tokens: 138_000 }),
      2000
    );
    expect(readCurrentTurn([PROJ_A]).contextTokens).toBe(138_000);
  });

  it("colisão de slug vale pela cwd de ORIGEM, mesmo com cd para dentro do workspace", () => {
    writeProject(
      "/Users/me/my.app",
      "s1",
      turnLine({ cwd: "/Users/me/my.app" }) + turnLine({ cwd: "/Users/me/my-app" }),
      1000
    );
    expect(readCurrentTurn(["/Users/me/my-app"]).contextTokens).toBeNull();
  });

  it("metadado anexado a sessão ociosa (mtime maior) não vence o turno mais recente", () => {
    writeProject(
      PROJ_A,
      "ativa",
      turnLine({ cwd: PROJ_A, tokens: 142_000, timestamp: "2026-09-26T20:00:00Z" }),
      1000
    );
    writeProject(
      PROJ_A,
      "ociosa",
      turnLine({ cwd: PROJ_A, tokens: 352_000, timestamp: "2026-09-26T07:18:00Z" }) +
        JSON.stringify({ type: "cost-state", sessionId: "x" }) + "\n",
      2000
    );
    expect(readCurrentTurn([PROJ_A]).contextTokens).toBe(142_000);
  });

  it("título: último /rename vence o gerado; sem nenhum → null", () => {
    const title = (type: string, key: string, v: string) =>
      JSON.stringify({ type, [key]: v, sessionId: "x" }) + "\n";
    writeProject(
      PROJ_A,
      "s",
      title("custom-title", "customTitle", "nome antigo") +
        title("ai-title", "aiTitle", "Título gerado") +
        turnLine({ cwd: PROJ_A }) +
        title("custom-title", "customTitle", "SPEC-04 nome novo") +
        title("ai-title", "aiTitle", "Outro gerado"),
      1000
    );
    expect(readCurrentTurn([PROJ_A]).sessionTitle).toBe("SPEC-04 nome novo");

    writeProject(PROJ_B, "g", title("ai-title", "aiTitle", "Só gerado") + turnLine({ cwd: PROJ_B }), 1000);
    expect(readCurrentTurn([PROJ_B]).sessionTitle).toBe("Só gerado");

    writeProject(PROJ_B, "g", turnLine({ cwd: PROJ_B }), 1000);
    expect(readCurrentTurn([PROJ_B]).sessionTitle).toBeNull();
  });

  it("transcript grande: acha o turno lendo só o fim, e o do começo se o fim não tem turno", () => {
    const filler = JSON.stringify({ type: "attachment", pad: "x".repeat(4096) }) + "\n";
    writeProject(
      PROJ_A,
      "grande",
      turnLine({ cwd: PROJ_A, tokens: 10_000 }) +
        filler.repeat(300) + // ~1,2MB, maior que o trecho lido do fim
        turnLine({ cwd: PROJ_A, tokens: 250_000 }),
      1000
    );
    expect(readCurrentTurn([PROJ_A]).contextTokens).toBe(250_000);

    writeProject(PROJ_B, "so-inicio", turnLine({ cwd: PROJ_B, tokens: 77_000 }) + filler.repeat(300), 1000);
    expect(readCurrentTurn([PROJ_B]).contextTokens).toBe(77_000);
  });

  it("colisão de slug: cwd de dentro não casa → não usa aquele transcript", () => {
    // "/Users/me/my.app" e "/Users/me/my-app" geram o MESMO slug.
    writeProject("/Users/me/my.app", "s1", turnLine({ cwd: "/Users/me/my.app" }), 1000);
    const r = readCurrentTurn(["/Users/me/my-app"]);
    expect(r.scoped).toBe(true);
    expect(r.contextTokens).toBeNull();
  });

  it("dentro do projeto, ignora sidechain e pega a sessão mais recente", () => {
    writeProject(PROJ_A, "velha", turnLine({ cwd: PROJ_A, tokens: 50_000 }), 1000);
    writeProject(
      PROJ_A,
      "nova",
      turnLine({ cwd: PROJ_A, tokens: 900_000, isSidechain: true }) +
        turnLine({ cwd: PROJ_A, tokens: 300_000 }),
      2000
    );
    const r = readCurrentTurn([PROJ_A]);
    expect(r.contextTokens).toBe(300_000);
  });
});
