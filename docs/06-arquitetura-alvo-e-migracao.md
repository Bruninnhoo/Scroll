# 06 — Arquitetura Alvo e Plano de Migração

## 1. Decisão

Reescrever os três repositórios (frontend JSX, API Rails/MongoDB, board-api Node) como **um monorepo TypeScript** com **PostgreSQL**, preservando integralmente o comportamento documentado nos docs 01–03 e corrigindo os defeitos do doc 05.

### 1.1 Por que reescrever, e não refatorar

- O backend está em Ruby, linguagem que o autor não domina; a manutenção depende de terceiros.
- Dois runtimes (Ruby + Node) compartilham banco e segredo JWT sem contrato explícito; o resultado é o conflito de `version` do tabuleiro e a ausência de autorização no socket (doc 05 §1.2).
- Não existe tipagem em nenhuma das três bases. Os bugs de contrato do doc 05 §1.1 (`content_type` plural, `drop_chance`, `user.role`) são exatamente a classe de erro que um tipo compartilhado elimina em tempo de compilação.
- O modelo em documentos com arrays embutidos (`imported_content`, `inventory`, `tokens`) exige manipulação por índice e não oferece integridade referencial (doc 05 §5).

### 1.2 Stack

| Camada | Escolha | Justificativa |
|---|---|---|
| Linguagem | TypeScript 5, `strict` | Uma linguagem ponta a ponta; tipos compartilhados |
| Monorepo | pnpm workspaces + Turborepo (opcional) | `apps/web`, `apps/api`, `packages/shared` |
| Contrato | **Zod** em `packages/shared` | Schema é a fonte única: valida no servidor, tipa no cliente, gera OpenAPI |
| API HTTP | **Fastify 5** + `fastify-type-provider-zod` | Rápido, simples de explicar, validação nativa via schema; `@fastify/rate-limit`, `@fastify/cors`, `@fastify/helmet`, `@fastify/jwt` |
| Tempo real | **Socket.IO** montado no mesmo servidor Fastify | Elimina o segundo processo; autorização usa o mesmo código da API |
| ORM | **Prisma** | Gera tipos do schema; migrations versionadas; `Json` para campos opacos |
| Banco | **PostgreSQL 16** | Integridade referencial, índices únicos compostos, `jsonb` onde o shape é variável |
| Auth | JWT HS256 (`@fastify/jwt`), bcrypt (`bcryptjs`) | Mesmo modelo atual; refresh token fica fora do escopo |
| Arquivos | Cloudflare R2 via `@aws-sdk/client-s3` + `s3-request-presigner` | Mesmo fluxo presign atual |
| Frontend | React 18 + Vite + TypeScript, react-router 6, **TanStack Query** | Query resolve o refetch repetido de `rpg_systems` e o estado de loading manual |
| Testes | Vitest (unit, api com `app.inject`), Testing Library (web), Playwright (1 smoke) | |
| Lint | ESLint + `typescript-eslint` + `eslint-plugin-react-hooks`, Prettier | |
| Dev infra | `docker-compose.yml`: PostgreSQL + MinIO (S3 compatível, emula R2) | Reprodutível com um comando |
| Deploy | `apps/api`: Dockerfile multi-stage → qualquer host de container; `apps/web`: Cloudflare (mantém `wrangler.jsonc`) | |

Alternativa considerada: **NestJS** — oferece arquitetura em camadas opinada, mas adiciona decorators, DI e mais conceitos para justificar; Fastify + módulos por recurso entrega a mesma separação com menos código. **Manter MongoDB** foi descartado pelo autor em favor da integridade relacional e da facilidade de defesa acadêmica.

### 1.3 Diagrama

```mermaid
flowchart LR
  subgraph web[apps/web — React + TS]
    UI[Pages / Components] --> RQ[TanStack Query]
    RQ --> HTTP[api client tipado]
    UI --> SIO[socket.io-client]
  end
  subgraph shared[packages/shared]
    Z[Zod schemas + tipos + enums]
  end
  subgraph api[apps/api — Fastify + TS]
    Routes[Rotas por módulo] --> Svc[Services]
    WS[Socket.IO /board] --> Svc
    Svc --> Prisma
    Svc --> R2c[R2 client]
  end
  HTTP --> Routes
  SIO --> WS
  Prisma --> PG[(PostgreSQL)]
  R2c -. presign .-> R2[(Cloudflare R2)]
  UI -. PUT direto .-> R2
  web -. importa .-> shared
  api -. importa .-> shared
```

