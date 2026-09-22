import { useEffect, useState, useRef, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Navbar } from '../components/Navbar';
import { useToast } from '../contexts/ToastContext';
import { useAuth } from '../contexts/AuthContext';
import { campaignsApi } from '../api/campaigns';
import { campaignCharactersApi } from '../api/campaignCharacters';
import { characterTemplatesApi } from '../api/characterTemplates';
import { sessionsApi } from '../api/sessions';
import { libraryApi } from '../api/library';
import { ImportLibraryModal } from '../components/library/ImportLibraryModal';
import { InventoryPanel } from '../components/campaign/InventoryPanel';
import { JournalPanel } from '../components/campaign/JournalPanel';

function getInitials(name) {
  if (!name) return '?';
  return name.split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase();
}

function HpBar({ current, max }) {
  if (max == null) return null;
  const pct   = max > 0 ? Math.max(0, Math.min(100, (current ?? max) / max * 100)) : 0;
  const color = pct > 50
    ? 'linear-gradient(90deg,#16a34a,#4ade80)'
    : pct > 25
    ? 'linear-gradient(90deg,#d97706,#fbbf24)'
    : 'linear-gradient(90deg,#b91c1c,#f87171)';
  return (
    <div className="cc-hp-bar-wrap">
      <div className="cc-hp-bar-header">
        <span className="cc-hp-label">{current ?? max} / {max} PV</span>
      </div>
      <div className="cc-hp-bar-track">
        <div className="cc-hp-bar-fill" style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  );
}

function StatBox({ label, value }) {
  return (
    <div className="char-stat-box">
      <div className="char-stat-value">{value ?? '—'}</div>
      <div className="char-stat-label">{label}</div>
    </div>
  );
}

/* ── Add character modal ── */
function AddCharModal({ onClose, onAdd, campaignId }) {
  const toast = useToast();
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading]     = useState(true);
  const [selected, setSelected]   = useState(null);
  const [saving, setSaving]       = useState(false);

  useEffect(() => {
    characterTemplatesApi.list()
      .then(res => setTemplates(res.data))
      .catch(() => toast.error('Erro', 'Não foi possível carregar suas fichas.'))
      .finally(() => setLoading(false));
  }, []);

  const handleConfirm = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      const res = await campaignCharactersApi.create(campaignId, { character_template_id: selected });
      onAdd(res.data);
      onClose();
    } catch (err) {
      toast.error('Erro', err.response?.data?.errors?.[0] || err.response?.data?.error || 'Não foi possível adicionar a ficha.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="cc-modal-backdrop" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <div className="cc-modal">
        <div className="cc-modal-header">
          <span className="cc-modal-title">Escolher Ficha</span>
          <button className="dice-close-btn" onClick={onClose}>✕</button>
        </div>

        {loading ? (
          <div className="chars-loading" style={{ padding: '2rem 0' }}>Carregando fichas...</div>
        ) : templates.length === 0 ? (
          <div style={{ color: 'var(--text-muted)', fontSize: '0.88rem', padding: '1rem 0' }}>
            Você não tem fichas criadas. <Link to="/characters/new">Criar uma ficha</Link>.
          </div>
        ) : (
          <div className="cc-template-list">
            {templates.map(t => {
              const attrs = t.attribute_values ?? {};
              const sub   = [attrs.class_name, attrs.race].filter(Boolean).join(' · ');
              return (
                <button
                  key={t.id}
                  className={`cc-template-item ${selected === t.id ? 'selected' : ''}`}
                  onClick={() => setSelected(t.id)}
                >
                  <div className="cc-template-portrait">
                    {t.portrait_url
                      ? <img src={t.portrait_url} alt={t.name} />
                      : <span>{getInitials(t.name)}</span>}
                  </div>
                  <div className="cc-template-info">
                    <div className="cc-template-name">{t.name}</div>
                    {sub && <div className="cc-template-sub">{sub}</div>}
                    {attrs.level && <div className="cc-template-level">Nível {attrs.level}</div>}
                  </div>
                  {selected === t.id && <span className="cc-template-check">✓</span>}
                </button>
              );
            })}
          </div>
        )}

        <div className="cc-modal-footer">
          <button
            className="btn btn-primary"
            onClick={handleConfirm}
            disabled={!selected || saving}
          >
            {saving ? 'Adicionando...' : 'Confirmar'}
          </button>
          <button className="btn btn-ghost" onClick={onClose}>Cancelar</button>
        </div>
      </div>
    </div>
  );
}

/* ── Edit character modal ── */
function EditCharModal({ cc, onClose, onSave, campaignId }) {
  const toast = useToast();
  const [form, setForm]   = useState({ current_hp: cc.current_hp ?? cc.max_hp ?? '', notes: cc.notes ?? '' });
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await campaignCharactersApi.update(campaignId, cc.id, {
        current_hp: form.current_hp !== '' ? Number(form.current_hp) : null,
        notes:      form.notes || null,
      });
      onSave(res.data);
      onClose();
    } catch (err) {
      toast.error('Erro', err.response?.data?.errors?.[0] || 'Não foi possível salvar.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="cc-modal-backdrop" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <div className="cc-modal">
        <div className="cc-modal-header">
          <span className="cc-modal-title">{cc.character_name}</span>
          <button className="dice-close-btn" onClick={onClose}>✕</button>
        </div>

        <div className="form-group">
          <label className="form-label">
            PV Atual {cc.max_hp != null && <span className="form-label-optional">/ {cc.max_hp} máx.</span>}
          </label>
          <input
            type="number"
            className="form-input"
            value={form.current_hp}
            onChange={e => setForm(f => ({ ...f, current_hp: e.target.value }))}
            min={0}
            max={cc.max_hp ?? undefined}
          />
        </div>

        <div className="form-group">
          <label className="form-label">
            Anotações de Sessão <span className="form-label-optional">(opcional)</span>
          </label>
          <textarea
            className="form-input form-textarea"
            rows={3}
            value={form.notes}
            onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
            placeholder="Condições, buffs, lembretes..."
          />
        </div>

        <div className="cc-modal-footer">
          <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
            {saving ? 'Salvando...' : 'Salvar'}
          </button>
          <button className="btn btn-ghost" onClick={onClose}>Cancelar</button>
        </div>
      </div>
    </div>
  );
}

/* ── Campaign status meta ── */
const CAMP_STATUS_META = {
  active:    { label: 'Ativa',      cls: 'active' },
  on_hiatus: { label: 'Em Hiato',   cls: 'on-hiatus' },
  finished:  { label: 'Finalizada', cls: 'finished' },
  archived:  { label: 'Arquivada',  cls: 'archived' },
};

/* ── Session status badge ── */
const STATUS_LABELS = { scheduled: 'Agendada', active: 'Em Andamento', ended: 'Encerrada' };

function SessionBadge({ status }) {
  return <span className={`session-badge session-badge-${status}`}>{STATUS_LABELS[status]}</span>;
}

