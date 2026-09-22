# 04 — Arquitetura Atual: Frontend

Repositório `TG/` (idêntico a `front/front-scrollforge`). ~14.800 linhas de JSX/JS + 13.659 linhas de CSS.

## 1. Stack e build

| Item | Valor | Fonte |
|---|---|---|
| Framework | React 18.3, JSX sem TypeScript, sem PropTypes | `package.json` |
| Roteamento | react-router-dom 6.24 | `src/App.jsx` |
| HTTP | axios 1.7 com interceptors | `src/api/client.js` |
| Tempo real | socket.io-client 4.8 (só no tabuleiro) | `src/pages/Board.jsx:3` |
| Recorte de imagem | react-easy-crop 5.5 (biblioteca: banner/ícone); recorte próprio em canvas no `TokenEditor` | `src/pages/LibraryForm.jsx`, `src/components/TokenEditor.jsx` |
| Build | Vite 6 + `@vitejs/plugin-react` + `@cloudflare/vite-plugin` | `vite.config.js` |
| Deploy | Cloudflare Workers assets, SPA fallback, `nodejs_compat` | `wrangler.jsonc` |
| Testes | Vitest 2 + jsdom + Testing Library + jest-dom | `vite.config.js:11-19` |
| Lint / formatação | **nenhum** (sem ESLint, Prettier, tsconfig) | — |
| Fontes | Google Fonts: Cinzel Decorative, Cinzel, Lora | `index.html:11` |
| Variáveis de ambiente | `VITE_API_URL`, `VITE_BOARD_SOCKET_URL` (sem `.env.example`) | `client.js:4`, `Board.jsx:12` |

Scripts: `dev`, `build`, `preview` (build + `wrangler dev`), `test`, `test:run`, `test:coverage`, `deploy` (build + `wrangler deploy`).

## 2. Estrutura

```
src/
  main.jsx            StrictMode + App + index.css
  App.jsx             BrowserRouter > AuthProvider > ToastProvider > Routes
  index.css           único stylesheet global (13.659 linhas)
  api/                um módulo por recurso, todos sobre client.js (axios)
  contexts/           AuthContext (user, login, register, logout, updateProfile), ToastContext
  components/         compartilhados + campaign/ (Inventory, Journal) + library/ (cards e modais de importação)
  pages/              uma por rota (22 arquivos)
  test/               setup.js (jest-dom), utils.jsx (renderWithRouter — não usado)
  __tests__/          3 arquivos
public/               favicon.svg, assets/images (hero, d20, molten-gold)
```

```mermaid
flowchart TB
  subgraph Browser
    Pages --> Contexts[AuthContext / ToastContext]
    Pages --> Components
    Pages --> API[src/api/*.js]
    Components --> API
    API --> Client[client.js axios + JWT]
    Board[pages/Board.jsx] --> Socket[socket.io-client]
    Pages --> Uploads[api/uploads.js]
  end
  Client --> Rails[(API Rails /api/v1)]
  Socket --> Node[(board-api :4000)]
  Uploads -- presign --> Rails
  Uploads -- PUT --> R2[(Cloudflare R2)]
```

## 3. Rotas (`src/App.jsx`)

Provider tree em `App.jsx:27-31`. Tudo exceto `/`, `/login`, `/register` está dentro de `<ProtectedRoute>` (`src/components/ProtectedRoute.jsx`: tela "Abrindo o Portal..." enquanto `loading`, `<Navigate to="/login">` sem usuário). Não há papéis por rota; GM/jogador é decidido na página via `campaign.is_owner`.

| Path | Página | Observação |
|---|---|---|
| `/` | `Landing` | pública |
| `/login`, `/register` | `Login`, `Register` | públicas |
| `/dashboard` | `Dashboard` | hub estático |
| `/profile` | `Profile` | |
| `/characters`, `/characters/new`, `/characters/:id`, `/characters/:id/edit` | `Characters`, `CharacterForm`, `CharacterDetail`, `CharacterForm` | |
| `/campaigns`, `/campaigns/new`, `/campaigns/:id`, `/campaigns/:id/edit` | `Campaigns`, `CampaignForm`, `CampaignDetail`, `CampaignForm` | |
| `/campaigns/:campaignId/sessions/:sessionId/board` | `Board` | |
| `/library`, `/library/new`, `/library/:libraryId`, `/library/:libraryId/edit` | `Library`, `LibraryForm`, `LibraryDetail`, `LibraryForm` | |
| `/library/:libraryId/{creatures,items,spells,maps}/new` e `/:id/edit` | `LibraryCreatureForm`, `LibraryItemForm`, `LibrarySpellForm`, `LibraryMapForm` | |
| `*` | `<Navigate to="/" replace>` | |

