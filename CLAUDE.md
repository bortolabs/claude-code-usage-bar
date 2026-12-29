# CLAUDE.md

@AGENTS.md

As regras do projeto estão no `AGENTS.md`, importado acima. Aqui fica só o que é específico do
Claude Code.

## Economia de tokens

Prioridade contínua: preferir ferramentas dedicadas de busca a `cat`/`grep` manuais; ler só o
trecho necessário dos arquivos grandes; delegar trabalho mecânico a modelos mais baratos.

> Opcional, específico da máquina do mantenedor: existe um **RTK (Rust Token Killer)** ativo
> via hook `PreToolUse` global, que comprime a saída de comandos Bash — daí o prefixo `rtk` em
> alguns comandos do histórico. Se você não tem o `rtk`, **ignore o prefixo**; todos os
> comandos deste guia funcionam sem ele.

## Skills

- `/oi` — retoma a sessão pelo handoff mais recente em `docs/handoff/`
- `/tchau` — fecha a sessão (handoff + memória); `--deploy` faz o release descrito no `AGENTS.md`

## Commits

Fechar com o trailer do **modelo da sessão**, não de um modelo fixo:
`Co-Authored-By: Claude <Modelo> (1M context) <noreply@anthropic.com>`.
Ex. na sessão atual: `Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>`.