```
scrollforge/
  docker-compose.yml          postgres + minio
  package.json / pnpm-workspace.yaml
  packages/shared/src/
    enums.ts                  CampaignStatus, SessionStatus, Visibility, ContentType, ItemCategory, GridType...
    schemas/*.ts              user, campaign, session, library, creature, item, spell, map, scene, board, import, inventory, journal
    socket-events.ts          tipos de cada evento cliente↔servidor
  apps/api/src/
    app.ts                    build do Fastify (plugins, rotas, socket)
    modules/<recurso>/        routes.ts, service.ts, (repo via prisma)
    plugins/auth.ts           JWT, requireUser, requireParticipant, requireGM, requireLibraryOwner
    lib/r2.ts, lib/errors.ts
    prisma/schema.prisma, prisma/seed.ts
  apps/web/src/
    api/                      um arquivo por módulo, tipado com shared
    features/<recurso>/       páginas e componentes do módulo
    components/ui/            Modal, TagInput, SchemaFields, StatsGrid, ImageUpload
    routes.tsx                layout route com Navbar
```

## 2. Contrato v2 — o que muda em relação ao doc 03

Como os dois lados são reescritos juntos, o contrato pode ser normalizado. Tudo que não está listado aqui permanece igual (paths, semântica, mensagens de erro em pt-BR, códigos HTTP).

| # | Mudança | Motivo |
|---|---|---|
| C1 | Todo recurso tem `id` (UUID v7). Somem `_id`, `import_id`, `inventory_id`, `note_id`, `token_id` | doc 02 §4 |
| C2 | Bodies sem wrapper (`{name,…}` em vez de `{campaign:{name,…}}`) | Validação Zod direta; metade das rotas já era assim |
| C3 | Listas paginadas sempre `{data, total, page, perPage}`; listas curtas continuam array | `GET /libraries` já é assim; conteúdo de biblioteca passa a ter `total` |
| C4 | `contentType` sempre singular (`creature\|item\|spell\|map`), inclusive em `POST /campaigns/:id/import` | Corrige bug A do doc 05 |
| C5 | Erros: `{ error: string, code?: string, details?: Record<string,string[]> }` — substitui `{errors: []}` | Cliente trata um formato |
| C6 | camelCase no JSON (`maxPlayers`, `coverImageUrl`) | Convenção TS; Zod converte |
| C7 | `inviteCode` da campanha só no JSON do GM | Corrige quirk; alinha com a spec existente |
| C8 | `GET /libraries/:id` respeita visibilidade; `GET /character-templates/:id` só do dono; cenas exigem participante | doc 05 §1.2 |
| C9 | `POST /campaigns/:id/import` e `DELETE imports/*` passam a ser GM-only, como `import-library` | RN-01 |
| C10 | `GET /board-state` sempre 200 (estado vazio, `version: 0`) — sem 404 | Cliente já tolera; simplifica |
| C11 | Socket.IO no mesmo host, namespace `/board`; `join_session` verifica participação; `state:patch`/`state:push` exigem GM; payloads validados por Zod; `version` só incrementa no servidor e o cliente envia a versão base (rejeita se defasada → responde `state:init` atual) | doc 05 §1.2 |
| C12 | `POST /campaigns/:id/import` aceita `customName` e `overrides` de verdade, persistidos na cópia da biblioteca privada | Feature prometida na UI |
| C13 | `grid` único: `{ type: none\|square\|hex, cellSizePx, visible }` em mapa, cena e board state | doc 02 §4 |
| C14 | `DELETE /campaigns/:id` cascateia (FK `onDelete: Cascade`); `deleteLibrary` continua opcional | doc 05 |
| C15 | Biblioteca privada da campanha referenciada por `Campaign.privateLibraryId` | doc 05 |
| C16 | Rolagens de dados calculadas no servidor (`chat:roll {notation}` → servidor devolve `rolls/total`) | Rolagem não forjável |
| C17 | Email normalizado (`lowercase`, `trim`) no registro e login | doc 05 |
| C18 | `*_url` continuam derivados de `*_key` a cada resposta; nunca persistidos | Já é a regra; agora sem exceção |

Rate limits, JWT de 2 h, subpastas e tipos de upload, mensagens pt-BR: mantidos.

## 3. Mapeamento MongoDB → PostgreSQL

