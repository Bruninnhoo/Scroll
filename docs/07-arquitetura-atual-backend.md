# 07 — Arquitetura Atual: Backend

Dois repositórios:

- **api-scrollforge** (`api/`): Rails 8.1.3 `api_only`, Ruby 3.4.9, Mongoid 9 (MongoDB), `jwt`, `bcrypt`, `aws-sdk-s3` (R2), `rack-cors`, `rack-attack`, `dotenv-rails`, Puma + Thruster, Kamal. Mensagens de erro em pt-BR.
- **board-api** (`board/`): Node.js, `socket.io ^4.7`, `jsonwebtoken`, driver `mongodb ^6.7`, `dotenv`. 4 arquivos.

Os dois compartilham o banco (coleção `board_states`) e o segredo `JWT_SECRET`.

## 1. API Rails — visão geral

```
api/
  config/routes.rb              todas as rotas sob /api/v1
  app/controllers/api/v1/       um controller por recurso; library/ para conteúdo de biblioteca
  app/models/                   17 models Mongoid + concerns/
  app/services/                 json_web_token, r2_service, library_import_service,
                                scene_activation_service, user_deletion_service
  config/initializers/          cors, rack_attack, security_headers, r2, mongoid
  lib/tasks/                    seed_system.rake, spell_schema.rake
  spec/                         RSpec (models/campaign, requests/{authentication,campaigns,sessions})
  public/api-docs/              Swagger UI + swagger.yaml parcial
  Dockerfile, config/deploy.yml Kamal
```

Requisição típica: `authenticate_user!` (`application_controller.rb:4-15`) lê `Authorization: Bearer`, decodifica JWT, carrega `User` → `before_action`s de autorização por recurso (`set_campaign`, `require_campaign_participant!`, `require_campaign_owner!`, `require_campaign_not_readonly!`, `authorize_library_owner!`) → strong params → model (validações, callbacks) → serialização manual em hash (`serialize_*`), com `*_url` gerados por `R2Service.presign_get`.

Não há `rescue_from` global: 404/403/422 são renderizados explicitamente em cada ação. `sanitize_hash` (remove chaves iniciadas por `$`, recursivo) é aplicado a hashes livres (`attribute_values`, `state`, `stats`).

### 1.1 Rotas

Tabela completa com autorização e payloads está no doc 03. Rotas sem autenticação: `POST /auth/login`, `POST /users`, `GET /rpg_systems`, `GET /marketplace_reviews`.

### 1.2 Autenticação — `app/services/json_web_token.rb`

- `encode(payload, exp = 2.hours)` → HS256 com `exp` inteiro. Payload `{ user_id: "<hex>" }`.
- `decode` → hash; `JWT::ExpiredSignature` re-lançada (→ 401 "Token expirado."); outros `DecodeError` → nil (→ 401 "Acesso negado…").
- Segredo: `ENV["JWT_SECRET"]` → `credentials.jwt.secret_key` → `secret_key_base` → `"fallback_secret_key_para_dev_12345"` (só em development; lança em outros ambientes).
- Logout é só no cliente. Não há refresh nem revogação.

### 1.3 Matriz de autorização

| Recurso | Ler | Criar | Editar | Excluir | Ações especiais |
|---|---|---|---|---|---|
| users/me | self | anon (com invite) | self (+ `current_password` p/ email/senha) | self | — |
| invite_codes | self | auth | — | — | — |
| rpg_systems | anon | — | — | — | — |
| character_templates | **qualquer auth** (sem checagem) | auth | dono | dono | — |
| campaigns | participante | auth | GM | GM | join: auth; leave: membro |
| campaign_characters | participante | participante (não RO) | dono do char ou GM (não RO) | idem | — |
| inventory | dono do char ou GM | idem (jogador só starter) | idem | idem | — |
| journal | dono do char ou GM | **só dono** | só dono | só dono | — |
| sessions | participante | GM (não RO, não hiato) | GM (não RO) | GM (não RO) | start/end: GM; join/leave: participante |
| board_state | participante | — | GM | — | — |
| scenes | **qualquer auth** (sem checagem de participante) | GM | GM | GM (não a ativa) | activate: GM |
| scene tokens | — | GM | GM | GM | — |
| campaign imports | participante | participante (não RO) | GM (não RO) | participante (não RO) | import_library: GM (não RO) |
| libraries | **qualquer auth** no `show`; `index` = próprias ∪ públicas | auth | criador | criador | — |
| library content | biblioteca pública ou própria (senão 404) | criador | criador | criador | — |
| marketplace_likes | — | auth | — | próprio | — |
| marketplace_reviews | anon | auth | próprio | próprio | — |

