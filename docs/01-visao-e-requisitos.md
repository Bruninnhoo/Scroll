# 01 — Visão e Requisitos

## 1. Problema e objetivo

Mestrar RPG de mesa envolve gerenciar muita informação dispersa: fichas dos jogadores, monstros e itens de várias fontes, mapas, anotações de sessão, agenda do grupo. Jogos remotos somam a isso a necessidade de um tabuleiro compartilhado.

O Scrollforge centraliza esse fluxo em uma aplicação web: o Mestre cria uma campanha, escolhe o sistema de RPG, convida jogadores, monta um acervo de conteúdo (próprio ou importado de bibliotecas públicas) e conduz sessões em um tabuleiro virtual sincronizado em tempo real.

Pitch original da landing (`src/pages/Landing.jsx:99-104`): *"A plataforma definitiva para mestres e jogadores de RPG de mesa. Gerencie campanhas, personagens e aventuras épicas — tudo em um grimório digital."* Modelo de acesso: gratuito, sem limite de campanhas ou personagens (`Landing.jsx:242-299`).

## 2. Público e atores

| Ator | Descrição | Como se torna |
|---|---|---|
| **Visitante** | Não autenticado. Vê landing, login e registro. | — |
| **Usuário** | Autenticado. Cria fichas, bibliotecas e campanhas. | Registro com código de convite (`api/app/controllers/api/v1/users_controller.rb`) |
| **Mestre (GM)** | Usuário em relação a uma campanha que ele criou. | `POST /campaigns` |
| **Jogador** | Usuário em relação a uma campanha da qual é membro. | `POST /campaigns/join` com código de 8 caracteres |
| **Criador de biblioteca** | Usuário em relação a uma biblioteca que ele criou. | `POST /libraries` |

Não existe papel global (admin, moderador). Todo controle de acesso é relacional: dono/membro da campanha, dono da ficha, criador da biblioteca.

## 3. Escopo: implementado × prometido

A landing anuncia funcionalidades que não existem no código. Para a banca, o escopo real é:

| Funcionalidade | Anunciado (`Landing.jsx:6-34`) | Estado no código |
|---|---|---|
| Gestão de campanhas, membros, sessões | Sim | **Implementado** |
| Fichas com atributos dirigidos pelo sistema de RPG | Sim ("Automação de Atributos") | **Implementado** (sem fórmulas/derivados — valores brutos) |
| Bibliotecas de criaturas/itens/magias/mapas, marketplace com curtidas e avaliações | Não anunciado | **Implementado** |
| Importação de bibliotecas para campanhas, itens iniciais, inventário, diário | Não anunciado | **Implementado** |
| Tabuleiro virtual: mapa, grid, tokens, cenas, chat, dados, sincronização em tempo real | Sim | **Implementado** |
| Linha do tempo, wiki de lore, notas secretas do Mestre | Sim | Não implementado |
| Dados 3D, névoa de guerra, chat de voz | Sim | Não implementado (`fog_of_war`, `initiative`, `markers` existem no estado do tabuleiro sem UI — `src/pages/Board.jsx:14-22`) |
| Inventário 3D, progressão visual | Sim | Não implementado |
| "Diário de Sessões", "Minha Mesa" | Marcados "em breve" no dashboard (`src/pages/Dashboard.jsx:51-54`) | Não implementado |
| Grimório do jogador (magias do personagem) | Aba existe com placeholder (`src/pages/CampaignDetail.jsx`) | Não implementado |

## 4. Requisitos funcionais

Numeração por módulo. "Fonte" aponta onde a regra está implementada hoje.

### RF-A — Autenticação e conta

