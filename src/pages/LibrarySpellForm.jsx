import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { Navbar } from '../components/Navbar';
import { useToast } from '../contexts/ToastContext';
import { libraryApi } from '../api/library';
import { rpgSystemsApi } from '../api/rpgSystems';
import { uploadsApi } from '../api/uploads';

/* ─── Grupos de campos do schema de magia ────────────────── */

const SPELL_GROUPS = [
  { key: 'header',    label: 'Identificação' },
  { key: 'casting',   label: 'Conjuração'    },
  { key: 'components',label: 'Componentes'   },
  { key: 'duration',  label: 'Duração'       },
  { key: 'mechanics', label: 'Mecânicas'     },
  { key: 'scaling',   label: 'Escalonamento' },
  { key: 'access',    label: 'Acesso'        },
];

/* ─── Utilitários ─────────────────────────────────────────── */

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

/* ─── Renderizador de campo por input_type ────────────────── */

function SchemaField({ field, value, onChange }) {
  const { key, label, input_type, required, min, max, options } = field;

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

  if (input_type === 'select') {
    const opts = Array.isArray(options) ? options : [];
    return (
      <div className="form-group">
        <label className="form-label">
          {label}
          {required && <span style={{ color: 'var(--color-danger)', marginLeft: '0.2rem' }}>*</span>}
        </label>
        <select
          className="form-input form-select"
          value={value ?? ''}
          required={required}
          onChange={e => onChange(e.target.value)}
        >
          <option value="">Selecione...</option>
          {opts.map(opt => (
            <option key={opt.value ?? opt} value={opt.value ?? opt}>
              {opt.label ?? opt}
            </option>
          ))}
        </select>
      </div>
    );
  }

  if (input_type === 'multi_select') {
    const opts = Array.isArray(options) ? options : [];
    const selected = Array.isArray(value) ? value : [];
    const toggle = (v) =>
      onChange(selected.includes(v) ? selected.filter(x => x !== v) : [...selected, v]);
    return (
      <div className="form-group">
        <label className="form-label">
          {label}
          {required && <span style={{ color: 'var(--color-danger)', marginLeft: '0.2rem' }}>*</span>}
        </label>
        <div className="lib-checkbox-group">
          {opts.map(opt => {
            const v = opt.value ?? opt;
            const l = opt.label ?? opt;
            return (
              <label key={v} className="lib-checkbox-label">
                <input
                  type="checkbox"
                  className="lib-checkbox"
                  checked={selected.includes(v)}
                  onChange={() => toggle(v)}
                />
                {l}
              </label>
            );
          })}
        </div>
      </div>
    );
  }

  if (input_type === 'text') {
    return (
      <div className="form-group">
        <label className="form-label">
          {label}
          {required && <span style={{ color: 'var(--color-danger)', marginLeft: '0.2rem' }}>*</span>}
        </label>
        <textarea
          className="form-input"
          rows={3}
          required={required}
          value={value ?? ''}
          onChange={e => onChange(e.target.value)}
          placeholder={label}
        />
      </div>
    );
  }

  const inputType = input_type === 'integer' ? 'number' : 'text';
  return (
    <div className="form-group">
      <label className="form-label">
        {label}
        {required && <span style={{ color: 'var(--color-danger)', marginLeft: '0.2rem' }}>*</span>}
      </label>
      <input
        className="form-input"
        type={inputType}
        min={min}
        max={max}
        required={required}
        value={value ?? ''}
        onChange={e => onChange(e.target.value)}
        placeholder={label}
      />
    </div>
  );
}

/* ─── Stats de uma adaptação — agrupados por SPELL_GROUPS ──── */

