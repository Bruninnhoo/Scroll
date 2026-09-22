import { api } from './client';

export const rpgSystemsApi = {
  list: () => api.get('/rpg_systems'),
};