| ID | Requisito | Fonte |
|---|---|---|
| RF-A01 | Registrar usuário com `username` (3–30, único), `email` (único, formato válido), `password` (mín. 8) e **código de convite obrigatório** | `api/app/models/user.rb:21-33`, `users_controller.rb#create` |
| RF-A02 | Código de convite de registro: formato `INV-XXXXXX`, expira em 1 hora, usos ilimitados dentro do prazo, gerado por qualquer usuário autenticado | `api/app/models/invite_code.rb:31-41`, `src/components/InviteCodeModal.jsx:121-130` |
| RF-A03 | Login por email/senha, retornando JWT (HS256, 2h) e dados do usuário | `api/app/services/json_web_token.rb`, `auth_controller.rb` |
| RF-A04 | Sessão do cliente persiste o token em `localStorage`; 401 em qualquer rota (exceto login) desloga e redireciona para `/login` | `src/api/client.js:18-28`, `src/contexts/AuthContext.jsx:25-32` |
| RF-A05 | Editar perfil: username, email, avatar, senha. Alterar email ou senha exige `current_password` | `users_controller.rb#update`, `src/pages/Profile.jsx:80-92` |
| RF-A06 | Excluir a própria conta, com cascata: campanhas próprias (sessões, cenas, tabuleiros, personagens), saída das campanhas de terceiros, fichas, bibliotecas e conteúdo, curtidas, avaliações, códigos de convite | `api/app/services/user_deletion_service.rb` |
| RF-A07 | Rotas autenticadas no frontend redirecionam visitante para `/login` | `src/components/ProtectedRoute.jsx` |

### RF-S — Sistemas de RPG

| ID | Requisito | Fonte |
|---|---|---|
| RF-S01 | Listar sistemas disponíveis com suas definições de atributo e esquemas de criatura/item/magia (leitura pública) | `rpg_systems_controller.rb`, `config/routes.rb:18` |
| RF-S02 | Definição de atributo possui: `key, label, group (basic/ability_scores/combat), input_type (string/integer), required, default_value, min, max, options[], behavior (static/select/combobox), rollable` | `api/app/models/attribute_definition.rb:4-20` |
| RF-S03 | Sistemas são cadastrados por seed (D&D 5e e D&D 2024), sem UI de administração | `api/lib/tasks/seed_system.rake`, `spell_schema.rake` |

### RF-F — Fichas (CharacterTemplate)

| ID | Requisito | Fonte |
|---|---|---|
| RF-F01 | Criar/editar/excluir/listar fichas próprias, escolhendo um sistema de RPG | `character_templates_controller.rb` |
| RF-F02 | O formulário é gerado a partir de `attribute_definitions` do sistema: agrupado em Informações Básicas / Atributos / Combate; `select` vira lista, `combobox` vira texto com sugestões, `integer` vira numérico com min/max, `rollable` exibe botão de dados | `src/pages/CharacterForm.jsx:10-94` |
| RF-F03 | Validação: nome e sistema obrigatórios; cada atributo `required` preenchido; inteiros dentro de min/max (cliente e servidor) | `CharacterForm.jsx:192-225`, `api/app/models/character_template.rb:24-46` |
| RF-F04 | Trocar o sistema limpa todos os valores de atributo | `CharacterForm.jsx:169-174` |
| RF-F05 | Ficha tem retrato e token (imagem recortada circular 140×140 px, cor de borda) | `src/components/TokenEditor.jsx`, `character_templates_controller.rb` |
| RF-F06 | Rolagem de dados para atributos: d4–d100, 1–6 dados, opção de descartar o menor, presets (4d6 sem menor, 3d6, 1d20) | `src/components/DiceRoller.jsx` |

### RF-C — Campanhas

