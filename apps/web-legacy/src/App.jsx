import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { ToastProvider } from './contexts/ToastContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { Landing } from './pages/Landing';
import { Login } from './pages/Login';
import { Register } from './pages/Register';
import { Dashboard } from './pages/Dashboard';
import { Profile } from './pages/Profile';
import { Characters } from './pages/Characters';
import { CharacterForm } from './pages/CharacterForm';
import { CharacterDetail } from './pages/CharacterDetail';
import { Campaigns } from './pages/Campaigns';
import { CampaignForm } from './pages/CampaignForm';
import { CampaignDetail } from './pages/CampaignDetail';
import { Board } from './pages/Board';
import { Library } from './pages/Library';
import { LibraryForm } from './pages/LibraryForm';
import { LibraryDetail } from './pages/LibraryDetail';
import { LibraryCreatureForm } from './pages/LibraryCreatureForm';
import { LibraryItemForm } from './pages/LibraryItemForm';
import { LibrarySpellForm } from './pages/LibrarySpellForm';
import { LibraryMapForm } from './pages/LibraryMapForm';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <div className="grain-overlay" />
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route
              path="/dashboard"
              element={<ProtectedRoute><Dashboard /></ProtectedRoute>}
            />
            <Route
              path="/profile"
              element={<ProtectedRoute><Profile /></ProtectedRoute>}
            />
            <Route
              path="/characters"
              element={<ProtectedRoute><Characters /></ProtectedRoute>}
            />
            <Route
              path="/characters/new"
              element={<ProtectedRoute><CharacterForm /></ProtectedRoute>}
            />
            <Route
              path="/characters/:id"
              element={<ProtectedRoute><CharacterDetail /></ProtectedRoute>}
            />
            <Route
              path="/characters/:id/edit"
              element={<ProtectedRoute><CharacterForm /></ProtectedRoute>}
            />
            <Route
              path="/campaigns"
              element={<ProtectedRoute><Campaigns /></ProtectedRoute>}
            />
            <Route
              path="/campaigns/new"
              element={<ProtectedRoute><CampaignForm /></ProtectedRoute>}
            />
            <Route
              path="/campaigns/:id"
              element={<ProtectedRoute><CampaignDetail /></ProtectedRoute>}
            />
            <Route
              path="/campaigns/:id/edit"
              element={<ProtectedRoute><CampaignForm /></ProtectedRoute>}
            />
            <Route
              path="/campaigns/:campaignId/sessions/:sessionId/board"
              element={<ProtectedRoute><Board /></ProtectedRoute>}
            />
            {/* ── Library / Marketplace ── */}
            <Route
              path="/library"
              element={<ProtectedRoute><Library /></ProtectedRoute>}
            />
            <Route
              path="/library/new"
              element={<ProtectedRoute><LibraryForm /></ProtectedRoute>}
            />
            <Route
              path="/library/:libraryId"
              element={<ProtectedRoute><LibraryDetail /></ProtectedRoute>}
            />
            <Route
              path="/library/:libraryId/edit"
              element={<ProtectedRoute><LibraryForm /></ProtectedRoute>}
            />
            <Route
              path="/library/:libraryId/creatures/new"
              element={<ProtectedRoute><LibraryCreatureForm /></ProtectedRoute>}
            />
            <Route
              path="/library/:libraryId/creatures/:id/edit"
              element={<ProtectedRoute><LibraryCreatureForm /></ProtectedRoute>}
            />
            <Route
              path="/library/:libraryId/items/new"
              element={<ProtectedRoute><LibraryItemForm /></ProtectedRoute>}
            />
            <Route
              path="/library/:libraryId/items/:id/edit"
              element={<ProtectedRoute><LibraryItemForm /></ProtectedRoute>}
            />
            <Route
              path="/library/:libraryId/spells/new"
              element={<ProtectedRoute><LibrarySpellForm /></ProtectedRoute>}
            />
            <Route
              path="/library/:libraryId/spells/:id/edit"
              element={<ProtectedRoute><LibrarySpellForm /></ProtectedRoute>}
            />
            <Route
              path="/library/:libraryId/maps/new"
              element={<ProtectedRoute><LibraryMapForm /></ProtectedRoute>}
            />
            <Route
              path="/library/:libraryId/maps/:id/edit"
              element={<ProtectedRoute><LibraryMapForm /></ProtectedRoute>}
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
