import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import Cropper from 'react-easy-crop';
import { Navbar } from '../components/Navbar';
import { TokenEditor } from '../components/TokenEditor';
import { useToast } from '../contexts/ToastContext';
import { libraryApi } from '../api/library';
import { rpgSystemsApi } from '../api/rpgSystems';
import { uploadsApi } from '../api/uploads';

const ACTION_TYPES   = ['attack', 'ability', 'reaction', 'legendary'];
const SIZES          = ['Minúsculo', 'Pequeno', 'Médio', 'Grande', 'Enorme', 'Colossal'];
const CREATURE_TYPES = ['Aberração', 'Besta', 'Celestial', 'Constructo', 'Dragão', 'Elemental', 'Fada', 'Fantasma', 'Fiend', 'Gigante', 'Humanoide', 'Monstrosidade', 'Lodo', 'Morto-vivo', 'Planta'];
const DAMAGE_TYPES   = ['acid', 'bludgeoning', 'cold', 'fire', 'force', 'lightning', 'necrotic', 'piercing', 'poison', 'psychic', 'radiant', 'slashing', 'thunder'];
const CONDITIONS     = ['blinded', 'charmed', 'deafened', 'frightened', 'grappled', 'incapacitated', 'invisible', 'paralyzed', 'petrified', 'poisoned', 'prone', 'restrained', 'stunned', 'unconscious', 'exhaustion'];

const EMPTY_ACTION  = { name: '', description: '', type: 'attack', damage: '', damage_type: '', recharge: '' };
const EMPTY_ABILITY = { name: '', description: '' };
const EMPTY_LOOT    = { name: '', drop_chance: '' };

/* ─── Utilitários ─────────────────────────────────── */

function TagInput({ value = [], onChange, placeholder }) {
  const [input, setInput] = useState('');
  const handleKey = (e) => {
    if ((e.key === 'Enter' || e.key === ',') && input.trim()) {
      e.preventDefault();
      const tag = input.trim().toLowerCase();
      if (!value.includes(tag)) onChange([...value, tag]);
      setInput('');
    } else if (e.key === 'Backspace' && !input && value.length > 0) {
      onChange(value.slice(0, -1));
    }
  };
  return (
    <div className="lib-tag-input-wrap">
      {value.map(t => (
        <span key={t} className="lib-tag lib-tag--removable">
          {t}
          <button type="button" className="lib-tag-remove" onClick={() => onChange(value.filter(x => x !== t))}>×</button>
        </span>
      ))}
      <input
        className="lib-tag-inner-input"
        value={input}
        onChange={e => setInput(e.target.value)}
        onKeyDown={handleKey}
        placeholder={value.length === 0 ? placeholder : ''}
      />
    </div>
  );
}

function KeyValueEditor({ value = {}, onChange, placeholder = 'chave' }) {
  const entries = Object.entries(value);
  const addRow = () => onChange({ ...value, '': '' });
  const updateKey = (oldKey, newKey) => {
    const next = {};
    for (const [k, v] of Object.entries(value)) {
      next[k === oldKey ? newKey : k] = v;
    }
    onChange(next);
  };
  const updateVal = (key, val) => onChange({ ...value, [key]: val });
  const removeRow = (key) => {
    const next = { ...value };
    delete next[key];
    onChange(next);
  };
  return (
    <div className="lib-kv-editor">
      {entries.map(([k, v], i) => (
        <div key={i} className="lib-kv-editor-row">
          <input
            className="form-input lib-kv-key-input"
            value={k}
            onChange={e => updateKey(k, e.target.value)}
            placeholder={placeholder}
          />
          <input
            className="form-input lib-kv-val-input"
            value={v}
            onChange={e => updateVal(k, e.target.value)}
            placeholder="valor"
          />
          <button type="button" className="lib-kv-remove" onClick={() => removeRow(k)}>×</button>
        </div>
      ))}
      <button type="button" className="btn btn-ghost btn-sm" onClick={addRow}>+ Adicionar campo</button>
    </div>
  );
}

/* ─── Estado inicial ──────────────────────────────── */

function initialState() {
  return {
    name: '',
    lore: '',
    visual_description: '',
    personality: '',
    thumbnail_key: '',
    thumbnail_url: '',
    tags: [],
    size: 1,
    system_adaptations: [],
    token: { image_key: '', image_url: '', thumbnail_key: '', thumbnail_url: '', border_color: '#c9a84c', crop: null },
  };
}