"não RO" = rejeita com 422 se `campaign.status ∈ {finished, archived}`.

### 1.4 Models e concerns

Campos, validações e índices de cada model estão no doc 02. Comportamentos por callback:

| Model | Callback | Efeito |
|---|---|---|
| `Campaign` | `before_create :generate_invite_code` (`:51-59`) | `SecureRandom.alphanumeric(8).upcase` até ser único |
| `InviteCode` | `before_validation :generate_code`, `before_create :set_expiry` (`:31-41`) | `INV-` + 6 alfanuméricos; `expires_at = now + 1h` |
| `Session` | `before_create :assign_session_number` (`:28-31`) | `max(session_number) + 1` na campanha |
| `CampaignCharacter` | `before_create :copy_token_from_template` (`:55`) | deep-dup de `template.token` |
| `CampaignCharacter` | `after_create :grant_starter_items` (`:34-53`) | para cada `imported_content` com `content_type=="item" && starter`, insere `{inventory_id:"inv_"+hex(4), import_id, name: custom_name\|\|name, quantity: starter_quantity\|\|1, equipped:false, notes:nil}` |
| `MarketplaceLike/Review` | `after_create/update/destroy :update_content_stats` | `MarketplaceStatsUpdater` recalcula `likes_count`, `reviews_count`, `reviews_avg` (1 decimal) e faz merge em `content.stats` |

Concerns (`app/models/concerns/`):

- **`R2Cleanup`** — `r2_key_fields(*campos)`. `before_update`: para cada campo de chave alterado, `R2Service.delete(chave_antiga)`; também compara `token.image_key`/`thumbnail_key`. `before_destroy`: pula se o doc é cópia (`source_content_id`) ou se existem cópias dele; senão apaga todas as chaves (`:23-68`).
- **`CampaignAutoImport`** — `after_create` nos 4 tipos de conteúdo: se a biblioteca é `private` com `campaign_id`, insere entrada `import_mode:"direct"` em `imported_content`. **Inoperante**: chama `lib.icon_url`, método inexistente; exceção é capturada e logada (`:32-44`).
- **`CampaignImportCleanup`** — `after_destroy`: se o doc é cópia em biblioteca privada de campanha, `$pull` da entrada correspondente em `imported_content`.
- **`MarketplaceStatsUpdater`** — mapa `content_type → classe`; recálculo de stats.

### 1.5 Serviços

#### `LibraryImportService.new(campaign, library, user)` — `app/services/library_import_service.rb`

`import_full` / `import_partial(item_ids)`:
1. Coleta itens: full = todos os creatures/items/spells/maps da biblioteca; partial = por `[{type, id}]` restrito a `library_id == library.id` (tipos desconhecidos e ids ausentes são ignorados).
2. `find_or_create_private_library` (`:156-178`): busca `Library(creator_id: user, name: campaign.name, visibility: "private")`; se existe atualiza `campaign_id, system_id, system_name`; senão cria com descrição "Biblioteca privada da campanha <nome>".
3. `bulk_import_to_campaign(items, mode)` (`:57-112`):
   - `with_lib` = `content_id`s das entradas atuais que têm `library_id`; `without_lib` = `content_id → import_id` das entradas legadas sem `library_id`.
   - Para cada item: pula se `content_id ∈ with_lib`; pula se `item.source_content_id ∈ with_lib` (é cópia de algo já importado); se há entrada legada, agenda seu `import_id` para remoção; senão adiciona a `to_add`.
   - Um `$pull` das entradas legadas agendadas.
   - Para cada `to_add`: `$push` de `build_import_entry` (doc 02 §2.5.1; `import_mode = mode`; `starter = item.starter_item` para itens; `thumbnail_url` **presigned** gravado); `increment_stats` (`imports_count` no item e na biblioteca) salvo quando substituiu entrada legada.
