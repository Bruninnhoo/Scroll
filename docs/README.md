# Scrollforge — Documentação

Documentação técnica do Scrollforge, plataforma web para mestrar RPG de mesa. Serve a dois propósitos:

1. **Texto-base do TCC** — requisitos, modelo de dados, arquitetura e justificativas de decisão.
2. **Especificação da reescrita** — o sistema atual (React JSX + Rails/MongoDB + Node socket) será reescrito em TypeScript com PostgreSQL. Estes documentos descrevem o comportamento atual com precisão suficiente para reproduzi-lo sem consultar o código antigo.

Toda afirmação sobre o sistema atual tem referência `arquivo:linha`. Caminhos relativos a `src/` são do frontend (este repositório); `api/` refere-se ao repositório [api-scrollforge](https://github.com/ScrolllForge/api-scrollforge) e `board/` ao [board-api](https://github.com/ScrolllForge/board-api).

## Documentos

| # | Arquivo | Conteúdo | Para quem |
|---|---|---|---|
| 01 | [Visão e requisitos](01-visao-e-requisitos.md) | Problema, público, atores, requisitos funcionais e não funcionais, regras de negócio, casos de uso | Banca, texto do TCC |
| 02 | [Modelo de dados](02-modelo-de-dados.md) | Entidades, campos, relações, enums, diagrama ER | Banca, reescrita |
| 03 | [API REST e tempo real](03-api-rest-e-realtime.md) | Todos os endpoints, payloads, respostas, autorização, eventos Socket.IO, fluxos em sequência | Reescrita |
| 04 | [Arquitetura atual — frontend](04-arquitetura-atual-frontend.md) | Stack, rotas, páginas, componentes, estilo, testes | Reescrita |
| 05 | [Débitos técnicos e bugs](05-debitos-tecnicos-e-bugs.md) | Inventário do que justifica a reescrita, front e back | Banca, reescrita |
| 06 | [Arquitetura alvo e migração](06-arquitetura-alvo-e-migracao.md) | Stack TypeScript + PostgreSQL proposta, contrato v2, schema Prisma, plano em fases | Banca, reescrita |
| 07 | [Arquitetura atual — backend](07-arquitetura-atual-backend.md) | API Rails/Mongoid e servidor de tabuleiro Node: models, controllers, serviços, seeds, infra | Reescrita |

Ordem sugerida de leitura para a banca: 01 → 02 → 06 (com 05 como apoio). Para quem vai reescrever: 02 → 03 → 07 → 04 → 06.

## Glossário

| Termo | Significado no sistema |
|---|---|
| **Mestre (GM)** | Usuário dono de uma campanha (`Campaign.owner_id`). Único que edita a campanha, sessões, cenas, tabuleiro e importações em massa. |
| **Jogador** | Usuário membro de uma campanha (`Campaign.member_ids`), entrou via código de convite. |
| **Campanha** | Unidade de organização de um jogo: sistema de RPG, membros, sessões, conteúdo importado. |
| **Sessão** | Um encontro de jogo dentro da campanha. Ciclo `scheduled → active → ended`. Possui cenas e um estado de tabuleiro. |
| **Ficha (CharacterTemplate)** | Personagem criado pelo usuário, independente de campanha. Atributos definidos pelo sistema de RPG escolhido. |
| **Personagem de campanha (CampaignCharacter)** | Instância de uma ficha dentro de uma campanha: HP atual, notas, inventário, diário. Um por jogador por campanha. |
| **Sistema de RPG (RpgSystem)** | Define os atributos das fichas (`attribute_definitions`) e os esquemas de criaturas, itens e magias. Ex.: D&D 5e. |
| **Biblioteca** | Coleção publicável de criaturas, itens, magias e mapas. Tem visibilidade, curtidas, avaliações. |
| **Importação** | Cópia de conteúdo de uma biblioteca para dentro de uma campanha (`Campaign.imported_content`). Modos `full`, `partial`, `direct`. |
| **Biblioteca privada da campanha** | Biblioteca criada automaticamente ao importar, com cópias dos itens importados, para o Mestre editar sem afetar a origem. |
| **Item inicial (starter)** | Item importado marcado pelo Mestre como disponível para jogadores adicionarem ao próprio inventário. |
| **Cena** | Mapa + tokens dentro de uma sessão. Só uma cena ativa por sessão. |
| **Tabuleiro (Board)** | Tela de jogo em tempo real: mapa, grid, tokens, chat, dados. Estado persistido em `BoardState` e sincronizado via Socket.IO. |
| **Token** | Peça no tabuleiro representando um personagem (`player`) ou criatura (`creature`). |
| **Chave R2 (`*_key`)** | Caminho de um arquivo no Cloudflare R2. URLs (`*_url`) são presigned e derivadas da chave a cada leitura. |
