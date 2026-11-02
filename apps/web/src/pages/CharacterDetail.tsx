import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { markRecent } from '../recent'
import { templatesApi } from '../api/endpoints'
import { errorMessage } from '../api/client'
import { initials } from '../components/characters/initials'
import { rollDie } from '../components/characters/DiceRoller'
import { SheetPlate, SheetText } from '../components/characters/SheetPlate'
import { abilityMod, proficiencyByLevel, signed, toInt } from '../components/characters/sheetMath'
import { ConfirmModal } from '../components/ConfirmModal'
import { MoreMenu } from '../components/MoreMenu'
import {
  IconArrowRight,
  IconBoot,
  IconD20,
  IconEdit,
  IconHeart,
  IconInitiative,
  IconShield,
  IconStar,
  IconTrash,
} from '../components/Icons'
import { LoadingScreen } from '../components/Layout'
import { GROUP_LABELS } from '../components/StatsGrid'
import { useRpgSystems } from '../hooks/useRpgSystems'
import { useToast } from '../toast'

const show = (v: unknown) => (v === undefined || v === null || v === '' ? '—' : String(v))

const COMBAT_ICONS: Record<string, ReactNode> = {
  max_hit_points: <IconHeart />,
  armor_class: <IconShield />,
  initiative: <IconInitiative />,
  speed: <IconBoot />,
  proficiency_bonus: <IconStar />,
}

// Rótulos curtos da faixa de combate (o formulário mantém os nomes completos).
const SHORT_LABELS: Record<string, string> = { max_hit_points: 'PV máximo', armor_class: 'CA' }

type Roll = { label: string; die: number; mod: number; n: number }

