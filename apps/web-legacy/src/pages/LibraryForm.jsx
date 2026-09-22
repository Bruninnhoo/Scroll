import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import Cropper from 'react-easy-crop';
import { Navbar } from '../components/Navbar';
import { useToast } from '../contexts/ToastContext';
import { libraryApi } from '../api/library';
import { rpgSystemsApi } from '../api/rpgSystems';
import { uploadsApi } from '../api/uploads';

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

function initialState() {
  return {
    name:          '',
    description:   '',
    thumbnail_key: '',
    thumbnail_url: '',
    icon_key:      '',
    icon_url:      '',
    system_id:     '',
    visibility:    'public',
    tags:          [],
  };
}

export function LibraryForm() {
  const { libraryId } = useParams();
  const navigate      = useNavigate();
  const toast         = useToast();
  const isEdit        = !!libraryId;

  const [form, setForm]         = useState(initialState());
  const [systems, setSystems]   = useState([]);
  const [loading, setLoading]   = useState(isEdit);
  const [saving, setSaving]         = useState(false);
  const [pendingThumbFile, setPendingThumbFile] = useState(null);
  const [pendingIconFile, setPendingIconFile]   = useState(null);
  const fileInputRef            = useRef(null);
  const iconFileInputRef        = useRef(null);

  const [cropSrc, setCropSrc]                     = useState(null);
  const [crop, setCrop]                           = useState({ x: 0, y: 0 });
  const [zoom, setZoom]                           = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState(null);

  const [iconCropSrc, setIconCropSrc]                     = useState(null);
  const [iconCrop, setIconCrop]                           = useState({ x: 0, y: 0 });
  const [iconZoom, setIconZoom]                           = useState(1);
  const [iconCroppedAreaPixels, setIconCroppedAreaPixels] = useState(null);

  useEffect(() => {
    rpgSystemsApi.list().then(res => setSystems(res.data || [])).catch(() => {});

    if (isEdit) {
      libraryApi.getLibrary(libraryId)
        .then(res => {
          const d = res.data;
          setForm({
            name:          d.name          || '',
            description:   d.description   || '',
            thumbnail_key: d.thumbnail_key || '',
            thumbnail_url: d.thumbnail_url || '',
            icon_key:      d.icon_key      || '',
            icon_url:      d.icon_url      || '',
            system_id:     d.system_id ? String(d.system_id) : '',
            visibility:    d.visibility    || 'public',
            tags:          d.tags          || [],
          });
        })
        .catch(() => {
          toast.error('Erro', 'Biblioteca não encontrada.');
          navigate('/library');
        })
        .finally(() => setLoading(false));
    }
  }, [libraryId]);

  const set = (field, value) => setForm(f => ({ ...f, [field]: value }));

  const handleImageFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      toast.error('Imagem muito grande', 'O arquivo deve ter no máximo 10 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => setCropSrc(ev.target.result);
    reader.readAsDataURL(file);
  };

  const handleIconFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      toast.error('Imagem muito grande', 'O arquivo deve ter no máximo 10 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => setIconCropSrc(ev.target.result);
    reader.readAsDataURL(file);
  };

  const applyCrop = async () => {
    if (!cropSrc || !croppedAreaPixels) return;
    const img = new Image();
    img.src = cropSrc;
    await new Promise(r => { img.onload = r; });
    const canvas = document.createElement('canvas');
    canvas.width  = 1200;
    canvas.height = 375;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(
      img,
      croppedAreaPixels.x,
      croppedAreaPixels.y,
      croppedAreaPixels.width,
      croppedAreaPixels.height,
      0, 0, 1200, 375
    );
    try {
      const blob = await new Promise(r => canvas.toBlob(r, 'image/jpeg', 0.85));
      const file = new File([blob], 'thumbnail.jpg', { type: 'image/jpeg' });
      setPendingThumbFile(file);
      set('thumbnail_url', URL.createObjectURL(blob));
    } catch {
      toast.error('Erro', 'Não foi possível processar o banner.');
    }
    setCropSrc(null);
    setCrop({ x: 0, y: 0 });
    setZoom(1);
  };

  const applyIconCrop = async () => {
    if (!iconCropSrc || !iconCroppedAreaPixels) return;
    const img = new Image();
    img.src = iconCropSrc;
    await new Promise(r => { img.onload = r; });
    const canvas = document.createElement('canvas');
    canvas.width  = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(
      img,
      iconCroppedAreaPixels.x,
      iconCroppedAreaPixels.y,
      iconCroppedAreaPixels.width,
      iconCroppedAreaPixels.height,
      0, 0, 256, 256
    );
    try {
      const blob = await new Promise(r => canvas.toBlob(r, 'image/jpeg', 0.9));
      const file = new File([blob], 'icon.jpg', { type: 'image/jpeg' });
      setPendingIconFile(file);
      set('icon_url', URL.createObjectURL(blob));
    } catch {
      toast.error('Erro', 'Não foi possível processar o ícone.');
    }
    setIconCropSrc(null);
    setIconCrop({ x: 0, y: 0 });
    setIconZoom(1);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) { toast.error('Atenção', 'Nome é obrigatório.'); return; }
    setSaving(true);

    let thumbnailKey = form.thumbnail_key;
    let iconKey      = form.icon_key;

    try {
      if (pendingThumbFile) {
        thumbnailKey = await uploadsApi.uploadToR2(pendingThumbFile, 'libraries', form.thumbnail_key || null);
        setPendingThumbFile(null);
      }
      if (pendingIconFile) {
        iconKey = await uploadsApi.uploadToR2(pendingIconFile, 'libraries', form.icon_key || null);
        setPendingIconFile(null);
      }
    } catch {
      toast.error('Erro', 'Não foi possível enviar as imagens.');
      setSaving(false);
      return;
    }

    const payload = {
      name:          form.name,
      description:   form.description,
      thumbnail_key: thumbnailKey,
      icon_key:      iconKey,
      system_id:     form.system_id || null,
      visibility:    form.visibility,
      tags:          form.tags,
    };
    try {
      if (isEdit) {
        await libraryApi.updateLibrary(libraryId, payload);
        toast.success('Salvo!', 'Biblioteca atualizada com sucesso.');
        navigate(`/library/${libraryId}`);
      } else {
        const res = await libraryApi.createLibrary(payload);
        toast.success('Criada!', 'Biblioteca criada com sucesso.');
        navigate(`/library/${res.data.id}`);
      }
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
    {cropSrc && (
      <div className="crop-modal-backdrop">
        <div className="crop-modal">
          <div className="crop-modal-header">
            <span className="crop-modal-title">Enquadrar Thumbnail</span>
            <span className="crop-modal-res">1200 × 375 px · proporção 16:5</span>
          </div>
          <div className="crop-modal-canvas-area">
            <Cropper
              image={cropSrc}
              crop={crop}
              zoom={zoom}
              aspect={16 / 5}
              onCropChange={setCrop}
              onZoomChange={setZoom}
              onCropComplete={(_, px) => setCroppedAreaPixels(px)}
            />
          </div>
          <div className="crop-modal-controls">
            <label className="crop-zoom-label">
              Zoom
              <input
                type="range"
                min={1} max={3} step={0.01}
                value={zoom}
                onChange={e => setZoom(Number(e.target.value))}
                className="crop-zoom-slider"
              />
            </label>
            <div className="crop-modal-actions">
              <button type="button" className="btn btn-ghost" onClick={() => { setCropSrc(null); setCrop({ x: 0, y: 0 }); setZoom(1); }}>
                Cancelar
              </button>
              <button type="button" className="btn btn-primary" onClick={applyCrop}>
                Aplicar
              </button>
            </div>
          </div>
        </div>
      </div>
    )}
    {iconCropSrc && (
      <div className="crop-modal-backdrop">
        <div className="crop-modal crop-modal--icon">
          <div className="crop-modal-header">
            <span className="crop-modal-title">Enquadrar Ícone</span>
            <span className="crop-modal-res">256 × 256 px · proporção 1:1</span>
          </div>
          <div className="crop-modal-canvas-area crop-modal-canvas-area--icon">
            <Cropper
              image={iconCropSrc}
              crop={iconCrop}
              zoom={iconZoom}
              aspect={1}
              cropShape="round"
              showGrid={false}
              onCropChange={setIconCrop}
              onZoomChange={setIconZoom}
              onCropComplete={(_, px) => setIconCroppedAreaPixels(px)}
            />
          </div>
          <div className="crop-modal-controls crop-modal-controls--icon">
            <label className="crop-zoom-label">
              Zoom
              <input type="range" min={1} max={3} step={0.01} value={iconZoom}
                onChange={e => setIconZoom(Number(e.target.value))} className="crop-zoom-slider" />
            </label>
            <div className="crop-modal-actions">
              <button type="button" className="btn btn-ghost"
                onClick={() => { setIconCropSrc(null); setIconCrop({ x: 0, y: 0 }); setIconZoom(1); }}>
                Cancelar
              </button>
              <button type="button" className="btn btn-primary" onClick={applyIconCrop}>Aplicar</button>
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
          {isEdit && (
            <>
              <span>›</span>
              <Link to={`/library/${libraryId}`}>{form.name || 'Biblioteca'}</Link>
            </>
          )}
          <span>›</span>
          <span>{isEdit ? 'Editar' : 'Nova Biblioteca'}</span>
        </div>

        <div className="lib-form-header">
          <h1 className="chars-title">{isEdit ? 'Editar Biblioteca' : 'Nova Biblioteca'}</h1>
        </div>

        <form onSubmit={handleSubmit} className="lib-form">
          <div className="lib-form-body">
            <div className="lib-form-section">

              {/* Banner + Ícone sobrepostos — reflete o visual do card final */}
              <div className="lib-thumb-upload-wrap">
                <input type="file" accept="image/*" ref={fileInputRef} style={{ display: 'none' }} onChange={handleImageFile} />
                <div className="lib-thumb-upload" onClick={() => fileInputRef.current.click()}>
                  {form.thumbnail_url ? (
                    <>
                      <img src={form.thumbnail_url} alt="Preview" className="lib-thumb-preview-img" />
                      <div className="lib-thumb-overlay">
                        <span className="lib-thumb-overlay-text">Clique para alterar banner</span>
                      </div>
                      <button
                        type="button"
                        className="lib-thumb-remove"
                        onClick={e => { e.stopPropagation(); set('thumbnail_url', ''); }}
                      >×</button>
                    </>
                  ) : (
                    <div className="lib-thumb-empty">
                      <span className="lib-thumb-empty-icon">🖼️</span>
                      <span className="lib-thumb-empty-label">Clique para adicionar banner</span>
                      <span className="lib-thumb-empty-sub">JPG, PNG ou WebP · máx. 10 MB · 1200 × 375 px</span>
                    </div>
                  )}
                </div>

                {/* Ícone circular — posicionado igual ao lib-card-icon */}
                <input type="file" accept="image/*" ref={iconFileInputRef} style={{ display: 'none' }} onChange={handleIconFile} />
                <div
                  className="lib-icon-upload lib-icon-upload--overlay"
                  onClick={e => { e.stopPropagation(); iconFileInputRef.current.click(); }}
                  title="Ícone da biblioteca · 256 × 256 px"
                >
                  {form.icon_url ? (
                    <>
                      <img src={form.icon_url} alt="Ícone" className="lib-icon-preview-img" />
                      <div className="lib-thumb-overlay">
                        <span className="lib-icon-overlay-text">Alterar</span>
                      </div>
                      <button
                        type="button"
                        className="lib-thumb-remove lib-thumb-remove--sm"
                        onClick={e => { e.stopPropagation(); set('icon_url', ''); }}
                      >×</button>
                    </>
                  ) : (
                    <div className="lib-thumb-empty lib-thumb-empty--icon">
                      <span className="lib-thumb-empty-icon--sm">✦</span>
                      <span className="lib-icon-empty-label">Ícone</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="lib-form-grid-2">

                <div className="form-group lib-form-span-2">
                  <label className="form-label">Nome *</label>
                  <input
                    className="form-input"
                    value={form.name}
                    onChange={e => set('name', e.target.value)}
                    placeholder="Nome da biblioteca"
                    required
                  />
                </div>

                <div className="form-group lib-form-span-2">
                  <label className="form-label">Descrição</label>
                  <textarea
                    className="form-input"
                    rows={4}
                    value={form.description}
                    onChange={e => set('description', e.target.value)}
                    placeholder="Descreva o conteúdo e propósito desta biblioteca..."
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Sistema RPG</label>
                  <select
                    className="form-input form-select"
                    value={form.system_id}
                    onChange={e => set('system_id', e.target.value)}
                  >
                    <option value="">Genérico</option>
                    {systems.map(s => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Visibilidade</label>
                  <select
                    className="form-input form-select"
                    value={form.visibility}
                    onChange={e => set('visibility', e.target.value)}
                  >
                    <option value="public">Público</option>
                    <option value="private">Privado</option>
                    <option value="unlisted">Não listado</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Tags</label>
                  <TagInput
                    value={form.tags}
                    onChange={v => set('tags', v)}
                    placeholder="fantasia, dnd5e... (Enter para adicionar)"
                  />
                </div>

              </div>
            </div>
          </div>

          <div className="lib-form-footer">
            <Link to={isEdit ? `/library/${libraryId}` : '/library'} className="btn btn-ghost">
              Cancelar
            </Link>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Salvando...' : isEdit ? 'Salvar Alterações' : 'Criar Biblioteca'}
            </button>
          </div>
        </form>
      </div>
    </div>
    </>
  );
}
