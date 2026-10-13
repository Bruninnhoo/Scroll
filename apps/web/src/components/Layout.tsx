import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../auth'
import { Navbar } from './Navbar'
import { Logo } from './Icons'

export function LoadingScreen({ label = 'Carregando...' }: { label?: string }) {
  return (
    <div className="loading-screen" role="status">
      <span className="loading-rune">
        <Logo size={44} />
      </span>
      <p className="loading-label">{label}</p>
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
