# 03 — API REST e Tempo Real

Contrato **atual** entre frontend (`src/api/*.js`) e backend (`api/config/routes.rb`, controllers em `api/app/controllers/api/v1/`). Tudo abaixo está confirmado nos dois lados, exceto onde marcado.

## 1. Convenções

| Aspecto | Valor |
|---|---|
| Base URL | `VITE_API_URL` \|\| `http://localhost:3000/api/v1` (`src/api/client.js:4`) |
| Autenticação | `Authorization: Bearer <jwt>`; token em `localStorage.scrollforge_token` (`client.js:8-16`) |
| JWT | HS256, payload `{ user_id: "<hex>", exp }`, 2 h (`api/app/services/json_web_token.rb`) |
| 401 | `{error:"Acesso negado. Token inválido ou expirado."}` ou `{error:"Token expirado."}`. Cliente remove token e dispara `window` event `scrollforge:unauthorized` → `/login`, exceto na rota de login (`client.js:18-28`) |
| Erros | `{ error: "mensagem" }` (400/401/403/404/422) ou `{ errors: ["msg", ...] }` (422 de validação). Mensagens em pt-BR |
| 429 | `{error:"Muitas requisições. Tente novamente mais tarde."}` (rack-attack) |
| Sucesso | Corpo é a entidade ou array, sem envelope. Exceção: `GET /libraries` → `{data, total}` |
| Body "wrapped" | Rails strong params: `{ campaign: {...} }`, `{ session }`, `{ campaign_character }`, `{ character_template }`, `{ library }`, `{ library_creature\|item\|spell\|map }`, `{ marketplace_like\|review }`, `{ board_state }`, `{ user }` |
| Body "unwrapped" | `/auth/login`, `/campaigns/join`, `/campaigns/:id/import`, `/import_library`, `imports/:id` PATCH, inventory, journal, scenes, scene tokens, `/uploads/presign`, `/invite_codes` |
| IDs | strings (ObjectId hex). Embutidos usam `import_id`, `inventory_id`, `note_id`, `token_id` |
| Datas | ISO 8601 |
| URLs de arquivo | Todo campo `*_url` é presigned GET de 8 h derivado do `*_key` correspondente — nunca cachear além disso |
| CORS | `FRONTEND_URL`, `localhost:5173`, `127.0.0.1:5173`; expõe `Authorization` |
| Rate limit | login 10/min/IP, `POST /users` 5/h/IP, join 20/min/IP, escritas 300/min/IP |

Matriz de papéis usada nas tabelas: **anon** (sem token), **auth** (qualquer usuário), **part** (participante: dono ou membro da campanha), **owner-ch** (dono do personagem), **GM** (dono da campanha), **creator** (criador da biblioteca), **self** (dono do recurso).

## 2. Endpoints REST

### 2.1 Autenticação e usuários — `auth_controller.rb`, `users_controller.rb`, `invite_codes_controller.rb`

| Método | Path | Quem | Body | Resposta | Erros específicos |
|---|---|---|---|---|---|
| POST | `/auth/login` | anon | `{email, password}` | 200 `{token, user:{id,username,email,avatar_url}}` | 400 "Email e senha são obrigatórios"; 401 "Email ou senha inválidos" |
| POST | `/users` | anon | `{user:{username,email,password,avatar_key?}, invite_code}` | 201 `{token, user}` | 422 "Código de convite é obrigatório…" / "…inválido" / "…expirou…"; 422 `{errors[]}` |
| GET | `/users/me` | auth | — | 200 `User` | |
| PATCH | `/users/me` | auth | `{user:{username?,email?,password?,avatar_key?,current_password?}}` | 200 `User` | 401 "Senha atual incorreta." se `email` ou `password` presentes sem `current_password` válida; 422 `{errors[]}` |
| DELETE | `/users/me` | auth | — | 204 | cascata em `UserDeletionService` |
| GET | `/invite_codes` | auth | — | 200 `[{code,status,uses_count,created_at,expires_at}]` (próprios, desc) | marca expirados preguiçosamente |
| POST | `/invite_codes` | auth | — | 201 `{code, expires_at, status}` | |

`User` = `{id, username, email, avatar_key, avatar_url, created_at}`.
Cliente: `src/contexts/AuthContext.jsx:34-57`, `src/pages/Profile.jsx:97-111`, `src/api/inviteCodes.js`.

