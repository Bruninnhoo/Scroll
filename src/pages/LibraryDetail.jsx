import { useEffect, useState, useCallback, useRef } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { Navbar } from '../components/Navbar';
import { useToast } from '../contexts/ToastContext';
import { useAuth } from '../contexts/AuthContext';
import { libraryApi } from '../api/library';
import { campaignsApi } from '../api/campaigns';
import { CreatureSheet } from '../components/CreatureSheet';
import { ItemSheet } from '../components/ItemSheet';
import { SpellSheet } from '../components/SpellSheet';
import { ImportLibraryModal } from '../components/library/ImportLibraryModal';
import { ConfirmModal } from '../components/ConfirmModal';

/* ─── Constantes ────────────────────────────────── */

const TABS = [
  { key: 'creatures', label: 'Criaturas', icon: '☠' },
  { key: 'items',     label: 'Itens',     icon: '⚔' },
  { key: 'spells',    label: 'Magias',    icon: '✦' },
  { key: 'maps',      label: 'Mapas',     icon: '◈' },
];

const TAB_SINGULAR = {
  creatures: 'Criatura',
  items:     'Item',
  spells:    'Magia',
  maps:      'Mapa',
};

const LIST_FNS = {
  creatures: (libId, p) => libraryApi.listCreatures(libId, p),
  items:     (libId, p) => libraryApi.listItems(libId, p),
  spells:    (libId, p) => libraryApi.listSpells(libId, p),
  maps:      (libId, p) => libraryApi.listMaps(libId, p),
};

const DELETE_FNS = {
  creatures: (libId, id) => libraryApi.deleteCreature(libId, id),
  items:     (libId, id) => libraryApi.deleteItem(libId, id),
  spells:    (libId, id) => libraryApi.deleteSpell(libId, id),
  maps:      (libId, id) => libraryApi.deleteMap(libId, id),
};

/* ─── Helpers visuais ───────────────────────────── */

function Stars({ value, interactive, onChange }) {
  return (
    <div className="lib-stars">
      {[1, 2, 3, 4, 5].map(n => (
        <button
          key={n}
          type="button"
          className={`lib-star ${n <= (value || 0) ? 'filled' : ''} ${interactive ? 'interactive' : ''}`}
          onClick={interactive ? () => onChange(n) : undefined}
          tabIndex={interactive ? 0 : -1}
        >
          ★
        </button>
      ))}
    </div>
  );
}

/* ─── Modal de importação ──────────────────────── */

