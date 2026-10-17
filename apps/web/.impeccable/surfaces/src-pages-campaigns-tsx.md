---
version: 1
slug: "src-pages-campaigns-tsx"
primary_target: "src/pages/Campaigns.tsx"
related_targets: ["src/pages/CampaignDetail.tsx", "src/pages/CampaignForm.tsx", "src/components/campaign/CampaignCard.tsx", "src/components/campaign/CampaignHero.tsx", "src/styles/24-campaigns.css", "src/styles/25-campaign-characters.css", "src/styles/26-sessions.css"]
---

# Campanhas: lista, detalhe e formulário

## Scope and mode

Operate. Três telas do mesmo fluxo: a lista (`/campaigns`), o hub da campanha (`/campaigns/:id`) e o formulário (`/campaigns/new`, `/campaigns/:id/edit`). Herdam o mundo de DESIGN.md (paleta roxo + amarelo de 2026-10-13). Retrabalho pedido pelo usuário em 2026-10-13; mais mudanças virão por pedidos pontuais.

## Audience, job, proof

Mestre: cria, edita, convida pelo código, gerencia sessões e conteúdo importado. Jogador: entra pelo código, vê a mesa, vincula a própria ficha. Dados só do backend: capa, sistema, tags, status, papel, contagem de membros, lotação, membros (no detalhe), código de convite (só Mestre).

## Direction contract

THESIS: A campanha é um painel de gestão para o Mestre e um lugar de jogo para o jogador. Recusa o "hero grande + abas" (versão de 2026-10-13 manhã) e o card "banner + badges soltos" anteriores.

OWN-WORLD: Mundo de DESIGN.md. Cabeçalho compacto (≈11rem) com capa ao fundo e véu `bg-void`; faixa "ao vivo" em `bg-surface` 18px que vira borda verde com ponto pulsante quando há sessão em andamento; menu lateral sticky de 15rem com item ativo em `bg-elevated` + barra amarela de 2px à esquerda e contagens em `primary-soft`; cards de visão geral 18px com número grande em Bricolage 800. Amarelo só na ação primária ("Abrir tabuleiro"), no código de convite e no item ativo; roxo em avatares, ícones e contagens. Lista: cards com capa 16/9, chip de status e menu ⋮ sobre a capa. Formulário: pré-visualização ao vivo do card.

STORY: Mestre: "a mesa está assim (quem entrou, próxima sessão); gerencio jogadores, sessões e acervo pelo menu sem perder o cabeçalho". Jogador: "abro e estou na minha ficha; a mesa está num painel ao lado; se a sessão começou, o botão do tabuleiro aparece na faixa".

FIRST VIEWPORT: Detalhe (Mestre): cabeçalho compacto com voltar, ações, chips, nome e código de convite inline em pílula de vidro; faixa "ao vivo"; abaixo, menu lateral (Visão geral, Jogadores, Sessões, Bestiário, Arsenal, Grimório, Mapas, Biblioteca) e a Visão geral com descrição e quatro cards (Jogadores com facepile, Sessões, Acervo por tipo, Bibliotecas). Jogador: mesmo cabeçalho e faixa; coluna principal com pílulas Ficha / Inventário / Diário; painel da mesa à direita (Mestre, jogadores, descrição). Lista e formulário conforme a versão anterior deste brief.

FORM: Shape em 2026-10-13 (tarde): usuário escolheu trocar a estrutura, job "gerenciar a mesa", menu lateral fixo, layout próprio do jogador e faixa "ao vivo" no topo. Code-led, sem sorteio de conceitos.

SIGNATURE INTERACTION: a faixa "ao vivo" muda de hairline para borda verde com pulso quando a sessão começa. Seção na URL (`/campaigns/:id/<secao>`), troca com fade de 0.25s. Copiar código mostra "Copiado!" por 2s.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance.

## Decisions after review

2026-10-13 (tarde): shape confirmado pelo usuário; "Meu grimório" saiu do menu do jogador até existir; jogador vê só nome e retrato dos outros jogadores, sem PV; descrição completa na Visão geral limitada a 62ch.

2026-10-13: copy mística destas telas ("Forjar Campanha", "Gravando Runas", "Consultando o salão") trocada por copy direta ("Nova campanha", "Salvando…"); exceção consciente à regra de manter a copy do produto, porque o pedido foi retrabalhar as telas. Salvar leva ao detalhe da campanha, não à lista.

## Unresolved

Captura de tela logada depende de sessão no navegador do usuário; revisão de acabamento pendente. Abas de conteúdo importado (`TypedImportsTab`, `ImportFromLibrary`), inventário e diário continuam no CSS legado com tokens novos.
