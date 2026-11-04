---
name: Scrollforge
description: Plataforma brasileira de RPG de mesa em grafite neutro-quente, osso para seleção e resina de dado para ação.
colors:
  primary: "#e9dfcf"
  primary-bright: "#f6efe3"
  primary-deep: "#3a3129"
  primary-ink: "#17130f"
  primary-faint: "rgba(233, 223, 207, 0.06)"
  primary-soft: "rgba(233, 223, 207, 0.12)"
  primary-glow: "rgba(233, 223, 207, 0.22)"
  accent: "#f2683c"
  accent-bright: "#ff8a62"
  accent-deep: "#c94a22"
  accent-ink: "#1c0a03"
  accent-faint: "rgba(242, 104, 60, 0.08)"
  accent-soft: "rgba(242, 104, 60, 0.16)"
  accent-glow: "rgba(242, 104, 60, 0.28)"
  secondary: "#8fb4c4"
  secondary-soft: "rgba(143, 180, 196, 0.14)"
  tertiary: "#d0ab6b"
  tertiary-soft: "rgba(208, 171, 107, 0.14)"
  danger: "#e5484d"
  danger-soft: "rgba(229, 72, 77, 0.14)"
  success: "#5bbf8a"
  success-soft: "rgba(91, 191, 138, 0.14)"
  bg-void: "#0c0b0a"
  bg-deep: "#121110"
  bg-surface: "#191816"
  bg-elevated: "#22201d"
  bg-input: "#0f0e0d"
  bg-overlay: "rgba(12, 11, 10, 0.76)"
  border-faint: "rgba(255, 240, 220, 0.06)"
  border-subtle: "rgba(255, 240, 220, 0.1)"
  border-default: "rgba(255, 240, 220, 0.16)"
  border-strong: "rgba(255, 240, 220, 0.28)"
  text-bright: "#f7f2ea"
  text-primary: "#e6dfd4"
  text-secondary: "#aea596"
  text-muted: "#8a8174"
typography:
  display:
    fontFamily: "Bricolage Grotesque, Segoe UI, system-ui, sans-serif"
    fontSize: "clamp(2.5rem, 5.4vw, 4.4rem)"
    fontWeight: 800
    lineHeight: 1.02
    letterSpacing: "-0.035em"
  headline:
    fontFamily: "Bricolage Grotesque, Segoe UI, system-ui, sans-serif"
    fontSize: "clamp(1.85rem, 3.4vw, 2.6rem)"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Bricolage Grotesque, Segoe UI, system-ui, sans-serif"
    fontSize: "1.15rem"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "-0.02em"
  body:
    fontFamily: "Figtree, Segoe UI, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: "normal"
  lead:
    fontFamily: "Figtree, Segoe UI, system-ui, sans-serif"
    fontSize: "1.08rem"
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: "normal"
  ui:
    fontFamily: "Figtree, Segoe UI, system-ui, sans-serif"
    fontSize: "0.92rem"
    fontWeight: 500
    lineHeight: 1
    letterSpacing: "0.005em"
  label:
    fontFamily: "Figtree, Segoe UI, system-ui, sans-serif"
    fontSize: "0.8rem"
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: "0.04em"
rounded:
  sm: "8px"
  md: "12px"
  lg: "18px"
  xl: "24px"
  pill: "999px"
spacing:
  xs: "0.5rem"
  sm: "0.75rem"
  md: "1rem"
  lg: "1.5rem"
  xl: "2rem"
  section: "clamp(4rem, 9vw, 7.5rem)"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.accent-ink}"
    typography: "{typography.ui}"
    rounded: "{rounded.pill}"
    padding: "0.7rem 1.35rem"
  button-primary-hover:
    backgroundColor: "{colors.accent-bright}"
    textColor: "{colors.accent-ink}"
  button-primary-active:
    backgroundColor: "{colors.accent-deep}"
    textColor: "{colors.accent-ink}"
  button-secondary:
    backgroundColor: "{colors.bg-elevated}"
    textColor: "{colors.text-bright}"
    typography: "{typography.ui}"
    rounded: "{rounded.pill}"
    padding: "0.7rem 1.35rem"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.text-primary}"
    typography: "{typography.ui}"
    rounded: "{rounded.pill}"
    padding: "0.7rem 1.35rem"
  button-danger:
    backgroundColor: "transparent"
    textColor: "{colors.danger}"
    typography: "{typography.ui}"
    rounded: "{rounded.pill}"
    padding: "0.7rem 1.35rem"
  button-success:
    backgroundColor: "transparent"
    textColor: "{colors.success}"
    typography: "{typography.ui}"
    rounded: "{rounded.pill}"
    padding: "0.7rem 1.35rem"
  button-lg:
    padding: "0.95rem 1.7rem"
  button-sm:
    padding: "0.5rem 1rem"
  navbar:
    backgroundColor: "transparent"
    textColor: "{colors.text-secondary}"
    rounded: "0"
    padding: "0 max(1.5rem, calc((100% - 1180px) / 2))"
    height: "4rem"
  navbar-scrolled:
    backgroundColor: "rgba(15, 16, 20, 0.86)"
    borderColor: "{colors.border-subtle}"
  nav-link:
    textColor: "{colors.text-secondary}"
    typography: "{typography.ui}"
    rounded: "0"
    padding: "0 0.85rem"
  nav-link-active:
    textColor: "{colors.text-bright}"
    borderColor: "{colors.accent}"
  tab:
    backgroundColor: "transparent"
    textColor: "{colors.text-secondary}"
    typography: "{typography.ui}"
    rounded: "{rounded.pill}"
    padding: "0.55rem 1rem"
  tab-selected:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.accent-ink}"
  chip:
    backgroundColor: "{colors.bg-surface}"
    textColor: "{colors.text-primary}"
    rounded: "{rounded.pill}"
    padding: "0.45rem 0.85rem 0.45rem 0.65rem"
  chip-accent:
    backgroundColor: "{colors.accent-soft}"
    textColor: "{colors.accent-bright}"
    rounded: "{rounded.pill}"
    padding: "0.25rem 0.6rem"
  card:
    backgroundColor: "{colors.bg-surface}"
    textColor: "{colors.text-primary}"
    rounded: "{rounded.xl}"
    padding: "1.9rem 1.9rem 2rem"
  card-compact:
    backgroundColor: "{colors.bg-surface}"
    textColor: "{colors.text-bright}"
    rounded: "{rounded.md}"
    padding: "1rem 1.15rem"
  plate:
    backgroundColor: "{colors.bg-surface}"
    textColor: "{colors.text-primary}"
    rounded: "{rounded.lg}"
