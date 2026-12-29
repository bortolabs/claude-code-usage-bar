import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as fs from "fs";
import * as realOs from "os";
import * as path from "path";

/**
 * Fixtures em disco: monta um "home" temporário com
 * `<home>/.claude/projects/<proj>/<sessão>.jsonl` e aponta os.homedir() pra lá.
 * Cada teste usa um tmpdir próprio → a assinatura de cache nunca colide.
 * (vi.mock em vez de spyOn: módulos builtin não são reconfiguráveis em ESM.)
 */
let home: string;

vi.mock("os", async (importOriginal) => {
  const actual = await importOriginal<typeof import("os")>();
  const patched = { ...actual, homedir: () => home };
  return { ...patched, default: patched };
});

import { readTranscriptStats, readTranscriptStatsAsync } from "../src/transcriptStats";

const line = (o: Record<string, unknown>) => JSON.stringify(o) + "\n";

/** Turno de assistant com usage (formato real do transcript do Claude Code). */
const turn = (over: {
  ts: string;
  model?: string;
  cwd?: string;
  isSidechain?: boolean;
  usage?: Record<string, number>;
  content?: unknown[];
  /** Ids de deduplicação: só saem no JSON quando informados (transcripts antigos não têm). */
  id?: string;
  requestId?: string;
}) =>
  line({
    timestamp: over.ts,
    cwd: over.cwd ?? "/Users/me/meu-projeto",
    isSidechain: over.isSidechain ?? false,
    ...(over.requestId ? { requestId: over.requestId } : {}),
    message: {
      ...(over.id ? { id: over.id } : {}),
      model: over.model ?? "claude-opus-4-8",
      usage: over.usage ?? {
        input_tokens: 1000,
        output_tokens: 500,
        cache_read_input_tokens: 2000,
        cache_creation_input_tokens: 300,
      },
      content: over.content ?? [],
    },
  });

/** Snapshot de streaming: mesmo turno, só o output cresce (input/cache constantes). */
const snapshot = (ts: string, id: string, requestId: string, output: number, over: {
  content?: unknown[];
} = {}) =>
  turn({
    ts,
    id,
    requestId,
    content: over.content,
    usage: {
      input_tokens: 1000,
      output_tokens: output,
      cache_read_input_tokens: 2000,
      cache_creation_input_tokens: 300,
    },
  });

function writeSession(proj: string, session: string, content: string) {
  const dir = path.join(home, ".claude", "projects", proj);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, session + ".jsonl"), content);
}

beforeEach(() => {
  home = fs.mkdtempSync(path.join(realOs.tmpdir(), "usage-bar-test-"));
});
afterEach(() => {
  fs.rmSync(home, { recursive: true, force: true });
});

const T0 = Date.parse("2026-07-01T10:00:00.000Z");
const iso = (offsetMin: number) => new Date(T0 + offsetMin * 60000).toISOString();
// Janela ampla cobrindo os fixtures. mtime dos arquivos é "agora" (recém-escritos),
// então nenhum é pulado pela otimização de mtime.
const WIN_START = T0 - 3600_000;
const WIN_END = T0 + 3600_000;

