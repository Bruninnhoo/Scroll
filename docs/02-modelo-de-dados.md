# 02 — Modelo de Dados

Modelo **atual**, tal como está no MongoDB via Mongoid (`api/app/models/`). Todo documento tem `_id` (ObjectId, serializado como string `id`), `created_at` e `updated_at`, salvo indicação. Arrays e hashes "embutidos" são campos do próprio documento — não há coleção separada. O mapeamento para PostgreSQL está no doc 06.

## 1. Diagrama ER

```mermaid
erDiagram
  USER ||--o{ INVITE_CODE : "cria"
  USER ||--o{ CHARACTER_TEMPLATE : "possui"
  USER ||--o{ CAMPAIGN : "é dono"
  USER }o--o{ CAMPAIGN : "é membro (member_ids)"
  USER ||--o{ LIBRARY : "cria"
  USER ||--o{ MARKETPLACE_LIKE : ""
  USER ||--o{ MARKETPLACE_REVIEW : ""
  RPG_SYSTEM ||--o{ CHARACTER_TEMPLATE : "define atributos"
  RPG_SYSTEM ||--o{ CAMPAIGN : ""
  RPG_SYSTEM ||--o{ LIBRARY : "opcional"
  RPG_SYSTEM ||--|{ ATTRIBUTE_DEFINITION : "embeds"
  CAMPAIGN ||--o{ CAMPAIGN_CHARACTER : ""
  CAMPAIGN ||--o{ SESSION : ""
  CAMPAIGN ||--o{ IMPORTED_CONTENT : "embeds"
  CAMPAIGN ||--o| LIBRARY : "biblioteca privada (campaign_id)"
  CHARACTER_TEMPLATE ||--o{ CAMPAIGN_CHARACTER : "instancia"
  CAMPAIGN_CHARACTER ||--o{ INVENTORY_ENTRY : "embeds"
  CAMPAIGN_CHARACTER ||--o{ JOURNAL_NOTE : "embeds"
  SESSION ||--o| BOARD_STATE : ""
  SESSION ||--o{ SCENE : ""
  SCENE ||--o{ SCENE_TOKEN : "embeds"
  LIBRARY ||--o{ LIBRARY_CREATURE : ""
  LIBRARY ||--o{ LIBRARY_ITEM : ""
  LIBRARY ||--o{ LIBRARY_SPELL : ""
  LIBRARY ||--o{ LIBRARY_MAP : ""
  LIBRARY_CREATURE ||--o{ SYSTEM_ADAPTATION : "embeds"
  LIBRARY_ITEM ||--o{ SYSTEM_ADAPTATION : "embeds"
  LIBRARY_SPELL ||--o{ SYSTEM_ADAPTATION : "embeds"
  LIBRARY_CREATURE ||--o| LIBRARY_CREATURE : "cópia (source_content_id)"
  IMPORTED_CONTENT }o--|| LIBRARY_CREATURE : "content_id (ou item/spell/map)"
  MARKETPLACE_LIKE }o--|| LIBRARY : "content_type=library"
  MARKETPLACE_REVIEW }o--|| LIBRARY : "content_type=library"
```

## 2. Entidades

Legenda de tipo: `str`, `int`, `float`, `bool`, `dt` (datetime), `oid` (ObjectId), `[ ]` array, `{ }` hash. "Obr." = validação de presença.

### 2.1 User — `user.rb`

| Campo | Tipo | Obr. | Observação |
|---|---|---|---|
| username | str | sim | único, 3–30 chars |
| email | str | sim | único, regex `URI::MailTo::EMAIL_REGEXP`; **não é normalizado** (case-sensitive no login) |
| password_digest | str | sim | bcrypt (`has_secure_password`); senha mín. 8 |
| avatar_key | str | | chave R2, subpasta `avatars` |
| invited_by_id | oid | | criador do código usado no registro |
| invite_code_used | str | | |

Índices: único `email`, único `username`. Relações: `character_templates`, `owned_campaigns`, `invite_codes`.
JSON exposto (`users_controller.rb:78-87`): `id, username, email, avatar_key, avatar_url, created_at`.

### 2.2 InviteCode — `invite_code.rb` (convite de **registro**)

| Campo | Tipo | Obr. | Observação |
|---|---|---|---|
| code | str | sim | único, `INV-` + 6 alfanuméricos maiúsculos (`:31-37`) |
| creator_id | oid | sim | |
| uses_count | int | | default 0 |
| used_by_ids | [oid] | | default [] |
| expires_at | dt | | default `now + 1h` (`:39-41`) |
| status | str | | `active` \| `expired`; marcado `expired` preguiçosamente no `index` |

