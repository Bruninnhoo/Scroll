import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth'
import { InviteCodeModal } from './InviteCodeModal'

type NavItem = { to: string; label: string; end?: boolean } | { href: string; label: string }

export function Navbar({ transparent = false }: { transparent?: boolean }) {
  const [scrolled, setScrolled] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [inviteOpen, setInviteOpen] = useState(false)
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  useEffect(() => setMobileOpen(false), [location.pathname])

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    if (!menuOpen) return
    const close = (e: MouseEvent) => {
      if (!(e.target as Element).closest('.navbar-avatar-wrapper')) setMenuOpen(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [menuOpen])

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [mobileOpen])

  const handleLogout = () => {
    setMenuOpen(false)
    setMobileOpen(false)
    logout()
    navigate('/')
  }

  const navLinks: NavItem[] = user
    ? [
        { to: '/dashboard', label: 'Portal', end: true },
        { to: '/campaigns', label: 'Campanhas' },
        { to: '/characters', label: 'Fichas' },
        { to: '/library', label: 'Biblioteca' },
      ]
    : [
        { href: '#features', label: 'Funcionalidades' },
        { href: '#cta', label: 'Sobre' },
      ]

  return (
    <>
      <nav className={`navbar ${scrolled || !transparent ? 'scrolled' : ''}`}>
        <Link to={user ? '/dashboard' : '/'} className="navbar-brand">
          <span className="navbar-brand-rune">ᛟ</span>
          Scrollforge
        </Link>

        <ul className="navbar-nav navbar-nav-desktop">
          {navLinks.map((l) =>
            'to' in l ? (
              <li key={l.to}>
                <NavLink to={l.to} end={l.end}>
                  {l.label}
                </NavLink>
              </li>
            ) : (
              <li key={l.href}>
                <a href={l.href}>{l.label}</a>
              </li>
            ),
          )}
        </ul>

        <div className="navbar-actions">
          {user && (
            <button
              className="navbar-invite-btn navbar-desktop-only"
              title="Convidar Aventureiros"
              onClick={() => setInviteOpen(true)}
            >
              ✦ Convidar
            </button>
          )}
          {user ? (
            <div className="navbar-avatar-wrapper">
              <button className="navbar-avatar" title={user.username} onClick={() => setMenuOpen((v) => !v)}>
                {user.avatarUrl ? (
                  <img src={user.avatarUrl} alt={user.username} />
                ) : (
                  <span>{user.username.slice(0, 2).toUpperCase()}</span>
                )}
              </button>
              {menuOpen && (
                <div className="navbar-user-menu">
                  <div className="navbar-user-menu-header">
                    <span className="navbar-user-menu-name">{user.username}</span>
                    <span className="navbar-user-menu-email">{user.email}</span>
                  </div>
                  <div className="navbar-user-menu-divider" />
                  <Link to="/profile" className="navbar-user-menu-item" onClick={() => setMenuOpen(false)}>
                    Conta do Scrollforge
                  </Link>
                  <div className="navbar-user-menu-divider" />
                  <button className="navbar-user-menu-item danger" onClick={handleLogout}>
                    Sair
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              <Link to="/login" className="btn btn-ghost btn-sm navbar-desktop-only">
                Entrar
              </Link>
              <Link to="/register" className="btn btn-primary btn-sm navbar-desktop-only">
                Começar
              </Link>
            </>
          )}
          <button
            className={`navbar-hamburger ${mobileOpen ? 'open' : ''}`}
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Menu"
          >
            <span />
            <span />
            <span />
          </button>
        </div>
      </nav>

      <div className={`navbar-mobile-backdrop ${mobileOpen ? 'open' : ''}`} onClick={() => setMobileOpen(false)} />
      <div className={`navbar-mobile-drawer ${mobileOpen ? 'open' : ''}`}>
        <div className="navbar-mobile-brand">
          <span className="navbar-brand-rune">ᛟ</span> Scrollforge
        </div>
        <nav className="navbar-mobile-nav">
          {navLinks.map((l) =>
            'to' in l ? (
              <NavLink key={l.to} to={l.to} end={l.end} className="navbar-mobile-link">
                {l.label}
              </NavLink>
            ) : (
              <a key={l.href} href={l.href} className="navbar-mobile-link" onClick={() => setMobileOpen(false)}>
                {l.label}
              </a>
            ),
          )}
        </nav>
        {!user ? (
          <div className="navbar-mobile-actions">
            <Link to="/login" className="btn btn-ghost btn-full">
              Entrar
            </Link>
            <Link to="/register" className="btn btn-primary btn-full">
              Começar
            </Link>
          </div>
        ) : (
          <div className="navbar-mobile-actions">
            <button
              className="btn btn-ghost btn-full"
              onClick={() => {
                setMobileOpen(false)
                setInviteOpen(true)
              }}
            >
              ✦ Convidar Aventureiros
            </button>
            <Link to="/profile" className="btn btn-ghost btn-full">
              Minha Conta
            </Link>
            <button className="btn btn-danger btn-full" onClick={handleLogout}>
              Sair
            </button>
          </div>
        )}
      </div>

      {inviteOpen && <InviteCodeModal onClose={() => setInviteOpen(false)} />}
    </>
  )
}