describe("readTranscriptStats", () => {
  it("sem diretório de transcripts → stats vazias, sem lançar", () => {
    const s = readTranscriptStats(WIN_START, WIN_END);
    expect(s.totalTokens).toBe(0);
    expect(s.turns).toBe(0);
  });

  it("agrega tokens/custo por modelo, projeto, dia e sessão", () => {
    writeSession(
      "-Users-me-meu-projeto",
      "sessao-a",
      turn({ ts: iso(0) }) + turn({ ts: iso(5), model: "claude-sonnet-5" })
    );
    const s = readTranscriptStats(WIN_START, WIN_END);
    expect(s.turns).toBe(2);
    // 1000 in + 500 out + 2000 cache-read + 300 cache-write = 3800 por turno.
    expect(s.totalTokens).toBe(7600);
    expect(s.byModel.map((m) => m.model).sort()).toEqual([
      "Opus 4.8",
      "Sonnet",
    ]);
    expect(s.byProject).toHaveLength(1);
    expect(s.byProject[0].project).toBe("meu-projeto");
    expect(s.bySession[0].messages).toBe(2);
    expect(s.byDay).toHaveLength(1);
    expect(s.tokenTotals).toEqual({
      input: 2000,
      output: 1000,
      cacheRead: 4000,
      cacheWrite: 600,
    });
  });

  it("modelo sem preço próprio na tabela sai marcado como estimado; os outros, não", () => {
    writeSession(
      "-Users-me-meu-projeto",
      "sessao-est",
      turn({ ts: iso(0), model: "claude-opus-5-6" }) + turn({ ts: iso(5), model: "claude-opus-5-7" })
    );
    const s = readTranscriptStats(WIN_START, WIN_END);
    const flag = (model: string) => s.byModel.find((m) => m.model === model)?.estimated;
    expect(flag("Opus 5.7")).toBe(true);
    expect(flag("Opus 5.6")).toBeUndefined();
  });

  it("turnos fora da janela e modelo <synthetic> ficam de fora", () => {
    writeSession(
      "-Users-me-meu-projeto",
      "sessao-b",
      turn({ ts: iso(0) }) +
        turn({ ts: new Date(WIN_END + 3600_000).toISOString() }) + // futuro
        turn({ ts: iso(1), model: "<synthetic>" })
    );
    const s = readTranscriptStats(WIN_START, WIN_END);
    expect(s.turns).toBe(1);
  });

  it("sidechain vai pro projeto sintético 'subagentes'", () => {
    writeSession(
      "-Users-me-meu-projeto",
      "sessao-c",
      turn({ ts: iso(0) }) + turn({ ts: iso(1), isSidechain: true })
    );
    const s = readTranscriptStats(WIN_START, WIN_END);
    const projs = s.byProject.map((p) => p.project).sort();
    expect(projs).toEqual(["meu-projeto", "subagentes"]);
  });

  it("conta MCP, subagentes, skills e plugins a partir dos tool_use", () => {
    writeSession(
      "-Users-me-meu-projeto",
      "sessao-d",
      turn({
        ts: iso(0),
        content: [
          { type: "tool_use", name: "mcp__supabase__execute_sql", input: {} },
          { type: "tool_use", name: "mcp__supabase__list_tables", input: {} },
          { type: "tool_use", name: "Task", input: { subagent_type: "Explore" } },
          { type: "tool_use", name: "Skill", input: { skill: "commit-commands:commit" } },
          { type: "tool_use", name: "Skill", input: { skill: "verify" } },
        ],
      })
    );
    const s = readTranscriptStats(WIN_START, WIN_END);
    expect(s.byMcpServer).toEqual([{ name: "supabase", calls: 2 }]);
    expect(s.bySubagent).toEqual([{ name: "Explore", calls: 1 }]);
    expect(s.bySkill.map((x) => x.name).sort()).toEqual([
      "commit-commands:commit",
      "verify",
    ]);
    // plugin de 'plugin:skill' + '(built-in)' pra skill sem namespace.
    expect(s.byPlugin.map((x) => x.name).sort()).toEqual([
      "(built-in)",
      "commit-commands",
    ]);
  });

  // ── Deduplicação de snapshots de streaming ────────────────────────────────
  // O Claude Code regrava o MESMO turno várias vezes enquanto ele é gerado
  // (mesmo message.id + requestId, output_tokens crescendo). Sem dedup as
  // quebras inflavam ~3x e contradiziam o número oficial do ccusage.

  it("snapshots de streaming do mesmo turno contam UMA vez, com o output final", () => {
    writeSession(
      "-Users-me-meu-projeto",
      "sessao-dedup",
      snapshot(iso(0), "msg_1", "req_1", 1) +
        snapshot(iso(0), "msg_1", "req_1", 10) +
        snapshot(iso(0), "msg_1", "req_1", 500)
    );
    const s = readTranscriptStats(WIN_START, WIN_END);
    expect(s.turns).toBe(1);
    // Vale a ÚLTIMA linha (a completa): 1000 in + 500 out + 2000 cr + 300 cw.
    expect(s.totalTokens).toBe(3800);
    expect(s.tokenTotals.output).toBe(500);
    expect(s.bySession[0].messages).toBe(1);
  });

  it("snapshots NÃO contíguos (intercalados com outros turnos) também colapsam", () => {
    writeSession(
      "-Users-me-meu-projeto",
      "sessao-dedup-gap",
      snapshot(iso(0), "msg_a", "req_a", 1) +
        turn({ ts: iso(1), id: "msg_b", requestId: "req_b" }) +
        turn({ ts: iso(2), id: "msg_c", requestId: "req_c" }) +
        snapshot(iso(0), "msg_a", "req_a", 500)
    );
    const s = readTranscriptStats(WIN_START, WIN_END);
    expect(s.turns).toBe(3);
    expect(s.tokenTotals.output).toBe(500 + 500 + 500);
  });

  it("turnos sem message.id/requestId nunca são deduplicados", () => {
    writeSession(
      "-Users-me-meu-projeto",
      "sessao-sem-id",
      turn({ ts: iso(0) }) + turn({ ts: iso(0) })
    );
    const s = readTranscriptStats(WIN_START, WIN_END);
    expect(s.turns).toBe(2);
    expect(s.totalTokens).toBe(7600);
  });

  it("mesmo message.id com requestId diferente (retry) conta como dois turnos", () => {
    writeSession(
      "-Users-me-meu-projeto",
      "sessao-retry",
      turn({ ts: iso(0), id: "msg_x", requestId: "req_1" }) +
        turn({ ts: iso(1), id: "msg_x", requestId: "req_2" })
    );
    const s = readTranscriptStats(WIN_START, WIN_END);
    expect(s.turns).toBe(2);
    expect(s.totalTokens).toBe(7600);
  });

  it("turno duplicado não infla os contadores de MCP/subagente", () => {
    const content = [
      { type: "tool_use", name: "mcp__supabase__execute_sql", input: {} },
      { type: "tool_use", name: "Task", input: { subagent_type: "Explore" } },
    ];
    writeSession(
      "-Users-me-meu-projeto",
      "sessao-dedup-tools",
      snapshot(iso(0), "msg_t", "req_t", 1, { content }) +
        snapshot(iso(0), "msg_t", "req_t", 500, { content })
    );
    const s = readTranscriptStats(WIN_START, WIN_END);
    expect(s.byMcpServer).toEqual([{ name: "supabase", calls: 1 }]);
    expect(s.bySubagent).toEqual([{ name: "Explore", calls: 1 }]);
  });

  // Retomar uma sessão pode copiar os turnos antigos, com os mesmos ids, para o
  // .jsonl novo. O ccusage deduplica entre arquivos; contar nos dois inflava a conta.
  it("turno copiado para outro arquivo conta uma vez, na primeira sessão", () => {
    const content = [{ type: "tool_use", name: "mcp__supabase__execute_sql", input: {} }];
    const copied = turn({ ts: iso(0), id: "msg_s", requestId: "req_s", content });
    writeSession("-Users-me-meu-projeto", "sessao-g1", copied);
    writeSession(
      "-Users-me-meu-projeto",
      "sessao-g2",
      copied + turn({ ts: iso(1), id: "msg_n", requestId: "req_n" })
    );
    const s = readTranscriptStats(WIN_START, WIN_END);
    expect(s.turns).toBe(2);
    expect(s.totalTokens).toBe(7600);
    expect(s.byMcpServer).toEqual([{ name: "supabase", calls: 1 }]);
    expect(Object.fromEntries(s.bySession.map((x) => [x.session, x.messages]))).toEqual({
      "sessao-g1": 1,
      "sessao-g2": 1,
    });
  });

  it("turnos sem ids em arquivos distintos contam nos dois", () => {
    writeSession("-Users-me-meu-projeto", "sessao-h1", turn({ ts: iso(0) }));
    writeSession("-Users-me-meu-projeto", "sessao-h2", turn({ ts: iso(0) }));
    expect(readTranscriptStats(WIN_START, WIN_END).turns).toBe(2);
  });

  it("subagents/agent-*.jsonl rola pra sessão-mãe", () => {
    const dir = path.join(
      home, ".claude", "projects", "-Users-me-meu-projeto",
      "sessao-e", "subagents"
    );
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(
      path.join(dir, "agent-1.jsonl"),
      turn({ ts: iso(0), isSidechain: true })
    );
    writeSession("-Users-me-meu-projeto", "sessao-e", turn({ ts: iso(1) }));
    const s = readTranscriptStats(WIN_START, WIN_END);
    expect(s.bySession).toHaveLength(1);
    expect(s.bySession[0].session).toBe("sessao-e");
    expect(s.bySession[0].messages).toBe(2);
  });

  it("linhas corrompidas não derrubam a agregação", () => {
    writeSession(
      "-Users-me-meu-projeto",
      "sessao-f",
      '{"quebrado": "usage" \n' + turn({ ts: iso(0) })
    );
    const s = readTranscriptStats(WIN_START, WIN_END);
    expect(s.turns).toBe(1);
  });

  // Contexto (input+cache_read) acima de 200k conta como turno "inflado".
  const bigCtx = { input_tokens: 250_000, output_tokens: 0, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 };

  it("ctxInflatedTurns conta só os turnos com contexto > 200k", () => {
    writeSession(
      "-Users-me-meu-projeto",
      "sessao-ctx",
      turn({ ts: iso(0), usage: bigCtx }) +
        turn({ ts: iso(1), usage: bigCtx }) +
        turn({ ts: iso(2) }) // normal (~3k de contexto)
    );
    const s = readTranscriptStats(WIN_START, WIN_END);
    expect(s.ctxInflatedTurns).toBe(2);
  });

  it("maxToolRunLength: chamadas IDÊNTICAS seguidas contam como run", () => {
    const bash = { type: "tool_use", name: "Bash", input: { command: "ls" } };
    writeSession(
      "-Users-me-meu-projeto",
      "sessao-loop",
      turn({ ts: iso(0), content: [bash, bash, bash, bash, bash] })
    );
    const s = readTranscriptStats(WIN_START, WIN_END);
    expect(s.maxToolRunLength).toBe(5);
    expect(s.toolLoopName).toBe("Bash");
  });

  it("chamadas da MESMA tool com input diferente NÃO viram run (sem falso positivo)", () => {
    writeSession(
      "-Users-me-meu-projeto",
      "sessao-parallel",
      turn({
        ts: iso(0),
        content: [
          { type: "tool_use", name: "Read", input: { file: "a.ts" } },
          { type: "tool_use", name: "Read", input: { file: "b.ts" } },
          { type: "tool_use", name: "Read", input: { file: "c.ts" } },
        ],
      })
    );
    const s = readTranscriptStats(WIN_START, WIN_END);
    expect(s.maxToolRunLength).toBe(1);
  });

  it("o run NÃO atravessa turnos (é por turno)", () => {
    const bash = { type: "tool_use", name: "Bash", input: { command: "ls" } };
    writeSession(
      "-Users-me-meu-projeto",
      "sessao-cross",
      turn({ ts: iso(0), content: [bash] }) + turn({ ts: iso(1), content: [bash] })
    );
    const s = readTranscriptStats(WIN_START, WIN_END);
    expect(s.maxToolRunLength).toBe(1);
  });

  it("byBranch: atribui custo ao branch ativo no horário do turno (resolver injetado)", () => {
    writeSession(
      "-Users-me-proj",
      "sessao-branch",
      turn({ ts: iso(0), cwd: "/Users/me/proj" }) + // feat/a
        turn({ ts: iso(5), cwd: "/Users/me/proj", isSidechain: true }) + // subagente → branch REAL
        turn({ ts: iso(30), cwd: "/Users/me/proj" }) // feat/b
    );
    // Antes de T0+20min = feat/a; depois = feat/b.
    const cutoff = T0 + 20 * 60000;
    const resolver = (_cwd: string | undefined, ts: number) =>
      ts < cutoff ? "feat/a" : "feat/b";

    const s = readTranscriptStats(WIN_START, WIN_END, 8, resolver);
    const byBranch = Object.fromEntries(s.byBranch.map((b) => [b.branch, b]));

    expect(s.byBranch.map((b) => b.branch).sort()).toEqual(["feat/a", "feat/b"]);
    // feat/a soma o turno normal + o sidechain (2 × 3800 tokens).
    expect(byBranch["feat/a"].tokens).toBe(7600);
    expect(byBranch["feat/b"].tokens).toBe(3800);
    // O branch usa o projeto REAL do cwd, não o sintético "subagentes".
    expect(byBranch["feat/a"].project).toBe("proj");
    // byProject, em paralelo, mantém o sidechain no projeto sintético.
    expect(s.byProject.map((p) => p.project).sort()).toEqual(["proj", "subagentes"]);
  });

  it("byBranch: resolver que aprende depois (version sobe) invalida o cache", () => {
    writeSession("-Users-me-proj3", "s", turn({ ts: iso(0), cwd: "/Users/me/proj3" }));
    // Simula o git assíncrono: 1ª agregação sem resposta, depois ele responde.
    let known = false;
    let version = 0;
    const resolver = Object.assign(
      (_cwd: string | undefined, _ts: number) => (known ? "feat/x" : null),
      { version: () => version }
    );
    expect(readTranscriptStats(WIN_START, WIN_END, 8, resolver).byBranch).toEqual([]);

    known = true;
    // Mesma versão → o cache vale (nada mudou para quem agrega).
    expect(readTranscriptStats(WIN_START, WIN_END, 8, resolver).byBranch).toEqual([]);
    version = 1;
    const s = readTranscriptStats(WIN_START, WIN_END, 8, resolver);
    expect(s.byBranch.map((b) => b.branch)).toEqual(["feat/x"]);
  });

  it("byBranch: resolver null (feature off / sem git) → lista vazia, sem quebrar", () => {
    writeSession("-Users-me-proj2", "s", turn({ ts: iso(0), cwd: "/Users/me/proj2" }));
    const s = readTranscriptStats(WIN_START, WIN_END, 8, null);
    expect(s.byBranch).toEqual([]);
    expect(s.turns).toBe(1); // o resto da agregação segue normal
  });
});