| ID | Requisito | Fonte |
|---|---|---|
| RF-C01 | Criar campanha com nome, sistema, descrição, tags, capa, `max_players` (opcional, ≥1). Código de convite de 8 caracteres alfanuméricos gerado automaticamente | `api/app/models/campaign.rb:51-59`, `src/pages/CampaignForm.jsx` |
| RF-C02 | Status: `active`, `on_hiatus`, `finished`, `archived`. Só o dono altera (apenas em edição) | `campaign.rb:27`, `CampaignForm.jsx:325-341` |
| RF-C03 | Listar campanhas onde o usuário é dono ou membro; arquivadas ficam em aba separada e só vêm com `include_archived=true` | `campaigns_controller.rb#index`, `src/pages/Campaigns.jsx:216-228` |
| RF-C04 | Entrar em campanha por código de convite. Rejeitar se já é membro, se arquivada ou se lotada (`member_count ≥ max_players`) | `campaigns_controller.rb#join` |
| RF-C05 | Jogador pode sair; o dono não pode sair | `campaigns_controller.rb#leave` |
| RF-C06 | Dono pode editar e excluir; ao excluir, opcionalmente excluir também a biblioteca privada vinculada | `campaigns_controller.rb#destroy`, `Campaigns.jsx:119-134` |
| RF-C07 | Reativar campanha arquivada (`status → active`) | `Campaigns.jsx:173` |
| RF-C08 | Página da campanha mostra: status, papel do usuário, sistema, tags, Mestre, membros (facepile com vagas), código de convite (mascarado, copiável), descrição | `src/pages/CampaignDetail.jsx:795-852, 940-944, 1085-1120` |
| RF-C09 | Abas do Mestre: Geral, Bestiário, Arsenal, Grimório, Cartografia, Biblioteca. Abas do jogador: Geral, Minha Ficha, Inventário, Meu Grimório, Diário | `CampaignDetail.jsx:1174-1265` |

### RF-P — Personagens de campanha

| ID | Requisito | Fonte |
|---|---|---|
| RF-P01 | Jogador (ou Mestre) adiciona **uma** de suas fichas à campanha; a ficha deve pertencer ao usuário e o usuário deve ser participante | `api/app/models/campaign_character.rb:18-23, 61-85` |
| RF-P02 | Ao entrar, o personagem recebe automaticamente os itens iniciais (`starter`) da campanha em seu inventário | `campaign_character.rb:34-53` |
| RF-P03 | Ao entrar, um token do personagem é adicionado ao tabuleiro de todas as sessões agendadas/ativas | `campaign_characters_controller.rb:110-135` |
| RF-P04 | Dono do personagem ou Mestre editam `current_hp` (0..max) e notas; Mestre pode trocar a ficha vinculada | `campaign_characters_controller.rb` |
| RF-P05 | `max_hp` e nome de exibição vêm de `attribute_values.max_hit_points` e `attribute_values.name` da ficha | `campaign_characters_controller.rb:137-175` |
| RF-P06 | Exibir barra de HP com cor por faixa (>50% verde, >25% âmbar, senão vermelho) | `CampaignDetail.jsx:20-38` |

### RF-I — Inventário e diário

| ID | Requisito | Fonte |
|---|---|---|
| RF-I01 | Inventário por personagem: adicionar item importado (com quantidade), alterar quantidade (≥1), equipar/desequipar, notas, remover | `inventory_controller.rb`, `src/components/campaign/InventoryPanel.jsx` |
| RF-I02 | Jogador só pode adicionar itens marcados como `starter`; Mestre pode adicionar qualquer item importado | `inventory_controller.rb#create`, `InventoryPanel.jsx:261-262` |
| RF-I03 | Adicionar item já existente soma a quantidade | `inventory_controller.rb#create` |
| RF-I04 | Diário por personagem: notas com título (≤200), conteúdo, fixar. Autosave 800 ms após digitar. Fixadas primeiro, depois por atualização | `journal_controller.rb`, `src/components/campaign/JournalPanel.jsx:24-29, 87-101` |
| RF-I05 | Mestre lê o diário do jogador, mas não edita | `journal_controller.rb` |

### RF-B — Bibliotecas e marketplace