### 2.2 Sistemas de RPG — `rpg_systems_controller.rb`

| Método | Path | Quem | Resposta |
|---|---|---|---|
| GET | `/rpg_systems` | **anon** | 200 `[{id,name,slug,attribute_definitions[],creature_schema[],item_schema[],spell_schema[]}]` |

Cliente refaz esta chamada em cada formulário e em cada modal de ficha (`ItemSheet.jsx:75`, `SpellSheet.jsx:194`) — candidato a cache (doc 05).

### 2.3 Fichas — `character_templates_controller.rb`

| Método | Path | Quem | Body | Resposta |
|---|---|---|---|---|
| GET | `/character_templates` | auth | — | 200 `[CharacterTemplate]` (próprias, desc) |
| GET | `/character_templates/:id` | auth | — | 200 `CharacterTemplate` (**sem checagem de dono** — doc 05) |
| POST | `/character_templates` | auth | `{character_template:{name,system_id,portrait_key?,backstory?,notes?,attribute_values{},token{image_key,thumbnail_key,border_color,size,visible_to,offset_x,offset_y}}}` | 201 |
| PATCH | `/character_templates/:id` | self | idem | 200 |
| DELETE | `/character_templates/:id` | self | — | 204 |

404 "Template não encontrado"; 403 "Sem permissão."; 422 `{errors[]}` com mensagens de atributo ("Força é obrigatório", "deve ser no mínimo 8"…). Cliente envia `portrait_url = token.image_url || portrait_url` (`CharacterForm.jsx:234-242`) — o servidor ignora `portrait_url` e usa `portrait_key`/`token.image_key`.

### 2.4 Campanhas — `campaigns_controller.rb`

| Método | Path | Quem | Body / Query | Resposta | Erros |
|---|---|---|---|---|---|
| GET | `/campaigns` | auth | `?include_archived=true` | 200 `[Campaign]` (dono ou membro; exclui `archived` por padrão; desc) | |
| GET | `/campaigns/:id` | part | — | 200 `Campaign` + `members[]`, `owner{}` | 403 "Você não pertence a esta campanha." |
| POST | `/campaigns` | auth | `{campaign:{name,description?,system_id,status?,max_players?,cover_image_key?,tags[]}}` | 201 | 422 |
| PATCH | `/campaigns/:id` | GM | idem (parcial) | 200 | 403 "Apenas o mestre pode realizar esta ação." |
| DELETE | `/campaigns/:id` | GM | `?delete_library=true` | 204 | **não** cascateia sessões/personagens/cenas |
| POST | `/campaigns/join` | auth | `{invite_code}` | 200 `Campaign` | 404 "Código de convite inválido."; 422 "Você já faz parte…" / "…está arquivada." / "…está cheia." |
| DELETE | `/campaigns/:id/leave` | part | — | 204 | 422 "O dono não pode sair…" / "Você não é membro…" |

`Campaign` = `{id,name,description,system_id,system_name,owner_id,invite_code,status,max_players,cover_image_key,cover_image_url,tags,member_count,is_owner,created_at,updated_at}`. `invite_code` é retornado a todos os participantes (spec espera nulo para membros — doc 05).

#### 2.4.1 Importações da campanha — `campaign_imports_controller.rb`, `campaign_library_imports_controller.rb`

| Método | Path | Quem | Body | Resposta | Erros |
|---|---|---|---|---|---|
| GET | `/campaigns/:id/imports` | part | — | 200 `[ImportEntry]` (URLs re-derivadas, `library_total_count`, dedup) | |
| POST | `/campaigns/:id/import` | part (não RO) | `{content_type: creature\|item\|spell\|map, content_id}` | 201 `ImportEntry` | 404 "Conteúdo não encontrado." (precisa ser `public`); 422 "Tipo de conteúdo inválido." / "Este conteúdo já foi importado nesta campanha." |
| POST | `/campaigns/:id/import_library` | **GM** (não RO) | `{library_id, mode:"full"}` ou `{library_id, mode:"partial", item_ids:[{type: creature\|item\|spell\|map, id}]}` | 200 `{imported_count, private_library_id}` | 404 "Biblioteca não encontrada."; 422 'mode inválido…' / "Selecione ao menos um item…"; 422 `{error}` genérico |
| PATCH | `/campaigns/:id/imports/:import_id` | GM (não RO) | `{starter: bool, starter_quantity: int≥1\|null}` | 200 `ImportEntry` | |
| DELETE | `/campaigns/:id/imports/:import_id` | part (não RO) | — | 204 | remove entrada(s) com mesmo `(content_type, content_id)` e cópias na biblioteca privada |
| DELETE | `/campaigns/:id/imports/by_library/:library_id` | part (não RO) | — | 200 `{removed_count}` | 404 "Nenhum item encontrado para esta biblioteca." |