Critério: array/hash embutido vira **tabela filha** quando tem identidade própria, é consultado/alterado individualmente ou participa de regra de unicidade; vira **`jsonb`** quando o shape é definido pelo cliente ou pelo sistema de RPG (variável por linha) e só é lido/escrito inteiro.

| Origem (Mongo) | Destino (Postgres) | Tipo | Por quê |
|---|---|---|---|
| `Campaign.member_ids[]` | `campaign_members (campaign_id, user_id, role, joined_at)` | tabela | Unicidade, `member_count`, dono incluído com `role='gm'` |
| `Campaign.imported_content[]` | `campaign_imports` | tabela | Alterado individualmente (starter), dedup por `(campaign_id, content_type, content_id)` único |
| `CampaignCharacter.inventory[]` | `inventory_entries` | tabela | CRUD individual |
| `CampaignCharacter.journal[]` | `journal_notes` | tabela | CRUD individual, ordenação |
| `Session.attendee_ids[]` | `session_attendees` | tabela | Unicidade |
| `Scene.tokens[]` | `scene_tokens` | tabela | CRUD individual (`$set tokens.<idx>` some) |
| `RpgSystem.attribute_definitions` (embeds) | `attribute_definitions` | tabela | Consultado por sistema; tem chave/ordem |
| `RpgSystem.*_schema[]` | `RpgSystem.creatureSchema/itemSchema/spellSchema` | `jsonb` | Lido inteiro; shape validado por Zod `SchemaField[]` |
| `CharacterTemplate.attribute_values` | `attributeValues` | `jsonb` | Chaves dependem do sistema |
| `*.token{}` | `token` | `jsonb` | Objeto pequeno, lido inteiro; Zod `Token` |
| `LibraryCreature.system_adaptations[]` | `system_adaptations (content_type, content_id, system_id, stats jsonb, actions jsonb, special_abilities jsonb, defenses jsonb, loot_table jsonb)` | tabela + jsonb | Uma adaptação por sistema (único), `stats` variável |
| `LibraryItem/Spell.system_adaptations[]` | mesma tabela `system_adaptations` | tabela | Reuso |
| `BoardState.state` | `BoardState.state` | `jsonb` | Definido pelo cliente; Zod `BoardStateSchema` |
| `Scene.map{}`, `spawn_point{}`, `settings{}` | colunas (`mapImageKey`, `gridType`, `gridCellSizePx`, `spawnX`, `spawnY`) + `settings jsonb` | colunas | Consultados/alterados separadamente |
| `LibraryMap.grid{}` | colunas `gridType`, `gridCellSizePx` | colunas | C13 |
| `Library.stats{}`, `Library*.stats{}` | colunas `likesCount, reviewsCount, reviewsAvg, importsCount` | colunas | Ordenação por índice |
| `MarketplaceLike/Review.content_type+content_id` | mantém polimórfico `(contentType, contentId)` | colunas | Só `library` é usado; simples |
| `source_content_id` | `sourceId` (self-FK nullable) | FK | Cópias por importação |
| `InviteCode.used_by_ids[]` | `invite_code_uses (code_id, user_id)` | tabela | Ou remover — `uses_count` basta |

### 3.1 `schema.prisma` (esboço)

