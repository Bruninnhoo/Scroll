import type { ContentType } from '@scrollforge/shared'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { markRecent } from '../recent'
import { errorMessage } from '../api/client'
import { campaignsApi, charactersApi } from '../api/endpoints'
import { CampaignHero } from '../components/campaign/CampaignHero'
import { AddCharModal } from '../components/campaign/CharacterModals'
import { CharactersSection, NoCharacter } from '../components/campaign/CharactersSection'
import { ImportFromLibrary } from '../components/campaign/ImportFromLibrary'
import { InventoryPanel } from '../components/campaign/InventoryPanel'
import { JournalPanel } from '../components/campaign/JournalPanel'
import { MyCharacterTab } from '../components/campaign/MyCharacterTab'
import { SessionsSection } from '../components/campaign/SessionsSection'
import { TypedImportsTab } from '../components/campaign/TypedImportsTab'
import { Modal } from '../components/Modal'
import { useToast } from '../toast'

type Tab =
  | 'geral'
  | 'bestiario'
  | 'arsenal'
  | 'grimorio'
  | 'cartografia'
  | 'biblioteca'
  | 'minha_ficha'
  | 'inventario'
  | 'meu_grimorio'
  | 'diario'

const TYPED_TABS: { tab: Tab; label: string; type: ContentType }[] = [
  { tab: 'bestiario', label: 'Bestiário', type: 'creature' },
  { tab: 'arsenal', label: 'Arsenal', type: 'item' },
  { tab: 'grimorio', label: 'Grimório', type: 'spell' },
  { tab: 'cartografia', label: 'Cartografia', type: 'map' },
]

const PLAYER_TABS: { tab: Tab; label: string }[] = [
  { tab: 'geral', label: 'Geral' },
  { tab: 'minha_ficha', label: 'Minha Ficha' },
  { tab: 'inventario', label: 'Inventário' },
  { tab: 'meu_grimorio', label: 'Meu Grimório' },
  { tab: 'diario', label: 'Diário' },
]

