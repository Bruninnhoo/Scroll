import { api } from './client';

export const libraryApi = {
  // ── Bibliotecas (containers) ──────────────────────────────────────
  listLibraries:  (params)      => api.get('/libraries',              { params }),
  getLibrary:     (id)          => api.get(`/libraries/${id}`),
  createLibrary:  (data)        => api.post('/libraries',             { library: data }),
  updateLibrary:  (id, data)    => api.patch(`/libraries/${id}`,      { library: data }),
  deleteLibrary:  (id)          => api.delete(`/libraries/${id}`),

  // ── Criaturas (aninhadas na biblioteca) ───────────────────────────
  listCreatures:  (libId, params)      => api.get(`/libraries/${libId}/creatures`,              { params }),
  getCreature:    (libId, id)          => api.get(`/libraries/${libId}/creatures/${id}`),
  createCreature: (libId, data)        => api.post(`/libraries/${libId}/creatures`,             { library_creature: data }),
  updateCreature: (libId, id, data)    => api.patch(`/libraries/${libId}/creatures/${id}`,      { library_creature: data }),
  deleteCreature: (libId, id)          => api.delete(`/libraries/${libId}/creatures/${id}`),

  // ── Itens (aninhados na biblioteca) ───────────────────────────────
  listItems:      (libId, params)      => api.get(`/libraries/${libId}/items`,                  { params }),
  getItem:        (libId, id)          => api.get(`/libraries/${libId}/items/${id}`),
  createItem:     (libId, data)        => api.post(`/libraries/${libId}/items`,                 { library_item: data }),
  updateItem:     (libId, id, data)    => api.patch(`/libraries/${libId}/items/${id}`,          { library_item: data }),
  deleteItem:     (libId, id)          => api.delete(`/libraries/${libId}/items/${id}`),

  // ── Magias (aninhadas na biblioteca) ──────────────────────────────
  listSpells:     (libId, params)      => api.get(`/libraries/${libId}/spells`,                 { params }),
  getSpell:       (libId, id)          => api.get(`/libraries/${libId}/spells/${id}`),
  createSpell:    (libId, data)        => api.post(`/libraries/${libId}/spells`,                { library_spell: data }),
  updateSpell:    (libId, id, data)    => api.patch(`/libraries/${libId}/spells/${id}`,         { library_spell: data }),
  deleteSpell:    (libId, id)          => api.delete(`/libraries/${libId}/spells/${id}`),

  // ── Mapas (aninhados na biblioteca) ───────────────────────────────
  listMaps:       (libId, params)      => api.get(`/libraries/${libId}/maps`,                   { params }),
  getMap:         (libId, id)          => api.get(`/libraries/${libId}/maps/${id}`),
  createMap:      (libId, data)        => api.post(`/libraries/${libId}/maps`,        { library_map: data }),
  updateMap:      (libId, id, data)    => api.patch(`/libraries/${libId}/maps/${id}`, { library_map: data }),
  deleteMap:      (libId, id)          => api.delete(`/libraries/${libId}/maps/${id}`),

  // ── Likes ─────────────────────────────────────────────────────────
  like:   (contentType, id)          => api.post('/marketplace_likes',        { marketplace_like: { content_type: contentType, content_id: id } }),
  unlike: (contentType, id) => api.delete(`/marketplace_likes/${id}`, { params: { content_type: contentType } }),

  // ── Reviews ───────────────────────────────────────────────────────
  listReviews:   (contentType, id)             => api.get('/marketplace_reviews', { params: { content_type: contentType, content_id: id } }),
  createReview:  (contentType, id, data)       => api.post('/marketplace_reviews', { marketplace_review: { content_type: contentType, content_id: id, ...data } }),
  updateReview:  (reviewId, data)              => api.patch(`/marketplace_reviews/${reviewId}`, { marketplace_review: data }),
  deleteReview:  (reviewId)                    => api.delete(`/marketplace_reviews/${reviewId}`),

  // ── Import ────────────────────────────────────────────────────────
  importToCampaign:  (campaignId, data) => api.post(`/campaigns/${campaignId}/import`, data),
  importLibrary:     (campaignId, data) => api.post(`/campaigns/${campaignId}/import_library`, data),
};

// Helpers para dispatch de listagem por contentType (recebem libraryId como 1º arg)
export function getListFn(contentType) {
  const map = {
    creatures: libraryApi.listCreatures,
    items:     libraryApi.listItems,
    spells:    libraryApi.listSpells,
    maps:      libraryApi.listMaps,
  };
  return map[contentType];
}

// Helper para busca de um item por contentType (recebe libraryId, id)
export function getDetailFn(contentType) {
  const map = {
    creatures: libraryApi.getCreature,
    items:     libraryApi.getItem,
    spells:    libraryApi.getSpell,
    maps:      libraryApi.getMap,
  };
  return map[contentType];
}

// Helper para CRUD por contentType (funções recebem libraryId como 1º arg)
export function getCrudFns(contentType) {
  const map = {
    creatures: { create: libraryApi.createCreature, update: libraryApi.updateCreature, delete: libraryApi.deleteCreature },
    items:     { create: libraryApi.createItem,     update: libraryApi.updateItem,     delete: libraryApi.deleteItem     },
    spells:    { create: libraryApi.createSpell,    update: libraryApi.updateSpell,    delete: libraryApi.deleteSpell    },
    maps:      { create: libraryApi.createMap,      update: libraryApi.updateMap,      delete: libraryApi.deleteMap      },
  };
  return map[contentType];
}