```prisma
generator client { provider = "prisma-client-js" }
datasource db { provider = "postgresql"; url = env("DATABASE_URL") }

enum CampaignStatus { active on_hiatus finished archived }
enum SessionStatus  { scheduled active ended }
enum Visibility     { public private unlisted }
enum ContentType    { creature item spell map }
enum ItemCategory   { weapon armor potion scroll wondrous consumable misc }
enum GridType       { none square hex }
enum MemberRole     { gm player }
enum TokenType      { player creature }

model User {
  id            String   @id @default(uuid())
  username      String   @unique
  email         String   @unique
  passwordHash  String
  avatarKey     String?
  invitedById   String?
  inviteCodeUsed String?
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt
  characterTemplates CharacterTemplate[]
  ownedCampaigns     Campaign[]
  memberships        CampaignMember[]
  libraries          Library[]
  inviteCodes        InviteCode[]
  likes              MarketplaceLike[]
  reviews            MarketplaceReview[]
}

model InviteCode {
  id        String   @id @default(uuid())
  code      String   @unique            // INV-XXXXXX
  creator   User     @relation(fields: [creatorId], references: [id], onDelete: Cascade)
  creatorId String
  usesCount Int      @default(0)
  expiresAt DateTime                     // now + 1h
  createdAt DateTime @default(now())
  @@index([creatorId, createdAt])
}

model RpgSystem {
  id             String   @id @default(uuid())
  name           String
  slug           String   @unique
  creatureSchema Json     @default("[]")
  itemSchema     Json     @default("[]")
  spellSchema    Json     @default("[]")
  attributeDefinitions AttributeDefinition[]
  characterTemplates   CharacterTemplate[]
  campaigns            Campaign[]
}

model AttributeDefinition {
  id           String    @id @default(uuid())
  system       RpgSystem @relation(fields: [systemId], references: [id], onDelete: Cascade)
  systemId     String
  key          String
  label        String
  group        String    // basic | ability_scores | combat
  inputType    String    // string | integer
  required     Boolean   @default(false)
  defaultValue Json?
  min          Int?
  max          Int?
  options      String[]  @default([])
  behavior     String    @default("static") // static | select | combobox
  rollable     Boolean   @default(false)
  position     Int       @default(0)
  @@unique([systemId, key])
}

model CharacterTemplate {
  id              String    @id @default(uuid())
  owner           User      @relation(fields: [ownerId], references: [id], onDelete: Cascade)
  ownerId         String
  system          RpgSystem @relation(fields: [systemId], references: [id])
  systemId        String
  name            String
  portraitKey     String?
  backstory       String?
  notes           String?
  attributeValues Json      @default("{}")
  token           Json      @default("{}")
  createdAt       DateTime  @default(now())
  updatedAt       DateTime  @updatedAt
  campaignCharacters CampaignCharacter[]
  @@index([ownerId, systemId])
}

model Campaign {
  id               String         @id @default(uuid())
  owner            User           @relation(fields: [ownerId], references: [id], onDelete: Cascade)
  ownerId          String
  system           RpgSystem      @relation(fields: [systemId], references: [id])
  systemId         String
  name             String
  description      String?
  inviteCode       String         @unique          // 8 alfanuméricos maiúsculos
  status           CampaignStatus @default(active)
  maxPlayers       Int?
  coverImageKey    String?
  tags             String[]       @default([])
  privateLibrary   Library?       @relation("CampaignPrivateLibrary", fields: [privateLibraryId], references: [id])
  privateLibraryId String?        @unique
  createdAt        DateTime       @default(now())
  updatedAt        DateTime       @updatedAt
  members    CampaignMember[]
  characters CampaignCharacter[]
  sessions   Session[]
  imports    CampaignImport[]
  scenes     Scene[]
  boardStates BoardState[]
}

model CampaignMember {
  campaign   Campaign   @relation(fields: [campaignId], references: [id], onDelete: Cascade)
  campaignId String
  user       User       @relation(fields: [userId], references: [id], onDelete: Cascade)
  userId     String
  role       MemberRole @default(player)
  joinedAt   DateTime   @default(now())
  @@id([campaignId, userId])
}

model CampaignImport {
  id              String      @id @default(uuid())
  campaign        Campaign    @relation(fields: [campaignId], references: [id], onDelete: Cascade)
  campaignId      String
  contentType     ContentType
  contentId       String                       // id do conteúdo original
  libraryId       String?
  importMode      String                       // full | partial | direct
  customName      String?
  overrides       Json?
  starter         Boolean     @default(false)
  starterQuantity Int?
  importedById    String
  createdAt       DateTime    @default(now())
  inventoryEntries InventoryEntry[]
  @@unique([campaignId, contentType, contentId])
  @@index([campaignId, contentType])
}

model CampaignCharacter {
  id         String            @id @default(uuid())
  campaign   Campaign          @relation(fields: [campaignId], references: [id], onDelete: Cascade)
  campaignId String
  ownerId    String
  template   CharacterTemplate @relation(fields: [templateId], references: [id], onDelete: Cascade)
  templateId String
  currentHp  Int?
  notes      String?
  token      Json              @default("{}")
  createdAt  DateTime          @default(now())
  updatedAt  DateTime          @updatedAt
  inventory  InventoryEntry[]
  journal    JournalNote[]
  @@unique([campaignId, ownerId])
}

model InventoryEntry {
  id          String            @id @default(uuid())
  character   CampaignCharacter @relation(fields: [characterId], references: [id], onDelete: Cascade)
  characterId String
  import      CampaignImport    @relation(fields: [importId], references: [id], onDelete: Cascade)
  importId    String
  name        String
  quantity    Int               @default(1)
  equipped    Boolean           @default(false)
  notes       String?
  @@unique([characterId, importId])
}

model JournalNote {
  id          String            @id @default(uuid())
  character   CampaignCharacter @relation(fields: [characterId], references: [id], onDelete: Cascade)
  characterId String
  title       String            @default("")
  content     String            @default("")
  pinned      Boolean           @default(false)
  createdAt   DateTime          @default(now())
  updatedAt   DateTime          @updatedAt
  @@index([characterId, pinned, updatedAt])
}

model Session {
  id            String        @id @default(uuid())
  campaign      Campaign      @relation(fields: [campaignId], references: [id], onDelete: Cascade)
  campaignId    String
  sessionNumber Int
  title         String?
  summary       String?
  status        SessionStatus @default(scheduled)
  scheduledAt   DateTime?
  startedAt     DateTime?
  endedAt       DateTime?
  activeSceneId String?
  createdAt     DateTime      @default(now())
  updatedAt     DateTime      @updatedAt
  attendees  SessionAttendee[]
  scenes     Scene[]
  boardState BoardState?
  @@unique([campaignId, sessionNumber])
  @@index([campaignId, status])
}

model SessionAttendee {
  session   Session  @relation(fields: [sessionId], references: [id], onDelete: Cascade)
  sessionId String
  userId    String
  joinedAt  DateTime @default(now())
  @@id([sessionId, userId])
}

model BoardState {
  session    Session  @relation(fields: [sessionId], references: [id], onDelete: Cascade)
  sessionId  String   @id
  campaign   Campaign @relation(fields: [campaignId], references: [id], onDelete: Cascade)
  campaignId String
  state      Json     @default("{}")
  version    Int      @default(0)
  updatedAt  DateTime @updatedAt
}

model Scene {
  id             String   @id @default(uuid())
  session        Session  @relation(fields: [sessionId], references: [id], onDelete: Cascade)
  sessionId      String
  campaign       Campaign @relation(fields: [campaignId], references: [id], onDelete: Cascade)
  campaignId     String
  name           String
  position       Int      @default(0)
  isActive       Boolean  @default(false)
  mapImageKey    String?
  gridType       GridType @default(square)
  gridCellSizePx Int      @default(70)
  spawnX         Int      @default(0)
  spawnY         Int      @default(0)
  settings       Json     @default("{}")
  createdAt      DateTime @default(now())
  updatedAt      DateTime @updatedAt
  tokens SceneToken[]
  @@index([sessionId, isActive])
}

model SceneToken {
  id           String    @id @default(uuid())
  scene        Scene     @relation(fields: [sceneId], references: [id], onDelete: Cascade)
  sceneId      String
  type         TokenType @default(creature)
  label        String
  characterId  String?
  importId     String?
  size         Int       @default(1)
  visibleTo    String    @default("all")
  thumbnailKey String?
  x            Int       @default(0)
  y            Int       @default(0)
  combatState  Json?
}

model Library {
  id           String     @id @default(uuid())
  creator      User       @relation(fields: [creatorId], references: [id], onDelete: Cascade)
  creatorId    String
  systemId     String?
  name         String
  description  String?
  thumbnailKey String?
  iconKey      String?
  tags         String[]   @default([])
  visibility   Visibility @default(public)
  likesCount   Int        @default(0)
  reviewsCount Int        @default(0)
  reviewsAvg   Float      @default(0)
  importsCount Int        @default(0)
  createdAt    DateTime   @default(now())
  updatedAt    DateTime   @updatedAt
  campaign  Campaign?  @relation("CampaignPrivateLibrary")
  creatures LibraryCreature[]
  items     LibraryItem[]
  spells    LibrarySpell[]
  maps      LibraryMap[]
  @@index([visibility, likesCount])
  @@index([systemId, visibility])
}

// Campos comuns repetidos em cada tabela de conteúdo (Prisma não tem herança)
model LibraryCreature {
  id                String   @id @default(uuid())
  library           Library  @relation(fields: [libraryId], references: [id], onDelete: Cascade)
  libraryId         String
  creatorId         String
  source            LibraryCreature?  @relation("CreatureCopy", fields: [sourceId], references: [id], onDelete: SetNull)
  sourceId          String?
  copies            LibraryCreature[] @relation("CreatureCopy")
  name              String
  description       String?
  lore              String?
  visualDescription String?
  personality       String?
  thumbnailKey      String?
  token             Json     @default("{}")
  size              Int      @default(1)
  tags              String[] @default([])
  visibility        Visibility @default(public)
  importsCount      Int      @default(0)
  createdAt         DateTime @default(now())
  updatedAt         DateTime @updatedAt
  adaptations SystemAdaptation[]
  @@index([libraryId])
}

model LibraryItem {
  id           String   @id @default(uuid())
  library      Library  @relation(fields: [libraryId], references: [id], onDelete: Cascade)
  libraryId    String
  creatorId    String
  sourceId     String?
  name         String
  description  String?
  thumbnailKey String?
  category     ItemCategory?
  starterItem  Boolean  @default(false)
  tags         String[] @default([])
  visibility   Visibility @default(public)
  importsCount Int      @default(0)
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt
  adaptations SystemAdaptation[]
  @@index([libraryId, category])
}

model LibrarySpell {
  id           String   @id @default(uuid())
  library      Library  @relation(fields: [libraryId], references: [id], onDelete: Cascade)
  libraryId    String
  creatorId    String
  sourceId     String?
  name         String
  description  String?
  thumbnailKey String?
  tags         String[] @default([])
  visibility   Visibility @default(public)
  importsCount Int      @default(0)
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt
  adaptations SystemAdaptation[]
  @@index([libraryId])
}

model LibraryMap {
  id             String   @id @default(uuid())
  library        Library  @relation(fields: [libraryId], references: [id], onDelete: Cascade)
  libraryId      String
  creatorId      String
  sourceId       String?
  name           String
  description    String?
  imageKey       String
  thumbnailKey   String?
  gridType       GridType @default(square)
  gridCellSizePx Int      @default(70)
  tags           String[] @default([])
  visibility     Visibility @default(public)
  importsCount   Int      @default(0)
  createdAt      DateTime @default(now())
  updatedAt      DateTime @updatedAt
  @@index([libraryId])
}

model SystemAdaptation {
  id               String      @id @default(uuid())
  contentType      ContentType
  systemId         String?                       // null = genérico
  systemName       String?
  stats            Json        @default("{}")
  actions          Json        @default("[]")    // só criatura
  specialAbilities Json        @default("[]")
  defenses         Json        @default("{}")
  lootTable        Json        @default("[]")
  creature   LibraryCreature? @relation(fields: [creatureId], references: [id], onDelete: Cascade)
  creatureId String?
  item       LibraryItem?     @relation(fields: [itemId], references: [id], onDelete: Cascade)
  itemId     String?
  spell      LibrarySpell?    @relation(fields: [spellId], references: [id], onDelete: Cascade)
  spellId    String?
  @@unique([creatureId, systemId])
  @@unique([itemId, systemId])
  @@unique([spellId, systemId])
}

model MarketplaceLike {
  id          String   @id @default(uuid())
  user        User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  userId      String
  contentType String   // library | creature | item | spell | map
  contentId   String
  createdAt   DateTime @default(now())
  @@unique([contentType, contentId, userId])
}

model MarketplaceReview {
  id          String   @id @default(uuid())
  user        User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  userId      String
  contentType String
  contentId   String
  rating      Int      // 1..5 (CHECK via migration)
  comment     String?
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  @@unique([contentType, contentId, userId])
  @@index([contentType, contentId, createdAt])
}
```

