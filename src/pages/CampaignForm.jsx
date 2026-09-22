import { useEffect, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { Navbar } from '../components/Navbar';
import { useToast } from '../contexts/ToastContext';
import { campaignsApi } from '../api/campaigns';
import { rpgSystemsApi } from '../api/rpgSystems';
import { uploadsApi } from '../api/uploads';

function TagInput({ value = [], onChange }) {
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
        placeholder={value.length === 0 ? 'Ex: horror, fantasia, combate...' : ''}
      />
    </div>
  );
}

export function CampaignForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const toast = useToast();

  const [systems, setSystems]         = useState([]);
  const [loading, setLoading]         = useState(true);
  const [saving, setSaving]           = useState(false);
  const [serverErrors, setServerErrors] = useState([]);
  const [fieldErrors, setFieldErrors] = useState({});
  const [coverImageUrl, setCoverImageUrl] = useState('');
  const [coverImageKey, setCoverImageKey] = useState(null);
  const [pendingCoverFile, setPendingCoverFile] = useState(null);

  const [form, setForm] = useState({
    name:        '',
    description: '',
    system_id:   '',
    max_players: '',
    status:      'active',
    tags:        [],
  });

  useEffect(() => {
    const fetchAll = async () => {
      try {
        const sysRes = await rpgSystemsApi.list();
        setSystems(sysRes.data);

        if (isEdit) {
          const campRes = await campaignsApi.get(id);
          const c = campRes.data;
          setForm({
            name:        c.name || '',
            description: c.description || '',
            system_id:   c.system_id || '',
            max_players: c.max_players || '',
            status:      c.status || 'active',
            tags:        c.tags || [],
          });
          setCoverImageUrl(c.cover_image_url || '');
          setCoverImageKey(c.cover_image_key || null);
        } else if (sysRes.data.length > 0) {
          setForm(f => ({ ...f, system_id: sysRes.data[0].id }));
        }
      } catch {
        toast.error('Erro', 'Não foi possível carregar os dados.');
        navigate('/campaigns');
      } finally {
        setLoading(false);
      }
    };
    fetchAll();
  }, [id]);

  const handleField = (e) => {
    const { name, value } = e.target;
    setForm(f => ({ ...f, [name]: value }));
    setFieldErrors(prev => { const n = { ...prev }; delete n[name]; return n; });
    setServerErrors([]);
  };

  const handleCoverUpload = (file) => {
    if (!file) return;
    setPendingCoverFile(file);
    setCoverImageUrl(URL.createObjectURL(file));
    setCoverImageKey(null);
  };

  const validate = () => {
    const errs = {};
    if (!form.name.trim())  errs.name      = 'Nome da campanha é obrigatório.';
    if (!form.system_id)    errs.system_id = 'Selecione um sistema.';
    if (form.max_players !== '' && (isNaN(Number(form.max_players)) || Number(form.max_players) < 1)) {
      errs.max_players = 'Número de jogadores deve ser maior que 0.';
    }
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) {
      const firstKey = Object.keys(errs)[0];
      document.getElementById(`cf-${firstKey}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return false;
    }
    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerErrors([]);
    if (!validate()) return;
    setSaving(true);

    let resolvedCoverKey = coverImageKey;
    if (pendingCoverFile) {
      try {
        resolvedCoverKey = await uploadsApi.uploadToR2(pendingCoverFile, 'campaigns', coverImageKey);
        setCoverImageKey(resolvedCoverKey);
        setPendingCoverFile(null);
      } catch {
        toast.error('Erro', 'Não foi possível fazer o upload da imagem.');
        setSaving(false);
        return;
      }
    }

    const payload = {
      name:             form.name.trim(),
      description:      form.description || undefined,
      system_id:        form.system_id,
      max_players:      form.max_players !== '' ? Number(form.max_players) : undefined,
      status:           form.status,
      ...(resolvedCoverKey !== null && { cover_image_key: resolvedCoverKey }),
      tags:             form.tags,
    };

    try {
      if (isEdit) {
        await campaignsApi.update(id, payload);
        toast.success('Campanha Atualizada', 'As runas foram gravadas.');
      } else {
        await campaignsApi.create(payload);
        toast.success('Campanha Criada', 'Sua aventura foi forjada!');
      }
      navigate('/campaigns');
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

  if (loading) {
    return (
      <div className="chars-page">
        <Navbar />
        <div className="container">
          <div className="chars-loading">Preparando o salão...</div>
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
            <p className="chars-overline">{isEdit ? 'Editar Campanha' : 'Nova Campanha'}</p>
            <h1 className="chars-title">
              {isEdit ? 'Atualizar Campanha' : 'Forjar Campanha'}
            </h1>
          </div>
          <Link to="/campaigns" className="btn btn-ghost">← Voltar</Link>
        </div>

        {serverErrors.length > 0 && (
          <div className="auth-error" style={{ marginBottom: '1.5rem' }}>
            {serverErrors.map((e, i) => <div key={i}>{e}</div>)}
          </div>
        )}

        <form onSubmit={handleSubmit}>

          <div className="char-form-section">
            <div className="char-form-section-title">Identificação</div>

            {coverImageUrl ? (
              <div className="camp-banner-preview">
                <img src={coverImageUrl} alt="Banner" />
                <button
                  type="button"
                  className="camp-banner-remove"
                  onClick={() => { setCoverImageUrl(''); setCoverImageKey(null); setPendingCoverFile(null); }}
                >
                  ✕ Remover
                </button>
              </div>
            ) : (
              <div
                className="camp-banner-upload"
                onClick={() => document.getElementById('cover-input').click()}
                onDragOver={e => e.preventDefault()}
                onDrop={e => { e.preventDefault(); handleCoverUpload(e.dataTransfer.files[0]); }}
              >
                <input
                  id="cover-input"
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={e => handleCoverUpload(e.target.files[0])}
                />
                <>
                  <span className="camp-banner-upload-icon">🖼</span>
                  <span className="camp-banner-upload-hint">Arraste a arte da sua campanha ou clique para fazer upload</span>
                  <span className="camp-banner-upload-sub">PNG, JPG ou WEBP · máx. 10 MB</span>
                </>
              </div>
            )}

            <div className="form-row">
              <div className="form-group">
                <label className="form-label" htmlFor="cf-name">
                  Nome da Campanha <span className="attr-required">*</span>
                </label>
                <input
                  id="cf-name"
                  name="name"
                  className={`form-input ${fieldErrors.name ? 'input-error' : ''}`}
                  value={form.name}
                  onChange={handleField}
                  placeholder="Ex: A Maldição de Strahd"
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
                  onChange={handleField}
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
              <label className="form-label" htmlFor="cf-description">
                Descrição <span className="form-label-optional">(opcional)</span>
              </label>
              <textarea
                id="cf-description"
                name="description"
                className="form-input form-textarea"
                value={form.description}
                onChange={handleField}
                placeholder="O cenário, tom e premissa da campanha..."
                rows={4}
              />
            </div>

            <div className="form-group">
              <label className="form-label">
                Tags <span className="form-label-optional">(opcional)</span>
              </label>
              <TagInput
                value={form.tags}
                onChange={tags => setForm(f => ({ ...f, tags }))}
              />
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label" htmlFor="cf-max_players">
                  Máx. de Jogadores <span className="form-label-optional">(opcional)</span>
                </label>
                <input
                  id="cf-max_players"
                  name="max_players"
                  type="number"
                  className={`form-input ${fieldErrors.max_players ? 'input-error' : ''}`}
                  value={form.max_players}
                  onChange={handleField}
                  min={1}
                  placeholder="Sem limite"
                />
                {fieldErrors.max_players && <span className="form-error">{fieldErrors.max_players}</span>}
              </div>

              {isEdit && (
                <div className="form-group">
                  <label className="form-label" htmlFor="cf-status">Status</label>
                  <select
                    id="cf-status"
                    name="status"
                    className="form-input form-select"
                    value={form.status}
                    onChange={handleField}
                  >
                    <option value="active">Ativa</option>
                    <option value="on_hiatus">Em Hiato</option>
                    <option value="finished">Finalizada</option>
                    <option value="archived">Arquivada</option>
                  </select>
                </div>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '4rem' }}>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Gravando Runas...' : isEdit ? 'Salvar Alterações' : 'Forjar Campanha'}
            </button>
            <Link to="/campaigns" className="btn btn-ghost">Cancelar</Link>
          </div>

        </form>
      </div>
    </div>
  );
}
