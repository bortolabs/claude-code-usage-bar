import { describe, expect, it } from "vitest";
import * as fs from "fs";
import * as path from "path";
import { AI_PRESETS, DEFAULT_AI_MODEL } from "../src/aiPresets";

/**
 * Trava a defasagem entre o manifesto e os READMEs.
 *
 * Contexto: até a v0.41.1 o `package.json` declarava 63 settings e os READMEs
 * documentavam 42 — features inteiras (copiloto, anomalias, metas, histórico)
 * existiam sem nenhuma menção. A checklist do AGENTS.md ajuda, mas depende de
 * alguém lembrar; este teste não. Quem adicionar um setting sem documentá-lo
 * quebra a CI no próprio PR.
 *
 * Lê arquivos do próprio repositório (não `~/.claude`), então não precisa de
 * fixture nem de mock de `os` — ao contrário dos testes de transcript.
 */

const ROOT = process.cwd();

/** Chaves declaradas em `contributes.configuration.properties`, sem o prefixo. */
function manifestKeys(): string[] {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
  return Object.keys(pkg.contributes.configuration.properties).map((k) =>
    k.replace(/^claudeUsageBar\./, ""),
  );
}

/** Chaves documentadas num README, na ordem em que aparecem nas tabelas. */
function documentedKeys(file: string): string[] {
  const text = fs.readFileSync(path.join(ROOT, file), "utf8");
  const keys: string[] = [];
  for (const m of text.matchAll(/^\| `claudeUsageBar\.([A-Za-z0-9]+)` \|/gm)) {
    keys.push(m[1]);
  }
  return keys;
}

const READMES = ["README.md", "README.pt-BR.md"];

describe("documentação dos settings", () => {
  it.each(READMES)("%s documenta todos os settings do manifesto", (file) => {
    const missing = manifestKeys().filter((k) => !documentedKeys(file).includes(k));
    expect(missing, `settings sem linha em ${file}`).toEqual([]);
  });

  it.each(READMES)("%s não documenta setting inexistente", (file) => {
    const known = manifestKeys();
    const ghosts = documentedKeys(file).filter((k) => !known.includes(k));
    expect(ghosts, `settings em ${file} que não existem no package.json`).toEqual([]);
  });

  it("os dois READMEs listam as mesmas chaves, na mesma ordem", () => {
    // Só a coluna de descrição muda de idioma; chave, ordem e agrupamento não.
    expect(documentedKeys("README.pt-BR.md")).toEqual(documentedKeys("README.md"));
  });

  it("nenhum README repete a mesma chave", () => {
    for (const file of READMES) {
      const keys = documentedKeys(file);
      expect(new Set(keys).size, `chaves duplicadas em ${file}`).toBe(keys.length);
    }
  });
});

