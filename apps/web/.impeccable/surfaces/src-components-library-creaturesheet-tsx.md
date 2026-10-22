---
version: 1
slug: "src-components-library-creaturesheet-tsx"
primary_target: "src/components/library/CreatureSheet.tsx"
related_targets: ["src/components/library/ItemSheet.tsx","src/components/library/SpellSheet.tsx","src/styles/48-library-sheets.css"]
---

# Fichas da Biblioteca (src/components/library/CreatureSheet.tsx)

## Scope and mode

Operate. Modais de leitura abertos a partir da lista de conteúdo de uma biblioteca (`ContentGrid`): criatura, item e magia. Extensão da prancha de ficha (2026-10-22) para a Biblioteca; herda DESIGN.md.

## Audience, job, proof

Mestre e jogador consultando o acervo. Conteúdo só do que a API devolve: narrativa, adaptações por sistema (`stats` com rótulos do `creatureSchema`/`itemSchema`/`spellSchema` do catálogo; ações, habilidades, defesas, loot). Chaves sem rótulo no schema aparecem humanizadas (`_` → espaço).

## Direction contract

THESIS: A ficha de acervo é uma leitura em faixas, não um pergaminho ornamentado; recusa o divisor com rótulo centralizado, o ornamento sob o cabeçalho e os glifos/emoji de categoria da versão anterior.

OWN-WORLD: Cartão `bg-surface` + `border-default` 18px sobre `bg-overlay`; faixas separadas por hairline; tiles `.sheet-tile` da ficha de personagem para stats; chips `lib-tag` com os véus `accent-soft` / `primary-soft` / `secondary-soft`; retrato circular em `primary-soft`.

STORY: "Abro o troll, leio quem ele é, vejo PV/CA/atributos como na minha ficha, e as ações numa lista limpa com o dano à direita."

FIRST VIEWPORT: Retrato 5.5rem, nome, chips de tamanho/categoria/sistema e tags; depois Descrição e demais textos; depois uma faixa por sistema com os tiles.

FORM: Extensão direta de superfície dentro de mundo estabelecido (pedido do usuário; sem sorteio de conceitos). Code-led.

SIGNATURE INTERACTION: entrada do cartão em `fadeInUp` (`--t-slow`), desligada em `prefers-reduced-motion`.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance.

## Unresolved

A lista de conteúdo (`ContentGrid`) ainda usa o glifo ☠ e `--gold-dim` no token da criatura. O sistema "Dungeons & Dragons 5e" do banco de dev tem `creatureSchema` vazio (só o D&D 2024 tem rótulos).