function SpellAdaptationStats({ adaptation, systems, onChange }) {
  const system = systems.find(s => s.id === adaptation.system_id);
  const schema = system?.spell_schema;
  const hasSchema = Array.isArray(schema) && schema.length > 0;

  if (!hasSchema) {
    return (
      <KeyValueEditor
        value={adaptation.stats}
        onChange={onChange}
      />
    );
  }

  // Agrupa os campos do schema pelo campo `group`
  const fieldsByGroup = {};
  for (const field of schema) {
    const g = field.group || 'mechanics';
    if (!fieldsByGroup[g]) fieldsByGroup[g] = [];
    fieldsByGroup[g].push(field);
  }

  const renderedGroups = SPELL_GROUPS.filter(g => fieldsByGroup[g.key]?.length > 0);

  return (
    <div>
      {renderedGroups.map(group => {
        const fields = fieldsByGroup[group.key];
        // Booleanos ficam numa linha separada, fora do grid
        const booleanFields = fields.filter(f => f.input_type === 'boolean');
        const gridFields = fields.filter(f => f.input_type !== 'boolean' && f.input_type !== 'multi_select' && f.input_type !== 'text');
        const wideFields = fields.filter(f => f.input_type === 'multi_select' || f.input_type === 'text');

        return (
          <div key={group.key} className="lib-form-subsection">
            <h4 className="lib-form-subsection-title">{group.label}</h4>
            {gridFields.length > 0 && (
              <div className="lib-form-grid-3">
                {gridFields.map(field => (
                  <SchemaField
                    key={field.key}
                    field={field}
                    value={adaptation.stats[field.key]}
                    onChange={val => onChange({ ...adaptation.stats, [field.key]: val })}
                  />
                ))}
              </div>
            )}
            {wideFields.length > 0 && (
              <div style={{ marginTop: gridFields.length > 0 ? '0.75rem' : 0 }}>
                {wideFields.map(field => (
                  <SchemaField
                    key={field.key}
                    field={field}
                    value={adaptation.stats[field.key]}
                    onChange={val => onChange({ ...adaptation.stats, [field.key]: val })}
                  />
                ))}
              </div>
            )}
            {booleanFields.length > 0 && (
              <div className="lib-checkbox-group" style={{ marginTop: gridFields.length > 0 || wideFields.length > 0 ? '0.5rem' : 0 }}>
                {booleanFields.map(field => (
                  <SchemaField
                    key={field.key}
                    field={field}
                    value={adaptation.stats[field.key]}
                    onChange={val => onChange({ ...adaptation.stats, [field.key]: val })}
                  />
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/* ─── Card de uma adaptação de sistema ───────────────────── */

function AdaptationCard({ adaptation, systems, onChange, onRemove, hideSysSelector }) {
  const updateStats = (newStats) => onChange({ ...adaptation, stats: newStats });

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
      {/* Header: seletor de sistema ou label fixo */}
      {hideSysSelector ? (
        <div style={{ marginBottom: '1rem' }}>
          <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
            Sistema
          </span>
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
                onChange({
                  ...adaptation,
                  system_id:   e.target.value,
                  system_name: sys?.name || '',
                  stats:       {},
                });
              }}
            >
              <option value="">Selecione um sistema...</option>
              {systems.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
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
      )}

      {!adaptation.system_id && !hideSysSelector && (
        <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: 0 }}>
          Selecione um sistema para configurar as mecânicas desta adaptação.
        </p>
      )}

      {/* Stats — só aparecem após sistema selecionado */}
      {(adaptation.system_id || hideSysSelector) && (
        <SpellAdaptationStats
          adaptation={adaptation}
          systems={systems}
          onChange={updateStats}
        />
      )}
    </div>
  );
}

/* ─── Estado inicial ─────────────────────────────────────── */

function initialState() {
  return {
    name:            '',
    description:     '',
    thumbnail_key:   '',
    thumbnail_url:   '',
    tags:            [],
    system_adaptations: [],
  };
}

function emptyAdaptation() {
  return { system_id: '', system_name: '', stats: {} };
}

/* ─── Componente principal ───────────────────────────────── */

export function LibrarySpellForm() {
  const { libraryId, id } = useParams();
  const navigate          = useNavigate();
  const toast             = useToast();
  const isEdit            = !!id;

  const [section, setSection]     = useState('casca');
  const [form, setForm]           = useState(initialState());
  const [systems, setSystems]     = useState([]);
  const [libraryName, setLibraryName]         = useState('');
  const [librarySystemId, setLibrarySystemId] = useState('');
  const [loading, setLoading]     = useState(true);
  const [saving, setSaving]       = useState(false);

  const thumbFileRef              = useRef(null);
  const [pendingFile, setPendingFile]   = useState(null);
  const [previewUrl, setPreviewUrl]     = useState('');

  // Revogar object URL ao desmontar para evitar memory leak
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
          const res = await libraryApi.getSpell(libraryId, id);
          const d = res.data;
          const adaptations = (d.system_adaptations || []).map(a => ({
            system_id:   a.system_id   || '',
            system_name: a.system_name || '',
            stats:       a.stats       || {},
          }));
          setForm({
            name:               d.name           || '',
            description:        d.description    || '',
            thumbnail_key:      d.thumbnail_key  || '',
            thumbnail_url:      d.thumbnail_url  || '',
            tags:               d.tags           || [],
            visibility:         d.visibility     || 'public',
            system_adaptations: adaptations,
          });
        } else if (libSysId) {
          // Bibliotecas vinculadas a um sistema: pré-cria a adaptação primária
          setForm(f => ({
            ...f,
            system_adaptations: [{ system_id: libSysId, system_name: libSysName, stats: {} }],
          }));
        }
      } catch {
        if (isEdit) {
          toast.error('Erro', 'Magia não encontrada.');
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
      toast.error('Arquivo muito grande', 'O thumbnail deve ter no máximo 10 MB.');
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPendingFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    if (thumbFileRef.current) thumbFileRef.current.value = '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.error('Atenção', 'Nome é obrigatório.');
      setSection('casca');
      return;
    }
    setSaving(true);
    try {
      let thumbnailKey = form.thumbnail_key;
      if (pendingFile) {
        thumbnailKey = await uploadsApi.uploadToR2(pendingFile, 'spells', form.thumbnail_key || null);
        setPendingFile(null);
      }

      const payload = {
        name:               form.name,
        description:        form.description,
        thumbnail_key:      thumbnailKey,
        tags:               form.tags,
        system_adaptations: form.system_adaptations.map(a => ({
          ...a,
          system_id: a.system_id || null,
        })),
      };

      if (isEdit) {
        await libraryApi.updateSpell(libraryId, id, payload);
        toast.success('Salvo!', 'Magia atualizada com sucesso.');
      } else {
        await libraryApi.createSpell(libraryId, payload);
        toast.success('Criada!', 'Magia adicionada à biblioteca.');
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

  // Determina adaptações: para bibliotecas com sistema, a primeira pertence à aba "Mecânica"
  const isLibrarySystem     = Boolean(librarySystemId);
  const primaryAdaptation   = isLibrarySystem
    ? form.system_adaptations.find(a => a.system_id === librarySystemId)
    : null;
  const extraAdaptations    = isLibrarySystem
    ? form.system_adaptations.filter(a => a.system_id !== librarySystemId)
    : form.system_adaptations;

  const SECTIONS = [
    { key: 'casca',     label: 'Casca'      },
    ...(isLibrarySystem ? [{ key: 'mecanica', label: 'Mecânica' }] : []),
    { key: 'adaptacoes', label: 'Adaptações' },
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
          <span>Magias</span>
          <span>›</span>
          <span>{isEdit ? 'Editar' : 'Nova Magia'}</span>
        </div>

        <div className="lib-form-header">
          <h1 className="chars-title">{isEdit ? 'Editar Magia' : 'Nova Magia'}</h1>
        </div>

        <form onSubmit={handleSubmit} className="lib-form">

          {/* Tabs principais */}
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

            {/* ── CASCA (Layer 1) ── */}
            {section === 'casca' && (
              <div className="lib-item-profile">

                {/* Linha superior: thumbnail + campos principais */}
                <div className="lib-item-profile-top">

                  {/* Coluna esquerda: upload do thumbnail */}
                  <div className="lib-item-thumb-col">
                    <input
                      ref={thumbFileRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      style={{ display: 'none' }}
                      onChange={handleFileSelect}
                    />
                    <div
                      className="lib-art-upload lib-item-icon-upload"
                      onClick={() => thumbFileRef.current?.click()}
                      title="Clique para selecionar thumbnail"
                    >
                      {(previewUrl || form.thumbnail_url) ? (
                        <>
                          <img
                            src={previewUrl || form.thumbnail_url}
                            alt="Thumbnail"
                            className="lib-item-icon-img"
                          />
                          <div className="lib-thumb-overlay">
                            <span className="lib-thumb-overlay-text">Alterar imagem</span>
                          </div>
                          <button
                            type="button"
                            className="lib-thumb-remove"
                            onClick={e => {
                              e.stopPropagation();
                              setPendingFile(null);
                              setPreviewUrl('');
                              set('thumbnail_url', '');
                              set('thumbnail_key', '');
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

                  {/* Coluna direita: nome, visibilidade, tags */}
                  <div className="lib-item-info-col">
                    <div className="form-group">
                      <label className="lib-item-label">Nome *</label>
                      <input
                        className="form-input lib-item-input lib-item-name-input"
                        value={form.name}
                        onChange={e => set('name', e.target.value)}
                        placeholder="Nome da magia"
                        required
                      />
                    </div>
                    <div className="form-group">
                      <label className="lib-item-label">Tags</label>
                      <TagInput
                        value={form.tags}
                        onChange={v => set('tags', v)}
                        placeholder="fogo, área... (Enter)"
                      />
                    </div>
                  </div>
                </div>

                {/* Descrição: largura total — texto completo da magia como no livro */}
                <div className="form-group lib-item-desc-group">
                  <label className="lib-item-label">Descrição</label>
                  <textarea
                    className="form-input lib-item-input"
                    rows={8}
                    value={form.description}
                    onChange={e => set('description', e.target.value)}
                    placeholder="Texto completo da magia como aparece no livro..."
                  />
                </div>
              </div>
            )}

            {/* ── MECÂNICA (sistema primário da biblioteca) ── */}
            {section === 'mecanica' && isLibrarySystem && (
              <div className="lib-form-section">
                {(() => {
                  // Garante que exista a adaptação primária no array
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

            {/* ── ADAPTAÇÕES (outros sistemas) ── */}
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
                        ? 'Nenhuma adaptação para outros sistemas. Adicione para tornar esta magia compatível com múltiplos sistemas.'
                        : 'Sem vinculação de sistema. Adicione uma adaptação para configurar mecânicas de jogo.'}
                    </p>
                    <button type="button" className="btn btn-secondary" onClick={addAdaptation}>
                      + Adicionar Adaptação de Sistema
                    </button>
                  </div>
                ) : (
                  <>
                    {extraAdaptations.map(adap => {
                      const globalIdx = form.system_adaptations.indexOf(adap);
                      return (
                        <AdaptationCard
                          key={globalIdx}
                          adaptation={adap}
                          systems={systems}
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

          {/* Footer */}
          <div className="lib-form-footer">
            <Link to={`/library/${libraryId}`} className="btn btn-ghost">Cancelar</Link>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Salvando...' : isEdit ? 'Salvar Alterações' : 'Criar Magia'}
            </button>
          </div>

        </form>
      </div>
    </div>
  );
}
