import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../auth'
import { Navbar } from './Navbar'

export function LoadingScreen({ label = 'Abrindo o Portal...' }: { label?: string }) {
  return (
    <div className="loading-screen">
      <span className="loading-rune">ᛟ</span>
      <p
        style={{
          fontFamily: 'var(--font-heading)',
          fontSize: '0.75rem',
          letterSpacing: '0.2em',
          color: 'var(--text-muted)',
          textTransform: 'uppercase',
        }}
      >
        {label}
      </p>
    </div>
  )
}

/** Guard de autenticação: tudo abaixo dele tem `user` (use `useUser()`). */
export function RequireAuth() {
  const { user, loading } = useAuth()
  if (loading) return <LoadingScreen />
  if (!user) return <Navigate to="/login" replace />
  return <Outlet />
}

/** Layout route com a Navbar única (antes cada página renderizava a sua). */
export function AppLayout() {
  return (
    <>
      <Navbar />
      <Outlet />
    </>
  )
}
