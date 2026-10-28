import type { BoardState, GridType, SceneTokenInput, Token } from '@scrollforge/shared'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import type { z } from 'zod'
import { errorMessage } from '../../api/client'
import { scenesApi } from '../../api/endpoints'
import type { CampaignCharacter, CampaignImport, LibraryCreature, LibraryMap, Scene, SceneToken } from '../../api/types'
import type { BoardActions } from '../../hooks/useBoardSocket'
import { useToast } from '../../toast'
import { ConfirmModal } from '../ConfirmModal'
import { IconBook, IconClose, IconEdit, IconGrid, IconMap, IconPlus, IconTrash } from '../Icons'
import { DrawerHead } from './DrawerHead'

export type WorkbenchSection = 'scenes' | 'maps' | 'creatures' | 'characters'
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

const GRID_LABEL: Record<GridType, string> = { square: 'Quadrada', hex: 'Hexagonal', none: 'Sem grade' }

/** "Bancada" do Mestre (RF-T04/T05/T06), uma seção por gaveta: cenas, mapas, grimório e fichas. */
export function Workbench({
  section,
  title,
  icon,
  campaignId,
  sessionId,
  board,
  mapUrl,
  actions,
  scenes,
  imports,
  characters,
  onClose,
}: {
  section: WorkbenchSection
  title: string
  icon: ReactNode
  campaignId: string
  sessionId: string
  board: BoardState
  mapUrl: string | null
  actions: BoardActions
  scenes: Scene[]
  imports: CampaignImport[]
  characters: CampaignCharacter[]
  onClose: () => void
}) {
  const toast = useToast()
  const queryClient = useQueryClient()
  const [newName, setNewName] = useState('')
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null)
  const [deleting, setDeleting] = useState<Scene | null>(null)
  const [configId, setConfigId] = useState<string | null>(null)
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
    setConfigId(null)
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

  const count = { scenes: scenes.length, maps: maps.length, creatures: creatures.length, characters: characters.length }[section]
  const currentMap = maps.find(({ map }) => map.imageKey === board.mapImageKey)

  return (
    <>
      <DrawerHead icon={icon} title={title} count={count} onClose={onClose} />

      {section === 'scenes' && (
        <>
          <div className="board-drawer-body">
            {scenes.length === 0 ? (
              <p className="board-drawer-empty">
                <strong>Nenhuma cena ainda</strong>
                Cada cena guarda seu mapa, grade e tokens. Crie a primeira abaixo.
              </p>
            ) : (
              scenes.map((scene) => (
                <div key={scene.id} className={`board-row${scene.isActive ? ' board-row--active' : ''}`}>
                  {editing?.id === scene.id ? (
                    <input
                      className="board-field"
                      value={editing.name}
                      autoFocus
                      aria-label="Nome da cena"
                      onChange={(e) => setEditing({ id: scene.id, name: e.target.value })}
                      onBlur={() => commitRename(scene)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') commitRename(scene)
                        if (e.key === 'Escape') setEditing(null)
                      }}
                    />
                  ) : (
                    <button
                      type="button"
                      className="board-scene-btn"
                      title={scene.isActive ? 'Cena ativa' : 'Ativar esta cena'}
                      disabled={activate.isPending}
                      onClick={() => !scene.isActive && activate.mutate(scene)}
                    >
                      <span className="board-scene-dot" />
                      <span className="board-row-main">
                        <span className="board-row-title">{scene.name}</span>
                        <span className="board-row-sub">
                          {scene.isActive ? 'Na mesa agora' : `${scene.tokens.length} token${scene.tokens.length === 1 ? '' : 's'}`}
                        </span>
                      </span>
                    </button>
                  )}
                  <div className="board-row-actions">
                    <button
                      type="button"
                      className="board-icon-btn"
                      title="Renomear cena"
                      aria-label="Renomear cena"
                      onClick={() => setEditing({ id: scene.id, name: scene.name })}
                    >
                      <IconEdit />
                    </button>
                    {/* RN-07: a cena ativa não pode ser excluída */}
                    {!scene.isActive && (
                      <button
                        type="button"
                        className="board-icon-btn board-icon-btn--danger"
                        title="Deletar cena"
                        aria-label="Deletar cena"
                        onClick={() => setDeleting(scene)}
                      >
                        <IconTrash />
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
          <div className="board-drawer-foot">
            <div className="board-field-row">
              <input
                className="board-field"
                placeholder="Nome da nova cena"
                aria-label="Nome da nova cena"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && newName.trim() && create.mutate()}
              />
              <button
                type="button"
                className="board-send"
                title="Criar cena"
                aria-label="Criar cena"
                onClick={() => create.mutate()}
                disabled={create.isPending || !newName.trim()}
              >
                <IconPlus />
              </button>
            </div>
          </div>
        </>
      )}

      {section === 'maps' && (
        <div className="board-drawer-body">
          {mapUrl && (
            <>
              <span className="board-group-label">Na mesa agora</span>
              <div className="board-map-current">
                <img src={mapUrl} alt="" />
                <span className="board-row-main">
                  <span className="board-row-title">{currentMap?.imp.name ?? 'Mapa da cena'}</span>
                  <span className="board-row-sub">
                    {GRID_LABEL[board.grid.type]}
                    {board.grid.type !== 'none' && ` · ${board.grid.cellSizePx}px`}
                  </span>
                </span>
                <button
                  type="button"
                  className="board-icon-btn board-icon-btn--danger"
                  title="Tirar o mapa da mesa"
                  aria-label="Tirar o mapa da mesa"
                  onClick={() => void actions.patch({ mapImageKey: null })}
                >
                  <IconClose />
                </button>
              </div>
              <span className="board-group-label">Mapas da campanha</span>
            </>
          )}
          {maps.length === 0 ? (
            <p className="board-drawer-empty">
              <strong>Nenhum mapa importado</strong>
              Importe mapas da Biblioteca para a campanha e eles aparecem aqui.
            </p>
          ) : (
            <div className="board-maps">
              {maps.map(({ imp, map }) => {
                const cfg = configOf(imp.id, map)
                const open = configId === imp.id
                const isCurrent = board.mapImageKey === map.imageKey
                const setCfg = (patch: Partial<MapConfig>) =>
                  setConfigs((prev) => ({ ...prev, [imp.id]: { ...cfg, ...patch } }))
                return (
                  <div
                    key={imp.id}
                    className={`board-map-card${isCurrent ? ' board-map-card--active' : ''}${open ? ' board-map-card--open' : ''}`}
                  >
                    <button type="button" className="board-map-pick" onClick={() => selectMap(imp.id, map)} title={`Colocar ${imp.name} na mesa`}>
                      <span className="board-map-thumb">
                        {imp.thumbnailUrl ? <img src={imp.thumbnailUrl} alt="" /> : <IconMap />}
                      </span>
                    </button>
                    <div className="board-map-meta">
                      <span className="board-map-name" title={imp.name}>
                        {imp.name}
                      </span>
                      <button
                        type="button"
                        className="board-icon-btn"
                        title="Grade do mapa"
                        aria-label="Grade do mapa"
                        aria-expanded={open}
                        onClick={() => setConfigId(open ? null : imp.id)}
                      >
                        <IconGrid />
                      </button>
                    </div>
                    {open && (
                      <div className="board-map-config">
                        <label>
                          Grade
                          <select className="board-field" value={cfg.gridType} onChange={(e) => setCfg({ gridType: e.target.value as GridType })}>
                            <option value="square">Quadrada</option>
                            <option value="hex">Hexagonal</option>
                            <option value="none">Sem grade</option>
                          </select>
                        </label>
                        <label>
                          Célula (px)
                          <input
                            className="board-field"
                            type="number"
                            min={20}
                            max={200}
                            value={cfg.cellSizePx}
                            onChange={(e) => setCfg({ cellSizePx: Number(e.target.value) })}
                          />
                        </label>
                        <button type="button" className="btn btn-primary btn-sm" onClick={() => selectMap(imp.id, map)}>
                          Aplicar
                        </button>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {section === 'creatures' && (
        <div className="board-drawer-body">
          {creatures.length === 0 ? (
            <p className="board-drawer-empty">
              <strong>Nenhuma criatura importada</strong>
              Importe criaturas da Biblioteca para a campanha e coloque-as na mesa daqui.
            </p>
          ) : (
            creatures.map(({ imp, creature }) => {
              const onTable = board.tokens.filter((t) => t.type === 'creature' && t.name === imp.name).length
              return (
                <div key={imp.id} className="board-row">
                  <span className="board-row-thumb">
                    {imp.thumbnailUrl ? <img src={imp.thumbnailUrl} alt="" /> : <IconBook />}
                  </span>
                  <span className="board-row-main">
                    <span className="board-row-title">{imp.name}</span>
                    <span className="board-row-sub">
                      {creature.size > 1 ? `${creature.size}×${creature.size} células` : '1 célula'}
                      {onTable > 0 && ` · ${onTable} na mesa`}
                    </span>
                  </span>
                  <button
                    type="button"
                    className="board-send"
                    title={`Colocar ${imp.name} na mesa`}
                    aria-label={`Colocar ${imp.name} na mesa`}
                    onClick={() => addCreature(imp, creature)}
                  >
                    <IconPlus />
                  </button>
                </div>
              )
            })
          )}
        </div>
      )}

      {section === 'characters' && (
        <div className="board-drawer-body">
          {characters.length === 0 ? (
            <p className="board-drawer-empty">
              <strong>Nenhuma ficha na campanha</strong>
              Quando os jogadores vincularem fichas, elas aparecem aqui para entrar na mesa.
            </p>
          ) : (
            characters.map((cc) => {
              const placed = board.tokens.some((t) => t.id === cc.id)
              return (
                <div key={cc.id} className={`board-row${placed ? ' board-row--active' : ''}`}>
                  <span className="board-row-thumb board-row-thumb--round">
                    {cc.portraitUrl ? <img src={cc.portraitUrl} alt="" /> : (cc.characterDisplayName[0]?.toUpperCase() ?? '?')}
                  </span>
                  <span className="board-row-main">
                    <span className="board-row-title">{cc.characterDisplayName}</span>
                    <span className="board-row-sub">
                      {cc.ownerUsername}
                      {placed && `${cc.ownerUsername ? ' · ' : ''}Na mesa`}
                    </span>
                  </span>
                  {placed ? (
                    <button
                      type="button"
                      className="board-icon-btn board-icon-btn--danger"
                      title="Tirar da mesa"
                      aria-label={`Tirar ${cc.characterDisplayName} da mesa`}
                      onClick={() => void actions.removeToken(cc.id)}
                    >
                      <IconClose />
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="board-send"
                      title="Colocar na mesa"
                      aria-label={`Colocar ${cc.characterDisplayName} na mesa`}
                      onClick={() => addCharacter(cc)}
                    >
                      <IconPlus />
                    </button>
                  )}
                </div>
              )
            })
          )}
        </div>
      )}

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