/** Hub da campanha: cabeçalho + abas. Mestre gerencia conteúdo; jogador vê a própria ficha. */
export function CampaignDetail() {
  const { id = '' } = useParams()
  useEffect(() => markRecent('campaign', id), [id])
  const navigate = useNavigate()
  const toast = useToast()
  const [tab, setTab] = useState<Tab>('geral')
  const [showAddChar, setShowAddChar] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleteLibrary, setDeleteLibrary] = useState(false)

  const campaignQuery = useQuery({ queryKey: ['campaign', id], queryFn: () => campaignsApi.get(id) })
  const characters = useQuery({ queryKey: ['campaign', id, 'characters'], queryFn: () => charactersApi.list(id) })
  const importsQuery = useQuery({ queryKey: ['campaign', id, 'imports'], queryFn: () => campaignsApi.imports(id) })

  useEffect(() => {
    if (!campaignQuery.isError) return
    toast.error('Erro', errorMessage(campaignQuery.error))
    navigate('/campaigns')
  }, [campaignQuery.isError, campaignQuery.error, toast, navigate])

  const remove = useMutation({
    mutationFn: () => campaignsApi.remove(id, deleteLibrary),
    onSuccess: () => {
      toast.success('Campanha Removida', 'A campanha foi encerrada.')
      navigate('/campaigns')
    },
    onError: (err) => toast.error('Erro', errorMessage(err)),
  })
  const leave = useMutation({
    mutationFn: () => campaignsApi.leave(id),
    onSuccess: () => {
      toast.success('Você saiu', `Saiu de "${campaignQuery.data?.name}".`)
      navigate('/campaigns')
    },
    onError: (err) => toast.error('Erro', errorMessage(err)),
  })

  const campaign = campaignQuery.data
  if (!campaign) {
    return (
      <div className="chars-page">
        <div className="container">
          <div className="chars-loading">Consultando o salão...</div>
        </div>
      </div>
    )
  }

  const { isOwner } = campaign
  // RN-02: finalizada/arquivada é somente leitura (a API também barra).
  const readOnly = campaign.status === 'finished' || campaign.status === 'archived'
  const imports = importsQuery.data ?? []
  const charList = characters.data ?? []
  const myChar = charList.find((c) => c.isMine)
  const addChar = () => setShowAddChar(true)
  const countOf = (type: ContentType) => imports.filter((i) => i.contentType === type).length
  const libraryCount = new Set(imports.map((i) => i.libraryId).filter(Boolean)).size

  const tabs: { tab: Tab; label: string; badge?: number }[] = isOwner
    ? [
        { tab: 'geral', label: 'Geral' },
        ...TYPED_TABS.map((t) => ({ tab: t.tab, label: t.label, badge: countOf(t.type) })),
        { tab: 'biblioteca', label: 'Biblioteca', badge: libraryCount },
      ]
    : PLAYER_TABS
  const typed = isOwner ? TYPED_TABS.find((t) => t.tab === tab) : undefined

  const closeDelete = () => {
    setConfirmDelete(false)
    setDeleteLibrary(false)
  }

  return (
    <div className="chars-page">
      <div className="container">
        <div className="chars-header">
          <Link to="/campaigns" className="btn btn-ghost">
            ← Campanhas
          </Link>
          <div style={{ display: 'flex', gap: '0.75rem' }}>
            {isOwner ? (
              <>
                <Link to={`/campaigns/${id}/edit`} className="btn btn-secondary btn-sm">
                  Editar
                </Link>
                <button className="btn btn-danger btn-sm" onClick={() => setConfirmDelete(true)}>
                  Excluir
                </button>
              </>
            ) : (
              <button className="btn btn-danger btn-sm" onClick={() => leave.mutate()} disabled={leave.isPending}>
                {leave.isPending ? 'Saindo...' : 'Sair da Campanha'}
              </button>
            )}
          </div>
        </div>

        <CampaignHero campaign={campaign} />

        {readOnly && (
          <div className="camp-readonly-banner">
            {campaign.status === 'finished'
              ? 'Esta campanha foi finalizada. O conteúdo é somente leitura.'
              : 'Esta campanha está arquivada. O conteúdo é somente leitura.'}
          </div>
        )}

        <div className="camp-tabs">
          {tabs.map((t) => (
            <button key={t.tab} className={`camp-tab${tab === t.tab ? ' camp-tab--active' : ''}`} onClick={() => setTab(t.tab)}>
              {t.label}
              {!!t.badge && <span className="camp-tab-badge">{t.badge}</span>}
            </button>
          ))}
        </div>

        {tab === 'geral' && (
          <>
            <CharactersSection
              campaign={campaign}
              characters={charList}
              imports={imports}
              loading={characters.isPending}
              readOnly={readOnly}
              onAdd={addChar}
            />
            <SessionsSection campaign={campaign} readOnly={readOnly} />
          </>
        )}

        {/* Abas do Mestre */}
        {typed && (
          <TypedImportsTab key={typed.type} campaignId={id} imports={imports} contentType={typed.type} label={typed.label} readOnly={readOnly} />
        )}
        {isOwner && tab === 'biblioteca' && <ImportFromLibrary campaignId={id} imports={imports} readOnly={readOnly} />}

        {/* Abas do Jogador */}
        {!isOwner && ['minha_ficha', 'inventario', 'diario'].includes(tab) && !myChar && !characters.isPending && (
          <NoCharacter readOnly={readOnly} onAdd={addChar} />
        )}
        {!isOwner && myChar && tab === 'minha_ficha' && <MyCharacterTab character={myChar} />}
        {!isOwner && myChar && tab === 'inventario' && (
          <InventoryPanel campaignId={id} characterId={myChar.id} imports={imports} isGm={false} readOnly={readOnly} />
        )}
        {!isOwner && myChar && tab === 'diario' && <JournalPanel campaignId={id} characterId={myChar.id} canWrite={!readOnly} />}
        {!isOwner && tab === 'meu_grimorio' && (
          <div className="char-detail-section">
            <div className="char-form-section-header">
              <div className="char-detail-section-title">Meu Grimório</div>
            </div>
            <div className="cc-empty">
              <p>As magias do seu personagem estarão disponíveis em breve.</p>
            </div>
          </div>
        )}
      </div>

      {showAddChar && <AddCharModal campaignId={id} onClose={() => setShowAddChar(false)} />}

      {confirmDelete && (
        <Modal onClose={closeDelete} className="confirm-modal-backdrop">
          <div className="confirm-modal">
            <h3 className="confirm-modal-title">Excluir campanha?</h3>
            <p className="confirm-modal-body">
              Esta ação é permanente e não pode ser desfeita. Todos os membros, sessões e conteúdo importado serão removidos.
            </p>
            <label className="confirm-modal-check">
              <input type="checkbox" checked={deleteLibrary} onChange={(e) => setDeleteLibrary(e.target.checked)} />
              Apagar também a biblioteca vinculada a esta campanha
            </label>
            <div className="confirm-modal-actions">
              <button className="btn btn-ghost btn-sm" onClick={closeDelete} disabled={remove.isPending}>
                Cancelar
              </button>
              <button className="btn btn-danger btn-sm" onClick={() => remove.mutate()} disabled={remove.isPending}>
                {remove.isPending ? 'Excluindo...' : 'Confirmar exclusão'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}