---

# Design System: Scrollforge

## Overview

**Creative North Star: "A Mesa à Noite"**

Scrollforge é uma plataforma de RPG de mesa que se apresenta como produto de software, não como grimório. O chão é grafite neutro-quente em quatro degraus próximos (a mesa à noite, sem tinta roxa); sobre ele, superfícies arredondadas delimitadas por hairlines de osso translúcido. Duas cores com papéis separados: **osso** (`primary`) é seleção e identidade (aba ativa, foco, link, item atual, o que é do usuário) e **resina de dado** (`accent`, vermelho-alaranjado próprio) é ação e acaso (o botão primário da tela, dados, resultado de rolagem, caret). Aço e latão são secundárias discretas, só para informação e marcação. A fantasia entra por material, nunca por tipografia: dados poliédricos e grade hexagonal em traço fino como tiles, fotografia real de dados como plate, e o próprio conteúdo do usuário (retratos, tokens, mapas, capas).

A densidade é editorial-leve: colunas largas (1180px), seções com respiro generoso (4–7.5rem), texto de apoio em branco-quente rebaixado. A hierarquia vem do peso e do tracking negativo do Bricolage Grotesque; o Figtree faz o corpo, os rótulos e toda a UI. Movimento é curto e direcional (subida de 12–14px com fade, 0.4–0.7s, uma curva padrão), desligado em `prefers-reduced-motion`.

Este mundo substitui dois anteriores (oficina do ferreiro, Grimório Iluminado) que foram descartados. Rejeições confirmadas: serifas místicas e dourado-pergaminho; ornamentos SVG autorais; padrões de fundo fixos com blend; o arranjo "hero + três cards de ícone".

**2026-11-04:** a landing saiu deste sistema: usa a gramática do nextjs.org (preto puro, Geist, grades de linha fina, botão primário claro, raios de 4 a 8px) com tokens próprios no escopo `.landing` em `52-landing.css`; as seções de landing abaixo (Hero, Flow Rail, Pill Tabs na landing, CTA final) descrevem a versão anterior. Resina continua sendo a cor forte. As telas internas seguem este documento.

**2026-11-02:** paleta roxo + amarelo (defaults do Tailwind) substituída por grafite neutro-quente + osso + resina de dado; rampa tipográfica tokenizada (`--fs-*`), `--font-mono` e `--radius` definidos; cores legadas (ouro, carmesim, lavanda) removidas do CSS e dos componentes. Nas seções de Components abaixo, "amarelo" em estado ativo, seleção, foco, ícone de destaque ou link deve ser lido como osso (`primary`); "amarelo" em botão primário, dado ou rolagem deve ser lido como resina (`accent`); "roxo" em retratos e capas sem imagem é osso/`primary-deep`.

**Escopo construído (2026-10-13):** tokens, , botões, navbar, landing completa e as telas internas principais: login e registro (`14`, `16`), formulários (`04`), início da conta com recentes (`17`), perfil (`18`), toasts (`19`), concha de página, estado vazio, cards de ficha (`21`), listas e modais de campanhas (`24`), marketplace da biblioteca (`31`, `47`) e skeletons (`39`). **2026-10-22:** detalhe e formulário de ficha como prancha de uma tela (bloco `.sheet-*` / `.pool-chip*` ao fim de `21`, `SheetPlate` e `AbilityTray`) e o rolador configurável (`23`) migrado de `--gold`/`--crimson` para `--accent`. Na mesma data, as fichas de criatura, item e magia da Biblioteca (`48`, `CreatureSheet`/`ItemSheet`/`SpellSheet`) passaram a modais na linguagem da prancha; `44` e `45` e o bloco legado em `35` foram removidos. Ícones de traço único em `src/components/Icons.tsx` substituem os glifos rúnicos. **2026-10-28:** a Biblioteca inteira passou ao sistema: lista/marketplace reescrita (`31`), detalhe com capa, acervo em abas e avaliações (`49`), formulários de biblioteca, criatura, item, magia e mapa sob barra fixa (`50`), modal de recorte (`35`); `33`, `40`, `41` e `47` e os blocos legados de `32` foram removidos, e `CONTENT_GROUPS` passou a usar ícones SVG (ver Biblioteca em Components). Ainda no CSS legado, herdando só os tokens: tabuleiro (`27`–`30`), diário (`46`), modal de importação de biblioteca (`36`), modal de zoom/grade do mapa (`lib-map-zoom-*` em `32`) e o editor de token. Trabalho futuro nessas telas deve estender este sistema, não inventar outro.