Regras que ficam no serviço, não no schema: validação de `attributeValues` contra `AttributeDefinition`; validação de `stats` de adaptação contra `*Schema`; transições de status; unicidade de sessão ativa por campanha e cena ativa por sessão (índice parcial via migration SQL: `CREATE UNIQUE INDEX ... WHERE status='active'`).

### 3.2 Seed

`apps/api/prisma/seed.ts` transcreve os dois sistemas de `api/lib/tasks/seed_system.rake` e `spell_schema.rake` (conteúdo integral no doc 07 §6). Deve ser idempotente (`upsert` por `slug`).

### 3.3 Migração de dados (opcional, fase 0)

Só se houver dados de produção a preservar. Script único `scripts/migrate-mongo.ts`: `mongoexport` de cada coleção → transformar (ObjectId → UUID com tabela de mapeamento, arrays embutidos → linhas filhas, `content_type` para singular, descartar `*_url`) → `prisma.$transaction` de inserts. Testar contra um dump; não precisa ser incremental.

## 4. Plano de migração em fases

**Estado em 2026-10-08:** fases 1 a 5 concluídas (`pnpm test` verde com `docker compose up -d`; presign validado contra o MinIO). Fase 6 implementada — `apps/web` em TS com todas as páginas do doc 04 §5 portadas, `tsc` e build verdes —, mas ainda **sem validação página a página no navegador** contra a API (critério de pronto da fase). Próximo passo: esse smoke manual; depois, fase 7.