Índices: único `code`; `(creator_id, created_at desc)`; `(status, expires_at)`. Sem limite de usos.

### 2.3 RpgSystem — `rpg_system.rb`

| Campo | Tipo | Obr. | Observação |
|---|---|---|---|
| name | str | sim | |
| slug | str | sim | único (`dnd-5e`, `dnd-2024`) |
| attribute_definitions | embeds_many | | ver 2.3.1 |
| creature_schema | [{ }] | | campos de schema (2.3.2) |
| item_schema | [{ }] | | idem, cada um com `category` (`weapon`/`armor`/`misc`) |
| spell_schema | [{ }] | | idem, cada um com `group` |

#### 2.3.1 AttributeDefinition (embutido, sem timestamps) — `attribute_definition.rb:4-20`

| Campo | Tipo | Default | Observação |
|---|---|---|---|
| key | str | | identificador (`strength`) |
| label | str | | rótulo pt-BR |
| group | str | | `basic` \| `ability_scores` \| `combat` |
| input_type | str | | `string` \| `integer` |
| required | bool | false | |
| default_value | any | | |
| min / max | int | | |
| options | [str] | [] | usados por `select`/`combobox` |
| behavior | str | `static` | `static` \| `select` \| `combobox` |
| rollable | bool | false | exibe botão de dados |
| formula, linked_ability | str | | **não usados** em lugar nenhum |
| resource_config | { } | {} | não usado |

Expostos ao cliente: `key,label,group,input_type,required,default_value,min,max,options,behavior,rollable` (`rpg_systems_controller.rb`).

#### 2.3.2 Campo de schema (creature/item/spell) — hash simples

`{ key, label, input_type, required, min, max, default_value, options, category, group, description }`.
`input_type` observados: `integer`, `float`, `string`/`text`, `boolean`, `array`, `select`, `multi_select`. `options` pode ser `[str]` ou `[{value,label}]`.

Conteúdo dos seeds (D&D) está transcrito no doc 07 §6.

### 2.4 CharacterTemplate (Ficha) — `character_template.rb`

| Campo | Tipo | Obr. | Observação |
|---|---|---|---|
| name | str | sim | |
| owner_id | oid | sim | User |
| system_id | oid | sim | RpgSystem |
| portrait_key | str | | R2; se vazio e `token.image_key` existe, copia (`character_templates_controller.rb:104`) |
| backstory, notes | str | | |
| attribute_values | { } | | chave → valor; validado contra `attribute_definitions` (`:24-46`): required presente; `integer` deve ser Integer dentro de min/max; `string` deve ser String |
| token | { } | {} | ver 2.4.1 |

Índice: `(owner_id, system_id)`. JSON: `id,name,system_id,portrait_key,portrait_url,backstory,notes,attribute_values,token{image_key,image_url,thumbnail_key,thumbnail_url,border_color,crop},created_at,updated_at`.

#### 2.4.1 Token (hash reutilizado em CharacterTemplate, CampaignCharacter, LibraryCreature)

`{ image_key, thumbnail_key, border_color, size, visible_to, offset_x, offset_y, crop: { offsetX, offsetY, scale } }`. Cliente produz `thumbnail` 140×140 PNG (`src/components/TokenEditor.jsx:165-203`).

### 2.5 Campaign — `campaign.rb`

| Campo | Tipo | Obr. | Observação |
|---|---|---|---|
| name | str | sim | |
| description | str | | |
| system_id | oid | sim | |
| owner_id | oid | sim | |
| invite_code | str | | 8 alfanuméricos maiúsculos, único, gerado `before_create` (`:51-59`) |
| status | str | | `active` (default) \| `on_hiatus` \| `finished` \| `archived` |
| max_players | int | | nulo = ilimitado |
| member_ids | [oid] | | default []; **não inclui o dono** |
| imported_content | [{ }] | | default []; ver 2.5.1 |
| cover_image_key | str | | R2 `campaigns` |
| tags | [str] | | default [] |

Índices: único esparso `invite_code`; `owner_id`; `member_ids`.
JSON (`campaigns_controller.rb:103-132`): `id,name,description,system_id,system_name,owner_id,invite_code,status,max_players,cover_image_key,cover_image_url,tags,member_count,is_owner,created_at,updated_at`; detalhe adiciona `members[{id,username,avatar_url,member_since}]`, `owner{id,username,avatar_url}`.

