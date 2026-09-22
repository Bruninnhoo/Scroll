import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { Navbar } from '../components/Navbar';
import { useToast } from '../contexts/ToastContext';
import { libraryApi } from '../api/library';
import { rpgSystemsApi } from '../api/rpgSystems';
import { uploadsApi } from '../api/uploads';

const CATEGORIES = [
  { value: 'weapon',    label: 'Arma'           },
  { value: 'armor',     label: 'Armadura'        },
  { value: 'potion',    label: 'Poção'           },
  { value: 'scroll',    label: 'Pergaminho'      },
  { value: 'wondrous',  label: 'Item Maravilhoso'},
  { value: 'consumable',label: 'Consumível'      },
  { value: 'misc',      label: 'Outro'           },
];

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

function KeyValueEditor({ value = {}, onChange }) {
  const entries = Object.entries(value);
  const addRow = () => onChange({ ...value, '': '' });
  const updateKey = (oldKey, newKey) => {
    const next = {};
    for (const [k, v] of Object.entries(value)) next[k === oldKey ? newKey : k] = v;
    onChange(next);
  };
  const updateVal = (key, val) => onChange({ ...value, [key]: val });
  const removeRow = (key) => { const next = { ...value }; delete next[key]; onChange(next); };
  return (
    <div className="lib-kv-editor">
      {entries.map(([k, v], i) => (
        <div key={i} className="lib-kv-editor-row">
          <input className="form-input lib-kv-key-input" value={k} onChange={e => updateKey(k, e.target.value)} placeholder="chave" />
          <input className="form-input lib-kv-val-input" value={v} onChange={e => updateVal(k, e.target.value)} placeholder="valor" />
          <button type="button" className="lib-kv-remove" onClick={() => removeRow(k)}>×</button>
        </div>
      ))}
      <button type="button" className="btn btn-ghost btn-sm" onClick={addRow}>+ Adicionar campo</button>
    </div>
  );
}

function emptyAdaptation() {
  return { system_id: '', system_name: '', stats: {} };
}

function SchemaField({ field, value, onChange }) {
  const { key, label, input_type, required } = field;

  if (input_type === 'boolean') {
    return (
      <div className="form-group">
        <label className="lib-checkbox-label">
          <input
            type="checkbox"
            className="lib-checkbox"
            checked={Boolean(value)}
            onChange={e => onChange(e.target.checked)}
          />
          {label}
          {required && <span style={{ color: 'var(--color-danger)', marginLeft: '0.2rem' }}>*</span>}
        </label>
      </div>
    );
  }

  if (input_type === 'array') {
    const displayVal = Array.isArray(value) ? value.join(', ') : (value ?? '');
    return (
      <div className="form-group">
        <label className="form-label">
          {label}
          {required && <span style={{ color: 'var(--color-danger)', marginLeft: '0.2rem' }}>*</span>}
        </label>
        <input
          className="form-input"
          type="text"
          value={displayVal}
          onChange={e => onChange(e.target.value.split(',').map(s => s.trim()).filter(Boolean))}
          placeholder="valor1, valor2, ..."
        />
      </div>
    );
  }

  const inputType = (input_type === 'integer' || input_type === 'float') ? 'number' : 'text';
  const step = input_type === 'float' ? '0.01' : undefined;

  return (
    <div className="form-group">
      <label className="form-label">
        {label}
        {required && <span style={{ color: 'var(--color-danger)', marginLeft: '0.2rem' }}>*</span>}
      </label>
      <input
        className="form-input"
        type={inputType}
        step={step}
        required={required}
        value={value ?? ''}
        onChange={e => onChange(e.target.value)}
        placeholder={label}
      />
    </div>
  );
}