4. `copy_items_to_library(novos, private_lib)` (`:180-194`): para cada item novo ainda sem cópia na biblioteca privada, `create!` com `attributes` menos `_id, library_id, source_content_id`, `library_id = private_lib.id`, `source_content_id = original.id`.
5. Retorna `{ imported_count, private_library_id }`.

#### `SceneActivationService` — `scene_activation_service.rb`
1. Localiza cena ativa da sessão. 2. Se existe e é diferente da alvo: coleta seus tokens `type=="player"`, marca inativa. 3. Transfere para a alvo os tokens de jogador cujo `character_id` ainda não existe nela, posicionando no `spawn_point` (ou `{0,0}`); `$push $each`. 4. Marca alvo `is_active`, grava `session.active_scene_id`. 5. Retorna a cena recarregada.

#### `UserDeletionService` — `user_deletion_service.rb`
Ordem: (1) campanhas próprias → apaga BoardStates, Scenes, Sessions, CampaignCharacters, depois `campaign.destroy` (limpa capa no R2); (2) sai das campanhas de terceiros (`$pull` de `member_ids`, apaga seus CampaignCharacters); (3) destrói CharacterTemplates (R2); (4) bibliotecas: coleta ids do conteúdo, `$pull` de `imported_content` em todas as campanhas (**inoperante** — compara ObjectId com string, `:53-56`), destrói bibliotecas (cascateia conteúdo + R2); (5) destrói likes/reviews (stats recalculadas); (6) `delete_all` de invite codes; (7) `user.destroy`.

#### `R2Service` — `r2_service.rb`, `config/initializers/r2.rb`
Cliente S3 apontando para `https://<R2_ACCOUNT_ID>.eu.r2.cloudflarestorage.com`, `region: auto`, path-style, bucket `R2_BUCKET`. `ALLOWED_TYPES = image/jpeg|png|webp|gif`. `presign_put(key:, content_type:)` (15 min; `ArgumentError` "Tipo de arquivo não permitido." fora da lista). `presign_get(key)` (8 h; nil se chave vazia). `delete(key)` engole erros S3. Chave gerada no controller: `<subfolder>/<uuid><ext>`.

#### Lógica de tabuleiro no Rails
- `campaign_characters#create` → `add_token_to_campaign_sessions` (`:110-135`): para cada sessão `scheduled`/`active`, insere token `player` no `BoardState.state.tokens` se não existir para o `character_id`, `version += 1`.
- `sessions#start` → `ensure_all_tokens_in_board_state`: idem para todos os CampaignCharacters.
- `sessions#join_session` → garante o token do personagem do usuário.
- Token inserido: `{ id: "tok_"+hex(4), type:"player", character_id, label, x:0, y:0, color: token.border_color \|\| "var(--gold)", size:1, visible_to:"all" }`.
- `board_states#update`: `state = sanitize_hash(params[:board_state][:state])`, `version += 1`, sem comparação com a versão enviada.

### 1.6 Infra e configuração

