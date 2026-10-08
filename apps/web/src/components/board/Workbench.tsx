import type { BoardState, GridType, SceneTokenInput, Token } from '@scrollforge/shared'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import type { z } from 'zod'
import { errorMessage } from '../../api/client'
import { scenesApi } from '../../api/endpoints'
import type { CampaignCharacter, CampaignImport, LibraryCreature, LibraryMap, Scene, SceneToken } from '../../api/types'
import type { BoardActions } from '../../hooks/useBoardSocket'
import { useToast } from '../../toast'
import { ConfirmModal } from '../ConfirmModal'

type MapConfig = { gridType: GridType; cellSizePx: number }

/** Token do board → token de cena; `importId`/`combatState` só existem na cena e são preservados. */
function toSceneToken(t: Token, previous: SceneToken[]): z.input<typeof SceneTokenInput> {
  const prev = previous.find((p) => (p.characterId ?? p.id) === t.id)
  return {
    type: t.type,
    label: t.name,
    characterId: t.type === 'player' ? t.id : null,
    importId: prev?.importId ?? null,
    size: t.sizeCells,
    visibleTo: prev?.visibleTo ?? 'all',
    thumbnailKey: t.imageKey ?? null,
    x: Math.round(t.x),
    y: Math.round(t.y),
    combatState: prev?.combatState ?? null,
  }
}

/** Carregar a cena no tabuleiro é do cliente (fase 5): mapa, grid e tokens da cena. */
function sceneToBoard(scene: Scene, current: BoardState, owners: Map<string, string>): BoardState {
  const tokens: Token[] = scene.tokens.map((t) => ({
    id: t.characterId ?? t.id, // jogador: id do personagem de campanha
    type: t.type,
    name: t.label,
    imageKey: t.thumbnailKey,
    x: t.x,
    y: t.y,
    sizeCells: t.size,
    ownerId: t.characterId ? (owners.get(t.characterId) ?? null) : null,
  }))
  // Jogador que a cena ainda não conhece (entrou depois) vai para o spawn em vez de sumir.
  const ids = new Set(tokens.map((t) => t.id))
  const missing = current.tokens
    .filter((t) => t.type === 'player' && !ids.has(t.id))
    .map((t) => ({ ...t, x: scene.spawnX, y: scene.spawnY }))
  return {
    grid: { type: scene.gridType, cellSizePx: scene.gridCellSizePx, visible: current.grid.visible },
    mapImageKey: scene.mapImageKey,
    tokens: [...tokens, ...missing],
  }
}