## 4. Camada de API (`src/api/`)

| Módulo | Export | Cobre |
|---|---|---|
| `client.js` | `client` | baseURL, Bearer, remove `Content-Type` em FormData, 401 → evento `scrollforge:unauthorized` |
| `rpgSystems.js` | `rpgSystemsApi.list` | `GET /rpg_systems` |
| `characterTemplates.js` | `characterTemplatesApi` | CRUD `/character_templates` |
| `campaigns.js` | `campaignsApi` | CRUD, `join`, `leave`, imports (`listImports`, `removeImport`, `removeImportsByLibrary`, `updateImport`), inventário, diário |
| `campaignCharacters.js` | `campaignCharactersApi` | CRUD |
| `sessions.js` | `sessionsApi` | CRUD + `start`, `end`, `join`, `leave` |
| `scenes.js` | `scenesApi` | list/create/update/delete/activate/addToken/removeToken |
| `boardState.js` | `boardStateApi` | `get`, `save`, `uploadMap` (**rota inexistente no backend**) |
| `uploads.js` | `uploadsApi.presign`, `uploadToR2` | presign + PUT direto |
| `inviteCodes.js` | `inviteCodesApi.generate` | |
| `library.js` | `libraryApi`, `getListFn`, `getDetailFn`, `getCrudFns` | bibliotecas, 4 tipos de conteúdo, likes, reviews, `importToCampaign`, `importLibrary` |

Todas as funções devolvem `AxiosResponse<any>`; as páginas leem `res.data` e, em alguns pontos, fazem *hedging* de formato (`res.data?.data || res.data`, `x.id || x._id`).

## 5. Páginas

