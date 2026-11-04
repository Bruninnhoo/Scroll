---
version: 1
slug: "src-pages-landing-tsx"
primary_target: "src/pages/Landing.tsx"
related_targets: ["src/components/Navbar.tsx"]
---

# Landing (src/pages/Landing.tsx)

## Scope and mode

Persuade. Página pública de entrada do Scrollforge. Fala com mestres e jogadores de RPG de mesa (peso igual); público secundário é a banca do TCC. Ação: criar conta (gratuito, por convite) ou entrar.

## Audience, job, proof

Visitante quer saber em segundos: o que é, o que faz hoje, como começar. Prova: demonstrações do produto real (mockups codificados com dados sintéticos rotulados, em áreas marcadas `data-plate` para troca por screenshots reais que o usuário vai fornecer). Só funcionalidades implementadas: campanhas com convite por código, fichas dirigidas pelo sistema, bibliotecas e marketplace, inventário e diário, tabuleiro em tempo real. Sem depoimentos, números ou preços inventados.

## Direction contract

THESIS: Uma landing na gramática do nextjs.org, referência pedida pelo usuário em 2026-11-04. Recusa a composição anterior (hero em duas colunas, abas, cards arredondados e pílulas).

OWN-WORLD: Preto puro, texto #ededed/#a1a1a1, linhas #1f1f1f/#2e2e2e, Geist e Geist Mono, raios de 4 a 8px, sem sombras. Resina (#f2683c) é a única cor forte: contorno da marca, um bloco sólido e dados nos mocks. Botão primário claro sobre preto.

STORY: Entendo o fluxo em uma frase, vejo o tabuleiro de exemplo, confiro o que existe hoje e crio conta por convite.

FIRST VIEWPORT: Barra com linha fina; "Scrollforge" em contorno de resina esmaecendo atrás do título centralizado; texto de apoio; Criar conta e Entrar; nota do convite; topo do mock do tabuleiro.

FORM: Caminho canônico pedido pelo usuário. Sem rodada de direções: a referência foi fixada no pedido.

SIGNATURE INTERACTION: A marca em contorno entra ao carregar. Sem abas nem parallax; desligado com prefers-reduced-motion.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance.

## Decisions after review

2026-10-12: revisão de acabamento pediu fluxo sem cards (nós sobre um trilho), papéis como heading nos cards de público, contraste do texto apagado (#8a867d), crossfade real nas abas e rótulos de nav/CTA registrados aqui.

2026-11-04: landing refeita na gramática do nextjs.org; tokens próprios no escopo .landing (52-landing.css), o resto do app não muda.

## Unresolved

Screenshots reais (usuário fornece). Telas internas seguem depois, herdando os tokens.