function AdaptationCard({ adaptation, systems, category, onChange, onRemove, hideSysSelector }) {
  const system = systems.find(s => s.id === adaptation.system_id);
  const rawSchema = system?.item_schema;
  const schema = Array.isArray(rawSchema) ? rawSchema : [];

  const categoryKey = (category || '').toLowerCase();
  const weaponLike = categoryKey === 'weapon';
  const armorLike  = categoryKey === 'armor';

  const relevantSchema = schema.filter(f => {
    if (f.category === 'weapon') return weaponLike;
    if (f.category === 'armor')  return armorLike;
    return true;
  });

  const hasSchema = relevantSchema.length > 0;

  const updateStats = (key, val) => onChange({ ...adaptation, stats: { ...adaptation.stats, [key]: val } });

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
      {/* Header */}
      {hideSysSelector ? (
        <div style={{ marginBottom: '1rem' }}>
          <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Sistema</span>
          <p style={{ margin: '0.15rem 0 0', fontWeight: 600, fontSize: '0.95rem', color: 'var(--text-primary)' }}>
            {adaptation.system_name || adaptation.system_id}
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', marginBottom: '1rem' }}>
          <div style={{ flex: 1 }}>
            <select
              className="form-input form-select"
              value={adaptation.system_id}
              onChange={e => {
                const sys = systems.find(s => s.id === e.target.value);
                onChange({ ...adaptation, system_id: e.target.value, system_name: sys?.name || '', stats: {} });
              }}
            >
              <option value="">Selecione um sistema...</option>
              {systems.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <button type="button" className="lib-list-item-remove" onClick={onRemove} title="Remover adaptação">✕</button>
        </div>
      )}

      {!adaptation.system_id && !hideSysSelector && (
        <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: 0 }}>
          Selecione um sistema para configurar as mecânicas desta adaptação.
        </p>
      )}

      {/* Stats: schema tipado ou KeyValueEditor livre */}
      {(adaptation.system_id || hideSysSelector) && (
        hasSchema ? (
          <div className="lib-form-grid-2">
            {relevantSchema.map(field => (
              <SchemaField
                key={field.key}
                field={field}
                value={adaptation.stats[field.key]}
                onChange={val => updateStats(field.key, val)}
              />
            ))}
          </div>
        ) : (
          <KeyValueEditor
            value={adaptation.stats}
            onChange={newStats => onChange({ ...adaptation, stats: newStats })}
          />
        )
      )}
    </div>
  );
}

function initialState() {
  return {
    name: '', description: '', thumbnail_key: '', thumbnail_url: '', tags: [],
    category: '', starter_item: false,
    system_adaptations: [],
  };
}

