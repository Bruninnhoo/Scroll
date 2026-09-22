# 05 — Débitos Técnicos e Bugs

Inventário do que justifica a reescrita. Cada item foi verificado no código. Severidade: **A** = funcionalidade quebrada ou falha de segurança; **B** = comportamento incorreto em cenário comum; **C** = qualidade/manutenção.

## 1. Bugs funcionais e de segurança

### 1.1 Contrato front ↔ back

| Sev | Problema | Onde | Efeito |
|---|---|---|---|
| A | Importação de item único envia `content_type` no plural (`creatures`); servidor aceita só singular | `src/pages/LibraryDetail.jsx:108`; `api/.../campaign_imports_controller.rb:10-23` | Sempre 422 "Tipo de conteúdo inválido." — feature inoperante |
| A | Botão "Importar" por item depende de `user.role === 'gm' \|\| user.is_gm`, campos que o `User` não tem | `LibraryDetail.jsx:496`; `users_controller.rb:78-87` | Botão nunca aparece (mascara o bug acima) |
| B | `custom_name` e `overrides` enviados na importação única não estão nos strong params | `ImportModal.jsx:65-70`; `campaign_imports_controller.rb#create` | Silenciosamente ignorados |
| B | `loot_table[].drop_chance` (cliente) × `chance` (strong params) | `LibraryCreatureForm.jsx:19,461`; `library/creatures_controller.rb:84-86` | Chance de drop nunca é salva |
| B | `POST /uploads/map` não existe no Rails | `src/api/boardState.js`; `api/config/routes.rb` | `handleMapUpload` (já não referenciado na UI) falharia |
| B | `grid` do mapa (`{type, cell_size}`) ≠ strong params (`{enabled,type,size,…}`) | `LibraryMapForm.jsx:366-374`; `library/maps_controller.rb` | `cell_size` descartado; o tabuleiro usa `cell_size_px` da cena, então o valor definido no mapa nunca chega |
| B | `CharacterForm` envia `portrait_url`, servidor só lê `portrait_key` | `CharacterForm.jsx:234-242`; `character_templates_controller.rb:104` | Retrato só funciona via `token.image_key` |
| B | Cliente faz hedging de formato (`res.data?.data \|\| res.data`, `id \|\| _id`, `contents` ou topo) | `Library.jsx:76-77`, `ImportLibraryModal.jsx:97-121` | Sintoma de contrato não tipado |

### 1.2 Backend — autorização e integridade

| Sev | Problema | Onde | Efeito |
|---|---|---|---|
| A | Board server não verifica participação na campanha nem papel de GM; `campaignId` vem do cliente e é gravado no banco | `board/index.js:55-134`, `roomManager.js:89,102` | Qualquer JWT válido lê/altera o tabuleiro de qualquer sessão |
| A | Board server não valida payloads (`x`,`y`, `patch`, `state`) | `board/index.js` | Estado corrompível; `Object.keys` em não-objeto lança |
| A | `version` do tabuleiro incrementado por dois escritores (PUT Rails e persist do Node) sem lock | `board_states_controller.rb#update`; `roomManager.js:95-112` | Last-writer-wins; estado pode regredir |
| A | `libraries#show` sem checagem de visibilidade; `character_templates#show` sem checagem de dono | `libraries_controller.rb#show`; `character_templates_controller.rb#show` | Enumeração de conteúdo privado por id |
| B | `scenes#index/show` não exige participante | `scenes_controller.rb` | Leitura de cenas por qualquer usuário |
| B | `invite_code` da campanha retornado a membros (spec espera nulo) | `campaigns_controller.rb:111`; `spec/requests/api/v1/campaigns_spec.rb:80` | Membro pode convidar sem o Mestre saber; spec falha |
| B | `campaign_imports#create/destroy` permitidos a membros; `import_library` só GM | `campaign_imports_controller.rb:6-8` | Inconsistente com RN-01 |
| B | `CampaignAutoImport` chama `lib.icon_url` (inexistente) → exceção engolida | `api/app/models/concerns/campaign_auto_import.rb:32-36` | Conteúdo criado na biblioteca privada nunca é auto-importado |
| B | `UserDeletionService` faz `$pull` de `content_id $in [ObjectId]` mas `content_id` é string | `user_deletion_service.rb:53-56` | Importações órfãs após excluir usuário |
| B | `campaigns#destroy` não cascateia sessões, cenas, board_states, personagens | `campaigns_controller.rb#destroy` | Documentos órfãos |
| B | Biblioteca privada da campanha localizada por `(creator, name == campaign.name, private)` | `library_import_service.rb:156-178` | Renomear a campanha desvincula; duas campanhas com mesmo nome colidem |
| B | `thumbnail_url`/`image_url` presigned (8 h) persistidos em `imported_content` | `library_import_service.rb#build_import_entry` | Dados que expiram no banco; `index` precisa re-derivar |
| B | Login compara email sem normalizar caixa | `auth_controller.rb` | `User@x.com` ≠ `user@x.com` |
| B | Chat e rolagens não são validados no servidor (`rolls`/`total` vêm do cliente) | `board/index.js:140-158` | Rolagem forjável |
| C | `mongoid.yml` sem bloco `production` | `api/config/mongoid.yml` | Depende de configuração externa não documentada |
| C | `JWT_SECRET` com fallback hardcoded nos dois servidores | `json_web_token.rb:19`; `board/auth.js:6` | Risco se esquecido em produção |
| C | Board server: `Map` de sessões nunca evicta; sem flush em SIGTERM; sem suporte a múltiplas instâncias | `roomManager.js:14-16` | Perda de estado em deploy; memória cresce |