#### 2.5.1 ImportedContent (entrada de `imported_content[]`)

| Campo | Tipo | Observação |
|---|---|---|
| import_id | str | `hex(8)` — chave usada pelo cliente |
| content_type | str | `creature` \| `item` \| `spell` \| `map` (**singular**) |
| content_id | str | id do conteúdo original na biblioteca (string, não ObjectId) |
| name | str | snapshot do nome |
| thumbnail_key, image_key | str | |
| thumbnail_url, image_url | str | **presigned armazenado — expira em 8 h**; `index` re-deriva |
| library_id, library_name, library_icon_url | | ausentes em entradas legadas (`campaign_imports#create`) |
| import_mode | str | `full` \| `partial` \| `direct` |
| imported_at | str | iso8601 |
| imported_by | str | user id |
| starter | bool | só itens; default = `LibraryItem.starter_item` |
| starter_quantity | int | via `PATCH imports/:id` |
| custom_name | str | lido pelo `grant_starter_items`, nunca escrito |

`index` ainda calcula `library_total_count` (nº de docs não-cópia na biblioteca) e deduplica por `(content_type, content_id)`.

### 2.6 CampaignCharacter — `campaign_character.rb`

| Campo | Tipo | Obr. | Observação |
|---|---|---|---|
| campaign_id | oid | sim | |
| owner_id | oid | sim | deve ser dono ou membro da campanha (`:68`) |
| character_template_id | oid | sim | template deve ter `owner_id == owner_id` (`:61`) |
| current_hp | int | | |
| notes | str | | |
| token | { } | {} | copiado do template `before_create` (`:55`) |
| inventory | [{ }] | [] | ver 2.6.1 |
| journal | [{ }] | [] | ver 2.6.2 |

Índices: **único `(campaign_id, owner_id)`** (um personagem por jogador por campanha); `campaign_id`; `character_template_id`.
Callbacks: `after_create :grant_starter_items` (`:34-53`).
JSON (`campaign_characters_controller.rb:137-175`): `id,campaign_id,owner_id,character_template_id,character_name,character_display_name,system_name,portrait_url,token{...},current_hp,max_hp,notes,journal,is_mine,created_at,updated_at`; detalhe adiciona `owner_username,attribute_values`. `max_hp = attribute_values.max_hit_points`; `character_display_name = attribute_values.name`.

#### 2.6.1 InventoryEntry
`{ inventory_id: "inv_"+hex(4), import_id, name, thumbnail_key?, quantity (≥1), equipped: bool, notes }`. `index`/`create` respondem enriquecido com `thumbnail_url`.

#### 2.6.2 JournalNote
`{ note_id: "note_"+hex(3), title (≤200, obrigatório no update), content, pinned: bool, created_at, updated_at (iso8601) }`.

### 2.7 Session — `session.rb`

| Campo | Tipo | Obr. | Observação |
|---|---|---|---|
| campaign_id | oid | sim | |
| title, summary | str | | |
| status | str | | `scheduled` (default) \| `active` \| `ended` |
| session_number | int | | `max + 1` por campanha `before_create` (`:28-31`) |
| scheduled_at, started_at, ended_at | dt | | |
| attendee_ids | [oid] | | default [] |
| active_scene_id | oid | | |

Índices: único `(campaign_id, session_number)`; `(campaign_id, status)`.
JSON (`sessions_controller.rb:197-220`): `id,campaign_id,session_number,title,summary,status,scheduled_at,started_at,ended_at,duration_min,created_at,updated_at,attendee_count,is_attending,attendees[{id,username,avatar_url,is_gm}]` (Mestre primeiro).

### 2.8 BoardState — `board_state.rb`

| Campo | Tipo | Observação |
|---|---|---|
| session_id | oid | índice único |
| campaign_id | oid | |
| state | { } | JSON opaco definido pelo cliente (2.8.1) |
| version | int | default 0; `+1` a cada PUT (Rails) e a cada persist (board server) — **sem lock** |

Também escrito pelo servidor Node (`board/roomManager.js:98-110`) na mesma coleção `board_states`.

#### 2.8.1 Shape de `state` (`src/pages/Board.jsx:14-22`, `Board.jsx:146-156`)