function formatDate(dt) {
  if (!dt) return null;
  return new Date(dt).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

/* ── Session modal (create / edit) ── */
function SessionModal({ session, campaignId, onClose, onSave }) {
  const toast = useToast();
  const isEdit = Boolean(session);
  const [form, setForm] = useState({
    title:        session?.title        ?? '',
    summary:      session?.summary      ?? '',
    scheduled_at: session?.scheduled_at ? new Date(session.scheduled_at).toISOString().slice(0, 16) : '',
  });
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = {
        title:        form.title || undefined,
        summary:      form.summary || undefined,
        scheduled_at: form.scheduled_at || undefined,
      };
      const res = isEdit
        ? await sessionsApi.update(campaignId, session.id, payload)
        : await sessionsApi.create(campaignId, payload);
      onSave(res.data, isEdit);
      onClose();
    } catch (err) {
      toast.error('Erro', err.response?.data?.errors?.[0] || err.response?.data?.error || 'Não foi possível salvar.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="cc-modal-backdrop" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <div className="cc-modal">
        <div className="cc-modal-header">
          <span className="cc-modal-title">{isEdit ? 'Editar Sessão' : 'Nova Sessão'}</span>
          <button className="dice-close-btn" onClick={onClose}>✕</button>
        </div>

        <div className="form-group">
          <label className="form-label">
            Título <span className="form-label-optional">(opcional)</span>
          </label>
          <input
            className="form-input"
            value={form.title}
            onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
            placeholder="Ex: A Chegada em Barovia"
          />
        </div>

        <div className="form-group">
          <label className="form-label">
            Data e Hora <span className="form-label-optional">(opcional)</span>
          </label>
          <input
            type="datetime-local"
            className="form-input"
            value={form.scheduled_at}
            onChange={e => setForm(f => ({ ...f, scheduled_at: e.target.value }))}
          />
        </div>

        <div className="form-group">
          <label className="form-label">
            Resumo <span className="form-label-optional">(opcional)</span>
          </label>
          <textarea
            className="form-input form-textarea"
            rows={3}
            value={form.summary}
            onChange={e => setForm(f => ({ ...f, summary: e.target.value }))}
            placeholder="O que aconteceu nesta sessão..."
          />
        </div>

        <div className="cc-modal-footer">
          <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
            {saving ? 'Salvando...' : isEdit ? 'Salvar' : 'Criar Sessão'}
          </button>
          <button className="btn btn-ghost" onClick={onClose}>Cancelar</button>
        </div>
      </div>
    </div>
  );
}

/* ── Import from library section ── */
const LIBRARY_CATEGORIES = [
  { key: 'todos',       label: 'Todos',       icon: '✦', countKey: null },
  { key: 'bestiario',   label: 'Bestiário',   icon: '☠', countKey: 'creatures' },
  { key: 'arsenal',     label: 'Arsenal',     icon: '⚔', countKey: 'items' },
  { key: 'grimorio',    label: 'Grimório',    icon: '✦', countKey: 'spells' },
  { key: 'cartografia', label: 'Cartografia', icon: '◈', countKey: 'maps' },
];

function filterByCategory(libs, category) {
  const cat = LIBRARY_CATEGORIES.find(c => c.key === category);
  if (!cat || !cat.countKey) return libs;
  return libs.filter(lib => (lib.counts?.[cat.countKey] || 0) > 0);
}

function groupImportsByLibrary(entries) {
  const map = new Map();
  entries.forEach(e => {
    if (!e.library_id) return;
    if (!map.has(e.library_id)) {
      map.set(e.library_id, {
        library_id:       e.library_id,
        library_name:     e.library_name,
        library_icon_url: e.library_icon_url,
        items:            [],
      });
    }
    map.get(e.library_id).items.push(e);
  });
  return Array.from(map.values()).map(group => {
    const total = group.items[0]?.library_total_count ?? 0;
    const isFull = total > 0 && group.items.length >= total;
    return { ...group, import_mode: isFull ? 'full' : 'partial' };
  });
}

function ImportedLibraryRow({ group, onRemove, removing, isReadOnly = false }) {
  const counts = {
    creature: group.items.filter(e => e.content_type === 'creature').length,
    item:     group.items.filter(e => e.content_type === 'item').length,
    spell:    group.items.filter(e => e.content_type === 'spell').length,
    map:      group.items.filter(e => e.content_type === 'map').length,
  };
  const countLine = [
    counts.creature && `${counts.creature} ☠`,
    counts.item     && `${counts.item} ⚔`,
    counts.spell    && `${counts.spell} ✦`,
    counts.map      && `${counts.map} ◈`,
  ].filter(Boolean).join('  ');

  const isFull = group.import_mode === 'full';

  return (
    <div className="ifl-card ifl-imported-card">
      <div className="ifl-card-thumb">
        {group.library_icon_url
          ? <img src={group.library_icon_url} alt={group.library_name} />
          : <span className="ifl-card-placeholder">✦</span>}
      </div>
      <div className="ifl-card-info">
        <div className="ifl-card-name">{group.library_name}</div>
        <div className="ifl-card-meta">
          <span className={`ifl-mode-badge ${isFull ? 'ifl-mode-badge--full' : 'ifl-mode-badge--partial'}`}>
            {isFull ? 'Completo' : 'Parcial'}
          </span>
          {countLine && <span className="ifl-card-counts">{countLine}</span>}
        </div>
      </div>
      {!isReadOnly && (
        <button
          className="btn btn-ghost btn-sm ifl-remove-btn"
          title="Remover biblioteca"
          disabled={removing === group.library_id}
          onClick={() => onRemove(group.library_id)}
        >
          ×
        </button>
      )}
    </div>
  );
}

function LibraryRow({ lib, onImport, isReadOnly = false }) {
  return (
    <div className="ifl-card">
      <div className="ifl-card-thumb">
        {lib.icon_url
          ? <img src={lib.icon_url} alt={lib.name} />
          : <span className="ifl-card-placeholder">✦</span>}
      </div>
      <div className="ifl-card-info">
        <div className="ifl-card-name">{lib.name}</div>
        <div className="ifl-card-meta">
          {lib.system_name && <span className="ifl-card-system">{lib.system_name}</span>}
          {lib.counts && (
            <span className="ifl-card-counts">
              {[
                lib.counts.creatures && `${lib.counts.creatures} ☠`,
                lib.counts.items     && `${lib.counts.items} ⚔`,
                lib.counts.spells    && `${lib.counts.spells} ✦`,
                lib.counts.maps      && `${lib.counts.maps} ◈`,
              ].filter(Boolean).join('  ')}
            </span>
          )}
        </div>
        {Array.isArray(lib.tags) && lib.tags.length > 0 && (
          <div className="ifl-card-tags">
            {lib.tags.slice(0, 3).map(t => <span key={t} className="lib-tag">{t}</span>)}
            {lib.tags.length > 3 && <span className="lib-tag lib-tag--more">+{lib.tags.length - 3}</span>}
          </div>
        )}
      </div>
      {!isReadOnly && (
        <button className="btn btn-secondary btn-sm" onClick={() => onImport(lib)}>
          Importar
        </button>
      )}
    </div>
  );
}

function ImportFromLibrarySection({ campaignId, refreshKey = 0, isReadOnly = false, onImportDone }) {
  const toast = useToast();

  const [likedLibraries, setLikedLibraries] = useState([]);
  const [likedLoading, setLikedLoading]     = useState(true);
  const [searchQuery, setSearchQuery]       = useState('');
  const [searchResults, setSearchResults]   = useState([]);
  const [searchLoading, setSearchLoading]   = useState(false);
  const [hasSearched, setHasSearched]       = useState(false);
  const [activeCategory, setActiveCategory] = useState('todos');
  const [importTarget, setImportTarget]     = useState(null);

  const [importedGroups, setImportedGroups] = useState([]);
  const [importsLoading, setImportsLoading] = useState(true);
  const [removingLib, setRemovingLib]       = useState(null);

  const debounceRef = useRef(null);

  const refreshImports = useCallback(() => {
    setImportsLoading(true);
    campaignsApi.listImports(campaignId)
      .then(res => {
        const all = res.data || [];
        setImportedGroups(groupImportsByLibrary(all));
      })
      .catch(() => toast.error('Erro', 'Não foi possível carregar importações.'))
      .finally(() => setImportsLoading(false));
  }, [campaignId]);

  useEffect(() => {
    libraryApi.listLibraries({ liked: true, per_page: 50 })
      .then(res => setLikedLibraries(res.data?.data || res.data?.libraries || res.data || []))
      .catch(() => toast.error('Erro', 'Não foi possível carregar as bibliotecas curtidas.'))
      .finally(() => setLikedLoading(false));
  }, []);

  useEffect(() => {
    refreshImports();
  }, [refreshImports, refreshKey]);

  const handleSearchChange = useCallback(e => {
    const q = e.target.value;
    setSearchQuery(q);
    clearTimeout(debounceRef.current);
    if (!q.trim()) { setSearchResults([]); setHasSearched(false); return; }
    debounceRef.current = setTimeout(async () => {
      setSearchLoading(true);
      setHasSearched(true);
      try {
        const res = await libraryApi.listLibraries({ q, per_page: 20 });
        setSearchResults(res.data?.data || res.data?.libraries || res.data || []);
      } catch {
        toast.error('Erro', 'Não foi possível buscar bibliotecas.');
      } finally {
        setSearchLoading(false);
      }
    }, 400);
  }, []);

  const handleRemoveLibrary = async (libraryId) => {
    setRemovingLib(libraryId);
    try {
      await campaignsApi.removeImportsByLibrary(campaignId, libraryId);
      setImportedGroups(prev => prev.filter(g => g.library_id !== libraryId));
      onImportDone?.();
    } catch {
      toast.error('Erro', 'Não foi possível remover a biblioteca.');
    } finally {
      setRemovingLib(null);
    }
  };

  const isSearching = searchQuery.trim().length > 0;
  const sourceList  = isSearching ? searchResults : likedLibraries;
  const filtered    = filterByCategory(sourceList, activeCategory);

  return (
    <div className="ifl-section">

      {/* ── Bloco 1: Bibliotecas já importadas ── */}
      <div className="ifl-block">
        <div className="ifl-block-header">
          <span className="ifl-block-title">Bibliotecas importadas</span>
          {!importsLoading && (
            <span className="ifl-block-count">{importedGroups.length}</span>
          )}
        </div>
        {importsLoading ? (
          <div className="chars-loading" style={{ padding: '1rem 0' }}>Carregando...</div>
        ) : importedGroups.length === 0 ? (
          <p className="ifl-block-empty">Nenhuma biblioteca importada ainda.</p>
        ) : (
          <div className="ifl-list">
            {importedGroups.map(group => (
              <ImportedLibraryRow
                key={group.library_id}
                group={group}
                onRemove={handleRemoveLibrary}
                removing={removingLib}
                isReadOnly={isReadOnly}
              />
            ))}
          </div>
        )}
      </div>

      {/* ── Bloco 2: Importar nova biblioteca ── */}
      {!isReadOnly && (
        <div className="ifl-block">
          <div className="ifl-block-header">
            <span className="ifl-block-title">Bibliotecas disponíveis</span>
          </div>

          <div className="ifl-search-wrap">
            <input
              className="form-input ifl-search-input"
              placeholder="Buscar biblioteca..."
              value={searchQuery}
              onChange={handleSearchChange}
            />
            {searchLoading && <span className="ifl-search-hint">Buscando...</span>}
          </div>

          <div className="ifl-pills">
            {LIBRARY_CATEGORIES.map(cat => (
              <button
                key={cat.key}
                className={`ifl-pill${activeCategory === cat.key ? ' ifl-pill--active' : ''}`}
                onClick={() => setActiveCategory(cat.key)}
              >
                <span className="ifl-pill-icon">{cat.icon}</span>
                {cat.label}
              </button>
            ))}
          </div>

          {likedLoading && !isSearching ? (
            <div className="chars-loading" style={{ padding: '1.5rem 0' }}>Carregando...</div>
          ) : filtered.length === 0 ? (
            <p className="import-lib-empty">
              {isSearching
                ? `Nenhuma biblioteca encontrada para "${searchQuery}".`
                : 'Você ainda não curtiu nenhuma biblioteca. Explore a '}{' '}
              {!isSearching && <Link to="/library">Biblioteca</Link>}
              {!isSearching && ' e curta conteúdos para ver aqui.'}
            </p>
          ) : (
            <div className="ifl-list">
              {!isSearching && <p className="ifl-list-label">Curtidas</p>}
              {filtered.map(lib => (
                <LibraryRow key={lib.id || lib._id} lib={lib} onImport={setImportTarget} isReadOnly={isReadOnly} />
              ))}
            </div>
          )}
        </div>
      )}

      {importTarget && (
        <ImportLibraryModal
          library={importTarget}
          onClose={() => { setImportTarget(null); refreshImports(); onImportDone?.(); }}
          preselectedCampaignId={campaignId}
        />
      )}
    </div>
  );
}

/* ── Imports Section ── */
const TYPE_META = {
  creature: { label: 'Criaturas',  icon: '☠' },
  item:     { label: 'Itens',      icon: '⚔' },
  spell:    { label: 'Feitiços',   icon: '✦' },
  map:      { label: 'Mapas',      icon: '◈' },
};

function StarterToggle({ entry, campaignId, onUpdate }) {
  const toast = useToast();
  const [updating, setUpdating] = useState(false);

  const handleStarterChange = async (checked) => {
    setUpdating(true);
    const patch = checked
      ? { starter: true, starter_quantity: entry.starter_quantity || 1 }
      : { starter: false, starter_quantity: null };
    try {
      const res = await campaignsApi.updateImport(campaignId, entry.import_id, patch);
      onUpdate(res.data);
    } catch {
      toast.error('Erro', 'Não foi possível atualizar o item inicial.');
    } finally {
      setUpdating(false);
    }
  };

  const handleQuantityChange = async (qty) => {
    if (qty < 1) return;
    setUpdating(true);
    try {
      const res = await campaignsApi.updateImport(campaignId, entry.import_id, {
        starter: true,
        starter_quantity: qty,
      });
      onUpdate(res.data);
    } catch {
      toast.error('Erro', 'Não foi possível atualizar a quantidade.');
    } finally {
      setUpdating(false);
    }
  };

  const isOn = Boolean(entry.starter);
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexShrink: 0 }}>
      <label className="arsenal-starter-wrap" title="Item inicial do personagem">
        <input
          type="checkbox"
          className="arsenal-starter-cb"
          checked={isOn}
          disabled={updating}
          onChange={e => handleStarterChange(e.target.checked)}
        />
        <span className={`arsenal-starter-text${isOn ? ' arsenal-starter-text--on' : ''}`}>
          Inicial
        </span>
      </label>
      {isOn && (
        <input
          type="number"
          min={1}
          className="arsenal-qty-input"
          value={entry.starter_quantity ?? 1}
          disabled={updating}
          onChange={e => handleQuantityChange(Number(e.target.value))}
          title="Quantidade inicial"
        />
      )}
    </div>
  );
}