| Item | Valor |
|---|---|
| CORS (`initializers/cors.rb`) | origens `ENV["FRONTEND_URL"]`, `http://localhost:5173`, `http://127.0.0.1:5173`; métodos get/post/put/patch/delete/options/head; expõe `Authorization` |
| rack-attack (`initializers/rack_attack.rb`) | `login/ip` 10/min; `signup/ip` 5/h; `campaigns/join/ip` 20/min; `api/writes/ip` 300/min (POST/PUT/PATCH/DELETE em `/api/`); 429 `{error:"Muitas requisições. Tente novamente mais tarde."}` |
| Headers (`security_headers.rb`) | `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `X-XSS-Protection: 1; mode=block`, `Referrer-Policy: strict-origin-when-cross-origin` |
| `filter_parameter_logging` | passw, email, secret, token, _key, crypt, salt, certificate, otp, ssn, cvv, cvc |
| `mongoid.yml` | development: `ENV['MONGODB_URI']`; test: mesma URI com db `scrollforge_test`; **sem bloco production** |
| production.rb | `force_ssl`, `assume_ssl`, log STDOUT, health em `/up` |
| Dockerfile | `ruby:3.4.9-slim`, jemalloc, multi-stage, usuário `rails` (1000), `EXPOSE 80`, `CMD ./bin/thrust ./bin/rails server` |
| `config/deploy.yml` (Kamal) | serviço `scrollforge_api`, servidor placeholder `192.168.0.1`, registry `localhost:5555`, secret `RAILS_MASTER_KEY` |
| CI (`.github/workflows/ci.yml`) | brakeman, bundler-audit, rubocop, `bin/rails test` (Minitest — **RSpec não roda**) |

Variáveis de ambiente:

| Var | Uso |
|---|---|
| `MONGODB_URI` | `mongoid.yml` |
| `JWT_SECRET` | `json_web_token.rb:19`; **deve ser igual** ao do board-api |
| `FRONTEND_URL` | CORS |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` | `initializers/r2.rb` (obrigatórias no boot) |
| `RAILS_MASTER_KEY`, `RAILS_LOG_LEVEL`, `RAILS_MAX_THREADS` (3), `PORT` (3000), `REDIS_URL` (cable, não usado) | padrão Rails |

### 1.7 Documentação e testes existentes

- `public/api-docs/v1/swagger.yaml` (1.379 linhas, servido em `/api-docs/`): cobre Auth, Users, Character Templates, RPG Systems, Campaigns (+join/leave), Campaign Characters, Sessions (+start/end). **Não cobre** bibliotecas, marketplace, importações, cenas, board state, inventário, diário, uploads, invite codes. `swagger/v1/swagger.yaml` (548 linhas) é um subconjunto antigo.
- `README.md`: quickstart (Ruby 3.4.9, Mongo, `.env` com `MONGODB_URI`, `rails server`); documenta só login, `POST /users` (sem `invite_code`, com `avatar_url` legado) e `users/me`. Desatualizado.
- `spec/`: `models/campaign_spec.rb` (status, presença, member?, formato do invite code `/^[A-Z0-9]{8}$/`); `requests/authentication_spec.rb` (401 sem header/malformado/expirado; 200 válido); `requests/campaigns_spec.rb` (index exclui arquivadas; transições de status pelo dono; 403 membro; 422 status inválido; `invite_code` nulo para membro — **falha**, controller expõe); `requests/sessions_spec.rb` (criar em ativa; bloqueio em hiato; finished/archived bloqueiam create/update/delete). Factories: user, rpg_system, campaign (traits), session (traits). `DatabaseCleaner` mongoid.
- `script/migrate_r2_fields.rb`: one-off que `$unset` campos `*_url` legados.

## 2. Board server (board-api)

| Arquivo | Conteúdo |
|---|---|
| `index.js` | `http.createServer` com `GET /health` → `{ok, uptime}`; `socket.io` com CORS de `CORS_ORIGIN` (csv, default `http://localhost:5173`); `io.use(socketAuthMiddleware)`; handlers; `setInterval(persistAllDirty, 30_000)`; `PORT` default 4000 |
| `auth.js` | `jwt.verify(token, JWT_SECRET, {algorithms:['HS256']})`; token de `handshake.auth.token` ou `handshake.query.token`; erros `missing_token` / `invalid_token`; define só `socket.userId = payload.user_id`. Fallback do segredo: `'fallback_secret_key_para_dev_12345'` |
| `db.js` | `MongoClient` singleton (`MONGODB_URI` obrigatória, TLS), nome do banco extraído da URI (fallback `scrollforge_api_development`) |
| `roomManager.js` | `Map<sessionId, {campaignId, state, version, dirty}>`; `applyTokenMove` (altera `x,y` do token com `id === tokenId`; retorna true mesmo se o token não existe, para o broadcast acontecer); `applyStatePatch` (`Object.assign` raso); `applyFullState`; `loadFromDb` (`findOne({session_id: ObjectId})`); `persistSession` (upsert `{campaign_id, state, version: v+1, updated_at}`, `$setOnInsert created_at`); `persistAllDirty` |

