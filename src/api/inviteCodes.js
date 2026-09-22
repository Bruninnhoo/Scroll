import { api } from './client';

export const inviteCodesApi = {
  /**
   * Gera um novo código de convite.
   * @returns {Promise<{ code: string, expires_at: string, status: string }>}
   */
  generate: () => api.post('/invite_codes'),
};