| ID | Requisito | Fonte |
|---|---|---|
| RF-B01 | Criar biblioteca com nome, descrição, sistema (ou genérica), visibilidade (`public`/`private`/`unlisted`), tags, banner (1200×375) e ícone (256×256) | `libraries_controller.rb`, `src/pages/LibraryForm.jsx` |
| RF-B02 | Conteúdo de biblioteca: **criaturas** (lore, descrição visual, personalidade, arte, token, tamanho 1–4, adaptações por sistema com stats/ações/habilidades/defesas/loot), **itens** (categoria, item inicial, adaptações), **magias** (adaptações via `spell_schema`), **mapas** (imagem ≤50 MB, grid none/square/hex com tamanho de célula) | `src/pages/Library*Form.jsx`, `api/app/models/library_*.rb` |
| RF-B03 | Campos de stats de adaptação são gerados a partir de `creature_schema`/`item_schema`/`spell_schema` do sistema; sem schema, editor livre chave/valor | `LibraryCreatureForm.jsx:125-162`, `LibraryItemForm.jsx:78-152`, `LibrarySpellForm.jsx:80-195` |
| RF-B04 | Validação de adaptação no servidor: campos `required` do schema presentes e no tipo/faixa | `library_creature.rb:42-84` |
| RF-B05 | Listar bibliotecas: busca textual, filtro por sistema e tags, ordenação (recentes/curtidas/importações), paginação 20/página, abas Descobrir / Curtidas / Minhas | `libraries_controller.rb#index`, `src/pages/Library.jsx` |
| RF-B06 | Visibilidade: `public` aparece na listagem; `unlisted` e `private` só para o criador na listagem | `libraries_controller.rb#index`, `library/base_controller.rb#set_library` |
| RF-B07 | Curtir/descurtir biblioteca (uma por usuário); avaliar 1–5 estrelas com comentário (uma por usuário, editável/excluível). Estatísticas agregadas (`likes_count`, `reviews_avg`, `reviews_count`, `imports_count`) | `marketplace_like.rb`, `marketplace_review.rb`, `marketplace_stats_updater.rb` |
| RF-B08 | Só o criador edita/exclui a biblioteca e seu conteúdo | `library/base_controller.rb#authorize_library_owner!` |
| RF-B09 | Visualizar criatura/item/magia em modal de ficha; mapa em visualizador com pan/zoom e grid (hex desenhado em canvas) | `src/components/CreatureSheet.jsx`, `ItemSheet.jsx`, `SpellSheet.jsx`, `LibraryDetail.jsx:344-489` |

### RF-M — Importação para campanhas

| ID | Requisito | Fonte |
|---|---|---|
| RF-M01 | Mestre importa uma biblioteca inteira (`full`) ou itens selecionados (`partial`) para a campanha | `campaign_library_imports_controller.rb`, `src/components/library/ImportLibraryModal.jsx` |
| RF-M02 | Importação cria/atualiza uma **biblioteca privada** com o nome da campanha contendo cópias dos itens (`source_content_id` aponta para o original) | `api/app/services/library_import_service.rb:156-194` |
| RF-M03 | Deduplicação: item já importado (ou cópia de um já importado) é ignorado; entradas legadas sem `library_id` são substituídas | `library_import_service.rb:57-112` |
| RF-M04 | Importar item único com nome customizado e overrides JSON (qualquer participante; conteúdo precisa ser público) | `campaign_imports_controller.rb#create`, `src/components/library/ImportModal.jsx` |
| RF-M05 | Remover importação individual ou todas de uma biblioteca; remove também as cópias da biblioteca privada | `campaign_imports_controller.rb#destroy`, `#destroy_by_library` |
| RF-M06 | Mestre marca item importado como inicial (`starter`) com quantidade | `campaign_imports_controller.rb#update`, `CampaignDetail.jsx:607-670` |
| RF-M07 | Página da campanha lista importações por tipo (Bestiário/Arsenal/Grimório/Cartografia) e bibliotecas importadas (Completo/Parcial), com busca de bibliotecas curtidas ou por texto | `CampaignDetail.jsx:325-344, 431-776` |
| RF-M08 | Importar incrementa `imports_count` do conteúdo e da biblioteca de origem | `library_import_service.rb#increment_stats` |

