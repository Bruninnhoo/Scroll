---
version: 1
slug: "src-pages-library-tsx"
primary_target: "src/pages/Library.tsx"
related_targets: ["src/pages/LibraryDetail.tsx","src/pages/LibraryForm.tsx","src/pages/LibraryCreatureForm.tsx","src/pages/LibraryItemForm.tsx","src/pages/LibrarySpellForm.tsx","src/pages/LibraryMapForm.tsx","src/components/library/LibraryCard.tsx","src/components/library/ContentGrid.tsx","src/components/library/ReviewsSection.tsx","src/components/library-forms/ContentForm.tsx","src/components/library-forms/AdaptationCard.tsx","src/components/library-forms/ImageField.tsx","src/styles/31-library-marketplace.css","src/styles/49-library-detail.css","src/styles/50-library-forms.css","src/styles/35-crop-modal.css"]
---

# Biblioteca: marketplace, detalhe e formulários (src/pages/Library.tsx)

## Scope and mode

Operate. Três telas de uma mesma seção: a lista/marketplace (`/library`), o detalhe de uma biblioteca (`/library/:id`, com o acervo em abas e as avaliações) e os formulários de biblioteca, criatura, item, magia e mapa. Extensão do mundo de DESIGN.md (2026-10-28); substitui o CSS legado dourado (`32`, `33`, `35`, `40`, `41`, `47`) e os glifos ☠ ⚔ ✦ ◈ ♥ ★.

## Audience, job, proof

Mestre montando ou importando um acervo; jogador consultando criaturas, itens e magias. Só dados da API: contagens por tipo, curtidas, média e total de avaliações, importações, autor. Sem imagem, a capa mostra as iniciais sobre gradiente roxo com o tile de dados.

## Direction contract

THESIS: A biblioteca é uma estante de produto, não um grimório: capa com véu, ícone na borda, pílulas para tudo que se clica e hairlines entre faixas; recusa os glifos de categoria, os rótulos dourados em caixa alta e os cards aninhados do legado.

OWN-WORLD: Card de lista 18px com capa 16:7 (iniciais `primary-ink` sobre gradiente `primary-deep` + `dice-tile.svg`, véu `bg-surface` da base), contagens por tipo com ícones de traço, rodapé com curtir (pílula hairline, `danger-soft` ligado) e Importar `btn-secondary sm`. Detalhe: prancha 24px com banner (`clamp(11rem, 22vw, 18rem)`), ícone circular 6.5rem na borda, chips (visibilidade neutra, sistema `accent-soft`, tags), linha de metadados (autor em `primary-bright`, curtir com contagem, nota, importações, itens), descrição ≤70ch. Acervo: Pill Tabs com ícone e badge `primary-soft` (tinta escura na aba ativa) e ação do dono à direita; linhas 12px `bg-surface` + hairline com retrato circular (borda na cor do token), mapas em cards 4:3 com overlay "Ver mapa". Avaliações: título Title 1.4rem com média em Bricolage 800 e estrelas de traço (cheias em `accent`), formulário e itens como faixas com hairline. Formulários: barra fixa sob a navbar (`top: 4rem`, vidro `bg-deep` 86%) com voltar + título à esquerda e Cancelar/Salvar à direita (`form=` externo), prancha 24px com Pill Tabs no cabeçalho, zonas de upload tracejadas `border-default` em `bg-input` com ícone em `primary-soft`, adaptações por sistema como seções com hairline (nunca card), listas numeradas (ações, habilidades, loot) com rótulo Label e botão circular de remover, chips-checkbox para defesas, interruptor amarelo para "Item inicial".

STORY: "Entro na Biblioteca, vejo de relance o que cada acervo tem e quantos o usam, abro um, passo pelas abas e importo para a campanha; como dono, adiciono uma criatura numa prancha única com o Salvar sempre à mão."

FIRST VIEWPORT: Lista: H1 + contagem, Nova biblioteca; abas + ordenação; busca + sistema + tags; grade de 3 cards. Detalhe: barra de ações, capa com banner, título, chips, metadados e descrição; abas do acervo. Formulário: barra fixa com Salvar, prancha com abas e os primeiros campos.

FORM: Extensão direta de superfície dentro de mundo estabelecido (pedido do usuário em 2026-10-28; escopo confirmado: lista + detalhe + formulários). Code-led.

SIGNATURE INTERACTION: Curtir pulsa (`scale(0.94)` no clique) e troca para o véu `danger-soft` com o coração cheio, otimista. Cards sobem 2px com `shadow-md` no hover; capa escala 1.04. Tudo desligado em `prefers-reduced-motion`.

FINISH: revisado pelo finish reviewer em 2026-10-28; DESIGN.md atualizado na mesma data. Sem rasters novos (só `dice-tile.svg` e `hex-grid.svg`, já com procedência).

## Unresolved

O modal de zoom/grade do mapa (`lib-map-zoom-*`, `lib-mapview-*` em `32`) e o editor de token (`token-editor` em `27`/`35`) continuam no CSS legado, herdando só os tokens. O banco de dev não tem bibliotecas com banner/ícone, então os estados com imagem foram verificados só pelo CSS.
