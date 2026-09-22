import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

vi.mock('../../api/campaigns', () => ({
  campaignsApi: {
    get: vi.fn(),
    update: vi.fn(),
  },
}));
vi.mock('../../api/rpgSystems', () => ({
  rpgSystemsApi: {
    list: vi.fn(),
  },
}));
vi.mock('../../api/uploads', () => ({
  uploadsApi: { image: vi.fn() },
}));
vi.mock('../../contexts/ToastContext', () => ({
  useToast: () => ({ error: vi.fn(), success: vi.fn() }),
}));
vi.mock('../../components/Navbar', () => ({
  Navbar: () => <nav />,
}));

import { campaignsApi } from '../../api/campaigns';
import { rpgSystemsApi } from '../../api/rpgSystems';
import { CampaignForm } from '../../pages/CampaignForm';

describe('CampaignForm — status field (edit mode)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    rpgSystemsApi.list.mockResolvedValue({ data: [{ id: 'sys-1', name: 'D&D 5e' }] });
    campaignsApi.get.mockResolvedValue({
      data: {
        id: 'camp-1',
        name: 'Test Campaign',
        description: '',
        system_id: 'sys-1',
        max_players: null,
        status: 'active',
        cover_image_url: null,
      },
    });
  });

  it('renders all 4 status options in edit mode', async () => {
    render(
      <MemoryRouter initialEntries={['/campaigns/camp-1/edit']}>
        <Routes>
          <Route path="/campaigns/:id/edit" element={<CampaignForm />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => expect(screen.queryByText('Preparando o salão...')).not.toBeInTheDocument());

    const select = screen.getByLabelText(/status/i);
    const options = Array.from(select.querySelectorAll('option')).map(o => o.value);

    expect(options).toContain('active');
    expect(options).toContain('on_hiatus');
    expect(options).toContain('finished');
    expect(options).toContain('archived');
  });
});