Eventos e payloads: doc 03 §4. Limitações (doc 05 §1.2): sem checagem de participante/GM, sem validação de payload, `version` sem lock, `Map` sem evicção, sem flush em SIGTERM, uma instância só, chat não persistido, rolagens confiadas do cliente.

Variáveis: `JWT_SECRET`, `MONGODB_URI`, `PORT`, `CORS_ORIGIN`. Sem testes, sem Dockerfile, sem `.env.example`.

## 3. Deploy atual

```mermaid
flowchart LR
  CF[Cloudflare Workers/Assets<br/>front-scrollforge SPA] -->|HTTPS /api/v1| API[API Rails :3000<br/>Docker + Kamal]
  CF -->|WSS| BOARD[board-api Node :4000]
  API --> MONGO[(MongoDB Atlas)]
  BOARD --> MONGO
  API -->|presign| R2[(Cloudflare R2)]
  CF -->|PUT direto| R2
```

## 4. Seeds dos sistemas de RPG (transcrição integral)

Fonte: `lib/tasks/seed_system.rake` (tarefas `db:seed_dnd`, `db:seed_dnd_2024`) e `lib/tasks/spell_schema.rake` (`spell_schema:seed`, aplica ao primeiro sistema cujo nome casa `/dungeons|d&d/i`). Ambos os sistemas têm **as mesmas** `attribute_definitions` e o mesmo `item_schema`; só `dnd-2024` tem `creature_schema`.

### 4.1 Sistemas

| slug | name |
|---|---|
| `dnd-5e` | Dungeons & Dragons 5e |
| `dnd-2024` | D&D 2024 |

### 4.2 `attribute_definitions` (ambos)

| key | label | input_type | group | required | behavior | min | max | default | rollable | options |
|---|---|---|---|---|---|---|---|---|---|---|
| name | Nome | string | basic | sim | | | | | | |
| race | Raça | string | basic | sim | select | | | | | Humano, Elfo, Elfo do Bosque, Anão da Montanha, Anão das Colinas, Halfling Pés-Leves, Halfling Robusto, Gnomo das Rochas, Gnomo das Florestas, Meio-Elfo, Meio-Ogro, Tiefling, Draconato |
| class_name | Classe | string | basic | sim | combobox | | | | | Bárbaro, Bardo, Clérigo, Druida, Feiticeiro, Guerreiro, Ladino, Mago, Monge, Paladino, Patrulheiro, Bruxo |
| level | Nível | integer | basic | sim | | 1 | 20 | 1 | | |
| background | Antecedente | string | basic | não | combobox | | | | | Acólito, Charlatão, Criminal, Entertainer, Herói do Povo, Nobre, Forasteiro, Sábio, Marinheiro, Soldado, Orfão |
| alignment | Alinhamento | string | basic | não | select | | | | | Leal e Bom, Neutro e Bom, Caótico e Bom, Leal e Neutro, Neutro, Caótico e Neutro, Leal e Mau, Neutro e Mau, Caótico e Mau |
| strength | Força | integer | ability_scores | sim | | 8 | 20 | | sim | |
| dexterity | Destreza | integer | ability_scores | sim | | 8 | 20 | | sim | |
| constitution | Constituição | integer | ability_scores | sim | | 8 | 20 | | sim | |
| intelligence | Inteligência | integer | ability_scores | sim | | 8 | 20 | | sim | |
| wisdom | Sabedoria | integer | ability_scores | sim | | 8 | 20 | | sim | |
| charisma | Carisma | integer | ability_scores | sim | | 8 | 20 | | sim | |
| max_hit_points | PV Máximo | integer | combat | sim | | | | | sim | |
| armor_class | Classe de Armadura | integer | combat | sim | | | | | | |
| speed | Deslocamento (m) | integer | combat | não | | | | 9 | | |
| proficiency_bonus | Bônus de Proficiência | integer | combat | não | | | | | | |

### 4.3 `item_schema` (ambos) — todos `required: false`