"não RO" = 422 "Esta campanha está em modo somente leitura." se `finished`/`archived`.
**Quebrado hoje**: o cliente (`src/pages/LibraryDetail.jsx:108`, `src/components/library/ImportModal.jsx:66`) envia `content_type` no **plural** (`creatures`…) e `custom_name`/`overrides`; o servidor (`campaign_imports_controller.rb:10-23`) só aceita singular → sempre 422 "Tipo de conteúdo inválido.", e ignora `custom_name`/`overrides`. Ver doc 05. `ImportEntry` no doc 02 §2.5.1.

#### 2.4.2 Personagens de campanha — `campaign_characters_controller.rb`

| Método | Path | Quem | Body | Resposta |
|---|---|---|---|---|
| GET | `/campaigns/:cid/campaign_characters` | part | — | 200 `[CampaignCharacter]` (resumo) |
| GET | `/campaigns/:cid/campaign_characters/:id` | part | — | 200 detalhe (+`owner_username`, `attribute_values`) |
| POST | `/campaigns/:cid/campaign_characters` | part (não RO) | `{campaign_character:{character_template_id, current_hp?, notes?}}` | 201 detalhe; adiciona token aos boards das sessões `scheduled`/`active` |
| PATCH | `/campaigns/:cid/campaign_characters/:id` | owner-ch ou GM (não RO) | GM: `{character_template_id?,current_hp?,notes?,token?}`; jogador: `{current_hp?,notes?,token?}` | 200 |
| DELETE | `/campaigns/:cid/campaign_characters/:id` | owner-ch ou GM (não RO) | — | 204 |

403 "Sem permissão para modificar esta ficha."; 404 "Ficha de campanha não encontrada."; 422 `{errors[]}` ("Você já tem uma ficha nesta campanha.", "não pertence ao jogador.").

#### 2.4.3 Inventário — `inventory_controller.rb` (rota usa `:id` para o personagem)

| Método | Path | Quem | Body | Resposta |
|---|---|---|---|---|
| GET | `/campaigns/:cid/campaign_characters/:id/inventory` | owner-ch ou GM | — | 200 `[InventoryEntry]` com `thumbnail_url` |
| POST | `…/inventory` | owner-ch ou GM | `{import_id, quantity}` | 200 **lista inteira** |
| PATCH | `…/inventory/:inventory_id` | owner-ch ou GM | `{equipped?, quantity?≥1, notes?}` | 200 **uma entrada** |
| DELETE | `…/inventory/:inventory_id` | owner-ch ou GM | — | 204 |

403 "Acesso negado." / "Apenas itens iniciais podem ser adicionados por jogadores."; 404 "Item não encontrado na campanha." / "Item não encontrado no inventário."; 422 "Quantidade deve ser >= 1.". `InventoryEntry` = `{inventory_id, import_id, name, thumbnail_url, quantity, equipped, notes}`.

#### 2.4.4 Diário — `journal_controller.rb` (rota usa `:campaign_character_id`)

| Método | Path | Quem | Body | Resposta |
|---|---|---|---|---|
| GET | `/campaigns/:cid/campaign_characters/:ccid/journal` | owner-ch ou GM | — | 200 `[Note]` fixadas primeiro, depois `updated_at` desc |
| POST | `…/journal` | **owner-ch** | `{title, content}` | 201 `Note` |
| PATCH | `…/journal/:note_id` | owner-ch | `{title?, content?, pinned?}` | 200 `Note` (422 "Título é obrigatório." se título em branco) |
| DELETE | `…/journal/:note_id` | owner-ch | — | 204 |

`Note` = `{note_id, title, content, pinned, created_at, updated_at}`.

### 2.5 Sessões — `sessions_controller.rb`

