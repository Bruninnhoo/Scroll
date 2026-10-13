---
version: 1
slug: "src-pages-dashboard-tsx"
primary_target: "src/pages/Dashboard.tsx"
related_targets: ["src/styles/17-dashboard.css", "src/recent.ts"]
---

# Início da conta (src/pages/Dashboard.tsx)

## Scope and mode

Operate. Primeira tela após o login. O usuário quer voltar ao que estava fazendo (uma campanha ou uma ficha) em um clique, ou começar algo novo. Herda o mundo visual de DESIGN.md com a paleta de 2026-10-13 (primária roxa, acento amarelo).

## Audience, job, proof

Mestre e jogador, com o mesmo peso. Conteúdo só do que o backend devolve: lista de campanhas (`GET /campaigns`) e fichas (`GET /character-templates`). "Acessado recentemente" vem de um registro local no navegador (`src/recent.ts`, gravado ao abrir detalhe de campanha ou ficha); sem registro, a ordem cai para `updatedAt` e o rótulo diz "editada" em vez de "acessada". Nada de contadores inventados.

## Direction contract

THESIS: Uma tela de retomada, não um menu de módulos. Recusa o arranjo "boas-vindas + três cards de ícone + lateral de perfil" que a versão anterior tinha.

OWN-WORLD: Chão grafite arroxeado, superfícies `bg-surface` com hairline lavanda, pílulas para chips e botões. Roxo (`primary`) marca identidade: nome do usuário na saudação, retratos e ícones do trilho. Amarelo (`accent`) só na ação primária ("Nova campanha", "Abrir campanha") e no hover de links. Capas de campanha com véu `bg-void` subindo da base; sem capa, gradiente roxo com iniciais.

STORY: "Boa tarde, eu. Minha última campanha está aqui, abro em um clique; abaixo, as outras mesas e minhas fichas; à direita, biblioteca, entrar com código e meu perfil."

FIRST VIEWPORT: Data e saudação por hora do dia (H1 display 800, nome em roxo-claro), resumo em uma frase com os números reais, "Nova campanha" (amarelo) e "Nova ficha" à direita. Abaixo, grade 1fr / 19rem: à esquerda o card "Continuar de onde parou" (capa à esquerda, chips de status e papel, nome, descrição em 2 linhas, membros e tempo, botão amarelo); depois "Campanhas recentes" em 3 colunas e "Fichas recentes" em 2 colunas de linhas com retrato. Trilho à direita, sticky: Biblioteca, Entrar em uma campanha, perfil.

FORM: Extensão direta de superfície dentro de mundo estabelecido (pedido preciso do usuário; sem sorteio de conceitos). Code-led.

SIGNATURE INTERACTION: os itens recentes entram com `fadeInUp` escalonado em 60ms; a seta dos links desliza 2px e fica amarela no hover. Desligado em `prefers-reduced-motion`.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance.

## Unresolved

Captura de tela logada depende de sessão no navegador do usuário. DESIGN.md ainda descreve a paleta âmbar anterior (drift pré-existente, não corrigido aqui).