/** Chaves que a aba Config **renderiza** (SETTINGS_SCHEMA do painel). */
function renderedKeys(): string[] {
  const src = fs.readFileSync(path.join(ROOT, "src", "panel.ts"), "utf8");
  const start = src.indexOf("const SETTINGS_SCHEMA = [");
  const end = src.indexOf("\n  ];", start);
  return [...src.slice(start, end).matchAll(/\{ key: '([^']+)'/g)].map((m) => m[1]);
}

/** Chaves que o `collectSettings` **envia** para o webview. */
function collectedKeys(): string[] {
  const src = fs.readFileSync(path.join(ROOT, "src", "extension.ts"), "utf8");
  const block = /const collectSettings = \(\)[\s\S]*?const keys = \[([\s\S]*?)\];/.exec(src);
  return [...(block?.[1] ?? "").matchAll(/"([^"]+)"/g)].map((m) => m[1]);
}

/**
 * Trava o par render↔coleta da aba Config (passos 3 e 4 da checklist do AGENTS.md).
 *
 * Contexto: os 5 settings do AI advice eram desenhados na aba Config mas não
 * entravam no `collectSettings` — o webview recebia `undefined` e mostrava campo
 * vazio + estilo "anthropic" mesmo com o endpoint configurado no `settings.json`.
 * O painel mentia sobre o estado, e mexer num campo em branco sobrescrevia a
 * configuração real. Falha silenciosa: nada quebra, só a tela fica errada.
 */
describe("aba Config: render × coleta", () => {
  it("todo campo renderizado tem valor coletado", () => {
    const missing = renderedKeys().filter((k) => !collectedKeys().includes(k));
    expect(missing, "campos que apareceriam vazios na aba Config").toEqual([]);
  });

  it("todo campo renderizado tem default declarado no manifesto", () => {
    // Sem isso, `c.get(k)` devolve undefined e o campo cai no fallback do painel.
    const known = manifestKeys();
    const ghosts = renderedKeys().filter((k) => !known.includes(k));
    expect(ghosts, "campos da aba Config sem setting no package.json").toEqual([]);
  });

  it("o schema do painel não está vazio (guarda contra regex que parou de casar)", () => {
    // Os dois testes acima passariam de graça se a extração devolvesse [].
    expect(renderedKeys().length).toBeGreaterThan(50);
    expect(collectedKeys().length).toBeGreaterThan(50);
  });

  /**
   * Settings que de propósito NÃO viram campo na aba Config. Ficar de fora é uma
   * decisão, e ela precisa estar escrita — senão a exceção vira desculpa e a próxima
   * ausência (que é bug) passa junto.
   */
  const FORA_DA_ABA_CONFIG: Record<string, string> = {
    barStyle: "já editável ali pelos botões visuais de estilo (`extra: 'style'`)",
    costWindow: "estado do seletor de janela da aba Custos, gravado ao escolher",
    dashboardWindow: "estado do seletor de janela do dashboard, gravado ao escolher",
  };

  it("todo setting do manifesto aparece na aba Config (ou está na lista de exceções)", () => {
    // Era o buraco: `tooltipDetail` estava no manifesto e nos READMEs, mas não no
    // SETTINGS_SCHEMA — só dava para mudar editando o `settings.json` na mão.
    const invisiveis = manifestKeys().filter(
      (k) => !renderedKeys().includes(k) && !(k in FORA_DA_ABA_CONFIG),
    );
    expect(invisiveis, "settings que ninguém acha pela UI").toEqual([]);
  });

  it("a lista de exceções não guarda setting que já não existe", () => {
    const known = manifestKeys();
    const mortos = Object.keys(FORA_DA_ABA_CONFIG).filter((k) => !known.includes(k));
    expect(mortos, "exceções obsoletas").toEqual([]);
  });

  it("exceção não vale para setting que a aba Config renderiza", () => {
    // Se um dia um deles virar campo de verdade, a exceção some junto.
    const contraditorios = Object.keys(FORA_DA_ABA_CONFIG).filter((k) =>
      renderedKeys().includes(k),
    );
    expect(contraditorios, "estão na aba Config E na lista de exceções").toEqual([]);
  });
});

/** Placeholders `%chave%` usados em qualquer lugar do manifesto. */
function manifestPlaceholders(): Set<string> {
  // De propósito lê o `package.json` como TEXTO: placeholder também aparece em
  // `contributes.commands`, `menus` e na `description` da extensão — não só em
  // `configuration.properties`.
  const raw = fs.readFileSync(path.join(ROOT, "package.json"), "utf8");
  return new Set([...raw.matchAll(/"%([^%"]+)%"/g)].map((m) => m[1]));
}

/** Chaves declaradas num bundle do manifesto. */
function nlsKeys(file: string): string[] {
  return Object.keys(JSON.parse(fs.readFileSync(path.join(ROOT, file), "utf8")));
}

const NLS = [
  "package.nls.json",
  "package.nls.en.json",
  "package.nls.es.json",
  "package.nls.fr.json",
  "package.nls.de.json",
];

/**
 * Trava o passo 2 da checklist "adicionar um setting: 5 lugares" do AGENTS.md.
 *
 * Contexto: `config.language.desc` sobreviveu nos 5 bundles depois que o idioma
 * deixou de ser setting do manifesto e virou `globalState` + as bandeiras da aba
 * Config — texto morto que ninguém vê, porque o VS Code só resolve `%chave%`
 * vinda do manifesto. O erro no sentido contrário é pior: placeholder sem chave
 * aparece como `%literal%` cru na tela de Settings, e só no idioma esquecido.
 */
describe("manifesto × package.nls", () => {
  it.each(NLS)("%s tem chave para todo placeholder do manifesto", (file) => {
    const keys = nlsKeys(file);
    const missing = [...manifestPlaceholders()].filter((p) => !keys.includes(p));
    expect(missing, "apareceriam como %literal% cru na tela de Settings").toEqual([]);
  });

  it.each(NLS)("%s não guarda chave órfã", (file) => {
    const used = manifestPlaceholders();
    const orfas = nlsKeys(file).filter((k) => !used.has(k));
    expect(orfas, "traduções que o manifesto não usa").toEqual([]);
  });

  it("os 5 bundles declaram exatamente as mesmas chaves", () => {
    // Traduzir 4 de 5 é o erro provável — some justamente no idioma esquecido.
    const base = nlsKeys("package.nls.json").sort();
    for (const file of NLS.slice(1)) {
      expect(nlsKeys(file).sort(), `chaves de ${file} divergem do bundle pt`).toEqual(base);
    }
  });

  it("a extração de placeholders não voltou vazia (guarda contra regex que parou de casar)", () => {
    // Os três acima passariam de graça com um Set vazio.
    expect(manifestPlaceholders().size).toBeGreaterThan(90);
  });
});

/** Pares `key → options` dos itens `type: 'enum'` do SETTINGS_SCHEMA do painel. */
function schemaEnums(): Record<string, string[]> {
  const src = fs.readFileSync(path.join(ROOT, "src", "panel.ts"), "utf8");
  const out: Record<string, string[]> = {};
  const re = /\{ key: '([^']+)',[^}]*?type: 'enum', options: \[([^\]]*)\]/g;
  for (const m of src.matchAll(re)) {
    out[m[1]] = [...m[2].matchAll(/'([^']*)'/g)].map((o) => o[1]);
  }
  return out;
}

/** Rótulos traduzidos das opções, do bloco `enumOpt` do objeto `loc`. */
function enumLabels(): Record<string, string[]> {
  const src = fs.readFileSync(path.join(ROOT, "src", "panel.ts"), "utf8");
  const abre = "enumOpt: {";
  const start = src.indexOf(abre);
  if (start < 0) return {};
  const end = src.indexOf("\n    },", start);
  const out: Record<string, string[]> = {};
  // Pular o cabeçalho `enumOpt: {`: sem isso a regex abaixo o casa como se fosse
  // um setting, e os nomes dos settings viram "valores" dele.
  // Comentários saem antes da extração: `// nome próprio: ...` casaria a regex
  // de valores abaixo e viraria um rótulo fantasma.
  const inner = src.slice(start + abre.length, end).replace(/\/\/[^\n]*/g, "");
  // Um sub-bloco por setting: `ringTheme: { semaforo: tr("..."), ... },`
  for (const m of inner.matchAll(/(\w+): \{([^}]*)\}/g)) {
    out[m[1]] = [...m[2].matchAll(/(\w+):/g)].map((o) => o[1]);
  }
  return out;
}

