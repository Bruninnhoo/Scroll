import { api } from './client';

export const sessionsApi = {
  list:   (campaignId)           => api.get(`/campaigns/${campaignId}/sessions`),
  get:    (campaignId, id)       => api.get(`/campaigns/${campaignId}/sessions/${id}`),
  create: (campaignId, data)     => api.post(`/campaigns/${campaignId}/sessions`, { session: data }),
  update: (campaignId, id, data) => api.patch(`/campaigns/${campaignId}/sessions/${id}`, { session: data }),
  delete: (campaignId, id)       => api.delete(`/campaigns/${campaignId}/sessions/${id}`),
  start:  (campaignId, id)       => api.patch(`/campaigns/${campaignId}/sessions/${id}/start`),
  end:    (campaignId, id)       => api.patch(`/campaigns/${campaignId}/sessions/${id}/end`),
  join:   (campaignId, id)       => api.patch(`/campaigns/${campaignId}/sessions/${id}/join`),
  leave:  (campaignId, id)       => api.patch(`/campaigns/${campaignId}/sessions/${id}/leave`),
};
