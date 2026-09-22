import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

// Mock all API modules
vi.mock('../../api/campaigns', () => ({
  campaignsApi: {
    get: vi.fn(),
    listImports: vi.fn(),
    delete: vi.fn(),
    leave: vi.fn(),
  },
}));
vi.mock('../../api/campaignCharacters', () => ({
  campaignCharactersApi: { list: vi.fn() },
}));
vi.mock('../../api/sessions', () => ({
  sessionsApi: { list: vi.fn() },
}));
vi.mock('../../contexts/ToastContext', () => ({
  useToast: () => ({ error: vi.fn(), success: vi.fn() }),
}));
vi.mock('../../contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'owner-id', username: 'Mestre' } }),
}));
vi.mock('../../components/Navbar', () => ({
  Navbar: () => <nav data-testid="navbar" />,
}));

import { campaignsApi } from '../../api/campaigns';
import { campaignCharactersApi } from '../../api/campaignCharacters';
import { sessionsApi } from '../../api/sessions';
import { CampaignDetail } from '../../pages/CampaignDetail';

const baseCampaign = {
  id: 'camp-1',
  name: 'Maldição de Strahd',
  status: 'active',
  is_owner: true,
  owner_id: 'owner-id',
  invite_code: 'ABCD1234',
  members: [],
  member_count: 0,
  system_name: 'D&D 5e',
  description: '',
  cover_image_url: null,
  max_players: null,
  owner: { id: 'owner-id', username: 'Mestre', avatar_url: null },
};

function setup(campaignOverrides = {}) {
  const campaign = { ...baseCampaign, ...campaignOverrides };
  campaignsApi.get.mockResolvedValue({ data: campaign });
  campaignsApi.listImports.mockResolvedValue({ data: [] });
  campaignCharactersApi.list.mockResolvedValue({ data: [] });
  sessionsApi.list.mockResolvedValue({ data: [] });

  return render(
    <MemoryRouter initialEntries={['/campaigns/camp-1']}>
      <Routes>
        <Route path="/campaigns/:id" element={<CampaignDetail />} />
      </Routes>
    </MemoryRouter>
  );
}

describe('CampaignDetail — read-only mode', () => {
  beforeEach(() => vi.clearAllMocks());

  describe('active campaign (owner)', () => {
    it('shows Nova Sessão button', async () => {
      setup({ status: 'active' });
      await waitFor(() => expect(screen.queryByText('Consultando o salão...')).not.toBeInTheDocument());
      expect(screen.getByText('+ Nova Sessão')).toBeInTheDocument();
    });
  });

  describe('finished campaign', () => {
    it('shows read-only banner', async () => {
      setup({ status: 'finished' });
      await waitFor(() => expect(screen.queryByText('Consultando o salão...')).not.toBeInTheDocument());
      expect(screen.getByText(/somente leitura/i)).toBeInTheDocument();
    });

    it('hides Nova Sessão button', async () => {
      setup({ status: 'finished' });
      await waitFor(() => expect(screen.queryByText('Consultando o salão...')).not.toBeInTheDocument());
      expect(screen.queryByText('+ Nova Sessão')).not.toBeInTheDocument();
    });
  });

  describe('archived campaign', () => {
    it('shows read-only banner', async () => {
      setup({ status: 'archived' });
      await waitFor(() => expect(screen.queryByText('Consultando o salão...')).not.toBeInTheDocument());
      expect(screen.getByText(/somente leitura/i)).toBeInTheDocument();
    });

    it('hides Nova Sessão button', async () => {
      setup({ status: 'archived' });
      await waitFor(() => expect(screen.queryByText('Consultando o salão...')).not.toBeInTheDocument());
      expect(screen.queryByText('+ Nova Sessão')).not.toBeInTheDocument();
    });
  });

  describe('on_hiatus campaign', () => {
    it('does NOT show read-only banner', async () => {
      setup({ status: 'on_hiatus' });
      await waitFor(() => expect(screen.queryByText('Consultando o salão...')).not.toBeInTheDocument());
      expect(screen.queryByText(/somente leitura/i)).not.toBeInTheDocument();
    });

    it('hides Nova Sessão button (hiatus restriction)', async () => {
      setup({ status: 'on_hiatus' });
      await waitFor(() => expect(screen.queryByText('Consultando o salão...')).not.toBeInTheDocument());
      expect(screen.queryByText('+ Nova Sessão')).not.toBeInTheDocument();
    });
  });
});
