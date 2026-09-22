import { api } from './client';

export const campaignsApi = {
  list:   (params = {}) => api.get('/campaigns', { params }),
  get:    (id)          => api.get(`/campaigns/${id}`),
  create: (data)        => api.post('/campaigns', { campaign: data }),
  update: (id, data)    => api.patch(`/campaigns/${id}`, { campaign: data }),
  delete: (id, opts = {}) => api.delete(`/campaigns/${id}`, { params: opts }),
  join:   (inviteCode)  => api.post('/campaigns/join', { invite_code: inviteCode }),
  leave:        (id)              => api.delete(`/campaigns/${id}/leave`),
  listImports:  (id)              => api.get(`/campaigns/${id}/imports`),
  removeImport: (id, importId)    => api.delete(`/campaigns/${id}/imports/${importId}`),
  removeImportsByLibrary: (campaignId, libraryId) =>
    api.delete(`/campaigns/${campaignId}/imports/by_library/${libraryId}`),
  updateImport: (campaignId, importId, data) =>
    api.patch(`/campaigns/${campaignId}/imports/${importId}`, data),

  listInventory:      (campaignId, charId)                     => api.get(`/campaigns/${campaignId}/campaign_characters/${charId}/inventory`),
  addInventoryItem:   (campaignId, charId, data)               => api.post(`/campaigns/${campaignId}/campaign_characters/${charId}/inventory`, data),
  updateInventoryItem:(campaignId, charId, inventoryId, data)  => api.patch(`/campaigns/${campaignId}/campaign_characters/${charId}/inventory/${inventoryId}`, data),
  removeInventoryItem:(campaignId, charId, inventoryId)        => api.delete(`/campaigns/${campaignId}/campaign_characters/${charId}/inventory/${inventoryId}`),

  getJournal:  (campaignId, charId)                => api.get(`/campaigns/${campaignId}/campaign_characters/${charId}/journal`),
  createNote:  (campaignId, charId, data)          => api.post(`/campaigns/${campaignId}/campaign_characters/${charId}/journal`, data),
  updateNote:  (campaignId, charId, noteId, data)  => api.patch(`/campaigns/${campaignId}/campaign_characters/${charId}/journal/${noteId}`, data),
  deleteNote:  (campaignId, charId, noteId)        => api.delete(`/campaigns/${campaignId}/campaign_characters/${charId}/journal/${noteId}`),
};