### RF-Se — Sessões

| ID | Requisito | Fonte |
|---|---|---|
| RF-Se01 | Mestre cria sessões (título, resumo, data agendada, todos opcionais); número sequencial automático por campanha | `api/app/models/session.rb:28-31`, `CampaignDetail.jsx:224-308` |
| RF-Se02 | Ciclo: `scheduled → active → ended`. Só uma sessão ativa por campanha. Iniciar registra `started_at` e garante tokens de todos os personagens no tabuleiro; encerrar registra `ended_at` | `sessions_controller.rb#start`, `#end_session` |
| RF-Se03 | Participante entra na sessão ativa (`attendees`); ao entrar, seu token é garantido no tabuleiro | `sessions_controller.rb#join_session` |
| RF-Se04 | Campanha `on_hiatus` não permite criar sessão; `finished`/`archived` bloqueiam toda escrita | `sessions_controller.rb`, `src/__tests__/pages/CampaignDetail.readonly.test.jsx` |
| RF-Se05 | Sessão ativa exibe link "Tabuleiro" para todos; agendada exibe "Preparar" para o Mestre | `CampaignDetail.jsx:1536-1561` |

### RF-T — Tabuleiro virtual

| ID | Requisito | Fonte |
|---|---|---|
| RF-T01 | Canvas com pan (arrastar) e zoom (roda, 0,15×–5×) sobre a imagem do mapa, com grid CSS configurável | `src/pages/Board.jsx:318-341, 905-982` |
| RF-T02 | Tokens posicionados em células; Mestre move qualquer token, jogador só o próprio (`is_mine`) | `Board.jsx:932` |
| RF-T03 | Movimento sincronizado em tempo real via Socket.IO (throttle 40 ms) | `Board.jsx:377, 405` |
| RF-T04 | Cenas por sessão: criar, renomear, excluir (não a ativa), ativar. Ativar salva tokens da cena anterior e transfere tokens de jogadores para o ponto de spawn da nova | `Board.jsx:521-559`, `api/app/services/scene_activation_service.rb` |
| RF-T05 | Mestre escolhe mapa entre os importados, define tipo de grid (square/hex) e tamanho de célula (20–200 px) | `Board.jsx:587-604, 1109-1110` |
| RF-T06 | Mestre adiciona tokens de criaturas importadas e de fichas dos jogadores; remove por menu de contexto | `Board.jsx:469-487, 620-643` |
| RF-T07 | Chat da sessão com mensagens e rolagens (d4–d100), transmitido a todos na sala; não persistido | `Board.jsx:434-450, 1224-1243`, `board/index.js:140-158` |
| RF-T08 | Persistência do estado (Mestre): autosave 1,5 s após alteração quando a sessão está ativa; botão manual em pré-sessão. Versão incremental | `Board.jsx:212-241, 655-674` |
| RF-T09 | Ao conectar, cliente recebe `state:init`; se a versão local for maior, o Mestre reenvia o estado | `Board.jsx:254-271` |
| RF-T10 | Mestre pode iniciar a sessão de dentro do tabuleiro; tokens de teste são descartados | `Board.jsx:676-702` |
| RF-T11 | Lista de participantes da sessão com marcação de Mestre | `Board.jsx:834-903` |

### RF-U — Uploads

| ID | Requisito | Fonte |
|---|---|---|
| RF-U01 | Upload direto do navegador para o Cloudflare R2 via URL presigned (PUT, 15 min); servidor nunca recebe o binário | `uploads_controller.rb`, `api/app/services/r2_service.rb`, `src/api/uploads.js` |
| RF-U02 | Tipos aceitos: JPEG, PNG, WEBP, GIF. Subpastas: avatars, campaigns, libraries, tokens, monsters, items, spells, maps, images, thumbnails | `uploads_controller.rb:VALID_SUBFOLDERS` |
| RF-U03 | Entidades armazenam apenas a chave (`*_key`); URLs de leitura são presigned (8 h) e geradas na resposta | `r2_service.rb#presign_get` |
| RF-U04 | Substituir imagem reutiliza a chave (`existing_key`); trocar chave apaga o objeto antigo; excluir entidade apaga seus objetos salvo se houver cópias | `api/app/models/concerns/r2_cleanup.rb` |

