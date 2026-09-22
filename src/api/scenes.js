import { api } from './client';

export const scenesApi = {
  list:        (cid, sid)               => api.get(`/campaigns/${cid}/sessions/${sid}/scenes`),
  create:      (cid, sid, data)         => api.post(`/campaigns/${cid}/sessions/${sid}/scenes`, data),
  update:      (cid, sid, id, data)     => api.patch(`/campaigns/${cid}/sessions/${sid}/scenes/${id}`, data),
  delete:      (cid, sid, id)           => api.delete(`/campaigns/${cid}/sessions/${sid}/scenes/${id}`),
  activate:    (cid, sid, id)           => api.post(`/campaigns/${cid}/sessions/${sid}/scenes/${id}/activate`),
  addToken:    (cid, sid, sid2, data)   => api.post(`/campaigns/${cid}/sessions/${sid}/scenes/${sid2}/tokens`, data),
  removeToken: (cid, sid, sid2, tokId) => api.delete(`/campaigns/${cid}/sessions/${sid}/scenes/${sid2}/tokens/${tokId}`),
};
