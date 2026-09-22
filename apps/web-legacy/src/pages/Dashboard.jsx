import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Navbar } from '../components/Navbar';

const FEATURE_CARDS = [
  {
    icon: (
      <svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M6 10h28M6 16h18M6 22h20M6 28h12" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
        <path d="M30 22l5 5-5 5M35 27H24" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
        <rect x="3" y="4" width="34" height="32" rx="2" stroke="currentColor" strokeWidth="1.4"/>
      </svg>
    ),
    rune: 'ᛚ',
    title: 'Minhas Campanhas',
    desc: 'Gerencie seus mundos, arcos narrativos e sessões.',
    available: true,
    to: '/campaigns',
  },
  {
    icon: (
      <svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="20" cy="14" r="7" stroke="currentColor" strokeWidth="1.4"/>
        <path d="M6 36c0-7.732 6.268-14 14-14s14 6.268 14 14" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
        <path d="M26 8l3-3M14 8l-3-3M20 6V3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
      </svg>
    ),
    rune: 'ᛟ',
    title: 'Meus Personagens',
    desc: 'Fichas, histórias e evolução dos seus heróis.',
    available: true,
    to: '/characters',
  },
  {
    icon: (
      <svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="3" y="6" width="34" height="24" rx="2" stroke="currentColor" strokeWidth="1.4"/>
        <path d="M14 34h12M20 30v4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
        <circle cx="20" cy="18" r="5" stroke="currentColor" strokeWidth="1.4"/>
        <path d="M15 13l-4-4M25 13l4-4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
      </svg>
    ),
    rune: 'ᚱ',
    title: 'Biblioteca',
    desc: 'Itens, magias, criaturas e mapas para sua campanha.',
    available: true,
    to: '/library',
  },
];

const COMING_SOON = [
  { rune: 'ᚱ', title: 'Diário de Sessões', desc: 'Registros épicos de cada aventura.' },
  { rune: 'ᛃ', title: 'Minha Mesa', desc: 'Gerencie jogadores e convites.' },
];

const QUICK_ACTIONS = [
  {
    icon: (
      <svg viewBox="0 0 20 20" fill="none"><path d="M10 4v12M4 10h12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg>
    ),
    label: 'Nova Campanha', available: true, to: '/campaigns/new'
  },
  {
    icon: (
      <svg viewBox="0 0 20 20" fill="none"><path d="M10 4v12M4 10h12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg>
    ),
    label: 'Nova Ficha', available: true, to: '/characters/new'
  },
  {
    icon: (
      <svg viewBox="0 0 20 20" fill="none"><circle cx="10" cy="8" r="3.5" stroke="currentColor" strokeWidth="1.4"/><path d="M3 18c0-3.866 3.134-7 7-7s7 3.134 7 7" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/></svg>
    ),
    label: 'Meu Pergaminho', available: true, to: '/profile'
  },
];

function getInitials(username) {
  return username ? username.slice(0, 2).toUpperCase() : '??';
}

function formatDate(dateStr) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('pt-BR', {
    year: 'numeric',
    month: 'long',
  });
}

export function Dashboard() {
  const { user } = useAuth();

  return (
    <div className="dashboard-layout">
      <Navbar />

      <main className="dashboard-main">
        <div className="container">

          {/* ── Welcome ── */}
          <div className="dashboard-welcome">
            <p className="welcome-overline">Portal do Aventureiro</p>
            <h1 className="welcome-title">
              Bem-vindo de volta,{' '}
              <span>{user?.username ?? 'Aventureiro'}</span>
            </h1>
            <p className="welcome-subtitle">
              Que as runas guiem seus dados e sua saga continue épica.
            </p>
          </div>

          {/* ── Main Grid ── */}
          <div className="dashboard-grid">

            {/* Left: feature cards */}
            <div>
              <p className="dashboard-section-title">Suas Ferramentas de Aventura</p>
              <div className="dashboard-features-grid">
                {FEATURE_CARDS.map((card, i) => (
                  <Link key={i} to={card.to} className="dash-card active">
                    <div className="dash-card-icon-svg">{card.icon}</div>
                    <div className="dash-card-rune">{card.rune}</div>
                    <div className="dash-card-title">{card.title}</div>
                    <p className="dash-card-desc">{card.desc}</p>
                  </Link>
                ))}
              </div>

              {/* Em Breve — discreto */}
              <div className="dash-coming-soon">
                <p className="dash-coming-soon-label">Em breve</p>
                <div className="dash-coming-soon-list">
                  {COMING_SOON.map((item, i) => (
                    <div key={i} className="dash-coming-soon-item">
                      <span className="dash-coming-soon-rune">{item.rune}</span>
                      <span className="dash-coming-soon-title">{item.title}</span>
                      <span className="dash-coming-soon-desc">— {item.desc}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right: sidebar */}
            <div className="dashboard-sidebar">

              {/* User card */}
              <div className="user-card">
                <div className="user-avatar">
                  {user?.avatar_url ? (
                    <img src={user.avatar_url} alt={user.username} />
                  ) : (
                    <span className="user-avatar-initials">
                      {getInitials(user?.username)}
                    </span>
                  )}
                </div>
                <div className="user-name">{user?.username}</div>
                <div className="user-email">{user?.email}</div>
                <div className="user-joined">
                  Aventureiro desde {formatDate(user?.created_at)}
                </div>
                <div style={{ marginTop: '1.5rem' }}>
                  <Link to="/profile" className="btn btn-secondary btn-sm btn-full">
                    Editar Pergaminho
                  </Link>
                </div>
              </div>

              {/* Quick actions */}
              <div className="quick-actions-card">
                <div className="quick-actions-title">Ações Rápidas</div>
                <div className="quick-actions-list">
                  {QUICK_ACTIONS.map((action, i) =>
                    action.available && action.to ? (
                      <Link key={i} to={action.to} className="quick-action-item available">
                        <span className="quick-action-icon">{action.icon}</span>
                        {action.label}
                      </Link>
                    ) : (
                      <div key={i} className="quick-action-item">
                        <span className="quick-action-icon">{action.icon}</span>
                        {action.label}
                      </div>
                    )
                  )}
                </div>
              </div>

            </div>
          </div>

        </div>
      </main>
    </div>
  );
}
