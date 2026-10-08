import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './auth'
import { AppLayout, RequireAuth } from './components/Layout'
import { Landing } from './pages/Landing'
import { Login } from './pages/Login'
import { Register } from './pages/Register'
import { Dashboard } from './pages/Dashboard'
import { Profile } from './pages/Profile'
import { Characters } from './pages/Characters'
import { CharacterForm } from './pages/CharacterForm'
import { CharacterDetail } from './pages/CharacterDetail'
import { Campaigns } from './pages/Campaigns'
import { CampaignForm } from './pages/CampaignForm'
import { CampaignDetail } from './pages/CampaignDetail'
import { Board } from './pages/Board'
import { Library } from './pages/Library'
import { LibraryForm } from './pages/LibraryForm'
import { LibraryDetail } from './pages/LibraryDetail'
import { LibraryCreatureForm } from './pages/LibraryCreatureForm'
import { LibraryItemForm } from './pages/LibraryItemForm'
import { LibrarySpellForm } from './pages/LibrarySpellForm'
import { LibraryMapForm } from './pages/LibraryMapForm'
import { ToastProvider } from './toast'

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
})

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <ToastProvider>
            <div className="grain-overlay" />
            <Routes>
              <Route path="/" element={<Landing />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />

              <Route element={<RequireAuth />}>
                {/* Tabuleiro ocupa a tela inteira, sem Navbar. */}
                <Route path="/campaigns/:campaignId/sessions/:sessionId/board" element={<Board />} />

                <Route element={<AppLayout />}>
                  <Route path="/dashboard" element={<Dashboard />} />
                  <Route path="/profile" element={<Profile />} />

                  <Route path="/characters" element={<Characters />} />
                  <Route path="/characters/new" element={<CharacterForm />} />
                  <Route path="/characters/:id" element={<CharacterDetail />} />
                  <Route path="/characters/:id/edit" element={<CharacterForm />} />

                  <Route path="/campaigns" element={<Campaigns />} />
                  <Route path="/campaigns/new" element={<CampaignForm />} />
                  <Route path="/campaigns/:id" element={<CampaignDetail />} />
                  <Route path="/campaigns/:id/edit" element={<CampaignForm />} />

                  <Route path="/library" element={<Library />} />
                  <Route path="/library/new" element={<LibraryForm />} />
                  <Route path="/library/:libraryId" element={<LibraryDetail />} />
                  <Route path="/library/:libraryId/edit" element={<LibraryForm />} />
                  <Route path="/library/:libraryId/creatures/new" element={<LibraryCreatureForm />} />
                  <Route path="/library/:libraryId/creatures/:id/edit" element={<LibraryCreatureForm />} />
                  <Route path="/library/:libraryId/items/new" element={<LibraryItemForm />} />
                  <Route path="/library/:libraryId/items/:id/edit" element={<LibraryItemForm />} />
                  <Route path="/library/:libraryId/spells/new" element={<LibrarySpellForm />} />
                  <Route path="/library/:libraryId/spells/:id/edit" element={<LibrarySpellForm />} />
                  <Route path="/library/:libraryId/maps/new" element={<LibraryMapForm />} />
                  <Route path="/library/:libraryId/maps/:id/edit" element={<LibraryMapForm />} />
                </Route>
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </ToastProvider>
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  )
}