| Página (linhas) | Propósito | API | Regras / detalhes |
|---|---|---|---|
| `Landing.jsx` (309) | Pitch, carrossel de 3 features (8 s), CTA, `RuneCanvas` | — | Reveal por `IntersectionObserver` |
| `Login.jsx` (148) | Email + senha | `useAuth().login` | Ambos obrigatórios; erro de `err.response.data.error` |
| `Register.jsx` (217) | Wizard 2 passos: username/email → código de convite/senha | `useAuth().register` | Exibe `errors[]` ou `error` |
| `Dashboard.jsx` (196) | Cards Campanhas/Fichas/Biblioteca, ações rápidas, "em breve" | — | "Aventureiro desde {mês ano}" |
| `Profile.jsx` (308) | Editar username/email/avatar/senha; excluir conta | `updateProfile`, `uploadsApi.uploadToR2(file,'avatars',avatar_key)`, `DELETE /users/me` | Envia só campos alterados; `current_password` obrigatório ao trocar email/senha; bug `setSuccess` (doc 05) |
| `Characters.jsx` (105) | Grade de fichas | `characterTemplatesApi.list` | Card mostra `attribute_values.{class_name,race,level}` |
| `CharacterForm.jsx` (459) | Ficha dinâmica por sistema | `rpgSystemsApi.list`, `characterTemplatesApi.get/create/update` | `GROUP_ORDER` basic/ability_scores/combat; `AttrInput` por `behavior`/`input_type`; clamp min/max no blur; validação client-side; `DiceRoller` com `onUse`; `TokenEditor` |
| `CharacterDetail.jsx` (187) | Leitura da ficha; exclusão em dois cliques | `characterTemplatesApi.get/delete` | **Chaves D&D hardcoded** (`:130-136`) |
| `Campaigns.jsx` (552) | Abas Ativas/Arquivadas, entrar por código, menu por card | `campaignsApi.list/join/update/delete/leave` | `STATUS_META`, `RoleBadge`, gradiente por `name.charCodeAt(0)%6`; modal de exclusão com `delete_library` |
| `CampaignForm.jsx` (356) | Criar/editar | `rpgSystemsApi.list`, `campaignsApi.get/create/update`, `uploadToR2(...,'campaigns')` | `TagInput`; `max_players ≥ 1`; `status` só em edição; capa drag-drop |
| `CampaignDetail.jsx` (1708) | Hub da campanha | `campaignsApi.get/listImports/updateImport/removeImport/removeImportsByLibrary/delete/leave`, `campaignCharactersApi.*`, `sessionsApi.*`, `libraryApi.listLibraries` | `isReadOnly`, `isOnHiatus`, `myChar`; `Facepile`; código de convite mascarado (`localStorage.camp_invite_visible`); abas GM × jogador; `AddCharModal`, `EditCharModal`, `SessionModal`; `TypedImportsTab` + `StarterToggle`; `ImportFromLibrarySection` (busca 400 ms, categorias); `InventoryPanel`, `JournalPanel` |
| `Board.jsx` (1288) | Tabuleiro virtual | `campaignsApi.get/listImports`, `sessionsApi.get/join/start`, `boardStateApi.get/save`, `campaignCharactersApi.list`, `scenesApi.*`, socket | `DEFAULT_STATE`; carga em paralelo; tokens da cena só se `version===0`; socket (doc 03 §4); autosave 1,5 s; pan/zoom; sidebar esquerda (participantes, chat) redimensionável 160–420 px; "Bancada" GM (cenas, mapas, grimório, fichas); barra de dados; código morto: `AddInitiativeForm`, `handleMapUpload`, `handleJoinAndGo`, `toggleTestToken` |
| `Library.jsx` (269) | Marketplace | `libraryApi.listLibraries/like/unlike`, `rpgSystemsApi.list` | Estado na URL (`q, system_id, tags, sort, tab, page`); debounce 400 ms; like otimista |
| `LibraryForm.jsx` (485) | Criar/editar biblioteca | `libraryApi.getLibrary/createLibrary/updateLibrary`, `uploadToR2(...,'libraries')` | Banner 1200×375 (16:5, JPEG .85) e ícone 256×256 (JPEG .9) via react-easy-crop; ≤10 MB |
| `LibraryDetail.jsx` (1038) | Biblioteca + abas de conteúdo + reviews | `libraryApi.*`, `campaignsApi.list` (para importar) | `isOwner = creator_id === user.id`; `isGM = user.role==='gm' \|\| user.is_gm` (**campos inexistentes no User** → botão "Importar" por item nunca aparece); `MapViewerModal` (hex em canvas); `ReviewsSection`; `ImportModal` local (quebrado — doc 05) |
| `LibraryCreatureForm.jsx` (1058) | Criatura | `getCrudFns('creatures')`, `rpgSystemsApi.list`, `uploadToR2(...,'monsters')` | Abas Casca / Mecânicas / Adaptações; arte 512×512; `TokenEditor` com "usar arte como base"; `size` 1–4; `KeyValueEditor` sem schema; enums `ACTION_TYPES`, `DAMAGE_TYPES`, `CONDITIONS` |
| `LibraryItemForm.jsx` (629) | Item | idem `'items'` | `CATEGORIES`; `starter_item`; `SchemaField` filtrado por `field.category` |
| `LibrarySpellForm.jsx` (756) | Magia | idem `'spells'` | `SPELL_GROUPS`; `SchemaField` boolean/select/multi_select/text/integer |
| `LibraryMapForm.jsx` (618) | Mapa | idem `'maps'`, `uploadToR2(...,'maps')` | Imagem obrigatória ≤50 MB; grid none/square/hex, presets 50/70/100, slider 32–140; preview em canvas |

## 6. Componentes compartilhados

