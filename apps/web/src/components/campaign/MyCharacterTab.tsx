import { useQuery } from '@tanstack/react-query'
import { errorMessage } from '../../api/client'
import { charactersApi } from '../../api/endpoints'
import type { CampaignCharacter } from '../../api/types'
import { useRpgSystems } from '../../hooks/useRpgSystems'
import { StatsGrid } from '../StatsGrid'
import { getInitials } from './CharacterModals'
import { HpBar } from './CharactersSection'

/**
 * Aba "Minha Ficha" do jogador. Doc 05 §1.3: antes listava chaves D&D fixas; agora é 100%
 * dirigida pelas `attributeDefinitions` do sistema da ficha.
 */
export function MyCharacterTab({ character }: { character: CampaignCharacter }) {
  const systems = useRpgSystems()
  const detail = useQuery({
    queryKey: ['campaign', character.campaignId, 'character', character.id],
    queryFn: () => charactersApi.get(character.campaignId, character.id),
  })

  if (detail.isPending || systems.isPending) {
    return (
      <div className="chars-loading" style={{ padding: '2rem 0' }}>
        Carregando ficha...
      </div>
    )
  }
  if (detail.isError) return <div className="cc-empty">{errorMessage(detail.error)}</div>

  const cc = detail.data
  // O detalhe não traz `systemId`; o nome do sistema é único (seed).
  const definitions = systems.data?.find((s) => s.id === cc.systemId)?.attributeDefinitions ?? []

  return (
    <>
      <div className="char-detail-hero">
        <div className="char-detail-portrait">
          {cc.portraitUrl ? (
            <img src={cc.portraitUrl} alt={cc.characterDisplayName} />
          ) : (
            <span className="char-detail-initials">{getInitials(cc.characterDisplayName)}</span>
          )}
        </div>
        <div className="char-detail-meta">
          <h2 className="char-detail-name">{cc.characterDisplayName}</h2>
          <p style={{ marginTop: '0.35rem', fontSize: '0.78rem', color: 'var(--text-muted)' }}>{cc.systemName}</p>
        </div>
      </div>

      {/* PV da sessão (o máximo vem da ficha, o atual é da campanha). */}
      <div className="char-detail-section">
        <div className="char-detail-section-title">Pontos de Vida</div>
        <HpBar current={cc.currentHp} max={cc.maxHp} />
      </div>

      <StatsGrid definitions={definitions} values={cc.attributeValues ?? {}} skip={['name']} />

      {cc.notes && (
        <div className="char-detail-section">
          <div className="char-detail-section-title">Condições & Notas de Sessão</div>
          <div className="char-text-block">
            <p className="char-text-content">{cc.notes}</p>
          </div>
        </div>
      )}
    </>
  )
}