| Método | Path | Quem | Body | Resposta | Erros |
|---|---|---|---|---|---|
| GET | `/campaigns/:cid/sessions` | part | — | 200 `[Session]` por `session_number` asc | |
| GET | `/campaigns/:cid/sessions/:id` | part | — | 200 `Session` | |
| POST | `/campaigns/:cid/sessions` | GM (não RO, não hiato) | `{session:{title?,summary?,scheduled_at?}}` | 201 | 422 "Esta campanha está em hiato. Não é possível criar novas sessões." |
| PATCH | `/campaigns/:cid/sessions/:id` | GM (não RO) | idem | 200 | |
| DELETE | `/campaigns/:cid/sessions/:id` | GM (não RO) | — | 204 | |
| PATCH | `…/sessions/:id/start` | GM (não RO) | — | 200 `Session` (`active`, `started_at`; garante tokens de todos os personagens no board) | 422 "Sessão já foi iniciada." / "Já existe uma sessão ativa nesta campanha." |
| PATCH | `…/sessions/:id/end` | GM (não RO) | — | 200 (`ended`, `ended_at`) | 422 se não ativa |
| PATCH | `…/sessions/:id/join` | part | — | 200 `Session` (adiciona a `attendees`; garante token do personagem) | 422 "Sessão não está ativa." |
| PATCH | `…/sessions/:id/leave` | part | — | 200 | (definido em `src/api/sessions.js`, **nunca chamado**) |

`Session` no doc 02 §2.7. Cliente: `CampaignDetail.jsx` (CRUD, start, end), `Board.jsx:188-193` (join automático ao abrir board de sessão ativa).

### 2.6 Tabuleiro e cenas — `board_states_controller.rb`, `scenes_controller.rb`, `scene_tokens_controller.rb`

| Método | Path | Quem | Body | Resposta |
|---|---|---|---|---|
| GET | `/campaigns/:cid/sessions/:sid/board_state` | part | — | 200 `{session_id,campaign_id,state,version,updated_at}`; se inexistente, `state:{}`, `version:0` (cliente também tolera 404 — `Board.jsx:117-119`) |
| PUT/PATCH | `…/board_state` | GM | `{board_state:{state:{…}}}` | 200 `{…, version}` (`version+1`, sem lock) — 403 "Apenas o mestre pode salvar o tabuleiro." |
| GET | `…/scenes` | auth (**sem checagem de participante** — doc 05) | — | 200 `[Scene]` |
| GET | `…/scenes/:id` | auth | — | 200 `Scene` |
| POST | `…/scenes` | GM | `{name?, map?{image_url,image_key,grid_type,cell_size_px,width_cells,height_cells}, spawn_point?{x,y}, settings?{lighting,notes}}` | 201 `Scene`; primeira cena é ativada |
| PATCH | `…/scenes/:id` | GM | `{name?, order?, spawn_point?, map? (merge), settings? (merge), tokens?[SceneToken]}` | 200 |
| DELETE | `…/scenes/:id` | GM | — | 204; 422 "Não é possível deletar a cena ativa. Ative outra cena primeiro." |
| POST | `…/scenes/:id/activate` | GM | — | 200 `Scene` ativada (`SceneActivationService`) |
| POST | `…/scenes/:sid/tokens` | GM | `{type?, label, character_id?, import_id?, size?, visible_to?, thumbnail_url?, position?{x,y}, combat_state?{hp_current,hp_max}}` | 201 `SceneToken` com `token_id` |
| PATCH | `…/scenes/:sid/tokens/:token_id` | GM | `{label?, size?, visible_to?, position?, combat_state?}` | 200 |
| DELETE | `…/scenes/:sid/tokens/:token_id` | GM | — | 204 |

403 "Apenas o mestre pode gerenciar cenas." / "…tokens."; 404 "Token não encontrado.". `POST /uploads/map` referenciado em `src/api/boardState.js` **não existe** no Rails (rota ausente) — código morto no cliente.

### 2.7 Bibliotecas — `libraries_controller.rb`