export function LibraryItemForm() {
  const { libraryId, id } = useParams();
  const navigate          = useNavigate();
  const toast             = useToast();
  const isEdit            = !!id;

  const [section, setSection]   = useState('basic');
  const [form, setForm]         = useState(initialState());
  const [systems, setSystems]   = useState([]);
  const [libraryName, setLibraryName] = useState('');
  const [librarySystemId, setLibrarySystemId]   = useState('');
  const [loading, setLoading]   = useState(true);
  const [saving, setSaving]     = useState(false);

  const iconFileRef                     = useRef(null);
  const [pendingFile, setPendingFile]   = useState(null);
  const [previewUrl, setPreviewUrl]     = useState('');

  useEffect(() => {
    return () => { if (previewUrl) URL.revokeObjectURL(previewUrl); };
  }, [previewUrl]);

  useEffect(() => {
    const loadAll = async () => {
      try {
        const [sysRes, libRes] = await Promise.all([
          rpgSystemsApi.list().catch(() => ({ data: [] })),
          libraryApi.getLibrary(libraryId).catch(() => ({ data: null })),
        ]);

        const systemsList = sysRes.data || [];
        setSystems(systemsList);

        const lib = libRes.data;
        setLibraryName(lib?.name || '');

        const libSysId   = lib?.system_id?.toString?.() || '';
        const libSysName = lib?.system_name || systemsList.find(s => s.id === libSysId)?.name || '';

        if (libSysId) setLibrarySystemId(libSysId);

        if (isEdit) {
          const res = await libraryApi.getItem(libraryId, id);
          const d = res.data;
          const adaptations = (d.system_adaptations || []).map(a => ({
            system_id:   a.system_id   || '',
            system_name: a.system_name || '',
            stats:       a.stats       || {},
          }));
          setForm({
            name:               d.name               || '',
            description:        d.description        || '',
            thumbnail_key:      d.thumbnail_key       || '',
            thumbnail_url:      d.thumbnail_url       || '',
            tags:               d.tags               || [],
            visibility:         d.visibility         || 'public',
            category:           d.category           || '',
            starter_item:       d.starter_item       ?? false,
            system_adaptations: adaptations,
          });
        } else if (libSysId) {
          setForm(f => ({
            ...f,
            system_adaptations: [{ system_id: libSysId, system_name: libSysName, stats: {} }],
          }));
        }
      } catch {
        if (isEdit) {
          toast.error('Erro', 'Item não encontrado.');
          navigate(`/library/${libraryId}`);
        }
      } finally {
        setLoading(false);
      }
    };

    loadAll();
  }, [libraryId, id]);

  const set = (field, value) => setForm(f => ({ ...f, [field]: value }));

  const addAdaptation = () =>
    setForm(f => ({ ...f, system_adaptations: [...f.system_adaptations, emptyAdaptation()] }));

  const removeAdaptation = (idx) =>
    setForm(f => ({ ...f, system_adaptations: f.system_adaptations.filter((_, i) => i !== idx) }));

  const updateAdaptation = (idx, updated) =>
    setForm(f => ({ ...f, system_adaptations: f.system_adaptations.map((a, i) => i === idx ? updated : a) }));

  const handleFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      toast.error('Arquivo muito grande', 'O ícone deve ter no máximo 10 MB.');
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPendingFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    if (iconFileRef.current) iconFileRef.current.value = '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) { toast.error('Atenção', 'Nome é obrigatório.'); setSection('basic'); return; }
    setSaving(true);
    try {
      let thumbnailKey = form.thumbnail_key;
      if (pendingFile) {
        thumbnailKey = await uploadsApi.uploadToR2(pendingFile, 'items', form.thumbnail_key || null);
      }
      const payload = {
        name:               form.name,
        description:        form.description,
        thumbnail_key:      thumbnailKey,
        tags:               form.tags,
        category:           form.category,
        starter_item:       form.starter_item,
        system_adaptations: form.system_adaptations.map(a => ({
          ...a,
          system_id: a.system_id || null,
        })),
      };
      if (isEdit) {
        await libraryApi.updateItem(libraryId, id, payload);
        toast.success('Salvo!', 'Item atualizado com sucesso.');
      } else {
        await libraryApi.createItem(libraryId, payload);
        toast.success('Criado!', 'Item adicionado à biblioteca.');
      }
      navigate(`/library/${libraryId}`);
    } catch (err) {
      toast.error('Erro', err.response?.data?.errors?.[0] || err.response?.data?.error || 'Não foi possível salvar.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return (
    <div className="lib-page"><Navbar />
      <div className="container"><div className="chars-loading" style={{ marginTop: '6rem' }}>Carregando...</div></div>
    </div>
  );

  const isLibrarySystem = Boolean(librarySystemId);
  const primaryAdaptation = isLibrarySystem
    ? form.system_adaptations.find(a => a.system_id === librarySystemId)
    : null;
  const extraAdaptations = isLibrarySystem
    ? form.system_adaptations.filter(a => a.system_id !== librarySystemId)
    : form.system_adaptations;

  const SECTIONS = [
    { key: 'basic',      label: 'Básico'      },
    ...(isLibrarySystem ? [{ key: 'stats', label: 'Mecânica' }] : []),
    { key: 'adaptacoes', label: 'Adaptações'  },
  ];

  return (
    <div className="lib-page">
      <Navbar />
      <div className="container">
        <div className="lib-breadcrumb">
          <Link to="/library">Biblioteca</Link>
          <span>›</span>
          <Link to={`/library/${libraryId}`}>{libraryName || 'Biblioteca'}</Link>
          <span>›</span>
          <span>Itens</span>
          <span>›</span>
          <span>{isEdit ? 'Editar' : 'Novo Item'}</span>
        </div>

        <div className="lib-form-header">
          <h1 className="chars-title">{isEdit ? 'Editar Item' : 'Novo Item'}</h1>
        </div>

        <form onSubmit={handleSubmit} className="lib-form">
          <div className="lib-form-tabs">
            {SECTIONS.map(s => (
              <button
                key={s.key}
                type="button"
                className={`lib-form-tab ${section === s.key ? 'active' : ''}`}
                onClick={() => setSection(s.key)}
              >
                {s.label}
                {s.key === 'adaptacoes' && extraAdaptations.length > 0 && (
                  <span style={{ marginLeft: '0.4rem', opacity: 0.65, fontSize: '0.8em' }}>
                    ({extraAdaptations.length})
                  </span>
                )}
              </button>
            ))}
          </div>

          <div className="lib-form-body">

            {section === 'basic' && (
              <div className="lib-item-profile">
                {/* Linha superior: thumbnail + campos principais */}
                <div className="lib-item-profile-top">
                  {/* Coluna esquerda: upload interativo do ícone */}
                  <div className="lib-item-thumb-col">
                    <input
                      ref={iconFileRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      style={{ display: 'none' }}
                      onChange={handleFileSelect}
                    />
                    <div
                      className="lib-art-upload lib-item-icon-upload"
                      onClick={() => iconFileRef.current?.click()}
                      title="Clique para selecionar ícone"
                    >
                      {(previewUrl || form.thumbnail_url) ? (
                        <>
                          <img
                            src={previewUrl || form.thumbnail_url}
                            alt="Ícone"
                            className="lib-item-icon-img"
                          />
                          <div className="lib-thumb-overlay">
                            <span className="lib-thumb-overlay-text">Alterar ícone</span>
                          </div>
                          <button
                            type="button"
                            className="lib-thumb-remove"
                            onClick={e => {
                              e.stopPropagation();
                              setPendingFile(null);
                              setPreviewUrl('');
                              set('thumbnail_url', '');
                            }}
                          >×</button>
                        </>
                      ) : (
                        <div className="lib-item-upload-empty">
                          <span className="lib-item-upload-arrow">↑</span>
                          <span className="lib-item-upload-cta">Upload da imagem</span>
                        </div>
                      )}
                    </div>
                    <span className="lib-item-upload-hint">PNG recomendado</span>
                  </div>

                  {/* Coluna direita: nome, categoria, tags */}
                  <div className="lib-item-info-col">
                    <div className="form-group">
                      <label className="lib-item-label">Nome *</label>
                      <input
                        className="form-input lib-item-input lib-item-name-input"
                        value={form.name}
                        onChange={e => set('name', e.target.value)}
                        placeholder="Nome do item"
                        required
                      />
                    </div>
                    <div className="lib-item-row-2">
                      <div className="form-group">
                        <label className="lib-item-label">Categoria</label>
                        <select
                          className="form-input form-select lib-item-input"
                          value={form.category}
                          onChange={e => set('category', e.target.value)}
                        >
                          <option value="">Selecione...</option>
                          {CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                        </select>
                      </div>
                      <div className="form-group">
                        <label className="lib-item-label">Tags</label>
                        <TagInput
                          value={form.tags}
                          onChange={v => set('tags', v)}
                          placeholder="espada, fogo... (Enter)"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Descrição: largura total */}
                <div className="form-group lib-item-desc-group">
                  <label className="lib-item-label">Descrição</label>
                  <textarea
                    className="form-input lib-item-input"
                    rows={5}
                    value={form.description}
                    onChange={e => set('description', e.target.value)}
                    placeholder="Lore, aparência e propriedades narrativas do item..."
                  />
                </div>

                <div className="lib-config-block">
                  <label className="lib-config-toggle">
                    <input
                      type="checkbox"
                      checked={form.starter_item}
                      onChange={e => set('starter_item', e.target.checked)}
                    />
                    <span className="lib-config-toggle-track">
                      <span className="lib-config-toggle-thumb" />
                    </span>
                  </label>
                  <div className="lib-config-texts">
                    <span className="lib-config-title">Item Inicial</span>
                    <span className="lib-config-hint">Disponível para os jogadores adicionarem ao inventário antes de iniciar a jogatina.</span>
                  </div>
                </div>
              </div>
            )}

            {section === 'stats' && (
              <div className="lib-form-section">
                {(() => {
                  const adap = primaryAdaptation ?? (() => {
                    const sys = systems.find(s => s.id === librarySystemId);
                    const fresh = { system_id: librarySystemId, system_name: sys?.name || '', stats: {} };
                    setForm(f => ({ ...f, system_adaptations: [fresh, ...f.system_adaptations] }));
                    return fresh;
                  })();
                  return (
                    <AdaptationCard
                      adaptation={adap}
                      systems={systems}
                      category={form.category}
                      hideSysSelector
                      onChange={updated => {
                        const idx = form.system_adaptations.findIndex(a => a.system_id === librarySystemId);
                        if (idx !== -1) updateAdaptation(idx, updated);
                        else setForm(f => ({ ...f, system_adaptations: [updated, ...f.system_adaptations] }));
                      }}
                      onRemove={() => {}}
                    />
                  );
                })()}
              </div>
            )}

            {section === 'adaptacoes' && (
              <div className="lib-form-section">
                {extraAdaptations.length === 0 ? (
                  <div style={{
                    textAlign: 'center',
                    padding: '2.5rem 1.5rem',
                    color: 'var(--text-muted)',
                    border: '1px dashed var(--border-faint)',
                    borderRadius: '6px',
                    marginBottom: '1rem',
                  }}>
                    <p style={{ margin: '0 0 1.25rem', fontSize: '0.875em' }}>
                      {isLibrarySystem
                        ? 'Nenhuma adaptação para outros sistemas. Adicione para tornar este item compatível com múltiplos sistemas.'
                        : 'Sem vinculação de sistema. Adicione uma adaptação para configurar mecânicas de jogo.'}
                    </p>
                    <button type="button" className="btn btn-secondary" onClick={addAdaptation}>
                      + Adicionar Adaptação de Sistema
                    </button>
                  </div>
                ) : (
                  <>
                    {extraAdaptations.map((adap) => {
                      const globalIdx = form.system_adaptations.indexOf(adap);
                      return (
                        <AdaptationCard
                          key={globalIdx}
                          adaptation={adap}
                          systems={systems}
                          category={form.category}
                          onChange={updated => updateAdaptation(globalIdx, updated)}
                          onRemove={() => removeAdaptation(globalIdx)}
                        />
                      );
                    })}
                    <button type="button" className="btn btn-ghost" onClick={addAdaptation}>
                      + Adicionar Adaptação
                    </button>
                  </>
                )}
              </div>
            )}

          </div>

          <div className="lib-form-footer">
            <Link to={`/library/${libraryId}`} className="btn btn-ghost">Cancelar</Link>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Salvando...' : isEdit ? 'Salvar Alterações' : 'Criar Item'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
