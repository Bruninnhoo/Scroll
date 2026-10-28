---
version: 1
slug: "src-pages-board-tsx"
primary_target: "src/pages/Board.tsx"
related_targets: ["src/components/board/BoardCanvas.tsx","src/components/board/BoardSidebar.tsx","src/components/board/DiceBar.tsx","src/components/board/Workbench.tsx","src/components/board/TokenContextMenu.tsx","src/styles/27-board.css","src/styles/28-board-chat.css","src/styles/29-board-dice-bar.css","src/styles/30-board-roll-overlay.css"]
---

# Tabuleiro (sessão em tempo real)

Escopo: `src/pages/Board.tsx` e `src/components/board/*` (topo, canvas, participantes, chat, dados, Bancada, menu de token, tooltip, loading/vazio). Modo: **Operate**. Rota sem Navbar, tela inteira.

Público e tarefa: Mestre conduzindo a sessão (prioridade confirmada em 2026-10-28), jogadores movendo o próprio token, lendo o chat e rolando dados. Decisões do usuário: o mapa ganha quase a tela toda; painéis abrem sob demanda; só o comportamento (pan/zoom/arraste, sync, cenas, chat, rolagens, permissões) é intocável; rótulos e copy podem mudar.

Restrições: estado vem de `useBoardSocket`; cada escrita já persiste no servidor (sem Salvar). Grid quadrado/hex/sem grade; tokens por célula. Nenhuma funcionalidade nova (iniciativa, névoa, voz) pode aparecer.

## Direction contract

THESIS: O mapa é a página; a interface é instrumentação que flutua sobre ele e só ocupa espaço quando é chamada. Recusa o arranjo padrão de VTT com duas colunas fixas comprimindo o mapa no meio.

OWN-WORLD: Grafite arroxeado do sistema; placas flutuantes em `bg-surface` a 86% com blur 14px, hairline `border-subtle`, cantos 12–18px, `shadow-lg`. Pílulas amarelas só para a ação primária e o item ativo do trilho; roxo só em avatares, iniciais e no ponto do Mestre. Figtree para toda a UI, Bricolage 800 tabular nos números de rolagem. Ícones de traço de `Icons.tsx`, nenhum glifo nem emoji.

STORY: Quem entra vê o mapa inteiro e entende que está "na mesa"; o Mestre acha cenas, mapas, criaturas e fichas num trilho à direita e troca de cena sem perder o mapa de vista; o jogador rola um dado na bandeja da base e vê o resultado explodir no centro e ir para o chat.

FIRST VIEWPORT: Mapa de borda a borda (ou o vazio com `hex-grid.svg` e convite "Escolha um mapa"). Topo esquerdo: pílula de vidro com voltar, nome da campanha › sessão. Topo direito: pilha de avatares dos participantes (Mestre com anel roxo), ponto de conexão, Iniciar sessão (única chama). Borda direita: trilho vertical de ícones 3rem (Chat, Cenas, Mapas, Grimório, Fichas; jogador vê só Chat) que abre uma gaveta de 20rem sobre o mapa, uma por vez. Base centro: bandeja de dados em pílula d4–d100. Canto inferior esquerdo: as últimas 3 mensagens como bolhas transitórias que somem em 8s. Resultado da própria rolagem explode no centro do mapa.

FORM: "HUD em camadas", índice 3 da lista ordenada (a líder sorteada), seed d9601aae, caminho code-led (sem geração de imagem).

Assinatura: a gaveta desliza da borda direita (`--t-base`), o ícone ativo do trilho vira amarelo; bolhas de chat sobem e esmaecem; o número da rolagem assenta com `die-pop`. Tudo instantâneo em `prefers-reduced-motion`.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