```json
{
  "map_url": "",
  "grid": { "size": 50, "visible": true },
  "tokens": [{
    "id": "tok_xxxx | char_<campaignCharacterId>",
    "label": "", "x": 0, "y": 0, "color": "#hex | var(--gold)", "size": 1,
    "type": "player | creature", "import_id": null, "character_id": null,
    "thumbnail_url": null, "visible_to": "all", "isTest": false
  }],
  "fog_of_war": [], "markers": [], "initiative": [], "round": 1
}
```
`fog_of_war`, `markers`, `initiative`, `round` não têm UI. O Rails insere tokens `player` com `{id:"tok_"+hex(4), type, character_id, label, x:0, y:0, color, size:1, visible_to:"all"}` ao criar personagem / iniciar sessão / entrar na sessão.

### 2.9 Scene — `scene.rb`

| Campo | Tipo | Obr. | Default / Observação |
|---|---|---|---|
| session_id, campaign_id | oid | sim | |
| name | str | sim | default `"Cena N"` no controller |
| order | int | | = count na criação |
| is_active | bool | | false; primeira cena da sessão é ativada automaticamente |
| map | { } | | `{image_url, image_key, grid_type:"square", cell_size_px:70, width_cells, height_cells}`; `image_url` re-derivado de `image_key` |
| tokens | [{ }] | | ver 2.9.1 |
| spawn_point | { } | | `{x:0,y:0}` |
| settings | { } | | `{lighting:"bright", notes:""}` |

Índices: `(session_id,is_active)`, `(session_id,order)`, `campaign_id`.

#### 2.9.1 SceneToken
`{ token_id: "tok_"+hex(6), type: "creature"|"player", label, character_id, import_id, size (1), visible_to ("all"), thumbnail_url, position: {x,y}, combat_state: {hp_current,hp_max}|null }`.

### 2.10 Library — `library.rb`

| Campo | Tipo | Obr. | Observação |
|---|---|---|---|
| name | str | sim | |
| description | str | | |
| creator_id | oid | sim | |
| thumbnail_key | str | | banner 1200×375, R2 `libraries` |
| icon_key | str | | ícone 256×256 |
| tags | [str] | | |
| visibility | str | | `public` (default) \| `private` \| `unlisted` |
| campaign_id | oid | | só em bibliotecas privadas de campanha |
| system_id | oid | | nulo = genérica |
| system_name | str | | snapshot |
| stats | { } | | `{likes_count:0, reviews_count:0, reviews_avg:0.0, imports_count:0}` |

Índices: `creator_id`; `(visibility, stats.likes_count desc)`; `tags`; `(system_id, visibility)`. `has_many` dos 4 tipos com `dependent: :destroy`.
JSON (`libraries_controller.rb:117-161`): `id,name,description,thumbnail_key,thumbnail_url,icon_key,icon_url,tags,visibility,system_id,system_name,stats,liked_by_user,creator_id,created_at,updated_at,counts{creatures,items,spells,maps}`; `show` adiciona `contents{creatures[],items[],spells[],maps[]}` resumidos.

### 2.11 Conteúdo de biblioteca — campos comuns

Em `LibraryCreature`, `LibraryItem`, `LibrarySpell`, `LibraryMap`:

| Campo | Tipo | Obr. | Observação |
|---|---|---|---|
| library_id | oid | sim | |
| creator_id | oid | | |
| source_content_id | str | | id do original quando este doc é **cópia** feita por importação |
| name | str | sim | |
| description | str | | |
| thumbnail_key | str | | |
| tags | [str] | | |
| visibility | str | | default `public`; item copia da biblioteca na criação |
| stats | { } | | `likes_count, reviews_count, reviews_avg, imports_count` |

Índices: texto em `(name, description)`; `library_id`. Concerns: `R2Cleanup`, `CampaignAutoImport` (inoperante — doc 05), `CampaignImportCleanup`.

#### 2.11.1 LibraryCreature — `library_creature.rb`
Extras: `lore`, `visual_description`, `personality`, `token{}`, `size:int (1)` (células n×n), `size_label`, `creature_type`, `system_adaptations[]`.
Validação (`:42-84`): para cada adaptação com `system_id` cujo sistema tem `creature_schema`, campos `required` devem estar em `stats` (inteiro aceita Integer ou string numérica, checa min/max; string deve ser String). Erro prefixado `[adaptação N]`.