| Componente (linhas) | Props | Responsabilidade | API |
|---|---|---|---|
| `Navbar` (179) | `transparent` | Links, avatar dropdown, drawer mobile, abre `InviteCodeModal`. Renderizado por 16 páginas individualmente | — |
| `ProtectedRoute` (20) | `children` | Guard de autenticação | — |
| `ConfirmModal` (44) | `title,message,confirmLabel,cancelLabel,danger,onConfirm,onCancel` | Confirmação genérica (portal) | — |
| `ImageLoader` (41) | `src,alt,className,wrapperClass,style,fallback` | Estado loading/loaded/error | — |
| `RuneCanvas` (89) | — | 45 runas flutuantes em canvas (landing/login/register) | — |
| `InviteCodeModal` (200) | `isOpen,onClose` | Gera e copia código de registro | `inviteCodesApi.generate` |
| `DiceRoller` (241) | `open,label,defaultSides,defaultCount,defaultDrop,onUse,onClose` | Rolagem animada, presets, prefs em `localStorage.scrollforge_dice_prefs` | — |
| `TokenEditor` (382) | `value,onChange,externalSrc,artUrl,artKey` | Popover + modal de recorte circular (zoom 0,2–15×), gera PNG 140×140 | `uploadsApi.uploadToR2(...,'tokens')` ×2 |
| `CreatureSheet` (314) | `creature,onClose` | Ficha de criatura (todas as adaptações) | — |
| `ItemSheet` (179) | `item,onClose` | Ficha de item com labels do `item_schema` | `rpgSystemsApi.list` |
| `SpellSheet` (293) | `spell,onClose` | Ficha de magia | `rpgSystemsApi.list` |
| `campaign/InventoryPanel` (350) | `campaignId,characterId,importedItems,isGM` | Lista, `AddItemModal`, quantidade, equipar, notas, remoção 2 cliques | `campaignsApi.listInventory/addInventoryItem/updateInventoryItem/removeInventoryItem` |
| `campaign/JournalPanel` (314) | `campaignId,characterId,isOwner` | Lista, busca, editor com autosave 800 ms, fixar, excluir | `campaignsApi.getJournal/createNote/updateNote/deleteNote` |
| `library/LibraryCard` (159) | `library,onLike,preselectedCampaignId,onSystemClick,onTagClick` | Card do marketplace; abre `ImportLibraryModal` | — |
| `library/ImportLibraryModal` (405) | `library,onClose,preselectedCampaignId` | Wizard: campanha → modo full/partial com checkboxes; remove desmarcados | `campaignsApi.list/listImports/removeImport`, `libraryApi.getLibrary/importLibrary` |
| `library/ImportModal` (171) | `isOpen,onClose,contentType,contentId,contentName` | Importar item único com nome/overrides JSON (**não usado** — `LibraryDetail` tem cópia própria) | `campaignsApi.list`, `libraryApi.importToCampaign` |

Padrão de modal repetido à mão em 6 componentes: listener de Escape, `document.body.style.overflow='hidden'`, fechar no backdrop, `createPortal`.

## 7. Estado e contextos

- `AuthContext` (`src/contexts/AuthContext.jsx`): `{user, loading, login, register, logout, updateProfile}`; bootstrap via `GET /users/me`; escuta `scrollforge:unauthorized`.
- `ToastContext`: `toast.success/error/info(title, message)`, 4 s, ícones ✦ ✗ ◈. Objeto `toast` recriado a cada render (doc 05).
- Sem gerenciador global além disso; cada página carrega seus dados com `useEffect` + `useState`. `campaignId`/`isOwner`/`isGM` são passados por props até 3 níveis.

## 8. Estilo

- **Um arquivo**: `src/index.css`, 13.659 linhas, 48 seções `/* ===== */`, 34 `@keyframes`, 15 `@media`, 29 `!important`. Sem CSS Modules, sem Tailwind, sem pré-processador.
- **Tokens** (`index.css:10-54`): fundos `--bg-void #060305` … `--bg-card`; dourado `--gold-bright #f2d06b`, `--gold #c9a84c`, `--gold-dim #7d6830`; carmesim `--crimson #c84b31`; texto `--text-bright #f5e8d0` → `--text-muted #6d5540`; bordas em alfa de dourado; `--font-brand/heading/body`; sombras; transições `--t-fast/base/slow`. Sem escala de espaçamento, raio ou z-index.
- **Classes**: kebab-case com prefixo por feature (`creature-sheet-…`, `journal-note-item--active`); modificadores ora `--active` ora `.active`/`.open`. Utilitários globais: `.btn*`, `.form-*`, `.lib-tag`, `.cc-modal*`.
- Inline styles frequentes (`InventoryPanel` 20, `CampaignDetail` 21, `Library*Form` 15–19). `var(--color-accent)` usado sem ser definido.
- Ícones: runas Elder Futhark em texto (ᛟ marca, ᛚ campanhas, ᚱ biblioteca…).

## 9. Testes

| Arquivo | Casos | Cobre |
|---|---|---|
| `__tests__/pages/CampaignDetail.readonly.test.jsx` | 7 | `status` × botão "+ Nova Sessão" e banner somente leitura; renderiza `CampaignDetail` real com APIs mockadas via `vi.mock` |
| `__tests__/pages/CampaignForm.status.test.jsx` | 1 | `<select>` de status tem as 4 opções em edição (mocka `uploadsApi.image`, que não existe) |
| `__tests__/components/StatusBadge.test.jsx` | 5 | testa uma **cópia local** do componente — cobertura zero do código real |

`src/test/utils.jsx` (`renderWithRouter`) nunca é importado. Nenhum componente tem teste; a lógica não trivial (`TokenEditor`, `DiceRoller` drop-lowest, `JournalPanel` debounce, payload de `ImportLibraryModal`, socket do `Board`) está descoberta.
