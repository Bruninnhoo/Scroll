import { api } from './client';

export const characterTemplatesApi = {
  list:   ()        => api.get('/character_templates'),
  get:    (id)      => api.get(`/character_templates/${id}`),
  create: (data)    => api.post('/character_templates', { character_template: data }),
  update: (id, data)=> api.patch(`/character_templates/${id}`, { character_template: data }),
  delete: (id)      => api.delete(`/character_templates/${id}`),
};