**Key Characteristics:**
- Grafite neutro-quente em degraus próximos (#0c0b0a → #22201d); profundidade por tom + hairline de osso, sombras só em flutuantes.
- Osso (#e9dfcf) para seleção e identidade, resina de dado (#f2683c) para a ação primária e para dados; tinta escura sobre ambas.
- Pílulas (999px) para botões, nav, abas, chips; cantos 12–24px para superfícies.
- Display Bricolage Grotesque 700–800 com tracking negativo; Figtree 400–600 para corpo e UI.
- Caracterização por tile geométrico de traço fino e foto real; ícones SVG de traço único 1.75px.

## Colors

Grafite neutro-quente, texto cor de osso e duas cores com papéis distintos: osso para seleção e identidade, resina para ação e acaso. Aço e latão apoiam; verde e vermelho são semântica. Nenhum hue vem da paleta padrão do Tailwind.

### Primary
- **Osso** (`primary`, `primary-bright`): seleção e identidade. Aba e segmento ativos (sólido com `primary-ink`), sublinhado do link ativo da navbar, item atual da sidebar, anel de foco, seleção de texto, links e hover de setas, chips de sistema, retratos e avatares sem imagem (`primary-soft`).
- **Resina de Dado** (`accent`): ação e acaso. Fundo do botão primário (um por tela), `em` do H1 da landing, botão de enviar do chat da mesa, dados da bandeja, resultado de rolagem, caret, logo e favicon.
- **Resina Clara / Funda** (`accent-bright` / `accent-deep`): hover e pressionado do primário; total de rolagem.
- **Tintas** (`primary-ink`, `accent-ink`): texto sobre osso sólido e sobre resina sólida.
- **Véus** (`primary-faint/soft/glow`, `accent-faint/soft/glow`): fundos de chips, seleção suave, brasa radial atrás do plate do hero.
- **Osso Fundo** (`primary-deep`, #3a3129): gradiente de capa sem imagem.

### Secondary
- **Aço** (`secondary`): informação e magia; é o `info` do sistema.
- **Latão** (`tertiary`): tags, raridade, estrelas de avaliação e o estado "em hiato"; é o `warning` do sistema.

### Neutral
- **Vazio** (`bg-void`): seções de contraste, véu sobre capas e selos.
- **Fundo** (`bg-deep`): `body` e chão padrão; a navbar rolada é este tom a 86% com blur.
- **Superfície** (`bg-surface`): cards, mocks, contêiner das abas, gaveta mobile.
- **Elevado** (`bg-elevated`): botão secundário, menus, chips neutros, hover de linhas, thumb da barra de rolagem.
- **Campo** (`bg-input`): inputs, trilho da barra de PV, bloco do código de convite.
- **Overlay** (`bg-overlay`): backdrop da gaveta mobile e dos modais.
- **Hairlines** (`border-faint` → `border-strong`): quatro opacidades de osso (255,240,220).
- **Osso** (`text-bright` / `text-primary` / `text-secondary` / `text-muted`): títulos; corpo; apoio e nav em repouso; rótulos e datas.

### Semantic
- **Perigo** (`danger`, carmim #e5484d, mais frio que a resina): botão danger (sempre contornado, nunca sólido ao lado de um primário), "Sair", erros.
- **Sucesso** (`success`): barra de PV, chip "Ativa".
- **Aviso** (`warning` = `tertiary`) e **Informação** (`info` = `secondary`): aliases; não introduzem cor nova.

### Named Rules
**The One Die Rule.** Resina sólida aparece em no máximo um botão por tela, mais o que for dado e rolagem. Estado ativo, foco e seleção nunca são resina.

**The Bone Selects Rule.** O que está selecionado, focado ou atual é osso (sólido com `primary-ink`, ou sublinhado/borda osso). Osso nunca é botão de ação primária.

**The Dark Ink Rule.** Texto sobre resina ou osso sólidos é sempre a tinta escura correspondente.

**The Hairline Rule.** Bordas são osso translúcido em quatro opacidades. Nenhuma borda colorida em repouso; cor na borda só em estado.

## Typography

**Display Font:** Bricolage Grotesque (opsz 12–96, pesos 500–800; fallback Segoe UI, system-ui)
**Body Font:** Figtree (400–700, itálico 400; fallback Segoe UI, system-ui)

**Character:** Um grotesco com personalidade, apertado e pesado, sobre um corpo humanista limpo. A fantasia não entra pela letra: nenhuma serifa, nenhuma versalete decorativa.

### Hierarchy
- **Display** (800, `clamp(2.5rem, 5.4vw, 4.4rem)`, lh 1.02, ls −0.035em): H1 do hero. O H2 do CTA final usa a mesma voz em `clamp(2rem, 4.4vw, 3.3rem)`, ls −0.03em, largura máxima 18ch.
- **Headline** (700, `clamp(1.85rem, 3.4vw, 2.6rem)`, lh 1.1, ls −0.02em): H2 de seção, dentro de `.section-head` com 42rem de largura.
- **Title** (700, 1.15–1.6rem, lh 1.1): H3 de passo (1.15rem), de painel de funcionalidade (`clamp(1.5rem, 2.6vw, 2.1rem)`) e de card de público (1.6rem).
- **Lead** (400, 1.08rem, `text-secondary`, ≤60ch): parágrafo sob o H2; o lead do hero vai a `clamp(1.05rem, 1.5vw, 1.22rem)`, ≤50ch.
- **Body** (400, 0.95–1rem, lh 1.6): parágrafos e listas; itens de lista em `text-primary` 0.97rem, apoio em `text-secondary`.
- **UI** (500–600, 0.92rem, lh 1): botões (600), links de nav e abas (500); `btn-lg` 1rem, `btn-sm` 0.84rem.
- **Label** (600, 0.7–0.8rem, ls 0.04–0.06em, caixa alta, `text-muted`): títulos de coluna do rodapé, rótulo de grupo nos mocks, texto da tela de loading. Nunca acima de um H2.
- **Numerais** (Bricolage 700–800 em `text-bright` ou `accent`, `tabular-nums`): valores de atributo, resultado de rolagem, dado do toast.

### Named Rules
**The No-Kicker Rule.** O label em caixa alta rotula colunas e grupos de campos; não precede títulos. O H2 começa a seção sozinho.

**The Tight Display Rule.** Todo título em Bricolage leva tracking negativo (−0.02em a −0.035em) e `text-wrap: balance`.

## Layout

Container de 1180px centrado com 1.5rem de margem lateral (1rem abaixo de 600px). Cada seção ocupa `--section-pad: clamp(4rem, 9vw, 7.5rem)` vertical e separa-se da anterior por uma hairline `border-faint`; seções alternam `bg-deep` e `bg-void` para marcar ritmo sem divisores desenhados. A navbar é fixa, rente ao topo e de largura total (4rem de altura), com o conteúdo alinhado ao container por `padding-inline: max(1.5rem, calc((100% - 1180px) / 2))`; o hero compensa com `padding-top: calc(6rem + 2vw)`.

Grades são de duas colunas assimétricas (`0.8fr / 1.2fr`, `0.85fr / 1.15fr`, `1.05fr / 1fr`) com `gap: clamp(1.5rem, 4vw, 3.5rem)`, texto de um lado e demonstração do outro; o fluxo é a exceção com quatro nós sobre um trilho de 2px em gradiente amarelo. Abaixo de 1024px o fluxo vai a duas colunas e perde o trilho; abaixo de 900px todas as grades empilham em uma coluna, a navbar desktop vira gaveta lateral (`min(20rem, 88vw)`) e o plate do hero muda de 4/4.6 para 16/11; abaixo de 600px o fluxo empilha, os botões do hero ocupam a largura toda e o toast de rolagem some.

Ritmo interno em rem: 0.5 / 0.75 / 1 / 1.5 / 2; gaps de chips 0.4–0.5rem; padding de card 1.9–2rem; de item compacto 0.9–1.15rem. Larguras de leitura: 42rem para cabeçalhos de seção, 50–60ch para leads, 28ch para descrições de passo, 34ch para o texto da marca no rodapé.

## Elevation & Depth

Híbrido: profundidade por tom em repouso (degraus de grafite + hairline), sombra com deslocamento só para o que flutua ou se destaca. Superfícies de seção não têm sombra; cards de público e itens de FAQ também não. Os menus, o toast de rolagem, o plate de foto e os mocks têm sombra escura com offset e blur grandes; o botão primário carrega uma sombra amarela. Vidro (`backdrop-filter: blur(6–14px)`) aparece na navbar, no selo de dados sintéticos e nos fatos da faixa hex, sempre sobre fundo translúcido de `bg-surface`/`bg-void`.

### Shadow Vocabulary
- **sm** (`box-shadow: 0 2px 6px rgba(0, 0, 0, 0.35)`): definido, ainda sem uso na landing; reservado a elementos pequenos destacados.
- **md** (`box-shadow: 0 8px 24px -8px rgba(0, 0, 0, 0.6)`): toast de rolagem.
- **lg** (`box-shadow: 0 24px 60px -20px rgba(0, 0, 0, 0.7)`): mocks, plate de foto do hero, menu do usuário, gaveta mobile.
- **accent** (`box-shadow: 0 10px 28px -10px rgba(250, 204, 21, 0.45)`): botão primário em repouso.
- **primary** (`box-shadow: 0 10px 28px -10px rgba(139, 92, 246, 0.5)`): definido para flutuantes de identidade; sem uso ainda.
- **token ring** (`0 6px 14px -4px rgba(0, 0, 0, 0.7)` + borda branca 2px): tokens no tabuleiro mock.

### Named Rules
**The Floating-Only Shadow Rule.** Sombra só no que flutua sobre a página (menus, toasts; a navbar é plana, separada por hairline) ou no que é uma peça do produto exibida (mocks, plate). Cards de conteúdo ficam planos com hairline.

**The Ember Veil Rule.** A brasa amarela de fundo é sempre um gradiente radial de 0.10–0.22 de opacidade, nunca um bloco sólido, e sempre atrás de um plate ou faixa com tile.

## Shapes

Dois vocabulários: pílula (999px) para tudo que se clica em linha (botões, links de nav, abas, chips, filtros, barra de ferramentas do tabuleiro, selo) e cantos arredondados para superfícies, em quatro degraus: 8px para células internas (atributos, itens de lista, dados), 12px para itens compactos (FAQ, fatos, menu, toast, mini-cards), 18px para plates e mocks, 24px para cards grandes e o plate de foto. Avatares, nós do fluxo, tokens e hambúrguer são círculos. Bordas são hairlines de 1px (2px no avatar, nos nós do fluxo e nos tokens); o código de convite usa borda tracejada 1px `border-default`. Imagens são sempre recortadas pelo contêiner (`overflow: hidden`) e levam um gradiente de `bg-void` subindo da base.

Padrões: `dice-tile.svg` (260×260, traço branco 1px a 9%) como fundo do hero com máscara vertical e parallax de uma camada, e como arte dos mini-cards a 160px; `hex-grid.svg` (84×48, traço branco 1px a 8%) como fundo da faixa do tabuleiro e da capa do mock de campanha. Fotos (Unsplash, créditos em `public/assets/photos/CREDITS.md`) só dentro de plate recortado ou como fundo do CTA final com `saturate(0.55)` e véu âmbar em `mix-blend-mode: color`.

## Components

### Buttons
Pílulas firmes, texto Figtree 600 a 0.92rem, ícone a 1.05em; transições de 0.15s.
- **Shape:** pílula (999px), borda 1px (transparente no primário).
- **Primary:** amarelo sobre tinta escura, sombra amarela; padding 0.7rem 1.35rem. Hover sobe 1px e clareia (`accent-bright`); pressionado volta e escurece (`accent-deep`).
- **Secondary:** `bg-elevated` + `border-default`, texto `text-bright`; hover `border-strong` e fundo levemente mais claro.
- **Ghost:** transparente + `border-subtle`, texto `text-primary`; hover `border-strong` e véu branco 4%.
- **Danger / Success:** transparentes com borda da cor semântica a 35% e texto na cor; hover preenche com o `-soft`.
- **Sizes:** `lg` 0.95rem 1.7rem / 1rem; `sm` 0.5rem 1rem / 0.84rem; `full` 100%. Desabilitado: opacidade 0.45.
- **Focus:** anel global de 2px `accent` com offset 3px.

### Chips
- **Pilar** (hero): pílula `bg-surface` + `border-subtle`, ícone amarelo 1rem à esquerda, texto 0.88rem 500.
- **Status / Sistema** (mocks): pílula 0.7rem 600 em `bg-elevated`; variantes `accent` e `success` usam o `-soft` como fundo, sem borda.
- **Filtro** (mock de biblioteca): pílula 0.74rem; ligado vira amarelo sólido com tinta escura.
- **Selo de dado sintético:** pílula 0.68rem em `bg-void` a 75% com blur 6px, canto superior direito de cada demonstração.

### Cards / Containers
- **Card de público:** 24px, `bg-surface`, `border-subtle`, padding 1.9rem; H3 1.6rem com ícone 1.5rem inline (amarelo para mestre, teal para jogador); lista com ícones `text-muted`. Sem sombra.
- **Item compacto** (FAQ, fatos do tabuleiro): 12px, `bg-surface` (85% + blur na faixa hex), `border-subtle`, padding ~1rem 1.15rem. FAQ é `<details>` com chevron que gira 180° e fica amarelo ao abrir.
- **Mock / Plate:** 18px, `bg-surface`, `border-subtle`, `shadow-lg`, fonte 0.86rem, cabeçalho com hairline `border-faint` inferior e avatar circular em `primary-soft`. Marcado `data-plate` para troca por screenshot real.

### Inputs / Fields
- **Campo** (`.form-input`): fundo `bg-input`, borda 1px `border-default`, raio `md`, padding 0.75rem 0.95rem, texto `text-primary` 0.95rem, placeholder `text-muted` sem itálico. Hover `border-strong`; foco borda `accent` + anel 3px `accent-soft`; erro borda `danger` + anel `danger-soft`. Select com chevron SVG `text-muted`; textarea 110px mínimo.
- **Rótulo** (`.form-label`): Figtree 500 0.86rem `text-secondary`, sem caixa alta; sufixo opcional em `text-muted` 400.
- **Avisos inline** (`.auth-error`, `.success-banner`, `.credential-change-notice`): raio `md`, fundo `-soft` da cor semântica com borda a 35%, texto 0.86rem; nunca barra colorida lateral.
- **Senha**: botão de olho circular 2rem dentro do campo, `text-muted` → `text-bright`.

### Page Shell (telas internas)
Chão `bg-deep`, `padding: 6.5rem 0 5rem` sob a navbar, container de 1180px. Cabeçalho de página é só o H1 em Headline (sem kicker) com as ações à direita, separado por hairline `border-faint`. Estado vazio: card 24px `bg-surface` com ícone em círculo `primary-soft` 3.5rem; nas seções do início, o vazio é inline com borda tracejada `border-default`, título Title 1.3rem e lead curto. Cards de lista (ficha, campanha, biblioteca) são 18px `bg-surface` + `border-subtle`; hover `border-strong`, sobe 2px, `shadow-md` só nos que têm imagem. Modais: `bg-surface`, `border-default`, 18px, `shadow-lg`, backdrop `bg-overlay` com blur 4px.

### Navigation
- **Navbar:** barra fixa rente ao topo, largura total, 4rem (3.5rem no mobile), grid `auto 1fr auto` com links centrados e conteúdo alinhado ao container (`padding-inline: max(1.5rem, calc((100% - 1180px) / 2 + 1.5rem))`); transparente sobre o hero, após 40px de rolagem (ou fora da landing) vira `bg-deep` a 86% com blur 14px e hairline `border-subtle` inferior. Sem sombra. Marca em Bricolage 700 1.1rem com o logo (quadrado 14px de raio em `bg-surface`, d20 em traço amarelo 3px com face frontal cheia).
- **Links:** texto 0.92rem 500 em `text-secondary` ocupando a altura toda; hover `text-bright`; ativo `text-bright` com sublinhado amarelo de 2px rente à hairline, que cresce do centro (`scaleX`, `--t-base`).
- **Ações:** "Entrar" como `btn-ghost`/secondary, "Criar conta" como `btn-primary`; usuário logado vê botão de convite (pílula hairline) e avatar circular 2.35rem com borda 2px que fica amarela no hover.
- **Menu do usuário:** 12px, `bg-elevated`, `border-default`, `shadow-lg`, entrada de 0.14s descendo 6px; item "Sair" em `danger`.
- **Mobile (≤900px):** hambúrguer circular; gaveta direita `bg-surface` com `shadow-lg`, links 1.05rem em 12px, ativo em `accent-soft` + `accent-bright`; backdrop `bg-overlay` com blur 4px.

### Pill Tabs (signature)
Contêiner pílula `bg-surface` + `border-subtle` com 0.3rem de padding; abas são pílulas 0.92rem 500 com ícone 1rem; a selecionada (`aria-selected`) vira amarelo sólido, tinta escura, 600. Trocar de aba faz o painel antigo sair subindo 12px com fade (0.4s) enquanto o novo entra subindo de +12px (0.45s), ambos na curva padrão; com `prefers-reduced-motion` a troca é instantânea.

### Flow Rail (signature)
Quatro passos sem cards: ícones circulares 3rem em `bg-deep` com borda 2px amarela e anel de 6px na cor do fundo, unidos por um trilho de 2px em gradiente `accent → accent-deep → border-default` a 70%; o último nó é amarelo sólido. Abaixo de 1024px o trilho desaparece.

### Hero Roll Toast (signature)
Pequeno flutuante 12px em `bg-elevated` + `border-default` + `shadow-md` com dado quadrado 2.35rem (10px, amarelo, numeral Bricolage 800) e duas linhas de texto tabular; entra com atraso de 0.9s. Oculto abaixo de 600px.

### Recents (início da conta, signature)
Tela de retomada, não menu de módulos. Cabeçalho com data em `text-muted`, saudação por hora do dia em Display 800 (nome em `primary-bright`) e uma frase de resumo com números reais; ações "Nova campanha" (primário) e "Nova ficha" (secundário) à direita. Grade `1fr / 19rem`: à esquerda o card "Continuar de onde parou" (24px, capa `16/9` ou retrato 7rem à esquerda, chips de status e papel, nome em Title `clamp(1.4rem, 2.4vw, 1.85rem)`, descrição em 2 linhas, tempo relativo e botão primário `sm`), depois campanhas recentes em 3 colunas (18px, capa com véu `bg-void` da base, iniciais em `primary-ink` sobre gradiente roxo) e fichas recentes em 2 colunas de linhas 12px com retrato circular 3rem. Trilho direito sticky (`top: 5.5rem`) com três cards 18px: Biblioteca (ícone em `accent-soft`), Entrar com código e perfil (ícones em `primary-soft`). Chips: `bg-elevated` neutro, `success-soft` para "Ativa", `accent-soft` para "Em hiato". Tempo relativo via `Intl.RelativeTimeFormat` pt-BR, `tabular-nums`. Abaixo de 1024px o trilho vira linha de cards; abaixo de 760px tudo empilha e os botões do cabeçalho ocupam a largura.

### Sheet Plate (ficha, signature)
Mesa de uma tela, não pilha de cards. Cabeçalho de uma linha (voltar em `btn-ghost sm` com seta espelhada à esquerda; Editar/Deletar ou Salvar/Cancelar à direita, título do formulário em Headline reduzido `clamp(1.35rem, 2.4vw, 1.75rem)`). Abaixo, uma única prancha 24px `bg-surface` + `border-subtle` em grade `17rem / 1fr`; a partir de 1024px ela tem altura `calc(100vh − 11rem)` (mínimo 34rem) e cada coluna rola por dentro; a prancha do formulário cresce com o conteúdo e a página rola uma vez. Dentro, só hairlines `border-faint`: nunca card aninhado.
- **Lateral (identidade):** retrato circular 7rem em `primary-soft` / `primary-bright` com borda 2px `border-default` (iniciais Bricolage 800 2rem); nome em Title 1.6rem; chip do sistema pílula `primary-soft` + `primary-bright` 0.74rem 600; campos básicos como linhas `dt`/`dd` separadas por hairline (rótulo Label 0.72rem caixa alta `text-muted`, valor 0.92rem 500 à direita). No formulário os mesmos slots viram `.form-input` compactos (0.5rem 0.75rem, 0.9rem) com rótulo no mesmo Label 0.72rem caixa alta; o campo do nome usa Bricolage 700 1.15rem.
- **Tiles:** grupo com título Title 1rem; seis atributos em uma linha e quatro de combate em outra, células 8px `bg-input` + `border-subtle`, numeral Bricolage 800 tabular 2.4rem (1.7rem no combate; vazio "—" em 600 `text-muted`) sobre rótulo 0.72rem caixa alta `text-muted`. No formulário o numeral é um `input` numérico sem borda e sem spinner dentro do tile; o foco cai no tile (borda `accent` + anel 3px `accent-soft`), o erro troca borda e rótulo por `danger`. O PV máximo guarda um botão circular 1.6rem hairline no canto que abre o rolador configurável.
- **História / Anotações:** faixa final da prancha com hairline superior e hairline vertical entre as duas colunas, título Title 1rem, corpo 0.9rem lh 1.6 `text-secondary` com rolagem interna (`pre-wrap`); no formulário o textarea é transparente, sem borda nem raio, e o título fica `accent-bright` enquanto o campo tem foco.
- **Bandeja de dados (formulário):** faixa sob o cabeçalho da coluna principal, separada por hairline inferior, sticky sob a navbar (`top: 4rem`) a partir de 1024px. Título com `IconD20` amarelo, Pill Tabs compactas (0.35rem 0.75rem, 0.78rem) para o método `4d6 − menor | 3d6`, botão "Rolar" / "Rolar de novo" em `btn-secondary sm`. Seis resultados como chips 12px `bg-elevated` + `border-default` com total Bricolage 800 1.35rem e os dados individuais 0.72rem `text-secondary` (o descartado riscado a 55%); hover `border-strong` e sobe 1px. Selecionado (`aria-pressed`): amarelo sólido, `accent-ink`, `shadow-accent`. Usado: transparente, `border-faint`, `text-muted`, com "usado" no lugar dos dados. Com um chip selecionado cada tile recebe um alvo tracejado 2px `accent` sobre `accent-faint`, cujo selo pílula com o valor (amarelo, tinta escura) só aparece no hover/foco. Atribuir pulsa o tile (escala 0.92 → 1 com borda amarela, `--t-base`) e nunca apaga valores já atribuídos; "Rolar" embaralha 14 vezes a 65ms com `die-shake` nos totais. Tudo desligado em `prefers-reduced-motion`.
- **Responsivo:** abaixo de 1024px a prancha vira uma coluna (lateral com hairline inferior, atributos em 3 colunas, textos empilhados com 14rem de altura máxima); abaixo de 600px tiles em 2 colunas e padding 1.1rem.
- **Rolador configurável** (`DiceRoller`, mantido para o PV): modal 12px `bg-elevated` + `border-default` com `shadow-lg` + `shadow-accent`; presets e tipos/quantidades em botões `bg-input` 8px / `radius-sm`, ativo com borda `accent` sobre `accent-faint`; botão de rolar em pílula amarela com tinta escura; faces 3rem 8px que tremem (`die-shake`) e assentam (`die-pop` 0.3s) em amarelo, descartada riscada; total em Bricolage 700 1.6rem `accent-bright`.

### Biblioteca (lista, detalhe e formulários)
Extensão de 2026-10-28; brief em `.impeccable/surfaces/src-pages-library-tsx.md`.
- **Card de biblioteca** (`31`): 18px `bg-surface` + `border-subtle`; capa 16:7 com imagem ou iniciais Bricolage 800 2.4rem em `primary-ink` a 35% sobre gradiente `primary-deep → bg-elevated` e `dice-tile.svg` a 150px, véu `bg-surface` subindo da base; selo de visibilidade pílula em `bg-void` 72% + blur; ícone circular 3.25rem assentado na borda entre capa e corpo (borda 3px `bg-surface`). Corpo: nome Title 1.12rem, descrição 2 linhas, contagens por tipo com ícones de traço (`IconUsers`/`IconBag`/`IconBolt`/`IconMap`, "Sem conteúdo ainda" em `text-muted`), chips (sistema em `accent-soft`). Rodapé com hairline: curtidas/nota/importações em `text-muted` tabular, botão de curtir e Importar `btn-secondary sm`. Hover: `border-strong`, sobe 2px, `shadow-md`, capa escala 1.04.
- **Curtir** (`.lib-like`): pílula hairline 2.1rem, `text-muted`; hover borda e texto `danger`; ligado (`aria-pressed`) fundo `danger-soft` com o coração preenchido; clique encolhe a 0.94. Variante com contagem (`--count`) no detalhe.
- **Lista**: cabeçalho de página (H1 + contagem em `text-secondary`, Nova biblioteca primário); barra com Pill Tabs (Descobrir / Curtidas / Minhas bibliotecas) à esquerda e "Ordenar por" com select pílula transparente à direita; linha de filtros em grade `1fr / 14rem / 14rem` (busca com `IconSearch` dentro do campo, sistema, tags); grade `auto-fill` 300px; skeleton de 6 cards; vazios por aba com copy própria. Abaixo de 900px a busca ocupa a linha; abaixo de 640px tudo empilha e o botão vai à largura total.
- **Detalhe** (`49`): barra com voltar (`btn-ghost sm`, seta espelhada) e ações à direita (Deletar `btn-danger`, Editar secundário, Importar para campanha primário, única chama). Capa como prancha 24px: banner `clamp(11rem, 22vw, 18rem)` (imagem ou iniciais + tile a 220px, véu `bg-surface`), ícone circular 6.5rem com borda 4px `bg-surface` e `shadow-md` sobre a borda do banner, H1 Headline reduzido `clamp(1.75rem, 3.2vw, 2.4rem)`, chips (visibilidade neutra, sistema `accent-soft`, tags), linha de metadados 0.88rem (autor em `primary-bright`, curtir com contagem, nota com `IconStar`, importações, itens no acervo; números em 600), descrição ≤70ch. Acervo: Pill Tabs com ícone + badge `.lib-tab-count` (`primary-soft`, tinta escura na aba ativa) e botão do dono `btn-secondary sm` à direita. Linhas `.lib-row` 12px `bg-surface` + `border-subtle` (hover `border-strong` + `bg-elevated`), retrato circular 2.75rem em `primary-soft` com borda na cor do token da criatura (quadrado 8px `bg-input` para item/magia com imagem), nome 600, tags, ações `btn-sm`. Mapas: cards 18px 4:3 sobre `hex-grid.svg`, overlay "Ver mapa" com `IconEye`. Vazio de aba inline tracejado `border-default` com ícone em `primary-soft`.
- **Avaliações**: faixa com hairline superior; título Title 1.4rem e resumo (média Bricolage 800 1.9rem + estrelas + total). Estrelas são `IconStar` 1.05rem em `text-muted` a 55%, cheias em `accent` (interativas 1.4rem, hover `accent-bright` e escala 1.12, `radiogroup`). Formulário entre hairlines (Label "Sua avaliação" + estrelas, textarea, botão secundário que diz "Escolha uma nota" até haver nota). Itens como faixas com hairline: avatar 2.35rem `primary-soft`, nome 600, data `text-muted` tabular, estrelas e Editar/Apagar à direita.
- **Formulários** (`50`): `.lib-form-bar` sticky sob a navbar (`top: 4rem`; 3.5rem no mobile), `bg-deep` a 86% + blur 14px + hairline inferior: voltar (`btn-ghost sm` com o nome da biblioteca) e título `clamp(1.25rem, 2.2vw, 1.6rem)` à esquerda, Cancelar ghost e Salvar primário à direita (o botão usa `form=` para acionar a prancha). Prancha 24px `bg-surface` + `border-subtle`; Pill Tabs no cabeçalho (padding 1rem 1.75rem, hairline), corpo 1.75rem, grades `lib-form-grid-2/3` (1rem 1.25rem). Nome em `.lib-name-input` (Bricolage 700 1.25rem). Zonas de upload `.lib-drop`: `bg-input`, tracejado 1px `border-default`, 18px; hover/foco `border-strong` + `bg-elevated`; vazio com ícone em círculo `primary-soft` 2.75rem, rótulo 600 e sub `text-muted`; preenchida vira borda sólida `border-subtle` com overlay `bg-void` 60% ("Alterar…" com `IconCamera`) e botão circular de remover (`IconClose`, hover `danger`). Variantes: banner 16:5 com ícone circular 6rem na borda inferior (`--icon`, borda 4px `bg-surface`), arte 1:1 com o editor de token no canto (`--art`), quadrado 10rem `object-fit: contain` (`--square --contain`), mapa com pré-visualização da grade (`--map`). Criatura: grade `17rem / 1fr`, lateral sticky (`top: 8.25rem`), seletor de tamanho em botões 8px `bg-input` (ativo `aria-pressed`: borda `accent` sobre `accent-faint`, células amarelas). Adaptações `.lib-adapt`: seções separadas por hairline (nunca card), cabeçalho com Title "Mecânicas" + chip do sistema em `primary-soft` ou select + botão circular de remover; vazio tracejado com botão secundário. Sub-abas (`.lib-subtabs`) são Pill Tabs compactas (0.4rem 0.85rem, 0.82rem) com badge de contagem. Listas numeradas `.lib-rowlist`: faixas com hairline, Label "Ação 1" e botão circular de remover, campos em grade de 2. Defesas e multi-select como chips-checkbox (pílula `bg-input`; marcada: borda `accent` sobre `accent-faint`, texto `accent-bright`). Interruptor `.lib-switch` 2.6×1.5rem: trilho `bg-elevated` + `border-default`, ligado amarelo com polegar `accent-ink`. Campo de tags `.lib-tag-input-wrap` com o mesmo foco dos inputs (borda `accent` + anel `accent-soft`), tags removíveis com `IconClose`. Modal de recorte (`35`): `bg-surface` + `border-default` 18px, título Title 1.1rem, slider com `accent-color: accent`.

### Library Sheets (criatura, item, magia)
Modais da Biblioteca na linguagem da prancha: overlay `bg-overlay` com blur 4px; cartão 760px `bg-surface` + `border-default`, 18px, `shadow-lg`, entrada `fadeInUp`. Cabeçalho com retrato circular 5.5rem (`primary-soft`; borda na cor do token da criatura; iniciais, `IconBag` ou `IconBolt` sem imagem), nome Title 1.6rem e chips `lib-tag` (tamanho/categoria neutros, sistema em `accent-soft`, "Item inicial" e nível de magia em `lib-tag--accent`, Concentração em `lib-tag--primary`, componentes V/S/M em `lib-tag--teal`). O corpo é uma sequência de faixas separadas por hairline `border-faint`, nunca cards: narrativa (Label + texto), uma faixa por adaptação com o nome do sistema em Title 1.15rem, stats em `.sheet-tile` numa grade `auto-fill` de 7.5rem (valores de texto a 1.05rem), e listas de ações/habilidades/loot como linhas com hairline (nome 600, dano em Bricolage tabular à direita, chance de loot em `accent-bright`). Abaixo de 600px o cabeçalho empilha.

### Icons
Marca `Logo` (viewBox 64) e 21 ícones de traço único (viewBox 24, `stroke-width` 1.75, pontas e junções arredondadas, `currentColor`, `aria-hidden`), dimensionados pelo contexto entre 0.8rem e 1.5rem. Nenhum glifo de fonte, nenhum emoji.

### Motion
Três durações: `--t-fast` 0.15s ease para cor e borda; `--t-base` 0.25s e `--t-slow` 0.45s na curva `cubic-bezier(0.2, 0.7, 0.2, 1)` para transformações. Entradas são "subir e aparecer" (12–14px) com escalonamento de 0.08s; a gaveta mobile usa `cubic-bezier(0.16, 1, 0.3, 1)` em 0.4s; o loading pulsa 1.6s. O tile do hero desloca com o scroll via `--hero-shift`. Tudo é desligado em `prefers-reduced-motion: reduce`.

## Do's and Don'ts

### Do:
- **Do** usar resina sólida só no botão primário da tela e em dados/rolagens, sempre com `accent-ink`; osso para seleção, foco e identidade.
- **Do** separar seções por hairline `border-faint` e alternância `bg-deep` / `bg-void`, não por divisores desenhados.
- **Do** manter pílulas (999px) em tudo que é clicável em linha e 12–24px nas superfícies.
- **Do** caracterizar com `dice-tile.svg` / `hex-grid.svg` em traço fino e foto real recortada; registrar a procedência de toda foto em `CREDITS.md`.
- **Do** marcar demonstrações com dados sintéticos com o selo "Dados de exemplo" e `data-plate`.
- **Do** desligar toda animação de entrada e o parallax em `prefers-reduced-motion`.
- **Do** estender este sistema às telas internas substituindo `--gold-*` / `--crimson-*` / `--color-primary` por `--accent-*` / `--danger*` / `--primary` e os valores rgba legados pelos tokens de hairline.
- **Do** ordenar listas de retomada por último acesso local e dizer "acessada" ou "editada" conforme a origem do tempo; nunca inventar contadores.

### Don't:
- **Don't** usar serifas, versaletes decorativas ou ornamentos SVG autorais; a fantasia entra por imagem e padrão.
- **Don't** colocar um rótulo em caixa alta (kicker) acima de um H2; o label só nomeia colunas e grupos de campos.
- **Don't** aplicar sombra em cards de conteúdo em repouso; sombra é para o que flutua, para plates do produto e para o hover de cards clicáveis (`shadow-md`).
- **Don't** usar resina em estado ativo, foco ou seleção; nem hues padrão do Tailwind; nem borda colorida em repouso.
- **Don't** colocar padrão de fundo fixo com `mix-blend-mode` em página inteira; o único blend permitido é o véu sobre a foto do CTA final.
- **Don't** reintroduzir os assets do mundo descartado (`d20.png`, `hero-magic-bg.png`, `molten-gold.png`) nem os ícones de glifo.
- **Don't** inventar números, depoimentos ou preços nas demonstrações; só funcionalidades implementadas.