### 1.3 Frontend — comportamento

| Sev | Problema | Onde |
|---|---|---|
| B | `Profile.jsx` chama `setSuccess`, que não existe | `Profile.jsx:72` |
| B | `ImageLoader` não reseta `status` quando `src` muda | `ImageLoader.jsx` |
| B | `TokenEditor`: "Remover" limpa `thumbnail_url` mas não `thumbnail_key`; `hasThumbnail` checa ambos → não remove | `TokenEditor.jsx:219,281` |
| B | `TokenEditor` faz upload do original **antes** de confirmar o recorte → objetos órfãos no R2 ao cancelar | `TokenEditor.jsx:145` |
| B | `TokenEditor.handleUseArt` não define `imageKey` | `TokenEditor.jsx:126-135` |
| B | `JournalPanel` só ordena fixadas primeiro após alternar pin, não na carga | `JournalPanel.jsx:24-29,94` |
| B | `var(--color-accent)` nunca definido | `InventoryPanel.jsx:142`, `CampaignDetail.jsx:748` |
| B | `CharacterDetail` e aba "Minha Ficha" exibem chaves D&D hardcoded em vez das `attribute_definitions` — contradiz o sistema dinâmico | `CharacterDetail.jsx:130-136`; `CampaignDetail.jsx:1298-1299` |
| B | Landing promete linha do tempo, wiki, dados 3D, névoa, voz, inventário 3D — nada existe | `Landing.jsx:6-34` |
| C | `ToastContext` recria o objeto `toast` a cada render → consumidores omitem dos deps | `ToastContext.jsx:21-25` |
| C | `useToast()`/`useAuth()` retornam `null` fora do provider, sem erro | `ToastContext.jsx:55`, `AuthContext.jsx` |
| C | `rpgSystemsApi.list()` refeito em cada modal de ficha e em cada formulário | `ItemSheet.jsx:75`, `SpellSheet.jsx:194`, forms |

## 2. Testes

| Sev | Problema | Onde |
|---|---|---|
| B | `StatusBadge.test.jsx` testa uma cópia local do componente | `src/__tests__/components/StatusBadge.test.jsx:5-15` |
| B | `CampaignForm.status.test.jsx` mocka `uploadsApi.image`, que não existe | `:17` |
| B | RSpec da API não roda em CI (workflow executa `bin/rails test`, Minitest vazio) | `api/.github/workflows/ci.yml` |
| C | 3 testes no front (13 casos), 4 specs no back — bibliotecas, importação, cenas, inventário, diário, marketplace, uploads, socket sem cobertura | — |
| C | `src/test/utils.jsx` nunca importado | — |

## 3. Duplicação