function emptyAdaptation() {
  return {
    system_id: '',
    system_name: '',
    stats: {},
    actions: [],
    special_abilities: [],
    defenses: { immunities: [], resistances: [], vulnerabilities: [], condition_immunities: [] },
    loot_table: [],
  };
}

/* ─── Sub-componente: Stats de uma adaptação ─────── */

function AdaptationStats({ adaptation, systems, onChange }) {
  const system = systems.find(s => s.id === adaptation.system_id);
  const schema = system?.creature_schema;
  const hasSchema = Array.isArray(schema) && schema.length > 0;

  if (hasSchema) {
    return (
      <div className="lib-form-grid-3">
        {schema.map(field => (
          <div className="form-group" key={field.key}>
            <label className="form-label">
              {field.label}
              {field.required && <span style={{ color: 'var(--color-danger)', marginLeft: '0.2rem' }}>*</span>}
            </label>
            <input
              className="form-input"
              type={field.input_type === 'integer' ? 'number' : 'text'}
              min={field.min}
              max={field.max}
              required={field.required}
              value={adaptation.stats[field.key] ?? ''}
              onChange={e => onChange({ ...adaptation.stats, [field.key]: e.target.value })}
              placeholder={field.label}
            />
          </div>
        ))}
      </div>
    );
  }

  return (
    <KeyValueEditor
      value={adaptation.stats}
      onChange={onChange}
      placeholder="ex: hit_points"
    />
  );
}

/* ─── Sub-componente: Card de uma adaptação ─────── */