export function CharacterDetail() {
  const { id = '' } = useParams()
  useEffect(() => markRecent('template', id), [id])
  const navigate = useNavigate()
  const toast = useToast()
  const queryClient = useQueryClient()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [roll, setRoll] = useState<Roll | null>(null)

  const { data: template, error } = useQuery({ queryKey: ['template', id], queryFn: () => templatesApi.get(id) })
  const { data: systems } = useRpgSystems()

  useEffect(() => {
    if (!error) return
    toast.error('Erro', errorMessage(error))
    navigate('/characters', { replace: true })
  }, [error, toast, navigate])

  const remove = useMutation({
    mutationFn: () => templatesApi.remove(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['templates'] })
      toast.success('Ficha excluída', 'O personagem foi removido.')
      navigate('/characters')
    },
    onError: (err) => {
      toast.error('Erro', errorMessage(err))
      setConfirmDelete(false)
    },
  })

  if (!template) return <LoadingScreen label="Abrindo a ficha..." />

  // doc 05 §1.3: a ficha é lida pelas definições do sistema, não por chaves D&D fixas.
  const definitions = [...(systems?.find((s) => s.id === template.systemId)?.attributeDefinitions ?? [])].sort(
    (a, b) => a.position - b.position,
  )
  const values = template.attributeValues
  // O nome já é o título da prancha.
  const basics = definitions.filter((d) => d.group === 'basic' && d.key !== 'name')
  const abilities = definitions.filter((d) => d.group === 'ability_scores')
  const combat = definitions.filter((d) => d.group === 'combat')

  const rollCheck = (label: string, mod: number) => setRoll((r) => ({ label, die: rollDie(20), mod, n: (r?.n ?? 0) + 1 }))

  // Derivados que a mesa usa e o formulário não pede: iniciativa (mod. de Destreza) e
  // proficiência pelo nível quando o campo ficou vazio.
  const dex = toInt(values.dexterity)
  const level = toInt(values.level)
  const combatStats: { key: string; label: string; value: string; unit?: string; note?: string; onRoll?: () => void }[] = []
  for (const d of combat) {
    const unit = /\(([^)]+)\)$/.exec(d.label)?.[1]
    const label = SHORT_LABELS[d.key] ?? d.label.replace(/\s*\([^)]+\)$/, '')
    const v = toInt(values[d.key])
    if (d.key === 'proficiency_bonus') {
      const p = v ?? (level !== null ? proficiencyByLevel(level) : null)
      combatStats.push({ key: d.key, label: 'Proficiência', value: p === null ? '—' : signed(p), note: v === null && p !== null ? 'pelo nível' : undefined })
    } else {
      combatStats.push({ key: d.key, label, value: show(values[d.key]), unit: v !== null ? unit : undefined })
    }
    if (d.key === 'armor_class' && dex !== null) {
      combatStats.push({ key: 'initiative', label: 'Iniciativa', value: signed(abilityMod(dex)), onRoll: () => rollCheck('Iniciativa', abilityMod(dex)) })
    }
  }

  const noTexts = !template.backstory && !template.notes

  return (
    <div className="sheet-page">
      <div className="container">
        <div className="sheet-bar">
          <Link to="/characters" className="btn btn-ghost btn-sm">
            <span className="icon-flip">
              <IconArrowRight />
            </span>
            Fichas
          </Link>
          <div className="sheet-bar-actions">
            <Link to={`/characters/${id}/edit`} className="btn btn-secondary btn-sm">
              <IconEdit /> Editar
            </Link>
            <MoreMenu label="Mais ações da ficha">
              <button type="button" className="more-menu-item danger" onClick={() => setConfirmDelete(true)}>
                <IconTrash /> Excluir ficha
              </button>
            </MoreMenu>
          </div>
        </div>

        <SheetPlate
          side={
            <>
              <div className="sheet-portrait">
                {template.portraitUrl ? <img src={template.portraitUrl} alt="" /> : <span>{initials(template.name)}</span>}
              </div>
              <div>
                <h1 className="sheet-name">{template.name}</h1>
                {template.systemName && <span className="sheet-system">{template.systemName}</span>}
              </div>
              {basics.length > 0 && (
                <dl className="sheet-basics">
                  {basics.map((d) => (
                    <div key={d.key} className="sheet-basic">
                      <dt>{d.label}</dt>
                      <dd>{show(values[d.key])}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </>
          }
          tray={abilities.length > 0 && <RollStrip roll={roll} />}
          groups={[
            ...(abilities.length
              ? [
                  {
                    title: GROUP_LABELS.ability_scores,
                    cols: 6 as const,
                    tiles: abilities.map((d) => {
                      const score = toInt(values[d.key])
                      if (score === null)
                        return (
                          <div key={d.key} className="sheet-ability is-empty">
                            <span className="sheet-ability-label">{d.label}</span>
                            <span className="sheet-ability-mod">—</span>
                          </div>
                        )
                      const mod = abilityMod(score)
                      return (
                        <button
                          key={d.key}
                          type="button"
                          className="sheet-ability"
                          title={`Rolar teste de ${d.label}: 1d20 ${signed(mod)}`}
                          onClick={() => rollCheck(d.label, mod)}
                        >
                          <span className="sheet-ability-label">{d.label}</span>
                          <span className="sheet-ability-mod">{signed(mod)}</span>
                          <span className="sheet-ability-score">{score}</span>
                          <span className="sheet-ability-die" aria-hidden>
                            <IconD20 />
                          </span>
                        </button>
                      )
                    }),
                  },
                ]
              : []),
            ...(combatStats.length
              ? [
                  {
                    title: GROUP_LABELS.combat,
                    cols: 4 as const,
                    className: 'sheet-combat',
                    tiles: combatStats.map((s) => {
                      const body = (
                        <>
                          <span className="sheet-stat-icon">{COMBAT_ICONS[s.key] ?? <IconD20 />}</span>
                          <span className="sheet-stat-value">
                            {s.value}
                            {s.unit && <small> {s.unit}</small>}
                            {s.note && <small> {s.note}</small>}
                          </span>
                          <span className="sheet-stat-label">
                            {s.label}
                          </span>
                        </>
                      )
                      return s.onRoll ? (
                        <button key={s.key} type="button" className="sheet-stat is-rollable" title={`Rolar ${s.label.toLowerCase()}`} onClick={s.onRoll}>
                          {body}
                        </button>
                      ) : (
                        <div key={s.key} className={`sheet-stat sheet-stat--${s.key}`}>
                          {body}
                        </div>
                      )
                    }),
                  },
                ]
              : []),
          ]}
          texts={
            noTexts ? (
              <p className="sheet-texts-empty">
                Sem história nem anotações. <Link to={`/characters/${id}/edit`}>Escrever na ficha</Link>
              </p>
            ) : (
              <>
                <SheetText title="História" empty={!template.backstory}>
                  {template.backstory ? <p className="sheet-text-body">{template.backstory}</p> : 'Sem história registrada.'}
                </SheetText>
                <SheetText title="Anotações" empty={!template.notes}>
                  {template.notes ? <p className="sheet-text-body">{template.notes}</p> : 'Sem anotações.'}
                </SheetText>
              </>
            )
          }
        />
      </div>

      {confirmDelete && (
        <ConfirmModal
          title="Excluir ficha?"
          message={
            <>
              <strong style={{ color: 'var(--text-bright)' }}>{template.name}</strong> será removida permanentemente.
            </>
          }
          confirmLabel={remove.isPending ? 'Excluindo...' : 'Confirmar exclusão'}
          danger
          busy={remove.isPending}
          onConfirm={() => remove.mutate()}
          onCancel={() => setConfirmDelete(false)}
        />
      )}
    </div>
  )
}

/** Última rolagem da ficha. A key reinicia a animação a cada rolagem. */
function RollStrip({ roll }: { roll: Roll | null }) {
  const verdict = roll?.die === 20 ? 'Crítico!' : roll?.die === 1 ? 'Falha crítica' : null
  return (
    <div className="sheet-roll" aria-live="polite">
      {roll ? (
        <p key={roll.n} className={`sheet-roll-result${roll.die === 20 ? ' is-crit' : roll.die === 1 ? ' is-fumble' : ''}`}>
          <IconD20 />
          <span className="sheet-roll-label">{roll.label}</span>
          <span className="sheet-roll-math">
            d20 <b>{roll.die}</b> {roll.mod < 0 ? '−' : '+'} {Math.abs(roll.mod)} =
          </span>
          <strong className="sheet-roll-total">{roll.die + roll.mod}</strong>
          {verdict && <span className="sheet-roll-verdict">{verdict}</span>}
        </p>
      ) : (
        <p className="sheet-roll-hint">
          <IconD20 /> Toque num atributo para rolar 1d20 + modificador.
        </p>
      )}
    </div>
  )
}
