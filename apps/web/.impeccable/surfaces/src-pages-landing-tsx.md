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

THESIS: Uma plataforma brasileira de RPG moderna, no padrão RPGpédia (fundo escuro, cards arredondados, pílulas, screenshots do app), com identidade própria em âmbar de forja. Recusa o default místico-dourado-serifado dos VTTs e o arranjo "hero + três cards de ícone".

OWN-WORLD: Grafite quase preto (#0f1014 / #15171d / #1b1e26) como chão; âmbar de forja (#f59e2b → #ffb547) só em ação primária, estado ativo e brasa dos destaques; texto em branco-quente; bordas hairline rgba branca. Padrões geométricos em tile: dados poliédricos em linha fina (fundo das seções) e grade hexagonal (faixa do tabuleiro). Foto real (Unsplash, dados dourados sob luz âmbar) como plate do hero; geração por IA ficou indisponível (plano pago) e o usuário aceitou foto de banco. Display Bricolage Grotesque, corpo Figtree. Cantos 12–20px, pílulas 999px, sombras com offset e blur. Ícones SVG de traço único.

STORY: "Isto é uma plataforma completa de RPG de mesa, grátis, feita no Brasil; vejo a ficha e o tabuleiro de verdade; crio conta com um código de convite."

FIRST VIEWPORT: Navbar fixa em pílula flutuante (logo; âncoras Funcionalidades, Tabuleiro, Para quem, Perguntas, que espelham as seções reais da página; Entrar / Criar conta em âmbar). Hero em duas colunas: à esquerda H1 em 3 linhas ("Sua mesa de RPG, inteira, em um lugar só."), parágrafo de 2 linhas, CTA âmbar "Criar conta grátis" + "Entrar" (rótulo honesto do login; o convite aparece na nota abaixo dos botões); chips com os 4 pilares. À direita, plate de arte de hero com um mockup de ficha sobreposto (dados sintéticos rotulados). Fundo do hero: tile de dados sobre grafite com véu radial âmbar atrás do plate.

FORM: Caminho canônico (concorrente-padrão, pedido pelo usuário: RPGpédia). Candidatos próprios não disputaram: o brief fixou a direção. Seed key a8b56110 (kind canon).

SIGNATURE INTERACTION: abas em pílula "Fichas / Campanhas / Biblioteca / Tabuleiro" na seção de funcionalidades trocam o plate de demonstração com crossfade e deslocamento de 12px; o tile de dados no hero desloca levemente com o scroll (parallax de uma camada, desligado com prefers-reduced-motion).

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance.

## Decisions after review

2026-10-12: revisão de acabamento pediu fluxo sem cards (nós sobre um trilho), papéis como heading nos cards de público, contraste do texto apagado (#8a867d), crossfade real nas abas e rótulos de nav/CTA registrados aqui.

## Unresolved

Screenshots reais (usuário fornece). Telas internas seguem depois, herdando os tokens.
