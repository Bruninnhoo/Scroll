import { useEffect, useState, useRef } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { Navbar } from '../components/Navbar';
import { useToast } from '../contexts/ToastContext';
import { characterTemplatesApi } from '../api/characterTemplates';
import { rpgSystemsApi } from '../api/rpgSystems';
import { TokenEditor } from '../components/TokenEditor';
import { DiceRoller } from '../components/DiceRoller';

const GROUP_LABELS = {
  basic:          'Informações Básicas',
  ability_scores: 'Atributos',
  combat:         'Combate',
};

const GROUP_ORDER = ['basic', 'ability_scores', 'combat'];

function isEmpty(val) {
  return val === '' || val === null || val === undefined;
}

function AttrInput({ id, def, value, onChange, onBlur, hasError, onDiceClick }) {
  const base = `form-input ${hasError ? 'input-error' : ''}`;
  const hasOptions = Array.isArray(def.options) && def.options.length > 0;

  if (hasOptions && def.behavior === 'select') {
    return (
      <select id={id} className={`${base} form-select`} value={value ?? ''} onChange={onChange}>
        <option value="">Selecione...</option>
        {def.options.map(opt => <option key={opt} value={opt}>{opt}</option>)}
      </select>
    );
  }

  if (hasOptions && def.behavior === 'combobox') {
    const listId = `dl-${def.key}`;
    return (
      <>
        <input
          id={id}
          type="text"
          className={base}
          value={value ?? ''}
          onChange={onChange}
          list={listId}
          placeholder={def.default_value != null ? String(def.default_value) : ''}
          autoComplete="off"
        />
        <datalist id={listId}>
          {def.options.map(opt => <option key={opt} value={opt} />)}
        </datalist>
      </>
    );
  }

  if (def.input_type === 'integer') {
    return (
      <div className="attr-input-row">
        <input
          id={id}
          type="number"
          className={base}
          value={value ?? ''}
          onChange={onChange}
          onBlur={onBlur}
          min={def.min != null ? def.min : undefined}
          max={def.max != null ? def.max : undefined}
          placeholder={def.default_value != null ? String(def.default_value) : ''}
        />
        {def.rollable && (
          <button
            type="button"
            className="attr-dice-btn"
            title="Rolar dado"
            onClick={onDiceClick}
          >
            ⚄
          </button>
        )}
      </div>
    );
  }

  return (
    <input
      id={id}
      type="text"
      className={base}
      value={value ?? ''}
      onChange={onChange}
      placeholder={def.default_value != null ? String(def.default_value) : ''}
    />
  );
}