/** "Bancada" do Mestre (RF-T04/T05/T06): cenas, mapas, grimório e fichas dos jogadores. */
export function Workbench({
  campaignId,
  sessionId,
  board,
  mapUrl,
  actions,
  scenes,
  imports,
  characters,
}: {
  campaignId: string
  sessionId: string
  board: BoardState
  mapUrl: string | null
  actions: BoardActions
  scenes: Scene[]
  imports: CampaignImport[]
  characters: CampaignCharacter[]
}) {
  const toast = useToast()
  const queryClient = useQueryClient()
  const [newName, setNewName] = useState('')
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null)
  const [deleting, setDeleting] = useState<Scene | null>(null)
  const [popoverId, setPopoverId] = useState<string | null>(null)
  const [configs, setConfigs] = useState<Record<string, MapConfig>>({})

  const active = scenes.find((s) => s.isActive) ?? null
  const owners = new Map(characters.map((c) => [c.id, c.ownerId]))
  const maps = imports.flatMap((i) => (i.content?.contentType === 'map' ? [{ imp: i, map: i.content }] : []))
  const creatures = imports.flatMap((i) => (i.content?.contentType === 'creature' ? [{ imp: i, creature: i.content }] : []))

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ['campaign', campaignId, 'session', sessionId, 'scenes'] })
  const onError = (title: string) => (err: unknown) => toast.error(title, errorMessage(err))

  const create = useMutation({
    mutationFn: () => scenesApi.create(campaignId, sessionId, { name: newName.trim() }),
    onSuccess: () => {
      setNewName('')
      invalidate()
    },
    onError: onError('Não foi possível criar a cena.'),
  })

  const rename = useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) => scenesApi.update(campaignId, sessionId, id, { name }),
    onSuccess: invalidate,
    onError: onError('Não foi possível renomear a cena.'),
    onSettled: () => setEditing(null),
  })

  const remove = useMutation({
    mutationFn: (id: string) => scenesApi.remove(campaignId, sessionId, id),
    onSuccess: invalidate,
    onError: onError('Não foi possível deletar a cena.'),
    onSettled: () => setDeleting(null),
  })

  // RF-T04: salva o tabuleiro na cena atual, ativa a nova (servidor copia os jogadores pro spawn) e a carrega.
  const activate = useMutation({
    mutationFn: async (scene: Scene) => {
      if (active) {
        await scenesApi.update(campaignId, sessionId, active.id, {
          tokens: board.tokens.map((t) => toSceneToken(t, active.tokens)),
          mapImageKey: board.mapImageKey ?? null,
          gridType: board.grid.type,
          gridCellSizePx: board.grid.cellSizePx,
        })
      }
      return scenesApi.activate(campaignId, sessionId, scene.id)
    },
    onSuccess: (scene) => {
      // Estado inteiro: state:push com baseVersion e rebase pelo ack.
      void actions.replace((s) => sceneToBoard(scene, s, owners))
      invalidate()
    },
    onError: onError('Não foi possível ativar a cena.'),
  })

  const commitRename = (scene: Scene) => {
    const name = editing?.name.trim()
    if (!name || name === scene.name) return setEditing(null)
    rename.mutate({ id: scene.id, name })
  }

  // RF-T05: o grid vem do próprio mapa (doc 05: o tamanho de célula do mapa nunca chegava ao tabuleiro).
  const configOf = (importId: string, map: LibraryMap): MapConfig =>
    configs[importId] ?? { gridType: map.gridType, cellSizePx: map.gridCellSizePx }

  const selectMap = (importId: string, map: LibraryMap) => {
    const cfg = configOf(importId, map)
    const cellSizePx = Math.min(200, Math.max(20, Math.round(cfg.cellSizePx) || 70))
    void actions.patch({ mapImageKey: map.imageKey, grid: { ...board.grid, type: cfg.gridType, cellSizePx } })
    setPopoverId(null)
    if (!active) return
    scenesApi
      .update(campaignId, sessionId, active.id, { mapImageKey: map.imageKey, gridType: cfg.gridType, gridCellSizePx: cellSizePx })
      .then(invalidate)
      .catch(onError('Não foi possível atualizar o mapa da cena.'))
  }

  const addCreature = (imp: CampaignImport, c: LibraryCreature) =>
    void actions.addToken({
      id: crypto.randomUUID(),
      type: 'creature',
      name: imp.name,
      imageKey: c.token.thumbnailKey ?? c.token.imageKey ?? c.thumbnailKey,
      x: active?.spawnX ?? 0,
      y: active?.spawnY ?? 0,
      sizeCells: c.token.size ?? 1,
      ownerId: null,
    })

  // Personagens lado a lado a partir de (1,1), como no legado.
  const addCharacter = (cc: CampaignCharacter) =>
    void actions.addToken({
      id: cc.id,
      type: 'player',
      name: cc.characterDisplayName,
      imageKey: cc.token.thumbnailKey ?? cc.token.imageKey ?? null,
      x: 1 + board.tokens.filter((t) => t.type === 'player').length,
      y: 1,
      sizeCells: cc.token.size ?? 1,
      ownerId: cc.ownerId,
    })

  return (
    <>
      <div className="board-config-group">
        <label className="board-config-label">Cenas</label>
        <div className="board-scenes-list">
          {scenes.length === 0 && <p className="board-panel-empty">Nenhuma cena criada ainda.</p>}
          {scenes.map((scene) => (
            <div key={scene.id} className={`board-scene-row${scene.isActive ? ' board-scene-row--active' : ''}`}>
              {editing?.id === scene.id ? (
                <input
                  className="board-scene-name-input"
                  value={editing.name}
                  autoFocus
                  onChange={(e) => setEditing({ id: scene.id, name: e.target.value })}
                  onBlur={() => commitRename(scene)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitRename(scene)
                    if (e.key === 'Escape') setEditing(null)
                  }}
                />
              ) : (
                <button
                  className="board-scene-name"
                  title={scene.isActive ? 'Cena ativa' : 'Clique para ativar'}
                  onClick={() => !scene.isActive && !activate.isPending && activate.mutate(scene)}
                >
                  {scene.isActive && <span className="board-scene-active-dot" />}
                  {scene.name}
                </button>
              )}
              <div className="board-scene-actions">
                <button
                  className="board-scene-action-btn"
                  title="Renomear"
                  onClick={() => setEditing({ id: scene.id, name: scene.name })}
                >
                  &#10002;
                </button>
                {/* RN-07: a cena ativa não pode ser excluída */}
                {!scene.isActive && (
                  <button
                    className="board-scene-action-btn board-scene-action-btn--danger"
                    title="Deletar cena"
                    onClick={() => setDeleting(scene)}
                  >
                    &#10005;
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
        <div className="board-scene-create">
          <input
            className="board-scene-name-input"
            placeholder="Nome da nova cena..."
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && newName.trim() && create.mutate()}
          />
          <button
            className="btn btn-primary btn-sm"
            onClick={() => create.mutate()}
            disabled={create.isPending || !newName.trim()}
          >
            +
          </button>
        </div>
      </div>

      <div className="board-config-group">
        <div className="board-config-group-header">
          <label className="board-config-label" style={{ marginBottom: 0 }}>
            Mapas
          </label>
        </div>
        {maps.length === 0 ? (
          <p className="board-panel-empty">Nenhum mapa na biblioteca.</p>
        ) : (
          <div className="board-map-library-list">
            {maps.map(({ imp, map }) => {
              const cfg = configOf(imp.id, map)
              const setCfg = (patch: Partial<MapConfig>) => setConfigs((prev) => ({ ...prev, [imp.id]: { ...cfg, ...patch } }))
              return (
                <div key={imp.id} className="board-map-library-item-wrap">
                  <button
                    className={`board-map-library-item${board.mapImageKey === map.imageKey ? ' board-map-library-item--active' : ''}`}
                    onClick={() => selectMap(imp.id, map)}
                    title={imp.name}
                  >
                    {imp.thumbnailUrl ? (
                      <img src={imp.thumbnailUrl} alt={imp.name} className="board-map-library-thumb" />
                    ) : (
                      <span className="board-map-library-placeholder">&#9672;</span>
                    )}
                    <span className="board-map-library-name">{imp.name}</span>
                  </button>
                  <button
                    className="board-map-config-btn"
                    title="Configurar mapa"
                    onClick={() => setPopoverId((prev) => (prev === imp.id ? null : imp.id))}
                  >
                    &#9881;
                  </button>
                  {popoverId === imp.id && (
                    <div className="board-map-popover">
                      <div className="board-map-popover-row">
                        <span>Grade</span>
                        <select value={cfg.gridType} onChange={(e) => setCfg({ gridType: e.target.value as GridType })}>
                          <option value="square">Quadrada</option>
                          <option value="hex">Hexagonal</option>
                          <option value="none">Sem grade</option>
                        </select>
                      </div>
                      <div className="board-map-popover-row">
                        <span>Célula (px)</span>
                        <input
                          type="number"
                          min={20}
                          max={200}
                          value={cfg.cellSizePx}
                          onChange={(e) => setCfg({ cellSizePx: Number(e.target.value) })}
                        />
                      </div>
                      <button
                        className="btn btn-primary btn-sm"
                        style={{ width: '100%', marginTop: '0.4rem' }}
                        onClick={() => selectMap(imp.id, map)}
                      >
                        Aplicar
                      </button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
        {mapUrl && (
          <div className="board-map-preview">
            <img src={mapUrl} alt="Preview do mapa" />
            <button
              className="board-map-remove"
              onClick={() => void actions.patch({ mapImageKey: null })}
              title="Remover mapa"
            >
              &#10005;
            </button>
          </div>
        )}
      </div>

      <div className="board-config-group">
        <label className="board-config-label">Grimório</label>
        {creatures.length === 0 ? (
          <p className="board-panel-empty">Nenhuma criatura na biblioteca.</p>
        ) : (
          <div className="board-grimoire-list">
            {creatures.map(({ imp, creature }) => (
              <button
                key={imp.id}
                className="board-grimoire-item"
                title={`Adicionar ${imp.name} ao tabuleiro`}
                onClick={() => addCreature(imp, creature)}
              >
                {imp.thumbnailUrl ? (
                  <img src={imp.thumbnailUrl} alt={imp.name} className="board-grimoire-thumb" />
                ) : (
                  <span className="board-grimoire-placeholder">&#9760;</span>
                )}
                <span className="board-grimoire-name">{imp.name}</span>
                <span className="board-grimoire-add">+</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="board-config-group">
        <label className="board-config-label">Fichas dos Jogadores</label>
        {characters.length === 0 ? (
          <p className="board-panel-empty" style={{ fontSize: '0.78rem' }}>
            Nenhuma ficha cadastrada na campanha.
          </p>
        ) : (
          <div className="board-char-tokens-list">
            {characters.map((cc) => {
              const placed = board.tokens.some((t) => t.id === cc.id)
              return (
                <div key={cc.id} className={`board-char-token-row${placed ? ' placed' : ''}`}>
                  <div className="board-char-token-portrait">
                    {cc.portraitUrl ? (
                      <img src={cc.portraitUrl} alt={cc.characterDisplayName} />
                    ) : (
                      <span>{cc.characterDisplayName[0]?.toUpperCase() ?? '?'}</span>
                    )}
                  </div>
                  <div className="board-char-token-info">
                    <span className="board-char-token-name">{cc.characterDisplayName}</span>
                    {cc.ownerUsername && <span className="board-char-token-owner">{cc.ownerUsername}</span>}
                  </div>
                  {placed ? (
                    <button
                      className="btn btn-danger board-char-token-btn"
                      onClick={() => void actions.removeToken(cc.id)}
                      title="Remover do tabuleiro"
                    >
                      &#10005;
                    </button>
                  ) : (
                    <button
                      className="btn btn-primary board-char-token-btn"
                      onClick={() => addCharacter(cc)}
                      title="Colocar no tabuleiro"
                    >
                      +
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      {deleting && (
        <ConfirmModal
          title="Deletar cena"
          message={`Deletar a cena "${deleting.name}"?`}
          confirmLabel="Deletar"
          danger
          busy={remove.isPending}
          onConfirm={() => remove.mutate(deleting.id)}
          onCancel={() => setDeleting(null)}
        />
      )}
    </>
  )
}