describe("readTranscriptStatsAsync", () => {
  /** Fixture que exercita tudo que a conta tem de sutil, em mais de um arquivo. */
  function writeMixedFixture() {
    writeSession(
      "-Users-me-meu-projeto",
      "sessao-a",
      // snapshots NÃO contíguos do mesmo turno + linha corrompida no meio
      snapshot(iso(0), "msg_1", "req_1", 100) +
        turn({ ts: iso(1), model: "claude-sonnet-5" }) +
        '{"quebrado": "usage" \n' +
        snapshot(iso(2), "msg_1", "req_1", 900) +
        turn({
          ts: iso(3),
          content: [
            { type: "tool_use", name: "mcp__github__get_me", input: {} },
            { type: "tool_use", name: "Bash", input: { command: "ls" } },
            { type: "tool_use", name: "Bash", input: { command: "ls" } },
          ],
        })
    );
    const sub = path.join(
      home, ".claude", "projects", "-Users-me-meu-projeto",
      "sessao-a", "subagents"
    );
    fs.mkdirSync(sub, { recursive: true });
    fs.writeFileSync(
      path.join(sub, "agent-1.jsonl"),
      turn({ ts: iso(4), isSidechain: true })
    );
    writeSession(
      "-Users-me-outro-projeto",
      "sessao-b",
      turn({ ts: iso(5), cwd: "/Users/me/outro-projeto" }) +
        snapshot(iso(0), "msg_1", "req_1", 900) + // cópia de um turno da sessao-a
        turn({ ts: iso(500), cwd: "/Users/me/outro-projeto" }) // fora da janela
    );
  }

  it("sem diretório de transcripts → stats vazias, sem lançar", async () => {
    const s = await readTranscriptStatsAsync(WIN_START, WIN_END, 8, null);
    expect(s?.turns).toBe(0);
  });

  it("devolve EXATAMENTE a conta do síncrono", async () => {
    writeMixedFixture();
    const sync = readTranscriptStats(WIN_START, WIN_END, 8, null);
    const asyncStats = await readTranscriptStatsAsync(WIN_START, WIN_END, 8, null);
    expect(sync.turns).toBe(5); // a fixture não é vazia nem trivial
    expect(asyncStats).toEqual(sync);
  });

  it("shouldStop interrompe a varredura e devolve null", async () => {
    writeMixedFixture();
    const s = await readTranscriptStatsAsync(WIN_START, WIN_END, 8, null, () => true);
    expect(s).toBeNull();
  });

  it("arquivo que some entre a coleta e a leitura não aborta a varredura", async () => {
    writeSession("-Users-me-meu-projeto", "sessao-a", turn({ ts: iso(0) }));
    writeSession("-Users-me-meu-projeto", "sessao-b", turn({ ts: iso(1) }));
    const doomed = path.join(
      home, ".claude", "projects", "-Users-me-meu-projeto", "sessao-b.jsonl"
    );
    // shouldStop roda depois da coleta e antes de cada leitura: é o gancho p/
    // apagar o arquivo já listado.
    const s = await readTranscriptStatsAsync(WIN_START, WIN_END, 8, null, () => {
      fs.rmSync(doomed, { force: true });
      return false;
    });
    expect(s?.turns).toBe(1);
  });

  it("não despeja o cache do síncrono (que tem um slot só)", async () => {
    writeMixedFixture();
    const before = readTranscriptStats(WIN_START, WIN_END, 8, null);
    await readTranscriptStatsAsync(WIN_START - 86_400_000, WIN_END, 8, null);
    expect(readTranscriptStats(WIN_START, WIN_END, 8, null)).toBe(before);
    // Contraprova: a MESMA janela diferente, pelo síncrono, despeja.
    readTranscriptStats(WIN_START - 86_400_000, WIN_END, 8, null);
    expect(readTranscriptStats(WIN_START, WIN_END, 8, null)).not.toBe(before);
  });

  // O backfill do histórico faz UMA varredura longa e regrava os 3 dias mais
  // recentes com o resultado dela — só vale se esses dias saírem iguais aos de
  // uma janela curta, apesar do cap de 72h do byHour.
  it("os dias recentes saem iguais numa janela de 90 dias e numa de 2", async () => {
    const day = (offset: number, h = 0, min = 0) =>
      new Date(2026, 6, 10 + offset, h, min).getTime();
    let content = "";
    for (let d = -9; d <= 0; d++) {
      for (let h = 0; h < 24; h++) {
        content += turn({ ts: new Date(day(d, h, 15)).toISOString() });
      }
    }
    writeSession("-Users-me-meu-projeto", "sessao-longa", content);
    const end = day(0, 23, 59);
    const long = await readTranscriptStatsAsync(day(-90), end, 8, null);
    const short = readTranscriptStats(day(-2), end, 8, null);

    const cut = "2026-07-08";
    const recentDays = (s: typeof short) => s.byDay.filter((x) => x.date >= cut);
    const recentHours = (s: typeof short) =>
      s.byHour.filter((x) => x.hour.slice(0, 10) >= cut);
    expect(recentDays(short)).toHaveLength(3);
    expect(recentHours(short)).toHaveLength(72);
    expect(recentDays(long!)).toEqual(recentDays(short));
    expect(recentHours(long!)).toEqual(recentHours(short));
    // E é por isso que o corte não recua: antes dele, a janela longa não traz hora nenhuma.
    expect(long!.byDay).toHaveLength(10);
    expect(long!.byHour).toHaveLength(72);
  });
});
