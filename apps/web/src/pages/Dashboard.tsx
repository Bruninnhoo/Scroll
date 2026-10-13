import { Link } from 'react-router-dom'
import { useUser } from '../auth'
import { IconLibrary, IconPlus, IconSheet, IconUser, IconUsers } from '../components/Icons'

const FEATURE_CARDS = [
  {
    icon: <IconUsers />,
    title: 'Minhas Campanhas',
    desc: 'Gerencie seus mundos, arcos narrativos e sessões.',
    to: '/campaigns',
  },
  {
    icon: <IconSheet />,
    title: 'Meus Personagens',
    desc: 'Fichas, histórias e evolução dos seus heróis.',
    to: '/characters',
  },
  {
    icon: <IconLibrary />,
    title: 'Biblioteca',
    desc: 'Itens, magias, criaturas e mapas para sua campanha.',
    to: '/library',
  },
]

const QUICK_ACTIONS = [
  { icon: <IconPlus />, label: 'Nova Campanha', to: '/campaigns/new' },
  { icon: <IconPlus />, label: 'Nova Ficha', to: '/characters/new' },
  { icon: <IconUser />, label: 'Meu Pergaminho', to: '/profile' },
]

const formatDate = (date: string | Date) =>
  new Date(date).toLocaleDateString('pt-BR', { year: 'numeric', month: 'long' })

export function Dashboard() {
  const user = useUser()

  return (
    <div className="dashboard-layout">
      <main className="dashboard-main">
        <div className="container">
          <div className="dashboard-welcome">
            <h1 className="welcome-title">
              Bem-vindo de volta, <span>{user.username}</span>
            </h1>
            <p className="welcome-subtitle">Que as runas guiem seus dados e sua saga continue épica.</p>
          </div>

          <div className="dashboard-grid">
            <div>
              <p className="dashboard-section-title">Suas Ferramentas de Aventura</p>
              <div className="dashboard-features-grid">
                {FEATURE_CARDS.map((card) => (
                  <Link key={card.to} to={card.to} className="dash-card active">
                    <div className="dash-card-icon-svg">{card.icon}</div>
                    <div className="dash-card-title">{card.title}</div>
                    <p className="dash-card-desc">{card.desc}</p>
                  </Link>
                ))}
              </div>
            </div>

            <div className="dashboard-sidebar">
              <div className="user-card">
                <div className="user-avatar">
                  {user.avatarUrl ? (
                    <img src={user.avatarUrl} alt={user.username} />
                  ) : (
                    <span className="user-avatar-initials">{user.username.slice(0, 2).toUpperCase()}</span>
                  )}
                </div>
                <div className="user-name">{user.username}</div>
                <div className="user-email">{user.email}</div>
                <div className="user-joined">Aventureiro desde {formatDate(user.createdAt)}</div>
                <div className="user-card-actions">
                  <Link to="/profile" className="btn btn-secondary btn-sm btn-full">
                    Editar Pergaminho
                  </Link>
                </div>
              </div>

              <div className="quick-actions-card">
                <div className="quick-actions-title">Ações Rápidas</div>
                <div className="quick-actions-list">
                  {QUICK_ACTIONS.map((action) => (
                    <Link key={action.label} to={action.to} className="quick-action-item available">
                      <span className="quick-action-icon">{action.icon}</span>
                      {action.label}
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