## 5. Regras de negócio consolidadas

| ID | Regra | Onde é aplicada |
|---|---|---|
| RN-01 | Toda ação de escrita em campanha exige ser participante (dono ou membro); ações estruturais (editar campanha, sessões, cenas, tabuleiro, importar biblioteca, marcar starter) exigem ser o dono | Controllers de campanha; UI usa `campaign.is_owner` |
| RN-02 | Campanha `finished` ou `archived` é somente leitura: personagens, sessões, importações e tabuleiro não aceitam escrita; UI oculta botões e mostra aviso | `campaign_characters_controller.rb`, `sessions_controller.rb`, `campaign_imports_controller.rb`; `CampaignDetail.jsx:1048-1052, 1165-1171` |
| RN-03 | Campanha `on_hiatus` não permite criar sessões (demais ações liberadas) | `sessions_controller.rb#create` |
| RN-04 | Campanha `archived` não aceita novos membros e não aparece na listagem padrão | `campaigns_controller.rb#join`, `#index` |
| RN-05 | Um personagem por usuário por campanha; a ficha deve ser do próprio usuário | `campaign_character.rb` (índice único `campaign_id+owner_id`) |
| RN-06 | Só uma sessão `active` por campanha; só sessão `scheduled` pode ser iniciada; só `active` pode ser encerrada ou receber participantes | `sessions_controller.rb` |
| RN-07 | Só uma cena ativa por sessão; a cena ativa não pode ser excluída | `scenes_controller.rb#destroy`, `scene_activation_service.rb` |
| RN-08 | Jogador só adiciona ao inventário itens `starter`; Mestre adiciona qualquer item importado | `inventory_controller.rb#create` |
| RN-09 | Diário: dono lê e escreve; Mestre só lê | `journal_controller.rb` |
| RN-10 | Alterar email ou senha exige senha atual | `users_controller.rb#update` |
| RN-11 | Registro exige código de convite válido e não expirado (1 h) | `users_controller.rb#create` |
| RN-12 | Uma curtida e uma avaliação por usuário por conteúdo | Índices únicos em `marketplace_like.rb`, `marketplace_review.rb` |
| RN-13 | Biblioteca `private`/`unlisted` de terceiros não é acessível pelas rotas de conteúdo (404) | `library/base_controller.rb#set_library` |
| RN-14 | Importar item único exige que o conteúdo seja `public` | `campaign_imports_controller.rb#create` |
| RN-15 | Importação não duplica conteúdo já presente (por `content_id` ou por `source_content_id` da cópia) | `library_import_service.rb` |
| RN-16 | Ao excluir conteúdo de biblioteca, arquivos R2 só são apagados se não existirem cópias (`source_content_id`) apontando para ele | `r2_cleanup.rb:35-57` |
| RN-17 | Limites de requisição por IP: login 10/min, registro 5/h, join 20/min, escritas 300/min | `api/config/initializers/rack_attack.rb` |

## 6. Requisitos não funcionais