| O quê | Onde | Alvo na reescrita |
|---|---|---|
| Chrome de modal (Escape, scroll-lock, backdrop, portal) | `ConfirmModal`, `CreatureSheet`, `ItemSheet`, `SpellSheet`, `InviteCodeModal`, `TokenEditor`, `Navbar` | `useModal()` + `<Modal>` |
| `StatsGrid` | `CreatureSheet.jsx:44-58`, `ItemSheet.jsx:31-49` | um componente |
| `TagInput` | `CampaignForm`, `LibraryForm`, `LibraryCreatureForm`, `LibraryItemForm`, `LibrarySpellForm`, `LibraryMapForm` | um componente |
| `KeyValueEditor` / `SchemaField` | `LibraryCreatureForm`, `LibraryItemForm`, `LibrarySpellForm` | um `SchemaFields` dirigido por schema |
| Upload + recorte de thumbnail | 4 `Library*Form` + `LibraryForm` + `Profile` + `CampaignForm` | `useImageUpload(subfolder)` |
| `ImportModal` | `components/library/ImportModal.jsx` (não usado) e cópia em `LibraryDetail.jsx:66-185` | um |
| Mapas de ícones por tipo de conteúdo | `ImportLibraryModal.jsx:7-12`, `LibraryCard.jsx:7-12,24-29`, `CampaignDetail.jsx:600-605` | constante única |
| Formatação de data pt-BR | `JournalPanel.jsx:7-22`, `InviteCodeModal.jsx:10-14` | util |
| `campaignsApi.list().filter(is_owner)` | `ImportModal.jsx:35-39`, `ImportLibraryModal.jsx:94-100` | hook |
| Serialização de token (`serialize_token`) | 3 controllers Rails | serializer único |
| Validação de `system_adaptations` contra schema | `library_creature.rb`, `library_item.rb`, `library_spell.rb` | concern/função única |

## 4. Código morto

| Onde | O quê |
|---|---|
| `Board.jsx` | `AddInitiativeForm` (1258-1288), `handleMapUpload`/`mapFileRef`, `handleJoinAndGo`, `toggleTestToken`; campos `fog_of_war`, `markers`, `initiative`, `round` |
| `SpellSheet.jsx` | `GROUP_LABELS`, `GROUP_ORDER`, `fieldsByGroup`, `boolLabel`, prop `schema`; `stats.spell_level ?? stats.spell_level` |
| `LibraryCreatureForm.jsx` | `SIZES`, `CREATURE_TYPES` |
| `InventoryPanel.jsx` | `toast` em `AddItemModal`, `noteRef` |
| `ImportLibraryModal.jsx:72` | `user` |
| `src/api/sessions.js` | `leave`; `boardState.js#uploadMap` |
| `src/test/utils.jsx` | inteiro |
| `.gitignore` | ~200 linhas de template React Native |
| `attribute_definition.rb` | `formula`, `linked_ability`, `resource_config` |
| `library_map.rb` | `map_type`, `annotations`, `image_width_px`… (sem UI) |
| `api/config/initializers/rswag_*.rb` | vazios |

## 5. Estrutura e manutenção

| Problema | Evidência |
|---|---|
| Sem TypeScript, sem ESLint: violações de `exhaustive-deps` generalizadas | `TokenEditor.jsx:74`, `DiceRoller.jsx:73`, `InventoryPanel.jsx:271`, `JournalPanel.jsx:69,78,101` |
| Arquivos gigantes | `index.css` 13.659; `CampaignDetail.jsx` 1.708; `Board.jsx` 1.288; `LibraryCreatureForm.jsx` 1.058; `LibraryDetail.jsx` 1.038 |
| `Navbar` renderizada por 16 páginas em vez de layout route | `src/pages/*` |
| Prop drilling `campaignId/characterId/isOwner/isGM` por 3 níveis; `JournalPanel isOwner={true}` literal | `CampaignDetail.jsx:1419`, `InventoryPanel.jsx:330-336` |
| CSS: um arquivo, sem escala de espaçamento/z-index, 29 `!important`, inline styles espalhados | `index.css` |
| Bodies wrapped × unwrapped misturados; `content_type` singular × plural; ids `import_id`/`note_id`/`inventory_id` | doc 03 §1 |
| Mongo com arrays embutidos grandes (`imported_content`, `inventory`, `journal`, `tokens`) manipulados por índice (`$set tokens.<idx>`) | `scene_tokens_controller.rb` |
| README e Swagger desatualizados (Swagger cobre só auth/users/templates/campanhas/sessões) | `api/README.md`, `api/public/api-docs` |
| Sem `.env.example` nos três repositórios; sem `docker-compose` | — |
| Duas linguagens/runtimes no backend (Ruby + Node) compartilhando banco e segredo JWT | — |