#### 2.11.2 SystemAdaptation (criatura)
```
{ system_id, system_name, stats: {chave: valor},
  actions: [{ name, type: attack|ability|reaction|legendary, description, damage, damage_type, recharge, reach, uses }],
  special_abilities: [{ name, description, uses, recharge }],
  defenses: { immunities[], resistances[], vulnerabilities[], condition_immunities[] },
  loot_table: [{ name, drop_chance (0-100) | chance, quantity, item_id }] }
```
Cliente (`src/pages/LibraryCreatureForm.jsx:111-121`) escreve `drop_chance`; strong params (`library/creatures_controller.rb`) permitem `chance` — ver doc 05.

#### 2.11.3 LibraryItem — `library_item.rb`
Extras: `category` ∈ `weapon armor potion scroll wondrous consumable misc` (allow_blank), `starter_item:bool (false)`, `system_adaptations[{system_id, system_name, stats{}, created_at}]` validado contra `item_schema`. Índice `category`.

#### 2.11.4 LibrarySpell — `library_spell.rb`
`system_adaptations[{system_id, system_name, stats{}}]` validado contra `spell_schema`. Chaves de `stats` do seed D&D: `spell_level, school, ritual, casting_time, reaction_trigger, range, component_verbal/somatic/material, material_description, material_cost, material_consumed, duration, concentration, save_attribute, damage, damage_type, healing, area_shape, area_size, half_on_save, higher_levels, classes[]`.

#### 2.11.5 LibraryMap — `library_map.rb`
Extras: `image_key` (R2 `maps`, ≤50 MB), `image_width_px`, `image_height_px`, `file_size_bytes`, `system_id`, `system_name`, `map_type` ∈ `battle_map world_map dungeon city` (allow_blank; **UI não expõe**), `grid{}`, `annotations[]` (UI não expõe). Sem `system_adaptations`.
`grid` — servidor aceita `{enabled, type, size, color, snap, offset_x, offset_y}`; cliente envia `{type: none|square|hex, cell_size}` (`src/pages/LibraryMapForm.jsx:43-49`) e o tabuleiro lê `grid_type`/`cell_size_px` da **cena**, não do mapa. Ver doc 05.

### 2.12 MarketplaceLike — `marketplace_like.rb`
`{ user_id, content_type ∈ creature|item|spell|map|library, content_id: oid }`. Único `(content_type, content_id, user_id)`. Só `library` é usado pelo cliente. `after_create/destroy` recalcula `stats` do alvo.

### 2.13 MarketplaceReview — `marketplace_review.rb`
`{ user_id, content_type, content_id, rating: int 1..5, comment, helpful_count: int (0) }`. Único por `(user, content)`. Índice `(content_type, content_id, created_at desc)`. JSON: `id,user_id,username,avatar_url,content_type,content_id,rating,comment,helpful_count,created_at,updated_at`.

### 2.14 Upload (sem entidade)
Presign devolve `{ key, upload_url }`; chave = `<subfolder>/<uuid><ext>`. Nada é persistido no servidor — a chave vive no campo `*_key` da entidade dona.

## 3. Enumerações e constantes