| Método | Path | Quem | Body / Query | Resposta |
|---|---|---|---|---|
| GET | `/libraries` | auth | `page` (1), `per_page` (20, máx 100), `sort` (`likes`\|`reviews`\|`imports`\|default recente), `q` (regex nome/descrição), `system_id` (`generic` = nulo), `tags` (csv, exato, case-insensitive), `creator_id`, `liked=true` | 200 `{data:[Library], total}` — escopo: próprias (qualquer visibilidade) ∪ públicas |
| GET | `/libraries/:id` | auth | — | 200 `Library` + `contents{}` (**sem checagem de visibilidade** — doc 05) |
| POST | `/libraries` | auth | `{library:{name,description?,thumbnail_key?,icon_key?,visibility?,system_id?,system_name?,tags[]}}` | 201 |
| PATCH | `/libraries/:id` | creator | idem | 200 (403 "Sem permissão") |
| DELETE | `/libraries/:id` | creator | — | 204 (cascateia conteúdo e R2) |

Cliente tolera `res.data.data || res.data.libraries || res.data` (`Library.jsx:76-77`) e `contents` ou chaves no topo (`ImportLibraryModal.jsx:117`) — só `{data,total}` e `contents` existem de fato.

#### 2.7.1 Conteúdo de biblioteca — `library/{creatures,items,spells,maps}_controller.rb`

Padrão para `T ∈ {creatures, items, spells, maps}`, body key `library_creature` / `library_item` / `library_spell` / `library_map`:

| Método | Path | Quem | Query / Body | Resposta |
|---|---|---|---|---|
| GET | `/libraries/:lid/T` | auth (biblioteca pública ou própria, senão 404) | `page, per_page(≤100), q ($text), system_id, creator_id, tags, sort` | 200 `[Entity]` **array simples, sem total** |
| GET | `/libraries/:lid/T/:id` | idem | — | 200 `Entity` |
| POST | `/libraries/:lid/T` | creator | `{library_x:{…}}` | 201 |
| PATCH | `/libraries/:lid/T/:id` | creator | idem | 200 |
| DELETE | `/libraries/:lid/T/:id` | creator | — | 204 |

Strong params por tipo (`library/*_controller.rb`):
- creature: `name, description, lore, visual_description, personality, thumbnail_key, visibility, size, size_label, creature_type, tags[], token{image_key,thumbnail_key,border_color,size,visible_to,offset_x,offset_y,crop}, system_adaptations[{system_id, system_name, stats{}, defenses{immunities[],resistances[],vulnerabilities[],condition_immunities[]}, actions[{name,description,damage,type,reach,uses,recharge}], special_abilities[{name,description,uses,recharge}], loot_table[{name,chance,quantity,item_id}]}]`
- item: `name, description, thumbnail_key, category, starter_item, tags[], system_adaptations[{system_id,system_name,stats{}}]`
- spell: `name, description, thumbnail_key, tags[], system_adaptations[{system_id,system_name,stats{}}]`
- map: `name, description, thumbnail_key, visibility, system_id, system_name, image_key, image_width_px, image_height_px, file_size_bytes, map_type, tags[], annotations[], grid|grid_config{enabled,type,size,color,snap,offset_x,offset_y}`

404: "Biblioteca não encontrada" / "Criatura não encontrada." / "Item não encontrado." / "Magia não encontrada." / "Mapa não encontrado."; 403 "Sem permissão.". Serialização = campos do modelo + `thumbnail_url` (+ `image_url` em mapa, `token{…urls}` em criatura, `stats`).

#### 2.7.2 Curtidas e avaliações — `marketplace_likes_controller.rb`, `marketplace_reviews_controller.rb`

| Método | Path | Quem | Body / Query | Resposta |
|---|---|---|---|---|
| POST | `/marketplace_likes` | auth | `{marketplace_like:{content_type, content_id}}` | 201 `{id,user_id,content_type,content_id,created_at}`; 422 "já curtiu este conteúdo" |
| DELETE | `/marketplace_likes/:content_id?content_type=library` | auth | **id é o content_id**, não o id do like | 204; 404 "Like não encontrado." |
| GET | `/marketplace_reviews?content_type=&content_id=&page=&per_page=` | **anon** | — | 200 `[Review]` |
| POST | `/marketplace_reviews` | auth | `{marketplace_review:{content_type,content_id,rating(1-5),comment}}` | 201 `Review`; 422 "já avaliou este conteúdo" |
| PATCH | `/marketplace_reviews/:id` | self | `{marketplace_review:{rating,comment}}` | 200 |
| DELETE | `/marketplace_reviews/:id` | self | — | 204; 404 "Avaliação não encontrada." |

