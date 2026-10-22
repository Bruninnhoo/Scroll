---
version: 1
slug: "src-pages-characterdetail-tsx"
primary_target: "src/pages/CharacterDetail.tsx"
related_targets: ["src/pages/CharacterForm.tsx","src/components/characters/AbilityPool.tsx","src/components/characters/SheetView.tsx","src/styles/21-characters-pages.css","src/styles/23-dice-roller.css"]
---

# Ficha de personagem (src/pages/CharacterDetail.tsx e CharacterForm.tsx)

## Scope and mode

Operate. Duas rotas que compartilham uma composição: ler a ficha (`/characters/:id`) e preenchê-la (`/characters/new`, `/characters/:id/edit`). Herda o mundo visual de DESIGN.md (paleta roxo + amarelo de 2026-10-13). Pedido do usuário em 2026-10-22: redesenhar exibição e preenchimento; na exibição, toda a informação visível sem rolar a página (desktop; história e anotações com rolagem interna própria; celular empilha); rolar todos os atributos de uma vez sem atribuir na hora, o jogador escolhe onde cada valor entra; o formulário usa o mesmo layout da exibição, com campos no lugar dos valores.

## Audience, job, proof

Jogador (dono da ficha). Conteúdo só do que o sistema de RPG define (`attributeDefinitions`: básico, atributos, combate) e dos campos fixos (nome, sistema, token/retrato, história, anotações). Nada de modificadores derivados nem contadores: a ficha mostra o que foi gravado.

## Direction contract

THESIS: A ficha é uma mesa de uma tela só, não uma pilha de cards com scroll. Recusa a sequência "hero + seção + seção + seção" da versão anterior e o rolador em modal campo a campo para os atributos (o PV máximo, de fórmula livre, mantém o rolador configurável).

OWN-WORLD: Chão `bg-deep`; uma única prancha `bg-surface` com hairline lavanda e cantos 24px, dividida por hairlines `border-faint`, nunca cards aninhados. Numerais de atributo em Bricolage 800 `text-bright`, tabulares; rótulos em Label caixa alta `text-muted`. Roxo só no retrato sem imagem e no chip do sistema; amarelo só na ação primária, no valor selecionado da bandeja de dados e no tile alvo da atribuição.

STORY: "Abro a ficha e vejo tudo: quem é, os seis atributos grandes, combate, história. Para preencher, rolo seis vezes de uma vez, olho os números e decido eu mesmo onde cada um entra."

FIRST VIEWPORT: Cabeçalho de uma linha (voltar à esquerda; Editar/Deletar ou Salvar/Cancelar à direita). Abaixo, prancha em grade `17rem / 1fr` com altura `100vh − navbar − margens`: coluna esquerda com retrato circular 7rem, nome em Title 1.6rem, chip do sistema e lista rótulo/valor dos campos básicos; coluna direita em três faixas: seis tiles de atributo em uma linha (numeral 2.4rem), quatro tiles de combate menores, e história + anotações lado a lado ocupando a altura restante com rolagem interna. No formulário a prancha cresce com o conteúdo (a página rola uma vez; a bandeja fica grudada sob a navbar); os tiles são inputs numéricos centrados e, acima da linha de atributos, a bandeja "Rolar atributos" com método (4d6 − menor | 3d6) e seis resultados como pílulas; clicar numa pílula e depois num tile atribui. Abaixo de 1024px vira uma coluna com scroll normal.

FORM: Extensão direta de superfície dentro de mundo estabelecido (pedido preciso do usuário; sem sorteio de conceitos). Code-led.

SIGNATURE INTERACTION: a bandeja de dados. "Rolar" sorteia os seis resultados com embaralhamento de 0.9s; cada pílula mostra o total e os dados individuais (o descartado riscado). Selecionar uma pílula a deixa amarela e os tiles ganham borda amarela pontilhada como alvos; atribuir faz o tile pulsar (escala 0.92 → 1, `--t-base`) e a pílula apaga para `text-muted` com "usado". Textos e bandeja são faixas da prancha separadas por hairline, nunca cards aninhados. "Rolar de novo" refaz a bandeja sem apagar valores já atribuídos. Desligado em `prefers-reduced-motion`.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance.

## Unresolved

`MyCharacterTab` (ficha dentro da campanha) continua com `StatsGrid`; estender a prancha para lá fica para um pedido posterior. Captura logada exige Postgres de pé.