| Domínio | Valores | Fonte |
|---|---|---|
| Status de campanha | `active`, `on_hiatus`, `finished`, `archived` | `campaign.rb:27`; labels em `src/pages/Campaigns.jsx:59-64` |
| Status de sessão | `scheduled` → `active` → `ended` | `session.rb:19`; labels `CampaignDetail.jsx:212` |
| Status de invite code | `active`, `expired` | `invite_code.rb:23` |
| Visibilidade de biblioteca | `public`, `private`, `unlisted` | `library.rb`; `LibraryForm.jsx:453-455` |
| `content_type` de importação/like/review | `creature`, `item`, `spell`, `map` (+ `library` em like/review) — **singular** | `marketplace_like.rb`; `CampaignDetail.jsx:600-605` |
| Chaves de conteúdo em biblioteca | `creatures`, `items`, `spells`, `maps` — **plural** (rotas, `counts`, `contents`, `POST /import.content_type`) | `LibraryDetail.jsx:16-21` |
| Modo de importação | `full`, `partial`, `direct` | `library_import_service.rb`; `campaign_auto_import.rb` |
| Categoria de item | `weapon`, `armor`, `potion`, `scroll`, `wondrous`, `consumable`, `misc` | `library_item.rb:9`; labels `LibraryItemForm.jsx:9-17` |
| Tipo de mapa | `battle_map`, `world_map`, `dungeon`, `city` | `library_map.rb:9` (sem UI) |
| Tipo de ação de criatura | `attack`, `ability`, `reaction`, `legendary` | `LibraryCreatureForm.jsx:11`; labels `CreatureSheet.jsx` |
| Tipos de dano (UI) | acid, bludgeoning, cold, fire, force, lightning, necrotic, piercing, poison, psychic, radiant, slashing, thunder | `LibraryCreatureForm.jsx:14` |
| Condições (UI) | blinded, charmed, deafened, frightened, grappled, incapacitated, invisible, paralyzed, petrified, poisoned, prone, restrained, stunned, unconscious, exhaustion | `LibraryCreatureForm.jsx:15` |
| Tamanho de criatura | 1–4 células | `LibraryCreatureForm.jsx:877` |
| Tipo de grid | `none`, `square`, `hex`; presets 50/70/100 px; faixa 32–140 (form) / 20–200 (board) | `LibraryMapForm.jsx:43-49`; `Board.jsx:1109-1110` |
| Dados | d4, d6, d8, d10, d12, d20, d100 | `DiceRoller.jsx:3`; `Board.jsx:1230` |
| Grupos de atributo | `basic`, `ability_scores`, `combat` | `CharacterForm.jsx:10-16` |
| `input_type` de atributo | `string`, `integer`; `behavior` `static`/`select`/`combobox` | `attribute_definition.rb` |
| `input_type` de schema | `integer`, `float`, `string`/`text`, `boolean`, `array`, `select`, `multi_select` | Library*Form |
| Tipo de token | `player`, `creature`; `visible_to` sempre `all` | `Board.jsx:151, 631` |
| Ordenação de bibliotecas | `newest` (default), `likes`, `reviews`, `imports` | `libraries_controller.rb`; `Library.jsx:10-14` |
| Subpastas R2 | `maps images thumbnails avatars tokens campaigns monsters items spells libraries` | `uploads_controller.rb` |
| Tipos de imagem | `image/jpeg`, `image/png`, `image/webp`, `image/gif` | `r2_service.rb` |
| Eventos socket | `join_session, state:init, state:push, state:synced, state:patch, state:patched, token:move, token:moved, chat:send, chat:receive, error` | doc 03 §4 |
| Chaves `localStorage` | `scrollforge_token`, `camp_invite_visible`, `scrollforge_dice_prefs` | `AuthContext.jsx`, `CampaignDetail.jsx`, `DiceRoller.jsx` |
| Variáveis de ambiente (front) | `VITE_API_URL`, `VITE_BOARD_SOCKET_URL` | `client.js:4`, `Board.jsx:12` |

## 4. Inconsistências a normalizar na reescrita

| Problema | Onde | Decisão v2 (doc 06) |
|---|---|---|
| Identificador `id` vs `_id` — cliente faz `x.id \|\| x._id` | `ImportLibraryModal.jsx:97,100,121,161` | Sempre `id` (UUID) |
| Identificadores embutidos com nomes próprios: `import_id`, `inventory_id`, `note_id`, `token_id` | 2.5.1, 2.6.1, 2.6.2, 2.9.1 | Todos viram `id` de tabela própria |
| `content_type` singular na importação, plural nas rotas de biblioteca e em `POST /import` | §3 | Singular em todo lugar; rotas mantêm plural REST |
| `thumbnail_url`/`image_url` presigned persistidos em `imported_content` | 2.5.1 | Nunca persistir URL; sempre derivar de `*_key` |
| `grid` do mapa (`type,cell_size`) ≠ `map` da cena (`grid_type,cell_size_px`) ≠ `grid` do board state (`size,visible`) | 2.8.1, 2.9, 2.11.5 | Um único tipo `Grid {type, cellSizePx, visible}` compartilhado |
| `member_ids` não inclui o dono; `member_count` conta só membros | 2.5 | Tabela `campaign_members` com `role` (`gm`/`player`), dono incluído |
| Biblioteca privada de campanha localizada por `(creator, name == campaign.name, private)` | `library_import_service.rb:156-178` | Localizar por `campaign_id` |
| `attribute_values` sem tipagem; chaves D&D hardcoded na UI | `CharacterDetail.jsx:130-136`, `CampaignDetail.jsx:1298-1299` | `jsonb` validado por Zod gerado das `attribute_definitions`; UI 100% dirigida pelo sistema |
| `loot_table.drop_chance` (cliente) vs `chance` (strong params) | 2.11.2 | `dropChance` |
| `stats` de conteúdo e `stats` de biblioteca com mesmo nome, semântica diferente | 2.10, 2.11 | Colunas `likes_count` etc. desnormalizadas ou view |