/** Valores aceitos por cada setting de enum, segundo o manifesto. */
function manifestEnums(): Record<string, string[]> {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
  const props = pkg.contributes.configuration.properties as Record<string, { enum?: string[] }>;
  const out: Record<string, string[]> = {};
  for (const [k, v] of Object.entries(props)) {
    if (v.enum) out[k.replace(/^claudeUsageBar\./, "")] = v.enum;
  }
  return out;
}

/**
 * Trava os rótulos dos `<select>` da aba Config.
 *
 * Contexto: até aqui o render de `type: 'enum'` usava o mesmo literal como valor
 * E como texto da `<option>`, então a tela mostrava `semaforo`, `full`, `quota`,
 * `right` — identificador de código, em qualquer idioma. O rótulo à esquerda da
 * linha sempre passou por `tr()`; a opção dentro do dropdown, não.
 */
describe("aba Config: opções dos selects", () => {
  it("toda opção de enum tem rótulo traduzido", () => {
    const labels = enumLabels();
    const crus: string[] = [];
    for (const [key, options] of Object.entries(schemaEnums())) {
      for (const o of options) {
        if (!(labels[key] ?? []).includes(o)) crus.push(`${key}.${o}`);
      }
    }
    expect(crus, "apareceriam como valor cru no dropdown").toEqual([]);
  });

  it("o painel oferece exatamente os valores que o manifesto aceita", () => {
    // Drift real: o manifesto ganha um valor novo e o dropdown nunca o oferece —
    // ou oferece um que o manifesto rejeita, e o VS Code descarta a escrita.
    const manifesto = manifestEnums();
    for (const [key, options] of Object.entries(schemaEnums())) {
      expect(options.slice().sort(), `options de ${key} divergem do manifesto`).toEqual(
        (manifesto[key] ?? []).slice().sort(),
      );
    }
  });

  it("enumOpt não guarda setting ou valor que o schema não usa", () => {
    const schema = schemaEnums();
    const mortos: string[] = [];
    for (const [key, values] of Object.entries(enumLabels())) {
      for (const v of values) {
        if (!(schema[key] ?? []).includes(v)) mortos.push(`${key}.${v}`);
      }
    }
    expect(mortos, "rótulos órfãos (setting ou valor que sumiu do schema)").toEqual([]);
  });

  it("as extrações não voltaram vazias (guarda contra regex que parou de casar)", () => {
    // Os três acima passariam de graça com um objeto vazio.
    expect(Object.keys(schemaEnums()).length).toBeGreaterThan(5);
    expect(Object.keys(enumLabels()).length).toBeGreaterThan(5);
  });
});

