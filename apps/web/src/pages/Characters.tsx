import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { templatesApi } from '../api/endpoints'
import { errorMessage } from '../api/client'
import { initials } from '../components/characters/initials'
import { IconArrowRight, IconPlus, IconSheet } from '../components/Icons'

export function Characters() {
  const { data: templates, isPending, error } = useQuery({ queryKey: ['templates'], queryFn: templatesApi.list })

  return (
    <div className="chars-page">
      <div className="container">
        <div className="chars-header">
          <h1 className="chars-title">Minhas Fichas</h1>
          <Link to="/characters/new" className="btn btn-primary">
            <IconPlus /> Nova Ficha
          </Link>
        </div>

        {error && (
          <div className="auth-error" style={{ marginBottom: '1.5rem' }}>
            Não foi possível carregar suas fichas. {errorMessage(error)}
          </div>
        )}

        {isPending ? (
          <div className="chars-grid">
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="char-card-skeleton">
                <div className="skeleton-portrait" />
                <div className="char-card-body">
                  <div className="skeleton-line skeleton-line-lg" />
                  <div className="skeleton-line skeleton-line-sm" />
                  <div className="skeleton-line skeleton-line-xs" />
                </div>
              </div>
            ))}
          </div>
        ) : !templates?.length ? (
          !error && (
            <div className="chars-empty">
              <div className="chars-empty-rune">
                <IconSheet />
              </div>
              <p className="chars-empty-title">Nenhuma ficha criada ainda</p>
              <p className="chars-empty-desc">Forje seu primeiro herói e comece sua saga.</p>
              <div className="chars-empty-actions">
                <Link to="/characters/new" className="btn btn-primary">
                  Criar Primeira Ficha
                </Link>
              </div>
            </div>
          )
        ) : (
          <div className="chars-grid">
            {templates.map((t) => (
              <Link to={`/characters/${t.id}`} key={t.id} className="char-card">
                <div className="char-card-portrait">
                  {t.portraitUrl ? (
                    <img src={t.portraitUrl} alt={t.name} />
                  ) : (
                    <span className="char-card-initials">{initials(t.name)}</span>
                  )}
                </div>
                <div className="char-card-body">
                  <div className="char-card-name">{t.name}</div>
                  {/* Sem chaves D&D fixas (doc 05 §1.3): o subtítulo é o sistema da ficha. */}
                  {t.systemName && <div className="char-card-class">{t.systemName}</div>}
                </div>
                <div className="char-card-arrow">
                  <IconArrowRight />
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