Cliente só usa `content_type: "library"` (`src/api/library.js:35-60`).

### 2.8 Uploads — `uploads_controller.rb`

| Método | Path | Quem | Body | Resposta |
|---|---|---|---|---|
| POST | `/uploads/presign` | auth | `{filename, content_type, subfolder?, existing_key?}` | 200 `{key, upload_url}`; 422 "Tipo de arquivo não permitido. Use JPEG, PNG, WEBP ou GIF." |
| PUT | `<upload_url>` (R2 direto) | — | binário, header `Content-Type: <file.type>` | 200 (S3) |

`subfolder` ∈ `maps images thumbnails avatars tokens campaigns monsters items spells libraries` (default `images`). `existing_key` no formato `subfolder/nome` é reutilizado (substituição in-place). Fluxo no cliente: `src/api/uploads.js#uploadToR2(file, subfolder, existingKey)` → devolve `key`; a página envia `*_key` no create/update.

### 2.9 Rotas Rails sem consumidor no frontend
`GET /invite_codes`, `PATCH sessions/:id/leave` (função existe, não é chamada), `PATCH scenes/:sid/tokens/:token_id`, `GET scenes/:id`, `GET /libraries/:lid/T/:id` (detalhe é lido de `contents` do `show` da biblioteca, exceto edição de formulários que usam `getDetailFn`), `map_type`/`annotations` de mapa.

## 3. Fluxos em sequência

### 3.1 Login e bootstrap

```mermaid
sequenceDiagram
  participant B as Browser (AuthContext)
  participant A as API Rails
  B->>A: POST /auth/login {email,password}
  A-->>B: 200 {token,user}
  B->>B: localStorage.scrollforge_token = token
  Note over B: recarga da página
  B->>A: GET /users/me (Bearer)
  alt token válido
    A-->>B: 200 User
  else 401
    A-->>B: {error}
    B->>B: remove token, evento scrollforge:unauthorized → /login
  end
```

### 3.2 Upload de imagem

```mermaid
sequenceDiagram
  participant B as Browser
  participant A as API Rails
  participant R as Cloudflare R2
  B->>A: POST /uploads/presign {filename,content_type,subfolder,existing_key?}
  A->>R: presign PUT (15 min)
  A-->>B: {key, upload_url}
  B->>R: PUT upload_url (binário)
  B->>A: POST/PATCH entidade {…_key: key}
  A->>A: R2Cleanup: apaga chave antiga se mudou
  A->>R: presign GET (8 h)
  A-->>B: entidade com …_url
```

### 3.3 Importar biblioteca para campanha (`LibraryImportService`)

```mermaid
sequenceDiagram
  participant B as Browser (ImportLibraryModal)
  participant A as API Rails
  B->>A: GET /libraries/:id + GET /campaigns/:cid/imports
  B->>B: pré-marca itens já importados
  B->>A: DELETE imports/:import_id (para cada desmarcado)
  B->>A: POST /campaigns/:cid/import_library {library_id, mode, item_ids?}
  A->>A: coleta itens (full: todos; partial: por [{type,id}])
  A->>A: find_or_create biblioteca privada (creator, name==campaign.name, private)
  A->>A: dedup por content_id / source_content_id; remove entradas legadas
  A->>A: $push imported_content; incrementa imports_count
  A->>A: copia itens novos para a biblioteca privada (source_content_id)
  A-->>B: {imported_count, private_library_id}
```

### 3.4 Sessão e tabuleiro

```mermaid
sequenceDiagram
  participant GM as Browser (Mestre)
  participant P as Browser (Jogador)
  participant A as API Rails
  participant S as Board server (socket.io)
  participant DB as MongoDB board_states
  GM->>A: PATCH sessions/:id/start
  A->>DB: garante tokens player no BoardState
  P->>A: GET board_state, campaign, session, characters, imports, scenes
  P->>A: PATCH sessions/:id/join
  P->>S: connect(auth.token) + join_session{sessionId,campaignId,username}
  S->>DB: findOne board_states (se não em memória)
  S-->>P: state:init {state,version}
  P->>S: token:move {tokenId,x,y} (throttle 40ms)
  S-->>GM: token:moved {tokenId,x,y,movedBy}
  GM->>GM: marca dirty → 1,5 s
  GM->>A: PUT board_state {board_state:{state}}
  A->>DB: version+1
  A-->>GM: {version}
  GM->>S: state:push {state,version}
  S-->>P: state:synced {state,version,fromUserId}
  Note over S,DB: a cada 30 s e no disconnect: upsert state, version+1 (last-writer-wins)
```