function AdaptationCard({ adaptation, idx, systems, activeTab, onTabChange, onUpdate, onRemove, hideSysSelector, excludeSystemId }) {
  const availableSystems = excludeSystemId ? systems.filter(s => s.id !== excludeSystemId) : systems;
  const updateDefense = (key, opt, checked) => {
    const current = adaptation.defenses[key] || [];
    const next = checked ? [...current, opt] : current.filter(x => x !== opt);
    onUpdate('defenses', { ...adaptation.defenses, [key]: next });
  };

  const updateActions = (newActions) => onUpdate('actions', newActions);
  const updateAbilities = (newAbilities) => onUpdate('special_abilities', newAbilities);
  const updateLoot = (newLoot) => onUpdate('loot_table', newLoot);
  const updateStats = (newStats) => onUpdate('stats', newStats);

  const SUB_TABS = [
    { key: 'stats',     label: 'Stats'      },
    { key: 'actions',   label: 'Ações'       },
    { key: 'abilities', label: 'Habilidades' },
    { key: 'defenses',  label: 'Defesas'     },
    { key: 'loot',      label: 'Loot'        },
  ];

  return (
    <div
      style={{
        background: 'var(--bg-card)',
        border: '1px solid var(--border-faint)',
        borderRadius: '6px',
        padding: '1.25rem',
        marginBottom: '1rem',
      }}
    >
      {/* Header: seletor de sistema + remover */}
      {hideSysSelector ? (
        <div style={{ marginBottom: '1rem' }}>
          <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            Sistema
          </span>
          <p style={{ margin: '0.15rem 0 0', fontWeight: 600, fontSize: '0.95rem', color: 'var(--text-primary)' }}>
            {adaptation.system_name || adaptation.system_id}
          </p>
        </div>
      ) : (
        <>
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', marginBottom: '1rem' }}>
          <div style={{ flex: 1 }}>
            <select
              className="form-input form-select"
              value={adaptation.system_id}
              onChange={e => {
                const system = systems.find(s => s.id === e.target.value);
                onUpdate('system_id', e.target.value);
                onUpdate('system_name', system?.name || '');
              }}
            >
              <option value="">Selecione um sistema...</option>
              {availableSystems.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <button
            type="button"
            className="lib-list-item-remove"
            onClick={onRemove}
            title="Remover adaptação"
          >
            ✕
          </button>
        </div>

        {/* Enquanto nenhum sistema selecionado */}
        {!adaptation.system_id && (
          <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: 0 }}>
            Selecione um sistema para configurar as mecânicas desta adaptação.
          </p>
        )}
        </>
      )}

      {/* Sub-tabs + conteúdo — só aparecem após sistema selecionado */}
      {(adaptation.system_id || hideSysSelector) && (
      <>
      <div className="lib-form-tabs" style={{ marginBottom: '1rem' }}>
        {SUB_TABS.map(t => (
          <button
            key={t.key}
            type="button"
            className={`lib-form-tab ${activeTab === t.key ? 'active' : ''}`}
            style={{ fontSize: '0.78rem' }}
            onClick={() => onTabChange(t.key)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Stats */}
      {activeTab === 'stats' && (
        <div className="lib-form-section">
          <AdaptationStats
            adaptation={adaptation}
            systems={systems}
            onChange={updateStats}
          />
        </div>
      )}

      {/* Ações */}
      {activeTab === 'actions' && (
        <div className="lib-form-section">
          {adaptation.actions.map((action, i) => (
            <div key={i} className="lib-list-item-card">
              <div className="lib-list-item-header">
                <span className="lib-list-item-num">Ação {i + 1}</span>
                <button
                  type="button"
                  className="lib-list-item-remove"
                  onClick={() => updateActions(adaptation.actions.filter((_, j) => j !== i))}
                >✕</button>
              </div>
              <div className="lib-form-grid-2">
                <div className="form-group">
                  <label className="form-label">Nome</label>
                  <input
                    className="form-input"
                    value={action.name}
                    onChange={e => updateActions(adaptation.actions.map((a, j) => j === i ? { ...a, name: e.target.value } : a))}
                    placeholder="Nome da ação"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Tipo</label>
                  <select
                    className="form-input form-select"
                    value={action.type}
                    onChange={e => updateActions(adaptation.actions.map((a, j) => j === i ? { ...a, type: e.target.value } : a))}
                  >
                    {ACTION_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div className="form-group lib-form-span-2">
                  <label className="form-label">Descrição</label>
                  <textarea
                    className="form-input"
                    rows={2}
                    value={action.description}
                    onChange={e => updateActions(adaptation.actions.map((a, j) => j === i ? { ...a, description: e.target.value } : a))}
                    placeholder="Descrição da ação..."
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Dano</label>
                  <input
                    className="form-input"
                    value={action.damage}
                    onChange={e => updateActions(adaptation.actions.map((a, j) => j === i ? { ...a, damage: e.target.value } : a))}
                    placeholder="2d6+3"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Tipo de Dano</label>
                  <select
                    className="form-input form-select"
                    value={action.damage_type}
                    onChange={e => updateActions(adaptation.actions.map((a, j) => j === i ? { ...a, damage_type: e.target.value } : a))}
                  >
                    <option value="">Nenhum</option>
                    {DAMAGE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Recarga</label>
                  <input
                    className="form-input"
                    value={action.recharge}
                    onChange={e => updateActions(adaptation.actions.map((a, j) => j === i ? { ...a, recharge: e.target.value } : a))}
                    placeholder="5-6"
                  />
                </div>
              </div>
            </div>
          ))}
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => updateActions([...adaptation.actions, { ...EMPTY_ACTION }])}
          >
            + Adicionar Ação
          </button>
        </div>
      )}

      {/* Habilidades */}
      {activeTab === 'abilities' && (
        <div className="lib-form-section">
          {adaptation.special_abilities.map((ab, i) => (
            <div key={i} className="lib-list-item-card">
              <div className="lib-list-item-header">
                <span className="lib-list-item-num">Habilidade {i + 1}</span>
                <button
                  type="button"
                  className="lib-list-item-remove"
                  onClick={() => updateAbilities(adaptation.special_abilities.filter((_, j) => j !== i))}
                >✕</button>
              </div>
              <div className="lib-form-grid-2">
                <div className="form-group">
                  <label className="form-label">Nome</label>
                  <input
                    className="form-input"
                    value={ab.name}
                    onChange={e => updateAbilities(adaptation.special_abilities.map((a, j) => j === i ? { ...a, name: e.target.value } : a))}
                    placeholder="Nome da habilidade"
                  />
                </div>
                <div className="form-group lib-form-span-2">
                  <label className="form-label">Descrição</label>
                  <textarea
                    className="form-input"
                    rows={3}
                    value={ab.description}
                    onChange={e => updateAbilities(adaptation.special_abilities.map((a, j) => j === i ? { ...a, description: e.target.value } : a))}
                    placeholder="Descrição..."
                  />
                </div>
              </div>
            </div>
          ))}
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => updateAbilities([...adaptation.special_abilities, { ...EMPTY_ABILITY }])}
          >
            + Adicionar Habilidade
          </button>
        </div>
      )}

      {/* Defesas */}
      {activeTab === 'defenses' && (
        <div className="lib-form-section">
          {[
            { key: 'immunities',           label: 'Imunidades a Dano',     options: DAMAGE_TYPES },
            { key: 'resistances',          label: 'Resistências',           options: DAMAGE_TYPES },
            { key: 'vulnerabilities',      label: 'Vulnerabilidades',       options: DAMAGE_TYPES },
            { key: 'condition_immunities', label: 'Imunidades a Condições', options: CONDITIONS   },
          ].map(({ key, label, options }) => (
            <div className="form-group" key={key}>
              <label className="form-label">{label}</label>
              <div className="lib-checkbox-group">
                {options.map(opt => (
                  <label key={opt} className="lib-checkbox-label">
                    <input
                      type="checkbox"
                      className="lib-checkbox"
                      checked={(adaptation.defenses[key] || []).includes(opt)}
                      onChange={e => updateDefense(key, opt, e.target.checked)}
                    />
                    {opt}
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Loot */}
      {activeTab === 'loot' && (
        <div className="lib-form-section">
          {adaptation.loot_table.map((loot, i) => (
            <div key={i} className="lib-list-item-card">
              <div className="lib-list-item-header">
                <span className="lib-list-item-num">Item {i + 1}</span>
                <button
                  type="button"
                  className="lib-list-item-remove"
                  onClick={() => updateLoot(adaptation.loot_table.filter((_, j) => j !== i))}
                >✕</button>
              </div>
              <div className="lib-form-grid-2">
                <div className="form-group">
                  <label className="form-label">Nome do Item</label>
                  <input
                    className="form-input"
                    value={loot.name}
                    onChange={e => updateLoot(adaptation.loot_table.map((l, j) => j === i ? { ...l, name: e.target.value } : l))}
                    placeholder="Espada longa"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Chance de Drop (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    className="form-input"
                    value={loot.drop_chance}
                    onChange={e => updateLoot(adaptation.loot_table.map((l, j) => j === i ? { ...l, drop_chance: e.target.value } : l))}
                    placeholder="25"
                  />
                </div>
              </div>
            </div>
          ))}
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => updateLoot([...adaptation.loot_table, { ...EMPTY_LOOT }])}
          >
            + Adicionar Item ao Loot
          </button>
        </div>
      )}
      </>)}
    </div>
  );
}

/* ─── Componente principal ────────────────────────── */

export function LibraryCreatureForm() {
  const { libraryId, id } = useParams();
  const navigate          = useNavigate();
  const toast             = useToast();
  const isEdit            = !!id;

  const [topTab, setTopTab]                 = useState('casca');
  const [form, setForm]                     = useState(initialState());
  const [adaptTabs, setAdaptTabs]           = useState([]);
  const [systems, setSystems]               = useState([]);
  const [libraryName, setLibraryName]       = useState('');
  const [isGenericLibrary, setIsGenericLibrary] = useState(false);
  const [librarySystemId, setLibrarySystemId]   = useState('');
  const [loading, setLoading]               = useState(true);
  const [saving, setSaving]                 = useState(false);
  const [pendingThumbFile, setPendingThumbFile] = useState(null);

  const artFileRef                              = useRef(null);
  const [artCropSrc, setArtCropSrc]             = useState(null);
  const [artCrop, setArtCrop]                   = useState({ x: 0, y: 0 });
  const [artZoom, setArtZoom]                   = useState(1);
  const [artCroppedAreaPixels, setArtCroppedAreaPixels] = useState(null);

  useEffect(() => {
    const loadAll = async () => {
      try {
        const [sysRes, libRes] = await Promise.all([
          rpgSystemsApi.list().catch(() => ({ data: [] })),
          libraryApi.getLibrary(libraryId).catch(() => ({ data: null }))
        ]);

        const systemsList = sysRes.data || [];
        setSystems(systemsList);

        const lib = libRes.data;
        setLibraryName(lib?.name || '');

        const libSystemId = lib?.system_id?.toString?.() || '';
        const libSystemName = lib?.system_name ||
          systemsList.find(s => s.id === libSystemId)?.name || '';

        if (!libSystemId) {
          setIsGenericLibrary(true);
        } else {
          setLibrarySystemId(libSystemId);
        }

        if (isEdit) {
          const res = await libraryApi.getCreature(libraryId, id);
          const d = res.data;
          const adaptations = (d.system_adaptations || []).map(a => ({
            system_id:         a.system_id         || '',
            system_name:       a.system_name       || '',
            stats:             a.stats             || {},
            actions:           a.actions           || [],
            special_abilities: a.special_abilities || [],
            defenses: a.defenses || { immunities: [], resistances: [], vulnerabilities: [], condition_immunities: [] },
            loot_table: a.loot_table || [],
          }));
          setForm({
            name:               d.name               || '',
            lore:               d.lore               || d.description || '',
            visual_description: d.visual_description || '',
            personality:        d.personality        || '',
            thumbnail_key:      d.thumbnail_key      || '',
            thumbnail_url:      d.thumbnail_url      || '',
            tags:               d.tags               || [],
            token: {
              image_key:     d.token?.image_key     || '',
              image_url:     d.token?.image_url     || '',
              thumbnail_key: d.token?.thumbnail_key || '',
              thumbnail_url: d.token?.thumbnail_url || '',
              border_color:  d.token?.border_color  || '#c9a84c',
              crop:          d.token?.crop          || null,
            },
            size:               d.size               || 1,
            system_adaptations: adaptations,
          });
          setAdaptTabs(adaptations.map(() => 'stats'));
        } else if (libSystemId) {
          setForm(f => ({
            ...f,
            system_adaptations: [{
              ...emptyAdaptation(),
              system_id:   libSystemId,
              system_name: libSystemName,
            }],
          }));
          setAdaptTabs(['stats']);
          // stays on 'casca' — mechanics are shown inline for system libraries
        }
      } catch {
        if (isEdit) {
          toast.error('Erro', 'Criatura não encontrada.');
          navigate(`/library/${libraryId}`);
        }
      } finally {
        setLoading(false);
      }
    };

    loadAll();
  }, [libraryId, id]);

  const set = (field, value) => setForm(f => ({ ...f, [field]: value }));

  const updateAdaptation = (idx, key, value) =>
    setForm(f => ({
      ...f,
      system_adaptations: f.system_adaptations.map((a, i) => i === idx ? { ...a, [key]: value } : a),
    }));

  const addAdaptation = () => {
    setForm(f => ({ ...f, system_adaptations: [...f.system_adaptations, emptyAdaptation()] }));
    setAdaptTabs(prev => [...prev, 'stats']);
  };

  const removeAdaptation = (idx) => {
    setForm(f => ({ ...f, system_adaptations: f.system_adaptations.filter((_, i) => i !== idx) }));
    setAdaptTabs(prev => prev.filter((_, i) => i !== idx));
  };

  const handleArtFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      toast.error('Imagem muito grande', 'O arquivo deve ter no máximo 10 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => setArtCropSrc(ev.target.result);
    reader.readAsDataURL(file);
    if (artFileRef.current) artFileRef.current.value = '';
  };

  const applyArtCrop = async () => {
    if (!artCropSrc || !artCroppedAreaPixels) return;
    const img = new Image();
    img.src = artCropSrc;
    await new Promise(r => { img.onload = r; });
    const canvas = document.createElement('canvas');
    canvas.width  = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(
      img,
      artCroppedAreaPixels.x,
      artCroppedAreaPixels.y,
      artCroppedAreaPixels.width,
      artCroppedAreaPixels.height,
      0, 0, 512, 512
    );
    try {
      const blob = await new Promise(r => canvas.toBlob(r, 'image/jpeg', 0.88));
      const file = new File([blob], 'art_thumbnail.jpg', { type: 'image/jpeg' });
      setPendingThumbFile(file);
      set('thumbnail_url', URL.createObjectURL(blob));
    } catch {
      toast.error('Erro', 'Não foi possível enviar a arte.');
    }
    setArtCropSrc(null);
    setArtCrop({ x: 0, y: 0 });
    setArtZoom(1);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.error('Atenção', 'Nome é obrigatório.');
      setTopTab('casca');
      return;
    }
    setSaving(true);

    let thumbnailKey = form.thumbnail_key;
    if (pendingThumbFile) {
      try {
        thumbnailKey = await uploadsApi.uploadToR2(pendingThumbFile, 'monsters', form.thumbnail_key || null);
        setPendingThumbFile(null);
      } catch {
        toast.error('Erro', 'Não foi possível enviar o thumbnail.');
        setSaving(false);
        return;
      }
    }

    const payload = {
      name:               form.name,
      lore:               form.lore,
      visual_description: form.visual_description,
      personality:        form.personality,
      thumbnail_key:      thumbnailKey,
      tags:               form.tags,
      token:              {
        image_key:     form.token.image_key,
        thumbnail_key: form.token.thumbnail_key,
        border_color:  form.token.border_color,
        crop:          form.token.crop,
      },
      size:               Number(form.size) || 1,
      system_adaptations: form.system_adaptations.map(a => ({
        ...a,
        system_id: a.system_id || null,
      })),
    };
    try {
      if (isEdit) {
        await libraryApi.updateCreature(libraryId, id, payload);
        toast.success('Salvo!', 'Criatura atualizada com sucesso.');
      } else {
        await libraryApi.createCreature(libraryId, payload);
        toast.success('Criada!', 'Criatura adicionada à biblioteca.');
      }
      navigate(`/library/${libraryId}`);
    } catch (err) {
      toast.error('Erro', err.response?.data?.errors?.[0] || err.response?.data?.error || 'Não foi possível salvar.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return (
    <div className="lib-page">
      <Navbar />
      <div className="container">
        <div className="chars-loading" style={{ marginTop: '6rem' }}>Carregando...</div>
      </div>
    </div>
  );

  return (
    <>
    {artCropSrc && (
      <div className="crop-modal-backdrop">
        <div className="crop-modal">
          <div className="crop-modal-header">
            <span className="crop-modal-title">Enquadrar Arte</span>
            <span className="crop-modal-res">512 × 512 px · proporção 1:1</span>
          </div>
          <div className="crop-modal-canvas-area" style={{ aspectRatio: '1 / 1' }}>
            <Cropper
              image={artCropSrc}
              crop={artCrop}
              zoom={artZoom}
              aspect={1}
              onCropChange={setArtCrop}
              onZoomChange={setArtZoom}
              onCropComplete={(_, px) => setArtCroppedAreaPixels(px)}
            />
          </div>
          <div className="crop-modal-controls">
            <label className="crop-zoom-label">
              Zoom
              <input
                type="range"
                min={1} max={3} step={0.01}
                value={artZoom}
                onChange={e => setArtZoom(Number(e.target.value))}
                className="crop-zoom-slider"
              />
            </label>
            <div className="crop-modal-actions">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => { setArtCropSrc(null); setArtCrop({ x: 0, y: 0 }); setArtZoom(1); }}
              >
                Cancelar
              </button>
              <button type="button" className="btn btn-primary" onClick={applyArtCrop}>
                Aplicar
              </button>
            </div>
          </div>
        </div>
      </div>
    )}
    <div className="lib-page">
      <Navbar />
      <div className="container">
        <div className="lib-breadcrumb">
          <Link to="/library">Biblioteca</Link>
          <span>›</span>
          <Link to={`/library/${libraryId}`}>{libraryName || 'Biblioteca'}</Link>
          <span>›</span>
          <span>Criaturas</span>
          <span>›</span>
          <span>{isEdit ? 'Editar' : 'Nova Criatura'}</span>
        </div>

        <div className="lib-form-header">
          <h1 className="chars-title">{isEdit ? 'Editar Criatura' : 'Nova Criatura'}</h1>
        </div>

        <form onSubmit={handleSubmit} className="lib-form">
          {/* Tabs principais */}
          <div className="lib-form-tabs">
            <button
              type="button"
              className={`lib-form-tab ${topTab === 'casca' ? 'active' : ''}`}
              onClick={() => setTopTab('casca')}
            >
              Casca
            </button>
            {!isGenericLibrary && (
              <button
                type="button"
                className={`lib-form-tab ${topTab === 'mecanicas' ? 'active' : ''}`}
                onClick={() => setTopTab('mecanicas')}
              >
                Mecânicas
              </button>
            )}
            <button
              type="button"
              className={`lib-form-tab ${topTab === 'adaptacoes' ? 'active' : ''}`}
              onClick={() => setTopTab('adaptacoes')}
            >
              Adaptações
              {(() => {
                const count = isGenericLibrary
                  ? form.system_adaptations.length
                  : form.system_adaptations.length - 1;
                return count > 0 ? (
                  <span style={{ marginLeft: '0.4rem', opacity: 0.65, fontSize: '0.8em' }}>
                    ({count})
                  </span>
                ) : null;
              })()}
            </button>
          </div>

          <div className="lib-form-body">

            {/* ── CASCA (Layer 1) ── */}
            {topTab === 'casca' && (
              <div className="lib-creature-casca-layout">

                {/* ── Coluna Esquerda: imagens + metadados ── */}
                <div className="lib-creature-left-col">

                  {/* Arte conceitual com Token sobreposto */}
                  <div className="lib-creature-art-wrap">
                    <input
                      type="file"
                      accept="image/*"
                      ref={artFileRef}
                      style={{ display: 'none' }}
                      onChange={handleArtFile}
                    />
                    <div
                      className="lib-art-upload lib-art-upload--card"
                      onClick={() => artFileRef.current?.click()}
                    >
                      {form.thumbnail_url ? (
                        <>
                          <img src={form.thumbnail_url} alt="Arte" className="lib-art-preview-img" />
                          <div className="lib-thumb-overlay">
                            <span className="lib-thumb-overlay-text">Alterar arte</span>
                          </div>
                          <button
                            type="button"
                            className="lib-thumb-remove"
                            onClick={e => { e.stopPropagation(); set('thumbnail_url', ''); }}
                          >×</button>
                        </>
                      ) : (
                        <div className="lib-thumb-empty">
                          <span className="lib-thumb-empty-icon">🎨</span>
                          <span className="lib-thumb-empty-label">Adicionar arte</span>
                          <span className="lib-thumb-empty-sub">JPG · PNG · WebP · máx. 10 MB</span>
                        </div>
                      )}
                    </div>

                    {/* Token sobreposto — canto inferior esquerdo */}
                    <div className="lib-creature-token-overlay">
                      <TokenEditor
                        value={form.token}
                        onChange={v => set('token', v)}
                        artUrl={form.thumbnail_url || undefined}
                      />
                    </div>
                  </div>

                  {/* Tamanho */}
                  <div className="form-group">
                    <label className="form-label">
                      Tamanho
                      <span className="lib-label-sub">casas no tabuleiro</span>
                    </label>
                    <div className="lib-size-selector">
                      {[1, 2, 3, 4].map(n => (
                        <button
                          key={n}
                          type="button"
                          className={`lib-size-btn ${Number(form.size) === n ? 'active' : ''}`}
                          onClick={() => set('size', n)}
                          title={`${n}×${n} casas`}
                        >
                          <span className="lib-size-grid">
                            {Array.from({ length: n * n }).map((_, i) => (
                              <span key={i} className="lib-size-cell" />
                            ))}
                          </span>
                          <span className="lib-size-label">{n}×{n}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Visibilidade */}
                  {/* Tags */}
                  <div className="form-group">
                    <label className="form-label">Tags</label>
                    <TagInput
                      value={form.tags}
                      onChange={v => set('tags', v)}
                      placeholder="undead, boss... (Enter para adicionar)"
                    />
                  </div>
                </div>

                {/* ── Coluna Direita: dados narrativos ── */}
                <div className="lib-creature-right-col">
                  <div className="form-group">
                    <label className="form-label">Nome da Criatura *</label>
                    <input
                      className="form-input creature-name-input"
                      value={form.name}
                      onChange={e => set('name', e.target.value)}
                      placeholder="Nome da criatura"
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Lore</label>
                    <textarea
                      className="form-input"
                      rows={9}
                      value={form.lore}
                      onChange={e => set('lore', e.target.value)}
                      placeholder="História, origem e contexto da criatura..."
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Descrição Visual</label>
                    <textarea
                      className="form-input"
                      rows={5}
                      value={form.visual_description}
                      onChange={e => set('visual_description', e.target.value)}
                      placeholder="Aparência física detalhada..."
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Personalidade</label>
                    <textarea
                      className="form-input"
                      rows={5}
                      value={form.personality}
                      onChange={e => set('personality', e.target.value)}
                      placeholder="Comportamento, motivações, traços marcantes..."
                    />
                  </div>
                </div>

              </div>
            )}

            {/* ── MECÂNICAS (sistema da biblioteca) ── */}
            {topTab === 'mecanicas' && !isGenericLibrary && (
              <div className="lib-form-section">
                {form.system_adaptations.length > 0 ? (
                  <AdaptationCard
                    adaptation={form.system_adaptations[0]}
                    idx={0}
                    systems={systems}
                    activeTab={adaptTabs[0] || 'stats'}
                    onTabChange={tab => setAdaptTabs(prev => prev.map((t, i) => i === 0 ? tab : t))}
                    onUpdate={(key, value) => updateAdaptation(0, key, value)}
                    onRemove={() => {}}
                    hideSysSelector
                  />
                ) : (
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>
                    Nenhuma mecânica configurada para este sistema.
                  </p>
                )}
              </div>
            )}

            {/* ── ADAPTAÇÕES (outros sistemas) ── */}
            {topTab === 'adaptacoes' && (
              <div className="lib-form-section">
                {(() => {
                  // Para bibliotecas genéricas: todos os índices. Para não-genéricas: índices 1+
                  const startIdx = isGenericLibrary ? 0 : 1;
                  const adaptations = form.system_adaptations.slice(startIdx);
                  const isEmpty = adaptations.length === 0;

                  return isEmpty ? (
                    <div style={{
                      textAlign: 'center',
                      padding: '2.5rem 1.5rem',
                      color: 'var(--text-muted)',
                      border: '1px dashed var(--border-faint)',
                      borderRadius: '6px',
                      marginBottom: '1rem',
                    }}>
                      {isGenericLibrary ? (
                        <>
                          <p style={{ margin: '0 0 0.25rem', fontWeight: 600, fontSize: '1rem', color: 'var(--text-secondary)' }}>
                            Criatura Genérica
                          </p>
                          <p style={{ margin: '0 0 1.25rem', fontSize: '0.875em' }}>
                            Sem vinculação de sistema. Esta criatura existe como conceito puro —{' '}
                            narrativa e visual, sem mecânicas de jogo.
                          </p>
                        </>
                      ) : (
                        <p style={{ margin: '0 0 1.25rem', fontSize: '0.875em' }}>
                          Nenhuma adaptação para outros sistemas. Adicione para tornar esta criatura compatível com múltiplos sistemas.
                        </p>
                      )}
                      <button type="button" className="btn btn-secondary" onClick={addAdaptation}>
                        + Adicionar Adaptação de Sistema
                      </button>
                    </div>
                  ) : (
                    <>
                      {adaptations.map((adap, i) => {
                        const realIdx = startIdx + i;
                        return (
                          <AdaptationCard
                            key={realIdx}
                            adaptation={adap}
                            idx={realIdx}
                            systems={systems}
                            activeTab={adaptTabs[realIdx] || 'stats'}
                            onTabChange={tab => setAdaptTabs(prev => prev.map((t, j) => j === realIdx ? tab : t))}
                            onUpdate={(key, value) => updateAdaptation(realIdx, key, value)}
                            onRemove={() => removeAdaptation(realIdx)}
                            excludeSystemId={isGenericLibrary ? undefined : librarySystemId}
                          />
                        );
                      })}
                      <button type="button" className="btn btn-ghost" onClick={addAdaptation}>
                        + Adicionar Adaptação
                      </button>
                    </>
                  );
                })()}
              </div>
            )}

          </div>

          {/* Footer */}
          <div className="lib-form-footer">
            <Link to={`/library/${libraryId}`} className="btn btn-ghost">Cancelar</Link>
            <button type="submit" className="btn btn-primary creature-submit-btn" disabled={saving}>
              {saving ? 'Salvando...' : isEdit ? 'Salvar Alterações' : 'Criar Criatura'}
            </button>
          </div>
        </form>
      </div>
    </div>
    </>
  );
}