| key | label | input_type | category |
|---|---|---|---|
| damage | Dano | string | weapon |
| damage_type | Tipo de Dano | string | weapon |
| weapon_range | Alcance | string | weapon |
| properties | Propriedades | array | weapon |
| armor_class | Classe de Armadura | integer | armor |
| strength_required | For mínima | integer | armor |
| stealth_disadvantage | Desvantagem Stealth | boolean | armor |
| weight | Peso (lb) | float | misc |
| cost | Custo (po) | string | misc |
| rarity | Raridade | string | misc |
| requires_attunement | Sintonia | boolean | misc |
| attunement_notes | Notas de Sintonia | string | misc |

O cliente mostra campos `weapon`/`armor` só quando a categoria do item coincide; `misc` sempre (`src/pages/LibraryItemForm.jsx:144-152`).

### 4.4 `creature_schema` (só `dnd-2024`)

| key | label | input_type | required | min | max | default |
|---|---|---|---|---|---|---|
| hit_points | Pontos de Vida | integer | sim | 1 | | |
| armor_class | Classe de Armadura | integer | sim | 1 | | |
| speed | Deslocamento (m) | integer | não | | | 9 |
| challenge_rating | Nível de Desafio | string | não | | | |
| proficiency_bonus | Bônus de Proficiência | integer | não | | | |
| strength, dexterity, constitution, intelligence, wisdom, charisma | Força, Destreza, Constituição, Inteligência, Sabedoria, Carisma | integer | sim | 1 | 30 | |

### 4.5 `spell_schema` (aplicado ao primeiro sistema D&D encontrado)

| key | label | input_type | group | required | extra |
|---|---|---|---|---|---|
| spell_level | Nível da Magia | integer | header | sim | min 0, max 9; "0 = Truque, 1-9 = Nível" |
| school | Escola de Magia | select | header | sim | Abjuração, Conjuração, Adivinhação, Encantamento, Evocação, Ilusão, Necromancia, Transmutação |
| ritual | Ritual | boolean | header | não | default false |
| casting_time | Tempo de Conjuração | string | casting | sim | "Ex: 1 ação, 1 reação, 1 minuto, 10 minutos, 1 hora" |
| reaction_trigger | Gatilho da Reação | string | casting | não | "Preencher apenas se o tempo de conjuração for '1 reação'" |
| range | Alcance | string | casting | sim | "Ex: Pessoal, Toque, 9 metros, 36 metros, Ilimitado" |
| component_verbal | Verbal (V) | boolean | components | não | default false |
| component_somatic | Somático (S) | boolean | components | não | default false |
| component_material | Material (M) | boolean | components | não | default false |
| material_description | Descrição do Material | string | components | não | "Ex: uma bolinha de guano de morcego e enxofre" |
| material_cost | Custo do Material | integer | components | não | "Em peças de ouro, se o material tiver custo" |
| material_consumed | Material Consumido | boolean | components | não | default false |
| duration | Duração | string | duration | sim | "Ex: Instantânea, 1 minuto, 1 hora, 8 horas, Até ser dissipada" |
| concentration | Concentração | boolean | duration | não | default false |
| save_attribute | Teste de Resistência | select | mechanics | não | Força, Destreza, Constituição, Inteligência, Sabedoria, Carisma |
| damage | Dano | string | mechanics | não | "Ex: 8d6, 2d10, 1d12" |
| damage_type | Tipo de Dano | string | mechanics | não | "Ex: fogo, necrótico, radiante" |
| healing | Cura | string | mechanics | não | "Ex: 2d4+2" |
| area_shape | Forma da Área | select | mechanics | não | Esfera, Cone, Cubo, Linha, Cilindro |
| area_size | Tamanho da Área | string | mechanics | não | "Ex: 6 metros de raio, 18 metros de cone" |
| half_on_save | Metade do Dano no Sucesso | boolean | mechanics | não | default false |
| higher_levels | Em Níveis Superiores | text | scaling | não | "O que muda quando conjurada em nível mais alto" |
| classes | Classes | multi_select | access | não | Bardo, Bruxo, Clérigo, Druida, Feiticeiro, Mago, Paladino, Patrulheiro |

Labels dos grupos no cliente (`src/pages/LibrarySpellForm.jsx:11-19`): header "Identificação", casting "Conjuração", components "Componentes", duration "Duração", mechanics "Mecânicas", scaling "Escalonamento", access "Acesso".