## 4. Tempo real — Socket.IO

Servidor: repositório `board-api` (`board/index.js`, `auth.js`, `roomManager.js`, `db.js`). URL no cliente: `VITE_BOARD_SOCKET_URL` \|\| `http://localhost:4000` (`Board.jsx:12`). Handshake: `io(url, { auth: { token } })` com o mesmo JWT; servidor verifica HS256 com `JWT_SECRET` compartilhado e extrai `user_id` (`auth.js:17-31`). Falhas: `connect_error` com `missing_token` / `invalid_token`. Sala: `session:<sessionId>` (`index.js:60`).

### 4.1 Cliente → servidor

| Evento | Payload | Quem (cliente) | Servidor faz | Ref. |
|---|---|---|---|---|
| `join_session` | `{sessionId, campaignId, username}` | todos, ao conectar | valida ids (senão `error {message:"missing_session_id_or_campaign_id"}`), entra na sala, carrega estado da memória ou do Mongo, responde `state:init` só ao emissor | `Board.jsx:251`; `index.js:55-84` |
| `token:move` | `{tokenId, x, y}` | quem pode arrastar (GM ou dono) — throttle 40 ms, final no mouseup | atualiza token em memória (se existir), marca dirty, **broadcast à sala inteira incluindo emissor** `token:moved` | `Board.jsx:377,405`; `index.js:90-100` |
| `state:patch` | `{patch}` (objeto parcial do state) | GM, em `updateState` | `Object.assign(state, patch)` raso, broadcast `state:patched` | `Board.jsx:457`; `index.js:106-117` |
| `state:push` | `{state, version}` | GM, após PUT HTTP e quando sua versão é maior que a do `state:init` | substitui estado e versão em memória, broadcast `state:synced` | `Board.jsx:230,265,667,694`; `index.js:123-134` |
| `chat:send` | `{type:"message", text}` ou `{type:"roll", notation:"1d20", rolls:[n], total:n}` | todos | monta mensagem com `id`, `userId`, `username`, `timestamp`; broadcast `chat:receive`; **não persiste**, não valida rolagem | `Board.jsx:430,437`; `index.js:140-158` |
| `disconnect` | — | — | persiste a sessão se dirty | `index.js:161-168` |

### 4.2 Servidor → cliente

| Evento | Payload | Cliente faz | Ref. |
|---|---|---|---|
| `state:init` | `{state, version}` | se `version ≥ local` adota; senão (GM) reenvia `state:push` | `Board.jsx:254-271` |
| `token:moved` | `{tokenId, x, y, movedBy}` | ignora se `movedBy === user.id`; senão atualiza token | `Board.jsx:274` |
| `state:patched` | `{patch, from}` | ignora se próprio; senão merge | `Board.jsx:284` |
| `state:synced` | `{state, version, fromUserId}` | ignora se próprio; senão substitui | `Board.jsx:291` |
| `chat:receive` | `{id, type, userId, username, text?, notation?, rolls?, total?, timestamp}` | anexa ao chat | `Board.jsx:298, 864-880` |
| `error` | `{message}` | — | `index.js:57` |

### 4.3 Estado e persistência no servidor (`roomManager.js`)

- `Map<sessionId, {campaignId, state, version, dirty}>` por processo; nunca evicta; não funciona com múltiplas instâncias.
- Persistência: `setInterval(30 s)` para todas as sessões dirty + no `disconnect`. Upsert em `board_states` com `version = memória + 1` — **sem comparação com a versão no banco**; conflita com o `PUT /board_state` do Rails (ambos incrementam).
- `GET /health` → `{ok, uptime}`.
- **Não há** checagem de que o usuário é participante da campanha nem de que é GM para `state:patch`/`state:push` (comentários dizem "Only the GM should emit this", `index.js:87,103,120`). Não há validação de payload. Ver doc 05 e decisões v2 no doc 06.