function ImportModal({ item, contentType, libraryId, onClose }) {
  const toast = useToast();
  const [campaigns, setCampaigns]   = useState([]);
  const [campaignId, setCampaignId] = useState('');
  const [customName, setCustomName] = useState('');
  const [overrides, setOverrides]   = useState('');
  const [loading, setLoading]       = useState(true);
  const [saving, setSaving]         = useState(false);
  const [jsonError, setJsonError]   = useState('');

  useEffect(() => {
    campaignsApi.list()
      .then(res => {
        const gm = (res.data || []).filter(c => c.is_owner);
        setCampaigns(gm);
        if (gm.length > 0) setCampaignId(String(gm[0].id));
      })
      .catch(() => toast.error('Erro', 'Não foi possível carregar suas campanhas.'))
      .finally(() => setLoading(false));
  }, []);

  const handleOverridesChange = (val) => {
    setOverrides(val);
    setJsonError('');
    if (val.trim()) {
      try { JSON.parse(val); } catch { setJsonError('JSON inválido.'); }
    }
  };

  const handleImport = async () => {
    if (!campaignId || jsonError) return;
    setSaving(true);
    let parsedOverrides;
    try {
      parsedOverrides = overrides.trim() ? JSON.parse(overrides) : undefined;
    } catch {
      setJsonError('JSON inválido.');
      setSaving(false);
      return;
    }
    try {
      await libraryApi.importToCampaign(campaignId, {
        content_type: contentType,
        content_id:   item.id,
        custom_name:  customName || undefined,
        overrides:    parsedOverrides,
      });
      toast.success('Importado!', `"${item.name}" foi importado para a campanha.`);
      onClose();
    } catch (err) {
      toast.error('Erro', err.response?.data?.error || 'Não foi possível importar.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="lib-modal-backdrop" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <div className="lib-modal lib-modal--lg">
        <div className="lib-modal-header">
          <span className="lib-modal-title">Importar para Campanha</span>
          <button className="lib-modal-close" onClick={onClose}>✕</button>
        </div>
        <div className="lib-modal-body">
          <p className="lib-modal-item-name">"{item.name}"</p>
          {loading ? (
            <div className="chars-loading" style={{ padding: '1rem 0' }}>Carregando campanhas...</div>
          ) : campaigns.length === 0 ? (
            <p className="lib-modal-empty">Você não possui campanhas como Mestre.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div className="form-group">
                <label className="form-label">Campanha de destino</label>
                <select
                  className="form-input form-select"
                  value={campaignId}
                  onChange={e => setCampaignId(e.target.value)}
                >
                  {campaigns.map(c => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Nome personalizado (opcional)</label>
                <input
                  className="form-input"
                  value={customName}
                  onChange={e => setCustomName(e.target.value)}
                  placeholder={item.name}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Overrides (JSON opcional)</label>
                <textarea
                  className={`form-input lib-json-editor ${jsonError ? 'input-error' : ''}`}
                  value={overrides}
                  onChange={e => handleOverridesChange(e.target.value)}
                  placeholder={'{\n  "hp": 50\n}'}
                  rows={4}
                />
                {jsonError && <span className="form-error">{jsonError}</span>}
              </div>
            </div>
          )}
        </div>
        <div className="lib-modal-footer">
          <button className="btn btn-ghost" onClick={onClose}>Cancelar</button>
          <button
            className="btn btn-primary"
            onClick={handleImport}
            disabled={saving || !campaignId || loading || campaigns.length === 0 || !!jsonError}
          >
            {saving ? 'Importando...' : 'Confirmar Importação'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─── Seção de reviews ─────────────────────────── */

function ReviewsSection({ libraryId }) {
  const toast = useToast();
  const { user } = useAuth();
  const [reviews, setReviews]       = useState([]);
  const [loading, setLoading]       = useState(true);
  const [rating, setRating]         = useState(0);
  const [comment, setComment]       = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [editingId, setEditingId]   = useState(null);
  const [editRating, setEditRating] = useState(0);
  const [editComment, setEditComment] = useState('');

  useEffect(() => {
    libraryApi.listReviews('library', libraryId)
      .then(res => setReviews(res.data || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [libraryId]);

  const alreadyReviewed = user && reviews.some(r => r.user_id === user.id);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!rating) { toast.error('Atenção', 'Selecione uma nota de 1 a 5.'); return; }
    setSubmitting(true);
    try {
      const res = await libraryApi.createReview('library', libraryId, { rating, comment });
      setReviews(prev => [res.data, ...prev]);
      setRating(0);
      setComment('');
      toast.success('Avaliação enviada!', 'Obrigado pelo seu feedback.');
    } catch (err) {
      toast.error('Erro', err.response?.data?.error || 'Não foi possível enviar sua avaliação.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (reviewId) => {
    try {
      await libraryApi.deleteReview(reviewId);
      setReviews(prev => prev.filter(r => r.id !== reviewId));
    } catch {
      toast.error('Erro', 'Não foi possível apagar a avaliação.');
    }
  };

  const handleUpdate = async (reviewId) => {
    if (!editRating) { toast.error('Atenção', 'Selecione uma nota.'); return; }
    try {
      const res = await libraryApi.updateReview(reviewId, { rating: editRating, comment: editComment });
      setReviews(prev => prev.map(r => r.id === reviewId ? res.data : r));
      setEditingId(null);
    } catch {
      toast.error('Erro', 'Não foi possível salvar a avaliação.');
    }
  };

  return (
    <section className="lib-reviews-section">
      <div className="lib-section-header">
        <h3 className="lib-section-title">Avaliações</h3>
      </div>

      {user && !alreadyReviewed && (
        <form className="lib-review-form" onSubmit={handleSubmit}>
          <div className="lib-review-form-header">
            <span className="lib-review-form-label">Sua avaliação</span>
            <Stars value={rating} interactive onChange={setRating} />
          </div>
          <textarea
            className="form-input lib-review-textarea"
            value={comment}
            onChange={e => setComment(e.target.value)}
            placeholder="Deixe um comentário (opcional)..."
            rows={3}
          />
          <button className="btn btn-secondary btn-sm" type="submit" disabled={submitting || !rating}>
            {submitting ? 'Enviando...' : 'Enviar Avaliação'}
          </button>
        </form>
      )}
      {!user && (
        <p className="lib-review-login">
          <Link to="/login">Faça login</Link> para avaliar esta biblioteca.
        </p>
      )}

      {loading ? (
        <div className="chars-loading" style={{ padding: '1rem 0' }}>Carregando avaliações...</div>
      ) : reviews.length === 0 ? (
        <p className="lib-review-empty">Nenhuma avaliação ainda. Seja o primeiro!</p>
      ) : (
        <div className="lib-review-list">
          {reviews.map(r => (
            <div key={r.id} className="lib-review-item">
              <div className="lib-review-author">
                {r.avatar_url ? (
                  <img src={r.avatar_url} alt={r.username} className="lib-review-avatar" />
                ) : (
                  <div className="lib-review-avatar-placeholder">
                    {(r.username || '?')[0].toUpperCase()}
                  </div>
                )}
                <div className="lib-review-author-info">
                  <span className="lib-review-username">{r.username || 'Anônimo'}</span>
                  <span className="lib-review-date">
                    {r.created_at ? new Date(r.created_at).toLocaleDateString('pt-BR') : ''}
                  </span>
                </div>
                <div className="lib-review-header-right">
                  {editingId !== r.id && <Stars value={r.rating} />}
                  {user && String(user.id) === String(r.user_id) && editingId !== r.id && (
                    <div className="lib-review-actions">
                      <button className="lib-review-action-btn" onClick={() => {
                        setEditingId(r.id);
                        setEditRating(r.rating);
                        setEditComment(r.comment || '');
                      }}>Editar</button>
                      <button
                        className="lib-review-action-btn lib-review-action-btn--danger"
                        onClick={() => handleDelete(r.id)}
                      >Apagar</button>
                    </div>
                  )}
                </div>
              </div>

              {editingId === r.id ? (
                <div className="lib-review-edit-form">
                  <Stars value={editRating} interactive onChange={setEditRating} />
                  <textarea
                    className="form-input lib-review-textarea"
                    value={editComment}
                    onChange={e => setEditComment(e.target.value)}
                    rows={3}
                  />
                  <div className="lib-review-edit-actions">
                    <button className="btn btn-ghost btn-sm" onClick={() => setEditingId(null)}>Cancelar</button>
                    <button className="btn btn-secondary btn-sm" onClick={() => handleUpdate(r.id)}>Salvar</button>
                  </div>
                </div>
              ) : (
                r.comment && <p className="lib-review-comment">{r.comment}</p>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

/* ─── Visualizador fullscreen de mapa ──────────── */

function MapViewerModal({ map, onClose }) {
  const [zoom, setZoom]       = useState(1);
  const [pan, setPan]         = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const areaRef   = useRef(null);
  const imgRef    = useRef(null);
  const canvasRef = useRef(null);
  const dragRef   = useRef(null);

  const fitToScreen = useCallback(() => {
    const area = areaRef.current;
    const img  = imgRef.current;
    if (!area || !img || !img.naturalWidth) return;
    const z = Math.min((area.clientWidth - 32) / img.naturalWidth, (area.clientHeight - 32) / img.naturalHeight, 1);
    setZoom(z);
    setPan({ x: (area.clientWidth - img.naturalWidth * z) / 2, y: (area.clientHeight - img.naturalHeight * z) / 2 });
  }, []);

  // fit ao montar
  useEffect(() => {
    const img = imgRef.current;
    if (!img) return;
    if (img.complete && img.naturalWidth) fitToScreen();
    else img.onload = fitToScreen;
  }, [fitToScreen]);

  // canvas hex
  useEffect(() => {
    const grid = map.grid || {};
    if (grid.type !== 'hex' || !canvasRef.current || !imgRef.current) return;
    const img = imgRef.current;
    if (!img.naturalWidth) return;
    const canvas = canvasRef.current;
    canvas.width  = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = 'rgba(255, 215, 0, 0.6)';
    ctx.lineWidth = 2;
    const r = (Number(grid.cell_size) || 70) / 2;
    const w = r * 2;
    const h = Math.sqrt(3) * r;
    for (let row = -1; row * h < canvas.height + h; row++) {
      for (let col = -1; col * (w * 0.75) < canvas.width + w; col++) {
        const cx = col * w * 0.75 + r;
        const cy = row * h + (col % 2 === 0 ? 0 : h / 2) + h / 2;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (Math.PI / 180) * (60 * i);
          ctx.lineTo(cx + r * Math.cos(a), cy + r * Math.sin(a));
        }
        ctx.closePath();
        ctx.stroke();
      }
    }
  }, [map]);

  // scroll zoom
  useEffect(() => {
    const area = areaRef.current;
    if (!area) return;
    const onWheel = (e) => {
      e.preventDefault();
      const rect  = area.getBoundingClientRect();
      const mx    = e.clientX - rect.left;
      const my    = e.clientY - rect.top;
      const delta = e.deltaY < 0 ? 1.15 : 1 / 1.15;
      setZoom(prev => {
        const next = Math.min(Math.max(prev * delta, 0.05), 8);
        const mapX = (mx - pan.x) / prev;
        const mapY = (my - pan.y) / prev;
        setPan({ x: mx - mapX * next, y: my - mapY * next });
        return next;
      });
    };
    area.addEventListener('wheel', onWheel, { passive: false });
    return () => area.removeEventListener('wheel', onWheel);
  }, [pan, zoom]);

  const onMouseDown = (e) => {
    if (e.button !== 0) return;
    dragRef.current = { sx: e.clientX, sy: e.clientY, px: pan.x, py: pan.y };
    setDragging(true);
  };
  const onMouseMove = (e) => {
    if (!dragRef.current) return;
    const d = dragRef.current;
    setPan({ x: d.px + (e.clientX - d.sx), y: d.py + (e.clientY - d.sy) });
  };
  const onMouseUp = () => { dragRef.current = null; setDragging(false); };

  const grid     = map.grid || {};
  const cellSize = Number(grid.cell_size) || 70;

  return (
    <div className="lib-mapview-modal" onMouseMove={onMouseMove} onMouseUp={onMouseUp}>
      <div className="lib-mapview-backdrop" onClick={onClose} />
      <div className="lib-mapview-panel">
        <div className="lib-mapview-header">
          <div className="lib-mapview-title-block">
            <span className="lib-mapview-title">{map.name}</span>
            {map.description && (
              <p className="lib-mapview-desc">{map.description}</p>
            )}
          </div>
          <div className="lib-map-zoom-controls">
            <button type="button" className="lib-map-zoom-ctrl-btn" onClick={() => setZoom(z => Math.max(z / 1.25, 0.05))}>−</button>
            <span className="lib-map-zoom-pct">{Math.round(zoom * 100)}%</span>
            <button type="button" className="lib-map-zoom-ctrl-btn" onClick={() => setZoom(z => Math.min(z * 1.25, 8))}>+</button>
            <button type="button" className="lib-map-zoom-ctrl-btn lib-map-zoom-ctrl-fit" onClick={fitToScreen}>Ajustar</button>
          </div>
          <button type="button" className="lib-map-zoom-close" onClick={onClose}>×</button>
        </div>
        <div
          ref={areaRef}
          className="lib-mapview-area"
          onMouseDown={onMouseDown}
          style={{ cursor: dragging ? 'grabbing' : 'grab' }}
        >
          <div
            className="lib-map-zoom-content"
            style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`, transformOrigin: '0 0' }}
          >
            <img
              ref={imgRef}
              src={map.image_url}
              alt={map.name}
              className="lib-map-zoom-img"
              draggable={false}
              onLoad={fitToScreen}
            />
            {grid.type === 'square' && (
              <div
                className="lib-map-zoom-grid-square"
                style={{ backgroundSize: `${cellSize}px ${cellSize}px` }}
              />
            )}
            {grid.type === 'hex' && (
              <canvas ref={canvasRef} className="lib-map-zoom-grid-hex" />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── Grid de conteúdo de uma aba ─────────────── */

function ContentGrid({ libraryId, contentType, isOwner, onItemDeleted }) {
  const toast    = useToast();
  const { user } = useAuth();
  const isGM     = user?.role === 'gm' || user?.is_gm;

  const [items, setItems]               = useState([]);
  const [loading, setLoading]           = useState(true);
  const [importTarget, setImport]       = useState(null);
  const [sheetCreature, setSheetCreature] = useState(null);
  const [sheetItem, setSheetItem]         = useState(null);
  const [sheetSpell, setSheetSpell]       = useState(null);
  const [mapViewer, setMapViewer]       = useState(null);
  const [itemToDelete, setItemToDelete] = useState(null);

  const handleCreatureClick = useCallback(async (item) => {
    try {
      const res = await libraryApi.getCreature(libraryId, item.id);
      setSheetCreature(res.data);
    } catch {
      toast.error('Erro', 'Não foi possível carregar a ficha da criatura.');
    }
  }, [libraryId, toast]);

  const handleItemClick = useCallback(async (item) => {
    try {
      const res = await libraryApi.getItem(libraryId, item.id);
      setSheetItem(res.data);
    } catch {
      toast.error('Erro', 'Não foi possível carregar a ficha do item.');
    }
  }, [libraryId, toast]);

  const handleSpellClick = useCallback(async (item) => {
    try {
      const res = await libraryApi.getSpell(libraryId, item.id);
      setSheetSpell(res.data);
    } catch {
      toast.error('Erro', 'Não foi possível carregar a ficha da magia.');
    }
  }, [libraryId, toast]);

  const fetchItems = useCallback(async () => {
    setLoading(true);
    try {
      const res  = await LIST_FNS[contentType](libraryId, { per_page: 100 });
      const data = res.data?.data || res.data?.items || res.data || [];
      setItems(data);
    } catch {
      toast.error('Erro', 'Não foi possível carregar o conteúdo.');
    } finally {
      setLoading(false);
    }
  }, [libraryId, contentType]);

  useEffect(() => { fetchItems(); }, [fetchItems]);

  const confirmDelete = async () => {
    if (!itemToDelete) return;
    const item = itemToDelete;
    setItemToDelete(null);
    try {
      await DELETE_FNS[contentType](libraryId, item.id);
      setItems(prev => prev.filter(i => i.id !== item.id));
      onItemDeleted?.(contentType);
      toast.success('Deletado!', `${TAB_SINGULAR[contentType]} removido da biblioteca.`);
    } catch (err) {
      toast.error('Erro', err.response?.data?.error || 'Não foi possível deletar.');
    }
  };

  if (loading) {
    return <div className="chars-loading" style={{ padding: '2rem 0' }}>Carregando...</div>;
  }

  if (items.length === 0) {
    return (
      <div className="chars-empty" style={{ padding: '2rem 0' }}>
        <div className="chars-empty-rune">{TABS.find(t => t.key === contentType)?.icon}</div>
        <p className="chars-empty-title">Nenhum(a) {TAB_SINGULAR[contentType]} nesta biblioteca</p>
        {isOwner && (
          <p className="chars-empty-desc">
            <Link to={`/library/${libraryId}/${contentType}/new`}>
              Adicionar {TAB_SINGULAR[contentType]}
            </Link>
          </p>
        )}
      </div>
    );
  }

  if (contentType === 'maps') {
    return (
      <>
        <div className="lib-maps-grid">
          {items.map(item => (
            <div key={item.id} className="lib-map-card" onClick={() => item.image_url && setMapViewer(item)}>
              <div className="lib-map-card-thumb">
                {item.image_url ? (
                  <img src={item.image_url} alt={item.name} className="lib-map-card-img" />
                ) : (
                  <span className="lib-map-card-placeholder">◈</span>
                )}
                <div className="lib-map-card-overlay">
                  <span className="lib-map-card-overlay-text">Ver mapa</span>
                </div>
              </div>
              <div className="lib-map-card-footer">
                <span className="lib-map-card-name">{item.name}</span>
                {Array.isArray(item.tags) && item.tags.length > 0 && (
                  <div className="lib-card-tags">
                    {item.tags.slice(0, 2).map(t => <span key={t} className="lib-tag">{t}</span>)}
                  </div>
                )}
                {item.description && (
                  <p className="lib-map-card-desc">{item.description}</p>
                )}
                <div className="lib-map-card-actions" onClick={e => e.stopPropagation()}>
                  {isGM && (
                    <button className="btn btn-secondary btn-sm" onClick={() => setImport(item)}>Importar</button>
                  )}
                  {isOwner && (
                    <>
                      <Link to={`/library/${libraryId}/maps/${item.id}/edit`} className="btn btn-ghost btn-sm">Editar</Link>
                      <button className="btn btn-ghost btn-sm" onClick={() => setItemToDelete(item)} style={{ color: 'var(--color-danger, #e05c5c)' }}>Deletar</button>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>

        {mapViewer && <MapViewerModal map={mapViewer} onClose={() => setMapViewer(null)} />}
        {importTarget && <ImportModal item={importTarget} contentType="maps" libraryId={libraryId} onClose={() => setImport(null)} />}
        {itemToDelete && (
          <ConfirmModal
            title={`Deletar ${TAB_SINGULAR[contentType]}`}
            message={`Tem certeza de que deseja deletar o mapa "${itemToDelete.name}"? Esta ação não pode ser desfeita.`}
            confirmLabel="Deletar"
            danger
            onConfirm={confirmDelete}
            onCancel={() => setItemToDelete(null)}
          />
        )}
      </>
    );
  }

  return (
    <>
      <div className="lib-content-list">
        {items.map(item => (
          <div
            key={item.id}
            className={`lib-content-row${['creatures', 'items', 'spells'].includes(contentType) ? ' lib-content-row--clickable' : ''}`}
            onClick={
              contentType === 'creatures' ? () => handleCreatureClick(item)
              : contentType === 'items'   ? () => handleItemClick(item)
              : contentType === 'spells'  ? () => handleSpellClick(item)
              : undefined
            }
            role={['creatures', 'items', 'spells'].includes(contentType) ? 'button' : undefined}
            tabIndex={['creatures', 'items', 'spells'].includes(contentType) ? 0 : undefined}
            onKeyDown={
              contentType === 'creatures' ? (e) => { if (e.key === 'Enter' || e.key === ' ') handleCreatureClick(item); }
              : contentType === 'items'   ? (e) => { if (e.key === 'Enter' || e.key === ' ') handleItemClick(item); }
              : contentType === 'spells'  ? (e) => { if (e.key === 'Enter' || e.key === ' ') handleSpellClick(item); }
              : undefined
            }
          >
            <div className="lib-content-row-thumb">
              {contentType === 'creatures' ? (
                <div
                  className="lib-creature-thumb-token"
                  style={{ borderColor: item.token?.border_color || 'var(--gold-dim)' }}
                >
                  {item.token?.thumbnail_url ? (
                    <img src={item.token.thumbnail_url} alt={item.name} />
                  ) : (
                    <span className="lib-content-row-icon">☠</span>
                  )}
                </div>
              ) : item.thumbnail_url || item.image_url ? (
                <img
                  src={item.thumbnail_url || item.image_url}
                  alt={item.name}
                  className="lib-content-row-img"
                />
              ) : (
                <span className="lib-content-row-icon">
                  {TABS.find(t => t.key === contentType)?.icon}
                </span>
              )}
            </div>
            <div className="lib-content-row-info">
              <span className="lib-content-row-name">{item.name}</span>
              {Array.isArray(item.tags) && item.tags.length > 0 && (
                <div className="lib-card-tags" style={{ marginTop: '0.25rem' }}>
                  {item.tags.slice(0, 3).map(t => (
                    <span key={t} className="lib-tag">{t}</span>
                  ))}
                </div>
              )}
            </div>
            <div
              className="lib-content-row-actions"
              onClick={e => e.stopPropagation()}
            >
              {isGM && (
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => setImport(item)}
                >
                  Importar
                </button>
              )}
              {isOwner && (
                <>
                  <Link
                    to={`/library/${libraryId}/${contentType}/${item.id}/edit`}
                    className="btn btn-ghost btn-sm"
                  >
                    Editar
                  </Link>
                  <button
                    className="btn btn-ghost btn-sm"
                    onClick={() => setItemToDelete(item)}
                    style={{ color: 'var(--color-danger, #e05c5c)' }}
                  >
                    Deletar
                  </button>
                </>
              )}
            </div>
          </div>
        ))}
      </div>

      {importTarget && (
        <ImportModal
          item={importTarget}
          contentType={contentType}
          libraryId={libraryId}
          onClose={() => setImport(null)}
        />
      )}

      {sheetCreature && (
        <CreatureSheet
          creature={sheetCreature}
          onClose={() => setSheetCreature(null)}
        />
      )}

      {sheetItem && (
        <ItemSheet
          item={sheetItem}
          onClose={() => setSheetItem(null)}
        />
      )}

      {sheetSpell && (
        <SpellSheet
          spell={sheetSpell}
          onClose={() => setSheetSpell(null)}
        />
      )}

      {itemToDelete && (
        <ConfirmModal
          title={`Deletar ${TAB_SINGULAR[contentType]}`}
          message={`Tem certeza de que deseja deletar "${itemToDelete.name}"? Esta ação não pode ser desfeita.`}
          confirmLabel="Deletar"
          danger
          onConfirm={confirmDelete}
          onCancel={() => setItemToDelete(null)}
        />
      )}
    </>
  );
}

/* ─── Página principal ──────────────────────────── */

export function LibraryDetail() {
  const { libraryId } = useParams();
  const navigate      = useNavigate();
  const toast         = useToast();
  const { user }      = useAuth();

  const [library, setLibrary]   = useState(null);
  const [loading, setLoading]   = useState(true);
  const [activeTab, setActiveTab] = useState('creatures');
  const [liked, setLiked]       = useState(false);
  const [likesCount, setLikesCount] = useState(0);
  const [deleting, setDeleting] = useState(false);
  const [confirmDeleteLibrary, setConfirmDeleteLibrary] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);

  const handleItemDeleted = useCallback((contentType) => {
    setLibrary(prev => {
      if (!prev) return prev;
      const current = prev.counts?.[contentType] ?? 0;
      return { ...prev, counts: { ...prev.counts, [contentType]: Math.max(0, current - 1) } };
    });
  }, []);

  const isOwner = !!(user && library && String(library.creator_id) === String(user.id));

  useEffect(() => {
    setLoading(true);
    libraryApi.getLibrary(libraryId)
      .then(res => {
        setLibrary(res.data);
        setLiked(res.data.liked_by_user || false);
        setLikesCount(res.data.stats?.likes_count || 0);
      })
      .catch(() => {
        toast.error('Erro', 'Biblioteca não encontrada.');
        navigate('/library', { replace: true });
      })
      .finally(() => setLoading(false));
  }, [libraryId]);

  const handleLike = async () => {
    if (!user) { toast.error('Atenção', 'Faça login para curtir.'); return; }
    try {
      if (liked) {
        await libraryApi.unlike('library', libraryId);
        setLiked(false);
        setLikesCount(c => c - 1);
      } else {
        await libraryApi.like('library', libraryId);
        setLiked(true);
        setLikesCount(c => c + 1);
      }
    } catch {
      toast.error('Erro', 'Não foi possível registrar sua curtida.');
    }
  };

  const handleDeleteLibrary = async () => {
    setDeleting(true);
    try {
      await libraryApi.deleteLibrary(libraryId);
      toast.success('Deletada!', 'Biblioteca removida com sucesso.');
      navigate('/library', { replace: true });
    } catch (err) {
      toast.error('Erro', err.response?.data?.error || 'Não foi possível deletar a biblioteca.');
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="lib-page">
        <Navbar />
        <div className="container">
          <div className="chars-loading" style={{ marginTop: '6rem' }}>Carregando biblioteca...</div>
        </div>
      </div>
    );
  }

  if (!library) return null;

  const stats = library.stats || {};

  return (
    <div className="lib-page">
      <Navbar />

      <div className="container">

        {/* Breadcrumb */}
        <div className="lib-breadcrumb">
          <Link to="/library">Biblioteca</Link>
          <span>›</span>
          <span>{library.name}</span>
        </div>

        {/* Banner */}
        <div className="lib-detail-banner">
          {library.thumbnail_url ? (
            <img src={library.thumbnail_url} alt={library.name} className="lib-detail-banner-img" />
          ) : (
            <div className="lib-detail-banner-placeholder"><span>✦</span></div>
          )}
          <div className="lib-detail-banner-overlay" />
        </div>

        {/* Header abaixo do banner */}
        <div className="lib-detail-header">
          <div className="lib-detail-icon">
            {library.icon_url ? (
              <img src={library.icon_url} alt={library.name} className="lib-detail-icon-img" />
            ) : (
              <div className="lib-detail-icon-placeholder"><span>✦</span></div>
            )}
          </div>

          <div className="lib-detail-meta">
            <h1 className="lib-detail-title">{library.name}</h1>

            {(library.system_name || (Array.isArray(library.tags) && library.tags.length > 0)) && (
              <div className="lib-card-tags" style={{ marginTop: '1.25rem' }}>
                {library.system_name && (
                  <span className="lib-tag lib-tag--system">{library.system_name}</span>
                )}
                {Array.isArray(library.tags) && library.tags.map(tag => (
                  <span key={tag} className="lib-tag">{tag}</span>
                ))}
              </div>
            )}

            <div className="lib-detail-social">
              <button
                className={`lib-like-btn ${liked ? 'active' : ''}`}
                onClick={handleLike}
                disabled={!user}
              >
                {liked ? '♥' : '♡'} {likesCount}
              </button>
              {stats.reviews_avg != null && (
                <span className="lib-detail-rating">
                  ★ {Number(stats.reviews_avg).toFixed(1)}
                  <span className="lib-card-stat-sub">({stats.reviews_count || 0})</span>
                </span>
              )}
              {stats.imports_count > 0 && (
                <span className="lib-detail-rating">
                  ⬇ {stats.imports_count} importação{stats.imports_count !== 1 ? 'ões' : ''}
                </span>
              )}
            </div>

            <div className="lib-detail-actions">
              {user && (
                <button className="btn btn-primary" onClick={() => setShowImportModal(true)}>
                  ⬇ Importar Biblioteca
                </button>
              )}
              {isOwner && (
                <>
                  <Link to={`/library/${libraryId}/edit`} className="btn btn-secondary">
                    Editar Biblioteca
                  </Link>
                  <button
                    className="btn btn-ghost"
                    onClick={() => setConfirmDeleteLibrary(true)}
                    style={{ color: 'var(--color-danger, #e05c5c)' }}
                  >
                    Deletar
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Descrição */}
        {library.description && (
          <div className="lib-content-section">
            <p className="lib-description">{library.description}</p>
          </div>
        )}

        {/* Abas de conteúdo */}
        <div className="lib-tabs">
          {TABS.map(tab => (
            <button
              key={tab.key}
              data-tab={tab.key}
              className={`lib-tab-btn ${activeTab === tab.key ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.key)}
            >
              <span className="lib-tab-icon">{tab.icon}</span>
              <span className="lib-tab-label">{tab.label}</span>
              <span className="lib-tab-count">{library.counts?.[tab.key] || 0}</span>
            </button>
          ))}
        </div>

        {/* Botão Adicionar conteúdo (somente owner) */}
        {isOwner && (
          <div className="lib-tab-actions">
            <Link
              to={`/library/${libraryId}/${activeTab}/new`}
              className="btn btn-primary btn-sm"
            >
              + Adicionar {TAB_SINGULAR[activeTab]}
            </Link>
          </div>
        )}

        {/* Grid do conteúdo da aba ativa */}
        <ContentGrid
          key={activeTab}
          libraryId={libraryId}
          contentType={activeTab}
          isOwner={isOwner}
          onItemDeleted={handleItemDeleted}
        />

        {/* Divider e reviews */}
        <div className="rune-divider"><span className="rune-divider-symbol">✦</span></div>
        <ReviewsSection libraryId={libraryId} />
      </div>

      {showImportModal && library && (
        <ImportLibraryModal
          library={library}
          onClose={() => setShowImportModal(false)}
        />
      )}

      {confirmDeleteLibrary && (
        <div className="confirm-modal-backdrop" onClick={() => setConfirmDeleteLibrary(false)}>
          <div className="confirm-modal" onClick={e => e.stopPropagation()}>
            <h3 className="confirm-modal-title">Deletar biblioteca?</h3>
            <p className="confirm-modal-body">
              Todo o conteúdo desta biblioteca — criaturas, itens, magias e mapas — será removido permanentemente.
              Esta ação não pode ser desfeita.
            </p>
            <div className="confirm-modal-actions">
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => setConfirmDeleteLibrary(false)}
                disabled={deleting}
              >
                Cancelar
              </button>
              <button
                className="btn btn-danger btn-sm"
                onClick={handleDeleteLibrary}
                disabled={deleting}
              >
                {deleting ? 'Deletando...' : 'Confirmar exclusão'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