Decisões tomadas na fase 6, além do contrato v2: CSS dividido mecanicamente por seção do `index.css` original (`apps/web/src/styles/NN-secao.css`, importados na ordem original porque a cascata depende dela), com as mesmas classes globais — CSS Modules ficou de fora, pois exigiria renomear cada classe de ~13,6 mil linhas sem ganho funcional; `fetch` nativo no lugar do axios; só o 401 com `code: 'unauthorized'` desloga (o 401 de "senha atual incorreta" não); Navbar única num layout route; componentes extraídos: `Modal`, `TagInput`, `TokenEditor` (nada sobe antes de "Aplicar"), `ImportLibraryModal`, `StatsGrid` (ficha e "Minha Ficha" dirigidas por `attributeDefinitions`), `library-forms/*` (`SchemaFields`, `KeyValueEditor`, `AdaptationCard`, `ImageField`); chaves internas das adaptações em camelCase (`damageType`, `conditionImmunities`, `dropChance`). O protocolo do `/board` ganhou, a partir do primeiro cliente real: ack por emissão (`BoardAck`; em `version_conflict` o ack já traz o estado atual para o rebase), `token:add`/`token:remove` sem versão base e `state:patch` sem versão base quando não troca a lista de tokens — movimentos de jogadores incrementam a versão e, sem isso, toda edição do Mestre colidia; `state:synced` com `fromUserId: null` marca escrita do servidor. Na API: o detalhe e as rotas de conteúdo de biblioteca alheia passaram a esconder itens `private`/`unlisted` (vazavam antes); a listagem de bibliotecas traz `counts` por tipo; o personagem de campanha traz `systemId`.