| ID | Requisito | Situação atual |
|---|---|---|
| RNF-01 | Interface em português do Brasil | Strings literais no código, sem camada de i18n |
| RNF-02 | Identidade visual "dark fantasy": paleta dourado/carmesim sobre fundo escuro, fontes Cinzel/Lora, runas Elder Futhark como ícones | `src/index.css:10-54` |
| RNF-03 | Responsivo (desktop e mobile) | Media queries em `index.css`; Navbar com drawer mobile |
| RNF-04 | Sincronização do tabuleiro em tempo real entre participantes | Socket.IO; throttle de 40 ms no cliente |
| RNF-05 | Uploads não passam pelo servidor de aplicação | Presigned URLs R2 |
| RNF-06 | Frontend servido como SPA estática em CDN | Cloudflare Workers/Assets (`wrangler.jsonc`) |
| RNF-07 | Autenticação stateless (JWT) com expiração | HS256, 2 h, sem refresh token |
| RNF-08 | Proteção contra abuso | rack-attack, headers de segurança, CORS restrito |
| RNF-09 | Reprodutibilidade do ambiente de desenvolvimento | Parcial: Dockerfile da API existe; sem `docker-compose`, sem `.env.example` |
| RNF-10 | Testabilidade | Baixa: 3 testes no front, 4 specs no back (não executadas em CI) — ver doc 05 |

## 7. Casos de uso principais

| UC | Ator | Pré-condição | Fluxo principal | Pós-condição |
|---|---|---|---|---|
| UC-01 Registrar-se | Visitante | Possui código de convite | Informa username/email → informa código e senha → sistema valida código e cria conta | Usuário autenticado no dashboard; `uses_count` do código incrementado |
| UC-02 Criar ficha | Usuário | Existe ≥1 sistema | Escolhe sistema → preenche atributos gerados → (opcional) rola dados, define retrato/token → salva | Ficha listada em `/characters` |
| UC-03 Criar campanha | Usuário | — | Preenche nome, sistema, descrição, tags, capa, vagas → salva | Campanha `active` com código de convite; usuário é Mestre |
| UC-04 Entrar em campanha | Usuário | Tem código de 8 caracteres; campanha não arquivada nem lotada | Informa código → sistema adiciona como membro | Campanha aparece na lista como Jogador |
| UC-05 Adicionar personagem à campanha | Jogador | Tem ≥1 ficha; ainda não tem personagem nessa campanha | Escolhe ficha → sistema cria personagem, concede itens iniciais, adiciona token às sessões | Personagem visível na aba Geral; inventário com starters |
| UC-06 Publicar biblioteca | Usuário | — | Cria biblioteca → adiciona criaturas/itens/magias/mapas com adaptações por sistema → define visibilidade | Biblioteca listada no marketplace (se pública) |
| UC-07 Importar biblioteca | Mestre | Campanha não é somente leitura | Escolhe biblioteca → modo completo ou seleciona itens → confirma | Entradas em `imported_content`; biblioteca privada com cópias; contadores atualizados |
| UC-08 Conduzir sessão | Mestre | Sessão `scheduled`; campanha `active` | Prepara cenas/mapa/tokens → inicia sessão → jogadores entram no tabuleiro → move tokens, chat, dados → encerra | Sessão `ended` com `duration_min`; estado do tabuleiro persistido |
| UC-09 Jogar sessão | Jogador | Sessão `active`; possui personagem | Abre tabuleiro → sistema registra presença → move o próprio token, usa chat/dados | Presença em `attendees` |
| UC-10 Gerenciar inventário | Jogador | Possui personagem; existem itens starter | Adiciona item starter → ajusta quantidade, equipa, anota | Inventário persistido no personagem |

```mermaid
flowchart LR
  V[Visitante] --> UC1[UC-01 Registrar-se]
  U[Usuário] --> UC2[UC-02 Criar ficha]
  U --> UC3[UC-03 Criar campanha]
  U --> UC4[UC-04 Entrar em campanha]
  U --> UC6[UC-06 Publicar biblioteca]
  GM[Mestre] --> UC7[UC-07 Importar biblioteca]
  GM --> UC8[UC-08 Conduzir sessão]
  J[Jogador] --> UC5[UC-05 Adicionar personagem]
  J --> UC9[UC-09 Jogar sessão]
  J --> UC10[UC-10 Gerenciar inventário]
  UC3 -.gera.-> GM
  UC4 -.gera.-> J
```
