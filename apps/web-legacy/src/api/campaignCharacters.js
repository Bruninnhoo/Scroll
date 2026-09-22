import { api } from './client';

export const campaignCharactersApi = {
  list:   (campaignId)        => api.get(`/campaigns/${campaignId}/campaign_characters`),
  get:    (campaignId, id)    => api.get(`/campaigns/${campaignId}/campaign_characters/${id}`),
  create: (campaignId, data)  => api.post(`/campaigns/${campaignId}/campaign_characters`, { campaign_character: data }),
  update: (campaignId, id, data) => api.patch(`/campaigns/${campaignId}/campaign_characters/${id}`, { campaign_character: data }),
  delete: (campaignId, id)    => api.delete(`/campaigns/${campaignId}/campaign_characters/${id}`),
};
