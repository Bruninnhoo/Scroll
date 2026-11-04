# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Mestres e jogadores de RPG de mesa no Brasil, com o mesmo peso. O Mestre cria a campanha, escolhe o sistema, convida por código e conduz sessões (presenciais ou remotas). O jogador entra pelo código, traz uma ficha, acompanha inventário e diário e joga no tabuleiro. Público secundário: a banca do TCC, que avalia o produto pela sua apresentação.

## Product Purpose

Centralizar o que uma mesa de RPG espalha por fichas de papel, PDFs, planilhas e chats: campanha, fichas, acervo de criaturas/itens/magias/mapas e um tabuleiro compartilhado em tempo real. Sucesso: um grupo monta a campanha, convida os jogadores e joga uma sessão completa dentro do Scrollforge.

## Positioning

Acervo e mesa no mesmo lugar: bibliotecas públicas (criaturas, itens, magias, mapas, com adaptações por sistema) são importadas direto para a campanha, e dali entram no inventário dos personagens e no tabuleiro. Fichas são dirigidas pelo sistema de RPG (atributos validados, não campos livres).

## Operating Context

Projeto de conclusão de curso (TCC). Monorepo pnpm: `apps/web` (React 18 + TS + Vite + React Query + React Router) e `apps/api` (Fastify + Prisma + PostgreSQL + Socket.IO). A landing é a única página pública junto com login e registro. Captura de tela: Chrome headless via CDP (ver memória do projeto). Idioma do produto: pt-BR.

## Capabilities and Constraints

Implementado e anunciável na landing:
- Campanhas com status, tags, capa, limite de jogadores e convite por código de 8 caracteres; sessões com resumo e histórico.
- Fichas por sistema de RPG (seed: D&D 5e e D&D 2024): formulário gerado das definições de atributo, validação cliente/servidor, retrato e token recortado, rolagem de dados para atributos.
- Bibliotecas e marketplace: criaturas, itens, magias e mapas com adaptações por sistema; visibilidade pública/privada/não listada; busca, filtros, curtidas e avaliações; importação para campanhas.
- Inventário e diário por personagem em campanha (itens iniciais automáticos, equipar, notas com autosave).
- Tabuleiro em tempo real: mapas com grid quadrado ou hexagonal, tokens sincronizados, cenas, chat e rolagens de dados da mesa.

Não anunciar (não implementado): linha do tempo, wiki de lore, notas secretas, dados 3D, névoa de guerra, chat de voz, inventário 3D, progressão visual, "Diário de Sessões", "Minha Mesa".

Acesso: gratuito; o registro exige código de convite `INV-XXXXXX` (válido 1 h) gerado por qualquer usuário autenticado. A landing deve dizer "gratuito, por convite".

Sem papéis globais (admin); controle de acesso é relacional (dono/membro da campanha, dono da ficha, criador da biblioteca).

## Brand Commitments

Nome: Scrollforge. Referência de layout pedida pelo usuário em 2026-10-12: RPGpédia (rpgpedia.com), plataforma brasileira de fichas e campanhas. Direção: moderna antes de mística; imagens e padrões gráficos de RPG entram só para caracterizar. Mundos visuais anteriores (oficina do ferreiro, Grimório Iluminado) foram descartados pelo usuário e não voltam. Em 2026-11-04 o usuário pediu a landing com disposição e estilos no exemplo do nextjs.org. O usuário rejeita ornamentos SVG autorais e padrões de fundo fixos com blend; prefere assets reais.

## Evidence on Hand

- Screenshots reais do app: ainda não existem; o usuário vai fornecer depois. Até lá, demonstrações são mockups codificados com dados sintéticos rotulados, em áreas marcadas para troca.
- Assets em `public/assets/images/` (d20.png, hero-magic-bg.png, molten-gold.png) são do mundo descartado.
- Sem depoimentos, números de usuários, clientes, preços ou prêmios. Não inventar.
- Documentação funcional em `../../docs/01..07` (pt-BR).

## Product Principles

1. Anunciar só o que o código faz hoje; a banca vai comparar landing e produto.
2. Acervo e mesa são um fluxo único: biblioteca → campanha → personagem → tabuleiro.
3. O sistema de RPG dirige a ficha; o produto não é um bloco de notas.
4. Mestre e jogador são iguais em importância; a landing fala com os dois.
5. Modernidade primeiro; a fantasia entra por imagem e padrão, não por tipografia ou ornamento.