function TypedImportsTab({ campaignId, isOwner, isReadOnly = false, contentType, label, onImportsChanged, refreshKey = 0 }) {
  const toast = useToast();
  const [imports, setImports]       = useState([]);
  const [loading, setLoading]       = useState(true);
  const [removing, setRemoving]     = useState(null);
  const [showImport, setShowImport] = useState(false);

  useEffect(() => {
    setLoading(true);
    campaignsApi.listImports(campaignId)
      .then(res => {
        const all = res.data || [];
        setImports(all.filter(e => e.content_type === contentType));
      })
      .catch(() => toast.error('Erro', 'Não foi possível carregar o conteúdo.'))
      .finally(() => setLoading(false));
  }, [campaignId, contentType, refreshKey]);

  const handleRemove = async (importId) => {
    setRemoving(importId);
    try {
      await campaignsApi.removeImport(campaignId, importId);
      setImports(prev => prev.filter(e => e.import_id !== importId));
      onImportsChanged?.();
    } catch {
      toast.error('Erro', 'Não foi possível remover o item.');
    } finally {
      setRemoving(null);
    }
  };

  const handleImportUpdate = (importId, updated) => {
    setImports(prev => prev.map(e => e.import_id === importId ? { ...e, ...updated } : e));
  };

  return (
    <div className="content-section">
      <div className="content-section-bar">
        <span style={{ fontFamily: 'var(--font-heading)', fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
          {imports.length} {label.toLowerCase()}
        </span>
        {isOwner && !isReadOnly && (
          <button className="btn btn-primary btn-sm" onClick={() => setShowImport(s => !s)}>
            + Importar
          </button>
        )}
      </div>

      {showImport && <ImportFromLibrarySection campaignId={campaignId} onImportDone={onImportsChanged} />}

      {loading ? (
        <div className="chars-loading" style={{ padding: '2rem 0' }}>Carregando...</div>
      ) : imports.length === 0 ? (
        <div className="cc-empty">
          <p>Nenhum item em {label} ainda.</p>
          {isOwner && !isReadOnly && (
            <button className="btn btn-primary btn-sm" style={{ marginTop: '0.75rem' }} onClick={() => setShowImport(true)}>
              + Importar da Biblioteca
            </button>
          )}
        </div>
      ) : (
        <div className="content-section-list">
          {imports.map(entry => (
            <div key={entry.import_id} className="content-section-item">
              <div className="content-section-thumb">
                {entry.thumbnail_url
                  ? <img src={entry.thumbnail_url} alt={entry.name} />
                  : <span>{TYPE_META[contentType]?.icon || '•'}</span>}
              </div>
              <div className="content-section-info">
                <span className="content-section-name">{entry.name}</span>
                {entry.library_name && (
                  <span className="content-section-meta">{entry.library_name}</span>
                )}
                {entry.starter && (
                  <span className="content-section-meta" style={{ color: 'var(--color-accent)' }}>
                    Inicial · {entry.starter_quantity ?? 1}×
                  </span>
                )}
              </div>
              {isOwner && !isReadOnly && contentType === 'item' && (
                <StarterToggle
                  entry={entry}
                  campaignId={campaignId}
                  onUpdate={updated => handleImportUpdate(entry.import_id, updated)}
                />
              )}
              {isOwner && !isReadOnly && (
                <button
                  className="btn btn-ghost btn-sm content-section-remove"
                  title="Remover"
                  disabled={removing === entry.import_id}
                  onClick={() => handleRemove(entry.import_id)}
                >
                  ×
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ── GM Badge ── */
function GmBadge({ owner }) {
  if (!owner) return null;
  const initials = (owner.username || '?').slice(0, 2).toUpperCase();
  return (
    <div className="gm-badge">
      <div className="gm-badge-avatar">
        {owner.avatar_url
          ? <img src={owner.avatar_url} alt={owner.username} />
          : <span>{initials}</span>}
      </div>
      <span className="gm-badge-label">Mestrado por <strong>{owner.username}</strong></span>
    </div>
  );
}

/* ── Facepile ── */
const MAX_VISIBLE = 5;

function Facepile({ members = [], maxPlayers = null }) {
  const count     = members.length;
  const slots     = maxPlayers ?? null;
  const overflow  = count > MAX_VISIBLE ? count - (MAX_VISIBLE - 1) : 0;
  const visibleMembers = overflow > 0 ? members.slice(0, MAX_VISIBLE - 1) : members.slice(0, MAX_VISIBLE);
  const ghostCount = slots !== null
    ? Math.max(0, Math.min(slots - count, MAX_VISIBLE - visibleMembers.length - (overflow > 0 ? 1 : 0)))
    : 0;

  const isFull = slots !== null && count >= slots;
  const capacityText = slots !== null
    ? (isFull ? 'Mesa lotada' : `${count} de ${slots} vagas`)
    : `${count} jogador${count !== 1 ? 'es' : ''}`;

  return (
    <div className="facepile-wrap">
      <div className="facepile-avatars">
        {visibleMembers.map(m => (
          <div key={m.id} className="facepile-avatar-wrap">
            <div className="facepile-avatar">
              {m.avatar_url
                ? <img src={m.avatar_url} alt={m.username} />
                : <span>{(m.username || '?').slice(0, 2).toUpperCase()}</span>}
            </div>
            <div className="facepile-profile-card">
              <div className="facepile-profile-card-thumb">
                {m.avatar_url
                  ? <img src={m.avatar_url} alt={m.username} />
                  : <span>{(m.username || '?').slice(0, 2).toUpperCase()}</span>}
              </div>
              <div className="facepile-profile-card-info">
                <span className="facepile-profile-card-name">{m.username}</span>
                <span className="facepile-profile-card-since">
                  {m.member_since ? `Membro desde ${m.member_since}` : 'Membro'}
                </span>
              </div>
            </div>
          </div>
        ))}
        {overflow > 0 && (
          <div className="facepile-avatar facepile-avatar--overflow" title={`+${overflow} jogadores`}>
            <span>+{overflow}</span>
          </div>
        )}
        {Array.from({ length: ghostCount }).map((_, i) => (
          <div key={`ghost-${i}`} className="facepile-avatar facepile-avatar--ghost" title="Vaga disponível">
            <span>+</span>
          </div>
        ))}
      </div>
      <span className={`facepile-capacity${isFull ? ' facepile-capacity--full' : ''}`}>
        {capacityText}
      </span>
    </div>
  );
}

/* ── Main component ── */
export function CampaignDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();

  const [activeTab, setActiveTab]         = useState('fichas');
  const [importsVersion, setImportsVersion] = useState(0);
  const notifyImportsChanged = useCallback(() => setImportsVersion(v => v + 1), []);

  const [importCounts, setImportCounts] = useState({ creature: 0, item: 0, spell: 0, map: 0, libraries: 0 });
  const [allImports, setAllImports]     = useState([]);

  const [myCharDetail, setMyCharDetail]             = useState(null);
  const [myCharDetailLoading, setMyCharDetailLoading] = useState(false);

  useEffect(() => {
    campaignsApi.listImports(id)
      .then(res => {
        const all = res.data || [];
        setAllImports(all);
        setImportCounts({
          creature:  all.filter(e => e.content_type === 'creature').length,
          item:      all.filter(e => e.content_type === 'item').length,
          spell:     all.filter(e => e.content_type === 'spell').length,
          map:       all.filter(e => e.content_type === 'map').length,
          libraries: new Set(all.map(e => e.library_id).filter(Boolean)).size,
        });
      })
      .catch(() => {});
  }, [id, importsVersion]);
  const [showInviteCode, setShowInviteCode] = useState(
    () => localStorage.getItem('camp_invite_visible') === 'true'
  );

  const [campaign, setCampaign]           = useState(null);
  const [loading, setLoading]             = useState(true);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteLibrary, setDeleteLibrary] = useState(false);
  const [deleting, setDeleting]           = useState(false);
  const [leaving, setLeaving]             = useState(false);
  const [copied, setCopied]               = useState(false);

  const [campChars, setCampChars]         = useState([]);
  const [charsLoading, setCharsLoading]   = useState(true);
  const [showAddChar, setShowAddChar]     = useState(false);
  const [editingChar, setEditingChar]     = useState(null);
  const [removingId, setRemovingId]       = useState(null);

  useEffect(() => {
    if (campaign?.is_owner) return;
    if (activeTab !== 'minha_ficha') return;
    const myChar = campChars.find(c => c.is_mine);
    if (!myChar) return;
    setMyCharDetailLoading(true);
    campaignCharactersApi.get(id, myChar.id)
      .then(res => setMyCharDetail(res.data))
      .catch(() => {})
      .finally(() => setMyCharDetailLoading(false));
  }, [activeTab, campaign?.is_owner, campChars, id]);

  const [sessions, setSessions]           = useState([]);
  const [showSessionModal, setShowSessionModal] = useState(false);
  const [editingSession, setEditingSession]     = useState(null);
  const [sessionActing, setSessionActing]       = useState(null);
  const [confirmDeleteSession, setConfirmDeleteSession] = useState(null);

  useEffect(() => {
    Promise.all([
      campaignsApi.get(id),
      campaignCharactersApi.list(id),
      sessionsApi.list(id),
    ])
      .then(([campRes, charsRes, sessRes]) => {
        setCampaign(campRes.data);
        setCampChars(charsRes.data);
        setSessions(sessRes.data);
      })
      .catch(() => {
        toast.error('Erro', 'Campanha não encontrada.');
        navigate('/campaigns');
      })
      .finally(() => { setLoading(false); setCharsLoading(false); });
  }, [id]);

  const handleCopy = () => {
    navigator.clipboard.writeText(campaign.invite_code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await campaignsApi.delete(id, deleteLibrary ? { delete_library: true } : {});
      toast.success('Campanha Removida', 'A campanha foi encerrada.');
      navigate('/campaigns');
    } catch {
      toast.error('Erro', 'Não foi possível deletar a campanha.');
      setDeleting(false);
    }
  };

  const handleLeave = async () => {
    setLeaving(true);
    try {
      await campaignsApi.leave(id);
      toast.success('Você saiu', `Saiu de "${campaign.name}".`);
      navigate('/campaigns');
    } catch (err) {
      toast.error('Erro', err.response?.data?.error || 'Não foi possível sair.');
      setLeaving(false);
    }
  };

  const handleRemoveChar = async (ccId) => {
    setRemovingId(ccId);
    try {
      await campaignCharactersApi.delete(id, ccId);
      setCampChars(prev => prev.filter(c => c.id !== ccId));
      toast.success('Ficha removida', 'A ficha foi removida da campanha.');
    } catch (err) {
      toast.error('Erro', err.response?.data?.error || 'Não foi possível remover.');
    } finally {
      setRemovingId(null);
    }
  };

  const handleSessionSave = (s, isEdit) => {
    if (isEdit) setSessions(prev => prev.map(x => x.id === s.id ? s : x));
    else        setSessions(prev => [...prev, s]);
  };

  const handleSessionStart = async (s) => {
    setSessionActing(s.id);
    try {
      const res = await sessionsApi.start(id, s.id);
      setSessions(prev => prev.map(x => x.id === res.data.id ? res.data : x));
    } catch (err) {
      toast.error('Erro', err.response?.data?.error || 'Não foi possível iniciar.');
    } finally {
      setSessionActing(null);
    }
  };

  const handleSessionEnd = async (s) => {
    setSessionActing(s.id);
    try {
      const res = await sessionsApi.end(id, s.id);
      setSessions(prev => prev.map(x => x.id === res.data.id ? res.data : x));
    } catch (err) {
      toast.error('Erro', err.response?.data?.error || 'Não foi possível encerrar.');
    } finally {
      setSessionActing(null);
    }
  };

  const handleJoinAndGo = async (s) => {
    try {
      await sessionsApi.join(id, s.id);
    } catch (err) {
      // If join fails (e.g. already attending or error), still navigate
      console.warn('join_session failed:', err);
    }
    navigate(`/campaigns/${id}/sessions/${s.id}/board`);
  };

  const handleSessionDelete = async (s) => {
    if (confirmDeleteSession !== s.id) {
      setConfirmDeleteSession(s.id);
      return;
    }
    setConfirmDeleteSession(null);
    setSessionActing(s.id);
    try {
      await sessionsApi.delete(id, s.id);
      setSessions(prev => prev.filter(x => x.id !== s.id));
    } catch (err) {
      toast.error('Erro', err.response?.data?.error || 'Não foi possível deletar.');
    } finally {
      setSessionActing(null);
    }
  };

  if (loading) {
    return (
      <div className="chars-page">
        <Navbar />
        <div className="container"><div className="chars-loading">Consultando o salão...</div></div>
      </div>
    );
  }

  const isOwner  = campaign.is_owner;
  const isReadOnly = ['finished', 'archived'].includes(campaign.status);
  const isOnHiatus = campaign.status === 'on_hiatus';
  const myChar   = campChars.find(c => c.is_mine);
  const hasMyChar = Boolean(myChar);

  return (
    <div className="chars-page">
      <Navbar />

      <div className="container">

        {/* ── Header ── */}
        <div className="chars-header">
          <Link to="/campaigns" className="btn btn-ghost">← Campanhas</Link>
          <div style={{ display: 'flex', gap: '0.75rem' }}>
            {isOwner ? (
              <>
                <Link to={`/campaigns/${id}/edit`} className="btn btn-secondary btn-sm">Editar</Link>
                <button
                  className="btn btn-danger btn-sm"
                  onClick={() => setConfirmDelete(true)}
                >
                  Excluir
                </button>
              </>
            ) : (
              <button className="btn btn-danger btn-sm" onClick={handleLeave} disabled={leaving}>
                {leaving ? 'Saindo...' : 'Sair da Campanha'}
              </button>
            )}
          </div>
        </div>

        {/* ── Hero ── */}
        <div
          className="camp-detail-hero"
          style={campaign.cover_image_url
            ? { backgroundImage: `url(${campaign.cover_image_url})` }
            : undefined}
        >
          <div className="camp-detail-hero-overlay" />
          <div className="camp-detail-hero-content">
          <div className="camp-detail-meta">
            <div className="camp-detail-badges">
              {(() => {
                const m = CAMP_STATUS_META[campaign.status] ?? CAMP_STATUS_META.active;
                return (
                  <span className={`camp-status-badge ${m.cls}`}>{m.label}</span>
                );
              })()}
              <span className={`camp-role-badge ${isOwner ? 'owner' : 'member'}`}>
                {isOwner ? 'Mestre' : 'Jogador'}
              </span>
            </div>
            <h1 className="char-detail-name">{campaign.name}</h1>
            {(campaign.system_name || (Array.isArray(campaign.tags) && campaign.tags.length > 0)) && (
              <div className="lib-card-tags" style={{ margin: '0.4rem 0 0.75rem' }}>
                {campaign.system_name && <span className="lib-tag lib-tag--system">{campaign.system_name}</span>}
                {Array.isArray(campaign.tags) && campaign.tags.map(t => (
                  <span key={t} className="lib-tag">{t}</span>
                ))}
              </div>
            )}
            <GmBadge owner={campaign.owner} />
            {campaign.description && <p className="camp-detail-desc">{campaign.description}</p>}
            <Facepile members={campaign.members ?? []} maxPlayers={campaign.max_players ?? null} />
          </div>
          <div className="camp-detail-invite">
            <span className="camp-detail-invite-label">Código de convite</span>
            <div className="camp-detail-invite-row">
              <span className="camp-invite-code">
                {showInviteCode ? campaign.invite_code : '•'.repeat(campaign.invite_code?.length ?? 8)}
              </span>
              <button
                className="btn btn-ghost btn-sm camp-detail-invite-toggle"
                title={showInviteCode ? 'Ocultar código' : 'Exibir código'}
                onClick={() => {
                  const next = !showInviteCode;
                  setShowInviteCode(next);
                  localStorage.setItem('camp_invite_visible', next);
                }}
              >
                {showInviteCode ? (
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                    <circle cx="12" cy="12" r="3"/>
                  </svg>
                ) : (
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/>
                    <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/>
                    <line x1="1" y1="1" x2="23" y2="23"/>
                  </svg>
                )}
              </button>
              <button
                className="btn btn-ghost btn-sm camp-detail-invite-toggle"
                title={copied ? 'Copiado!' : 'Copiar código'}
                onClick={handleCopy}
              >
                {copied ? (
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="20 6 9 17 4 12"/>
                  </svg>
                ) : (
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
                    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
                  </svg>
                )}
              </button>
            </div>
          </div>
          </div>{/* camp-detail-hero-content */}
        </div>

        {isReadOnly && (
          <div className="camp-readonly-banner">
            {campaign.status === 'finished'
              ? 'Esta campanha foi finalizada. O conteúdo é somente leitura.'
              : 'Esta campanha está arquivada. O conteúdo é somente leitura.'}
          </div>
        )}

        {/* ── Abas ── */}
        <div className="camp-tabs">
          {isOwner ? (
            /* Abas do Mestre */
            <>
              <button
                className={`camp-tab${activeTab === 'fichas' ? ' camp-tab--active' : ''}`}
                onClick={() => setActiveTab('fichas')}
              >
                Geral
              </button>
              <button
                className={`camp-tab${activeTab === 'bestiario' ? ' camp-tab--active' : ''}`}
                onClick={() => setActiveTab('bestiario')}
              >
                Bestiário
                {importCounts.creature > 0 && (
                  <span className="camp-tab-badge">{importCounts.creature}</span>
                )}
              </button>
              <button
                className={`camp-tab${activeTab === 'arsenal' ? ' camp-tab--active' : ''}`}
                onClick={() => setActiveTab('arsenal')}
              >
                Arsenal
                {importCounts.item > 0 && (
                  <span className="camp-tab-badge">{importCounts.item}</span>
                )}
              </button>
              <button
                className={`camp-tab${activeTab === 'grimorio' ? ' camp-tab--active' : ''}`}
                onClick={() => setActiveTab('grimorio')}
              >
                Grimório
                {importCounts.spell > 0 && (
                  <span className="camp-tab-badge">{importCounts.spell}</span>
                )}
              </button>
              <button
                className={`camp-tab${activeTab === 'cartografia' ? ' camp-tab--active' : ''}`}
                onClick={() => setActiveTab('cartografia')}
              >
                Cartografia
                {importCounts.map > 0 && (
                  <span className="camp-tab-badge">{importCounts.map}</span>
                )}
              </button>
              <button
                className={`camp-tab${activeTab === 'biblioteca' ? ' camp-tab--active' : ''}`}
                onClick={() => setActiveTab('biblioteca')}
              >
                Biblioteca
                {importCounts.libraries > 0 && (
                  <span className="camp-tab-badge">{importCounts.libraries}</span>
                )}
              </button>
            </>
          ) : (
            /* Abas do Jogador */
            <>
              <button
                className={`camp-tab${activeTab === 'fichas' ? ' camp-tab--active' : ''}`}
                onClick={() => setActiveTab('fichas')}
              >
                Geral
              </button>
              <button
                className={`camp-tab${activeTab === 'minha_ficha' ? ' camp-tab--active' : ''}`}
                onClick={() => setActiveTab('minha_ficha')}
              >
                Minha Ficha
              </button>
              <button
                className={`camp-tab${activeTab === 'inventario' ? ' camp-tab--active' : ''}`}
                onClick={() => setActiveTab('inventario')}
              >
                Inventário
              </button>
              <button
                className={`camp-tab${activeTab === 'meu_grimorio' ? ' camp-tab--active' : ''}`}
                onClick={() => setActiveTab('meu_grimorio')}
              >
                Meu Grimório
              </button>
              <button
                className={`camp-tab${activeTab === 'diario' ? ' camp-tab--active' : ''}`}
                onClick={() => setActiveTab('diario')}
              >
                Diário
              </button>
            </>
          )}
        </div>

        {/* Painéis do Mestre */}
        {isOwner && activeTab === 'biblioteca'  && <ImportFromLibrarySection campaignId={id} refreshKey={importsVersion} isReadOnly={isReadOnly} onImportDone={notifyImportsChanged} />}
        {isOwner && activeTab === 'bestiario'   && <TypedImportsTab campaignId={id} isOwner={isOwner} isReadOnly={isReadOnly} contentType="creature" label="Bestiário"   onImportsChanged={notifyImportsChanged} refreshKey={importsVersion} />}
        {isOwner && activeTab === 'arsenal'     && <TypedImportsTab campaignId={id} isOwner={isOwner} isReadOnly={isReadOnly} contentType="item"     label="Arsenal"     onImportsChanged={notifyImportsChanged} refreshKey={importsVersion} />}
        {isOwner && activeTab === 'grimorio'    && <TypedImportsTab campaignId={id} isOwner={isOwner} isReadOnly={isReadOnly} contentType="spell"    label="Grimório"    onImportsChanged={notifyImportsChanged} refreshKey={importsVersion} />}
        {isOwner && activeTab === 'cartografia' && <TypedImportsTab campaignId={id} isOwner={isOwner} isReadOnly={isReadOnly} contentType="map"      label="Cartografia" onImportsChanged={notifyImportsChanged} refreshKey={importsVersion} />}

        {/* Painéis do Jogador */}
        {!isOwner && activeTab === 'minha_ficha' && (() => {
          if (!hasMyChar) {
            return (
              <div className="cc-empty">
                <p>Você ainda não adicionou uma ficha a esta campanha.</p>
                {!isReadOnly && (
                  <button className="btn btn-primary btn-sm" style={{ marginTop: '0.75rem' }} onClick={() => setShowAddChar(true)}>
                    Adicionar minha ficha
                  </button>
                )}
              </div>
            );
          }

          if (myCharDetailLoading || !myCharDetail) {
            return (
              <div className="chars-loading" style={{ padding: '2rem 0' }}>
                Carregando ficha...
              </div>
            );
          }

          const attrs = myCharDetail.attribute_values ?? {};
          const abilityKeys = ['strength', 'dexterity', 'constitution', 'intelligence', 'wisdom', 'charisma'];
          const combatKeys  = ['armor_class', 'speed', 'proficiency_bonus'];
          const hasAbility  = abilityKeys.some(k => attrs[k] != null);
          const hasCombat   = combatKeys.some(k => attrs[k] != null);

          return (
            <>
              {/* Hero */}
              <div className="char-detail-hero">
                <div className="char-detail-portrait">
                  {myCharDetail.portrait_url
                    ? <img src={myCharDetail.portrait_url} alt={myCharDetail.character_name} />
                    : <span className="char-detail-initials">{getInitials(attrs.name || myCharDetail.character_name)}</span>
                  }
                </div>
                <div className="char-detail-meta">
                  <h2 className="char-detail-name">{myCharDetail.character_display_name || myCharDetail.character_name}</h2>
                  {(attrs.class_name || attrs.race) && (
                    <p className="char-detail-subtitle">{[attrs.class_name, attrs.race].filter(Boolean).join(' · ')}</p>
                  )}
                  {attrs.alignment  && <p className="char-detail-alignment">{attrs.alignment}</p>}
                  {attrs.background && <p className="char-detail-background">Antecedente: {attrs.background}</p>}
                  {myCharDetail.system_name && (
                    <p style={{ marginTop: '0.35rem', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      {myCharDetail.system_name}
                    </p>
                  )}
                </div>
              </div>

              {/* HP da sessão */}
              <div className="char-detail-section">
                <div className="char-detail-section-title">Pontos de Vida</div>
                <HpBar current={myChar.current_hp} max={myChar.max_hp} />
              </div>

              {/* Atributos */}
              {hasAbility && (
                <div className="char-detail-section">
                  <div className="char-detail-section-title">Atributos</div>
                  <div className="char-stats-grid six-col">
                    {abilityKeys.filter(k => attrs[k] != null).map(k => (
                      <StatBox key={k} label={k.replace(/_/g, ' ')} value={attrs[k]} />
                    ))}
                  </div>
                </div>
              )}

              {/* Combate */}
              {hasCombat && (
                <div className="char-detail-section">
                  <div className="char-detail-section-title">Combate</div>
                  <div className="char-stats-grid four-col">
                    {combatKeys.filter(k => attrs[k] != null).map(k => (
                      <StatBox key={k} label={k.replace(/_/g, ' ')} value={attrs[k]} />
                    ))}
                  </div>
                </div>
              )}

              {/* Anotações de sessão */}
              {myChar.notes && (
                <div className="char-detail-section">
                  <div className="char-detail-section-title">Condições & Notas de Sessão</div>
                  <div className="char-text-block">
                    <p className="char-text-content">{myChar.notes}</p>
                  </div>
                </div>
              )}
            </>
          );
        })()}
        {!isOwner && activeTab === 'inventario' && (() => {
          if (!hasMyChar) {
            return (
              <div className="cc-empty">
                <p>Você ainda não adicionou uma ficha a esta campanha.</p>
                {!isReadOnly && (
                  <button className="btn btn-primary btn-sm" style={{ marginTop: '0.75rem' }} onClick={() => setShowAddChar(true)}>
                    Adicionar minha ficha
                  </button>
                )}
              </div>
            );
          }
          return (
            <InventoryPanel
              campaignId={id}
              characterId={myChar.id}
              importedItems={allImports}
              isGM={isOwner}
            />
          );
        })()}
        {!isOwner && activeTab === 'meu_grimorio' && (
          <div className="char-detail-section">
            <div className="char-form-section-header">
              <div className="char-detail-section-title">Meu Grimório</div>
            </div>
            <div className="cc-empty">
              <p>As magias do seu personagem estarão disponíveis em breve.</p>
            </div>
          </div>
        )}
        {!isOwner && activeTab === 'diario' && (() => {
          if (!hasMyChar) {
            return (
              <div className="cc-empty">
                <p>Você ainda não adicionou uma ficha a esta campanha.</p>
                {!isReadOnly && (
                  <button className="btn btn-primary btn-sm" style={{ marginTop: '0.75rem' }} onClick={() => setShowAddChar(true)}>
                    Adicionar minha ficha
                  </button>
                )}
              </div>
            );
          }
          return (
            <JournalPanel
              campaignId={id}
              characterId={myChar.id}
              isOwner={true}
            />
          );
        })()}

        {activeTab === 'fichas' && <>

        {/* ── Fichas na campanha ── */}
        <div className="char-detail-section">
          <div className="char-form-section-header">
            <div className="char-detail-section-title">
              Fichas na Campanha ({campChars.length})
            </div>
            {!isOwner && !hasMyChar && !isReadOnly && (
              <button className="btn btn-primary btn-sm" onClick={() => setShowAddChar(true)}>
                + Adicionar minha ficha
              </button>
            )}
          </div>

          {charsLoading ? (
            <div className="chars-loading" style={{ padding: '1.5rem 0' }}>Carregando fichas...</div>
          ) : campChars.length === 0 ? (
            <div className="cc-empty">
              <p>Nenhuma ficha adicionada ainda.</p>
              {!isOwner && !isReadOnly && (
                <button className="btn btn-primary btn-sm" style={{ marginTop: '0.75rem' }} onClick={() => setShowAddChar(true)}>
                  Adicionar minha ficha
                </button>
              )}
            </div>
          ) : (
            <div className="cc-grid">
              {campChars.map(cc => {
                const canEdit   = cc.is_mine || isOwner;
                const canRemove = cc.is_mine || isOwner;
                return (
                  <div key={cc.id} className={`cc-card ${cc.is_mine ? 'mine' : ''}`}>
                    <div className="cc-card-portrait">
                      {cc.portrait_url
                        ? <img src={cc.portrait_url} alt={cc.character_name} />
                        : <span>{getInitials(cc.character_name)}</span>}
                    </div>
                    <div className="cc-card-body">
                      <div className="cc-card-name">{cc.character_display_name || cc.character_name}</div>
                      {isOwner && cc.owner_username && (
                        <div className="cc-card-owner">{cc.owner_username}</div>
                      )}
                      <HpBar current={cc.current_hp} max={cc.max_hp} />
                      {cc.notes && <p className="cc-card-notes">{cc.notes}</p>}
                    </div>
                    {!isReadOnly && (canEdit || canRemove) && (
                      <div className="cc-card-actions">
                        {canEdit && (
                          <button
                            className="cc-icon-btn"
                            title="Editar ficha"
                            onClick={() => setEditingChar(cc)}
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                            </svg>
                          </button>
                        )}
                        {canRemove && (
                          <button
                            className="cc-icon-btn danger"
                            title="Remover ficha"
                            onClick={() => handleRemoveChar(cc.id)}
                            disabled={removingId === cc.id}
                          >
                            {removingId === cc.id
                              ? <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/></svg>
                              : <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                  <polyline points="3 6 5 6 21 6"/>
                                  <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
                                  <path d="M10 11v6M14 11v6"/>
                                  <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
                                </svg>
                            }
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* ── Sessões ── */}
        <div className="char-detail-section">
          <div className="char-form-section-header">
            <div className="char-detail-section-title">
              Sessões ({sessions.length})
            </div>
            {isOwner && !isReadOnly && !isOnHiatus && (
              <button className="btn btn-primary btn-sm" onClick={() => setShowSessionModal(true)}>
                + Nova Sessão
              </button>
            )}
          </div>

          {sessions.length === 0 ? (
            <div className="cc-empty">
              <p>Nenhuma sessão criada ainda.</p>
              {isOwner && !isReadOnly && !isOnHiatus && (
                <button className="btn btn-primary btn-sm" style={{ marginTop: '0.75rem' }} onClick={() => setShowSessionModal(true)}>
                  Criar Primeira Sessão
                </button>
              )}
            </div>
          ) : (
            <div className="session-list">
              {sessions.map(s => (
                <div key={s.id} className={`session-card session-card-${s.status}`}>
                  <div className="session-card-left">
                    <div className="session-number">#{s.session_number}</div>
                  </div>
                  <div className="session-card-body">
                    <div className="session-card-top">
                      <span className="session-title">{s.title || `Sessão ${s.session_number}`}</span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        {s.status === 'active' && s.attendee_count > 0 && (
                          <span className="session-attendee-badge">{s.attendee_count} {s.attendee_count === 1 ? 'presente' : 'presentes'}</span>
                        )}
                        <SessionBadge status={s.status} />
                      </div>
                    </div>
                    <div className="session-meta">
                      {s.status === 'scheduled' && s.scheduled_at && (
                        <span>📅 {formatDate(s.scheduled_at)}</span>
                      )}
                      {s.status === 'active' && s.started_at && (
                        <span>▶ Iniciada em {formatDate(s.started_at)}</span>
                      )}
                      {s.status === 'ended' && s.ended_at && (
                        <span>✓ {formatDate(s.ended_at)}{s.duration_min != null ? ` · ${s.duration_min} min` : ''}</span>
                      )}
                    </div>
                    {s.summary && <p className="session-summary">{s.summary}</p>}
                  </div>
                  <div className="session-card-actions">
                    {s.status === 'active' && (
                      <Link
                        to={`/campaigns/${id}/sessions/${s.id}/board`}
                        className="btn btn-primary btn-sm"
                      >
                        ⚔ Tabuleiro
                      </Link>
                    )}
                    {s.status === 'scheduled' && isOwner && (
                      <Link
                        to={`/campaigns/${id}/sessions/${s.id}/board`}
                        className="btn btn-secondary btn-sm"
                      >
                        🗺 Preparar
                      </Link>
                    )}
                  </div>
                  {isOwner && !isReadOnly && (
                    <div className="session-card-actions">
                      {s.status === 'scheduled' && (
                        <button
                          className="btn btn-primary btn-sm"
                          onClick={() => handleSessionStart(s)}
                          disabled={sessionActing === s.id}
                        >
                          {sessionActing === s.id ? '...' : 'Iniciar'}
                        </button>
                      )}
                      {s.status === 'active' && (
                        <button
                          className="btn btn-danger btn-sm"
                          onClick={() => handleSessionEnd(s)}
                          disabled={sessionActing === s.id}
                        >
                          {sessionActing === s.id ? '...' : 'Encerrar'}
                        </button>
                      )}
                      {s.status !== 'active' && (
                        <button
                          className="btn btn-ghost btn-sm"
                          onClick={() => setEditingSession(s)}
                          disabled={sessionActing === s.id}
                        >
                          Editar
                        </button>
                      )}
                      {s.status !== 'active' && (
                        <>
                          <button
                            className={`btn btn-sm ${confirmDeleteSession === s.id ? 'btn-primary' : 'btn-danger'}`}
                            onClick={() => handleSessionDelete(s)}
                            disabled={sessionActing === s.id}
                          >
                            {sessionActing === s.id ? '...' : confirmDeleteSession === s.id ? 'Confirmar exclusão' : 'Deletar'}
                          </button>
                          {confirmDeleteSession === s.id && (
                            <button
                              className="btn btn-ghost btn-sm"
                              onClick={() => setConfirmDeleteSession(null)}
                            >
                              Cancelar
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        </>}

      </div>

      {/* ── Modals ── */}
      {showAddChar && (
        <AddCharModal
          campaignId={id}
          onClose={() => setShowAddChar(false)}
          onAdd={cc => setCampChars(prev => [...prev, cc])}
        />
      )}

      {editingChar && (
        <EditCharModal
          campaignId={id}
          cc={editingChar}
          onClose={() => setEditingChar(null)}
          onSave={updated => {
            setCampChars(prev => prev.map(c => c.id === updated.id ? updated : c));
            setEditingChar(null);
          }}
        />
      )}

      {(showSessionModal || editingSession) && (
        <SessionModal
          campaignId={id}
          session={editingSession}
          onClose={() => { setShowSessionModal(false); setEditingSession(null); }}
          onSave={handleSessionSave}
        />
      )}

      {confirmDelete && (
        <div className="confirm-modal-backdrop" onClick={() => { setConfirmDelete(false); setDeleteLibrary(false); }}>
          <div className="confirm-modal" onClick={e => e.stopPropagation()}>
            <h3 className="confirm-modal-title">Excluir campanha?</h3>
            <p className="confirm-modal-body">
              Esta ação é permanente e não pode ser desfeita.
              Todos os membros, sessões e conteúdo importado serão removidos.
            </p>
            <label className="confirm-modal-check">
              <input
                type="checkbox"
                checked={deleteLibrary}
                onChange={e => setDeleteLibrary(e.target.checked)}
              />
              Apagar também a biblioteca vinculada a esta campanha
            </label>
            <div className="confirm-modal-actions">
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => { setConfirmDelete(false); setDeleteLibrary(false); }}
                disabled={deleting}
              >
                Cancelar
              </button>
              <button
                className="btn btn-danger btn-sm"
                onClick={handleDelete}
                disabled={deleting}
              >
                {deleting ? 'Excluindo...' : 'Confirmar exclusão'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