/**
 * O nome do modelo vive em `src/aiPresets.ts`, mas os READMEs e as descrições dos settings
 * o repetem em texto. Na 0.43.x o README sugeria dois modelos que já tinham saído do ar.
 */
describe("modelos do AI advice", () => {
  const read = (file: string) => fs.readFileSync(path.join(ROOT, file), "utf8");
  const presets = Object.entries(AI_PRESETS);

  it.each(READMES)("%s traz endpoint e modelo de cada preset na mesma linha", (file) => {
    const rows = read(file).split("\n").filter((l) => l.startsWith("| **"));
    const missing = presets
      .filter(([, p]) => {
        const row = rows.find((r) => r.startsWith(`| **${p.label}**`) || r.startsWith(`| **Google ${p.label}**`));
        return !row || !row.includes(p.endpoint) || !row.includes(p.model && `\`${p.model}\``);
      })
      .map(([id]) => id);
    expect(missing).toEqual([]);
  });

  it("a descrição do setting cita o modelo padrão, nos READMEs e nos 5 idiomas", () => {
    const nls = fs.readdirSync(ROOT).filter((f) => /^package\.nls.*\.json$/.test(f));
    expect(nls).toHaveLength(5);
    for (const f of nls) {
      expect(JSON.parse(read(f))["config.aiAdviceModel.desc"], f).toContain(DEFAULT_AI_MODEL);
    }
    for (const f of READMES) {
      const row = read(f).split("\n").find((l) => l.startsWith("| `claudeUsageBar.aiAdviceModel`"));
      expect(row, f).toContain(DEFAULT_AI_MODEL);
    }
  });
});