export function CharacterForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const toast = useToast();

  const [systems, setSystems]               = useState([]);
  const [selectedSystem, setSelectedSystem] = useState(null);
  const [loading, setLoading]           = useState(true);
  const [saving, setSaving]             = useState(false);
  const [serverErrors, setServerErrors] = useState([]);
  const [fieldErrors, setFieldErrors]   = useState({});
  const [diceTarget, setDiceTarget]     = useState(null); // { key, label }

  const [form, setForm] = useState({
    name: '',
    system_id: '',
    portrait_url: '',
    token: {},
    backstory: '',
    notes: '',
    attribute_values: {},
  });

  useEffect(() => {
    const fetchAll = async () => {
      try {
        const sysRes = await rpgSystemsApi.list();
        setSystems(sysRes.data);

        if (isEdit) {
          const tmplRes = await characterTemplatesApi.get(id);
          const t = tmplRes.data;
          setForm({
            name:             t.name || '',
            system_id:        t.system_id || '',
            portrait_url:     t.portrait_url || '',
            token:            t.token || {},
            backstory:        t.backstory || '',
            notes:            t.notes || '',
            attribute_values: t.attribute_values || {},
          });
          const sys = sysRes.data.find(s => s.id === t.system_id);
          if (sys) setSelectedSystem(sys);
        } else if (sysRes.data.length > 0) {
          setForm(f => ({ ...f, system_id: sysRes.data[0].id }));
          setSelectedSystem(sysRes.data[0]);
        }
      } catch {
        toast.error('Erro', 'Não foi possível carregar os dados.');
        navigate('/characters');
      } finally {
        setLoading(false);
      }
    };
    fetchAll();
  }, [id]);

  const clearError = (key) => {
    setFieldErrors(prev => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
    setServerErrors([]);
  };

  const handleField = (e) => {
    const { name, value } = e.target;
    setForm(f => ({ ...f, [name]: value }));
    clearError(name);
  };

  const handleSystemChange = (e) => {
    const sys = systems.find(s => s.id === e.target.value);
    setSelectedSystem(sys || null);
    setForm(f => ({ ...f, system_id: e.target.value, attribute_values: {} }));
    clearError('system_id');
  };

  const handleAttr = (key, value, inputType) => {
    const parsed = inputType === 'integer' ? (value === '' ? '' : parseInt(value, 10)) : value;
    setForm(f => ({ ...f, attribute_values: { ...f.attribute_values, [key]: parsed } }));
    clearError(`attr_${key}`);
  };

  const handleAttrBlur = (key, value, inputType, { min, max } = {}) => {
    if (inputType !== 'integer' || value === '') return;
    let parsed = parseInt(value, 10);
    if (isNaN(parsed)) return;
    if (min != null && parsed < min) parsed = min;
    if (max != null && parsed > max) parsed = max;
    setForm(f => ({ ...f, attribute_values: { ...f.attribute_values, [key]: parsed } }));
  };

  // Client-side validation — returns true if valid
  const validate = () => {
    const errs = {};

    if (!form.name.trim())    errs.name      = 'Nome da ficha é obrigatório.';
    if (!form.system_id)      errs.system_id = 'Selecione um sistema.';

    if (selectedSystem) {
      selectedSystem.attribute_definitions.forEach(def => {
        if (!def.required) return;
        const val = form.attribute_values[def.key];
        if (isEmpty(val)) {
          errs[`attr_${def.key}`] = `${def.label} é obrigatório.`;
        } else if (def.input_type === 'integer') {
          const n = Number(val);
          if (isNaN(n))                         errs[`attr_${def.key}`] = `${def.label} deve ser um número.`;
          else if (def.min != null && n < def.min) errs[`attr_${def.key}`] = `${def.label} mínimo: ${def.min}.`;
          else if (def.max != null && n > def.max) errs[`attr_${def.key}`] = `${def.label} máximo: ${def.max}.`;
        }
      });
    }

    setFieldErrors(errs);

    if (Object.keys(errs).length > 0) {
      // Scroll to first error
      const firstKey = Object.keys(errs)[0];
      const elId = firstKey.startsWith('attr_')
        ? `attr-${firstKey.replace('attr_', '')}`
        : `cf-${firstKey}`;
      document.getElementById(elId)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return false;
    }
    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerErrors([]);
    if (!validate()) return;

    setSaving(true);

    const payload = {
      name:             form.name.trim(),
      system_id:        form.system_id,
      portrait_url:     form.token?.image_url || form.portrait_url || undefined,
      token:            Object.keys(form.token || {}).length > 0 ? form.token : undefined,
      backstory:        form.backstory || undefined,
      notes:            form.notes || undefined,
      attribute_values: form.attribute_values,
    };

    try {
      if (isEdit) {
        await characterTemplatesApi.update(id, payload);
        toast.success('Ficha Atualizada', 'As runas foram gravadas com sucesso.');
      } else {
        await characterTemplatesApi.create(payload);
        toast.success('Ficha Criada', 'Seu herói foi forjado com sucesso!');
      }
      navigate('/characters');
    } catch (err) {
      const data = err.response?.data;
      if (data?.errors)     setServerErrors(data.errors);
      else if (data?.error) setServerErrors([data.error]);
      else setServerErrors(['Ocorreu um erro. Tente novamente.']);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setSaving(false);
    }
  };

  const attrGroups = selectedSystem
    ? GROUP_ORDER.reduce((acc, group) => {
        const defs = selectedSystem.attribute_definitions.filter(d => d.group === group);
        if (defs.length) acc[group] = defs;
        return acc;
      }, {})
    : {};

  if (loading) {
    return (
      <div className="chars-page">
        <Navbar />
        <div className="container">
          <div className="chars-loading">Preparando o grimório...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="chars-page">
      <Navbar />

      <div className="container">

        <div className="chars-header">
          <div>
            <p className="chars-overline">{isEdit ? 'Editar Ficha' : 'Nova Ficha'}</p>
            <h1 className="chars-title">
              {isEdit ? 'Atualizar Personagem' : 'Forjar Personagem'}
            </h1>
          </div>
          <Link to="/characters" className="btn btn-ghost">← Voltar</Link>
        </div>

        {serverErrors.length > 0 && (
          <div className="auth-error" style={{ marginBottom: '1.5rem' }}>
            {serverErrors.map((e, i) => <div key={i}>{e}</div>)}
          </div>
        )}

        <form onSubmit={handleSubmit}>

          {/* ── Identificação ── */}
          <div className="char-form-section">
            <div className="char-form-section-title">Identificação da Ficha</div>
            <div className="form-row">

              <div className="form-group">
                <label className="form-label" htmlFor="cf-name">
                  Nome da Ficha <span className="attr-required">*</span>
                </label>
                <input
                  id="cf-name"
                  name="name"
                  className={`form-input ${fieldErrors.name ? 'input-error' : ''}`}
                  value={form.name}
                  onChange={handleField}
                  placeholder="Ex: Thorin Escudo de Carvalho"
                />
                {fieldErrors.name && <span className="form-error">{fieldErrors.name}</span>}
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="cf-system_id">
                  Sistema <span className="attr-required">*</span>
                </label>
                <select
                  id="cf-system_id"
                  name="system_id"
                  className={`form-input form-select ${fieldErrors.system_id ? 'input-error' : ''}`}
                  value={form.system_id}
                  onChange={handleSystemChange}
                >
                  <option value="">Selecione um sistema</option>
                  {systems.map(s => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
                {fieldErrors.system_id && <span className="form-error">{fieldErrors.system_id}</span>}
              </div>

            </div>

            <div className="form-group">
              <label className="form-label">
                Token do Personagem <span className="form-label-optional">(opcional)</span>
              </label>
              <TokenEditor
                value={form.token}
                onChange={token => setForm(f => ({ ...f, token }))}
              />
            </div>
          </div>

          {/* ── Atributos por grupo ── */}
          {selectedSystem && Object.entries(attrGroups).map(([group, defs]) => (
            <div key={group} className="char-form-section">
              <div className="char-form-section-header">
                <div className="char-form-section-title">{GROUP_LABELS[group] ?? group}</div>
                {group === 'ability_scores' && (
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDiceTarget({ key: '__standalone__' })}>
                    ⚄ Rolar Dados
                  </button>
                )}
              </div>
              <div className={`char-attr-grid ${group === 'ability_scores' ? 'six-col' : 'four-col'}`}>
                {defs.map(def => {
                  const errKey = `attr_${def.key}`;
                  const hasErr = Boolean(fieldErrors[errKey]);
                  return (
                    <div key={def.key} className="form-group">
                      <label className="form-label" htmlFor={`attr-${def.key}`}>
                        {def.label}
                        {def.required && <span className="attr-required"> *</span>}
                      </label>
                      <AttrInput
                        id={`attr-${def.key}`}
                        def={def}
                        value={form.attribute_values[def.key]}
                        onChange={e => handleAttr(def.key, e.target.value, def.input_type)}
                        onBlur={e => handleAttrBlur(def.key, e.target.value, def.input_type, { min: def.min, max: def.max })}
                        hasError={hasErr}
                        onDiceClick={() => setDiceTarget({ key: def.key, label: def.label, min: def.min, max: def.max })}
                      />
                      {hasErr && <span className="form-error">{fieldErrors[errKey]}</span>}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}

          {/* ── História & Anotações ── */}
          <div className="char-form-section">
            <div className="char-form-section-title">História & Anotações</div>
            <div className="form-group">
              <label className="form-label" htmlFor="cf-backstory">
                Backstory <span className="form-label-optional">(opcional)</span>
              </label>
              <textarea
                id="cf-backstory"
                name="backstory"
                className="form-input form-textarea"
                value={form.backstory}
                onChange={handleField}
                placeholder="A história e origem do personagem..."
                rows={5}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="cf-notes">
                Anotações <span className="form-label-optional">(opcional)</span>
              </label>
              <textarea
                id="cf-notes"
                name="notes"
                className="form-input form-textarea"
                value={form.notes}
                onChange={handleField}
                placeholder="Notas de jogo, lembretes..."
                rows={3}
              />
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '4rem' }}>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Gravando Runas...' : isEdit ? 'Salvar Alterações' : 'Forjar Personagem'}
            </button>
            <Link to="/characters" className="btn btn-ghost">Cancelar</Link>
          </div>

        </form>
      </div>

      <DiceRoller
        open={diceTarget !== null}
        label={diceTarget?.label}
        defaultSides={6}
        defaultCount={1}
        defaultDrop={false}
        onUse={diceTarget?.key === '__standalone__' ? null : (val) => {
          if (diceTarget) {
            let v = val;
            if (diceTarget.min != null && v < diceTarget.min) v = diceTarget.min;
            if (diceTarget.max != null && v > diceTarget.max) v = diceTarget.max;
            handleAttr(diceTarget.key, v, 'integer');
          }
          setDiceTarget(null);
        }}
        onClose={() => setDiceTarget(null)}
      />
    </div>
  );
}