Decisões tomadas na fase 5, além do contrato v2: o Postgres é a única fonte do estado do tabuleiro — não há cache em memória (some o `roomManager`, e com ele o `Map` sem evicção e o limite de uma instância); toda escrita, REST ou socket, passa por `mutateBoard`, que trava a linha com `SELECT … FOR UPDATE`, então escritores da mesma sessão fazem fila no banco e cada escrita aceita incrementa `version` exatamente uma vez; `token:move` também incrementa a versão, e `token:moved` passou a levar `version` para o cliente acompanhá-la por qualquer evento; `PUT /board-state` segue as regras do `state:push` (Mestre, `baseVersion` atual, 409 `version_conflict` se defasado) e já avisa a sala com `state:synced`, então o cliente não precisa mais do par PUT + `state:push`; o token de jogador no board usa o id do personagem de campanha (inserção idempotente) e `ownerId` decide quem pode movê-lo; cenas expõem as colunas planas (`mapImageKey`, `gridType`, `gridCellSizePx`, `spawnX`, `spawnY`) em vez dos hashes `map`/`spawn_point`; `PATCH` de cena com `tokens` substitui a lista inteira; ativar cena **copia** os tokens de jogador para a nova (como o `SceneActivationService`) e não altera o board state — carregar a cena no tabuleiro continua sendo do cliente; `DiceNotation` aceita de 1 a 99 dados.

Decisões tomadas na fase 4, além do contrato v2: `SystemAdaptation` fica polimórfica mesmo (3 FKs opcionais) — uma tabela por tipo só duplicaria as cinco colunas `jsonb`; os quatro tipos de conteúdo compartilham um único módulo de rotas dirigido por tabela (`CONTENT` em `libraries/service.ts`), porque só mudam tabela, FK da adaptação e schema de validação; RN-13 vale igual para `private` e `unlisted` (ambas 404 para terceiros), então `unlisted` hoje só se diferencia de `private` se voltarmos a expor link direto; `likesCount`/`reviewsCount`/`reviewsAvg` são recontados a cada curtida ou avaliação, não incrementados; a cópia na biblioteca privada é quem recebe `customName`/`overrides`, e `overrides` só alcança colunas que a cópia já tem; `SchemaField` usa `inputType` (não `type`), alinhado a `AttributeDefinition` e ao seed do doc 07 §4.

Decisões tomadas na fase 3, além do contrato v2: o dono entra em `campaign_members` com `role: 'gm'`, e `memberCount` conta só `player` para preservar a semântica de `maxPlayers`; sair da campanha leva junto o personagem do jogador; RF-P03 (token nos tabuleiros) ficou para a fase 5, junto com o board — feito.

