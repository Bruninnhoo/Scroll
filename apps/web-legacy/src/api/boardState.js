import { api } from './client';

export const boardStateApi = {
  get:       (campaignId, sessionId)        => api.get(`/campaigns/${campaignId}/sessions/${sessionId}/board_state`),
  save:      (campaignId, sessionId, state) => api.put(`/campaigns/${campaignId}/sessions/${sessionId}/board_state`, { board_state: { state } }),
  uploadMap: (file) => {
    const form = new FormData();
    form.append('file', file);
    return api.post('/uploads/map', form, { headers: { 'Content-Type': 'multipart/form-data' } });
  },
};