Cada fase termina com critério de pronto verificável. Ordem escolhida para que cada fase entregue algo testável ponta a ponta e reutilize o que veio antes.

| Fase | Entrega | Critério de pronto |
|---|---|---|
| **0** (opcional) | Script de migração Mongo → Postgres | Dump de produção importado sem erros; contagens batem |
| **1 — Fundação** | Monorepo pnpm; `docker-compose.yml` (Postgres, MinIO); `.env.example` por app; ESLint/Prettier; `packages/shared` com **todos** os enums e schemas Zod do doc 02 e tipos dos eventos socket; `apps/api` com Fastify, Prisma, `schema.prisma`, seed, plugin de auth, tratamento de erros (C5), rate limit, CORS, helmet, `GET /health` | `pnpm dev` sobe API e banco; `pnpm test` roda; seed cria os 2 sistemas |
| **2 — Identidade** | Módulos `auth`, `users`, `invite-codes`, `rpg-systems`, `uploads` (presign R2/MinIO) | RF-A01..A07, RF-S01, RF-U01..U04 com testes de API (`app.inject`) para cada RN |
| **3 — Fichas e campanhas** | `character-templates` (validação por `attributeDefinitions`), `campaigns` (join/leave, status, cascata), `campaign-members`, `campaign-characters` (starter items, um por jogador) | RF-F, RF-C, RF-P; testes das RN-01..05, RN-10 |
| **4 — Bibliotecas** | `libraries`, 4 tipos de conteúdo, `system-adaptations` (validação por schema), `likes`, `reviews` (recalc de stats), `campaign-imports` (`LibraryImportService` reescrito com biblioteca privada por FK, `customName`/`overrides`), `inventory`, `journal` | RF-B, RF-M, RF-I; testes de dedup (RN-15), visibilidade (RN-13), starter (RN-08) |
| **5 — Sessões e tabuleiro** | `sessions` (start/end/join, tokens garantidos), `scenes` + `scene-tokens` (`SceneActivationService`), `board-state` com lock otimista, Socket.IO `/board` com autorização e validação, rolagem no servidor (C16) | RF-Se, RF-T; teste de integração com 2 clientes socket (GM move, jogador recebe; jogador tenta `state:push` → rejeitado) |
| **6 — Web** | `apps/web` em TS. Ordem: `api/` tipado com shared + TanStack Query → layout route com Navbar → auth/perfil → fichas → campanhas → bibliotecas → sessões/tabuleiro. Extrair `Modal`, `TagInput`, `SchemaFields`, `StatsGrid`, `ImageUpload`, `useRpgSystems`. Ficha e "Minha Ficha" 100% dirigidas por `attributeDefinitions`. Corrigir todos os itens do doc 05 §1.3. CSS: dividir `index.css` por feature (CSS Modules), manter tokens | Cada página da tabela do doc 04 §5 funciona contra a nova API; landing sem promessas não implementadas |
| **7 — Qualidade e entrega** | Testes: 1 por RN no back, smoke por página no front, 1 Playwright (registro → campanha → sessão → tabuleiro); CI (lint, typecheck, test); Dockerfile da API; deploy web no Cloudflare; OpenAPI gerado do Zod servido em `/docs`; atualizar estes documentos | CI verde; ambiente de produção no ar; docs 02/03 apontando para o código novo |

Estimativa relativa de esforço: fases 1–2 pequenas; 3–4 médias; 5 média-alta (socket); 6 a maior (volume de UI); 7 pequena.

## 5. Riscos e fora de escopo

| Risco | Mitigação |
|---|---|
| `CampaignDetail` (1.708 linhas) e `Board` (1.288) concentram regras não documentadas em detalhe | Docs 03/04 listam as regras; portar em partes (abas/painéis) com smoke test por parte |
| Modelagem de `SystemAdaptation` polimórfica em Prisma (3 FKs opcionais) | ~~Decidir na fase 4~~ — resolvido na fase 4: mantida polimórfica |
| Lock otimista do tabuleiro muda o protocolo do socket (C11) | Cliente envia `baseVersion`; servidor responde `state:init` em conflito; testar com 2 clientes |
| Perda de comportamento não capturado | Manter os repositórios antigos como referência até o fim da fase 7 |

**Fora de escopo** da reescrita (candidatos a trabalhos futuros): névoa de guerra, iniciativa/rodadas, marcadores, linha do tempo, wiki, grimório do jogador, voz, refresh token, papéis globais/moderação, i18n.
