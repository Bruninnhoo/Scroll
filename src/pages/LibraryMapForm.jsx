import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { Navbar } from '../components/Navbar';
import { useToast } from '../contexts/ToastContext';
import { libraryApi } from '../api/library';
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
  return { name: '', description: '', tags: [] };
}

const GRID_TYPES = [
  { value: 'none',   label: 'Sem grade' },
  { value: 'square', label: 'Quadrada' },
  { value: 'hex',    label: 'Hexagonal' },
];

const PRESETS = [50, 70, 100];

export function LibraryMapForm() {
  const { libraryId, id } = useParams();
  const navigate          = useNavigate();
  const toast             = useToast();
  const isEdit            = !!id;

  const [form, setForm]               = useState(initialState());
  const [libraryName, setLibraryName] = useState('');
  const [loading, setLoading]         = useState(isEdit);
  const [saving, setSaving]           = useState(false);

  const fileInputRef                        = useRef(null);
  const [imageFile, setImageFile]           = useState(null);
  const [imagePreview, setImagePreview]     = useState(null);
  const [existingImageUrl, setExistingImageUrl] = useState('');
  const [existingImageKey, setExistingImageKey] = useState('');

  const [gridConfig, setGridConfig] = useState({ type: 'square', cell_size: 70 });

  const imgRef    = useRef(null);
  const canvasRef = useRef(null);

  // Zoom modal
  const [zoomOpen, setZoomOpen]         = useState(false);
  const [modalZoom, setModalZoom]       = useState(1);
  const [modalPan, setModalPan]         = useState({ x: 0, y: 0 });
  const [modalDragging, setModalDragging] = useState(false);
  const modalAreaRef  = useRef(null);
  const modalImgRef   = useRef(null);
  const modalCanvasRef = useRef(null);
  const modalDragRef  = useRef(null); // { startX, startY, panX, panY }

  useEffect(() => {
    libraryApi.getLibrary(libraryId)
      .then(res => setLibraryName(res.data?.name || ''))
      .catch(() => {});

    if (isEdit) {
      libraryApi.getMap(libraryId, id)
        .then(res => {
          const d = res.data;
          setExistingImageUrl(d.image_url || '');
          setExistingImageKey(d.image_key || '');
          setForm({
            name:        d.name        || '',
            description: d.description || '',
            tags:        d.tags        || [],
          });
          if (d.grid && d.grid.type) {
            setGridConfig({
              type:      d.grid.type,
              cell_size: d.grid.cell_size ? Number(d.grid.cell_size) : 70,
            });
          }
        })
        .catch(() => {
          toast.error('Erro', 'Mapa não encontrado.');
          navigate(`/library/${libraryId}`);
        })
        .finally(() => setLoading(false));
    }
  }, [libraryId, id]);

  // Redesenha o canvas sempre que gridConfig ou a imagem mudar
  useEffect(() => {
    if (!canvasRef.current || !imgRef.current) return;

    const canvas = canvasRef.current;
    const ctx    = canvas.getContext('2d');
    const img    = imgRef.current;

    // Canvas cobre o container inteiro — pega as dimensões do container pai
    const containerRect = canvas.parentElement.getBoundingClientRect();
    canvas.width  = containerRect.width;
    canvas.height = containerRect.height;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (gridConfig.type === 'none') return;

    // Posição do elemento <img> relativa ao container
    const imgRect = img.getBoundingClientRect();
    const elX = imgRect.left - containerRect.left;
    const elY = imgRect.top  - containerRect.top;
    const elW = imgRect.width;
    const elH = imgRect.height;

    // Calcular área real da imagem dentro do elemento (object-fit: contain)
    const natW = img.naturalWidth;
    const natH = img.naturalHeight;
    if (!natW || !natH) return;

    const imgAspect = natW / natH;
    const elAspect  = elW  / elH;

    let imgX, imgY, imgW, imgH;
    if (imgAspect > elAspect) {
      // imagem mais larga → cabe pela largura, barras em cima/baixo
      imgW = elW;
      imgH = elW / imgAspect;
      imgX = elX;
      imgY = elY + (elH - imgH) / 2;
    } else {
      // imagem mais alta → cabe pela altura, barras nas laterais
      imgH = elH;
      imgW = elH * imgAspect;
      imgX = elX + (elW - imgW) / 2;
      imgY = elY;
    }

    // Escala do cell_size proporcional ao zoom do preview
    // (no board a imagem está em tamanho natural; aqui está reduzida)
    const previewScale  = imgW / natW;
    const scaledCell    = gridConfig.cell_size * previewScale;

    // Recorta o desenho para a área exata da imagem
    ctx.save();
    ctx.beginPath();
    ctx.rect(imgX, imgY, imgW, imgH);
    ctx.clip();

    ctx.strokeStyle = 'rgba(255, 215, 0, 0.5)';
    ctx.lineWidth   = 1;

    if (gridConfig.type === 'square') {
      for (let x = imgX; x <= imgX + imgW + scaledCell; x += scaledCell) {
        ctx.beginPath(); ctx.moveTo(x, imgY); ctx.lineTo(x, imgY + imgH); ctx.stroke();
      }
      for (let y = imgY; y <= imgY + imgH + scaledCell; y += scaledCell) {
        ctx.beginPath(); ctx.moveTo(imgX, y); ctx.lineTo(imgX + imgW, y); ctx.stroke();
      }
    } else if (gridConfig.type === 'hex') {
      const r = scaledCell / 2;
      const w = r * 2;
      const h = Math.sqrt(3) * r;
      for (let row = -1; imgY + row * h < imgY + imgH + h; row++) {
        for (let col = -1; imgX + col * (w * 0.75) < imgX + imgW + w; col++) {
          const cx = imgX + col * w * 0.75 + r;
          const cy = imgY + row * h + (col % 2 === 0 ? 0 : h / 2) + h / 2;
          ctx.beginPath();
          for (let i = 0; i < 6; i++) {
            const angle = (Math.PI / 180) * (60 * i);
            const px = cx + r * Math.cos(angle);
            const py = cy + r * Math.sin(angle);
            i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.stroke();
        }
      }
    }

    ctx.restore();
  }, [gridConfig, imagePreview, existingImageUrl]);

  // Fit-to-screen ao abrir o modal
  const fitToScreen = () => {
    const area = modalAreaRef.current;
    const img  = modalImgRef.current;
    if (!area || !img) return;
    const aW = area.clientWidth  - 64;
    const aH = area.clientHeight - 64;
    const iW = img.naturalWidth;
    const iH = img.naturalHeight;
    if (!iW || !iH) return;
    const z = Math.min(aW / iW, aH / iH, 1);
    setModalZoom(z);
    setModalPan({ x: (area.clientWidth - iW * z) / 2, y: (area.clientHeight - iH * z) / 2 });
  };

  const openZoomModal = () => {
    setModalPan({ x: 0, y: 0 });
    setModalZoom(1);
    setZoomOpen(true);
  };

  // Fit-to-screen assim que o modal abre
  useEffect(() => {
    if (!zoomOpen || !modalAreaRef.current || !modalImgRef.current) return;
    const img = modalImgRef.current;
    const fit = () => {
      const area = modalAreaRef.current;
      if (!area) return;
      const aW = area.clientWidth  - 64;
      const aH = area.clientHeight - 64;
      const iW = img.naturalWidth;
      const iH = img.naturalHeight;
      if (!iW || !iH) return;
      const z = Math.min(aW / iW, aH / iH, 1);
      setModalZoom(z);
      setModalPan({ x: (area.clientWidth  - iW * z) / 2, y: (area.clientHeight - iH * z) / 2 });
    };
    if (img.complete && img.naturalWidth) fit();
    else img.onload = fit;
  }, [zoomOpen]);

  // Canvas hex no modal
  useEffect(() => {
    if (!zoomOpen || !modalCanvasRef.current || !modalImgRef.current) return;
    if (gridConfig.type !== 'hex') return;
    const img = modalImgRef.current;
    if (!img.naturalWidth) return;
    const canvas = modalCanvasRef.current;
    canvas.width  = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = 'rgba(255, 215, 0, 0.6)';
    ctx.lineWidth = 2;
    const r = gridConfig.cell_size / 2;
    const w = r * 2;
    const h = Math.sqrt(3) * r;
    for (let row = -1; row * h < canvas.height + h; row++) {
      for (let col = -1; col * (w * 0.75) < canvas.width + w; col++) {
        const cx = col * w * 0.75 + r;
        const cy = row * h + (col % 2 === 0 ? 0 : h / 2) + h / 2;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const angle = (Math.PI / 180) * (60 * i);
          ctx.lineTo(cx + r * Math.cos(angle), cy + r * Math.sin(angle));
        }
        ctx.closePath();
        ctx.stroke();
      }
    }
  }, [zoomOpen, gridConfig]);

  // Zoom com scroll do mouse no modal
  const handleModalWheel = (e) => {
    e.preventDefault();
    const area = modalAreaRef.current;
    if (!area) return;
    const rect = area.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    const delta = e.deltaY < 0 ? 1.15 : 1 / 1.15;
    setModalZoom(prev => {
      const next = Math.min(Math.max(prev * delta, 0.05), 8);
      const mapX = (mouseX - modalPan.x) / prev;
      const mapY = (mouseY - modalPan.y) / prev;
      setModalPan({ x: mouseX - mapX * next, y: mouseY - mapY * next });
      return next;
    });
  };

  useEffect(() => {
    const area = modalAreaRef.current;
    if (!area || !zoomOpen) return;
    area.addEventListener('wheel', handleModalWheel, { passive: false });
    return () => area.removeEventListener('wheel', handleModalWheel);
  }, [zoomOpen, modalPan, modalZoom]);

  // Pan com drag do mouse no modal
  const handleModalMouseDown = (e) => {
    if (e.button !== 0) return;
    modalDragRef.current = { startX: e.clientX, startY: e.clientY, panX: modalPan.x, panY: modalPan.y };
    setModalDragging(true);
  };
  const handleModalMouseMove = (e) => {
    if (!modalDragRef.current) return;
    const d = modalDragRef.current;
    setModalPan({ x: d.panX + (e.clientX - d.startX), y: d.panY + (e.clientY - d.startY) });
  };
  const handleModalMouseUp = () => {
    modalDragRef.current = null;
    setModalDragging(false);
  };

  const set = (field, value) => setForm(f => ({ ...f, [field]: value }));

  const handleImageFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 50 * 1024 * 1024) {
      toast.error('Arquivo muito grande', 'O arquivo deve ter no máximo 50 MB.');
      return;
    }
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
    openZoomModal();
  };

  const removeImage = (e) => {
    e.stopPropagation();
    setImageFile(null);
    setImagePreview(null);
    setExistingImageUrl('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleDrop = (e) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    if (file.size > 50 * 1024 * 1024) {
      toast.error('Arquivo muito grande', 'O arquivo deve ter no máximo 50 MB.');
      return;
    }
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
    openZoomModal();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) { toast.error('Atenção', 'Nome é obrigatório.'); return; }
    if (!isEdit && !imageFile) { toast.error('Atenção', 'A imagem do mapa é obrigatória.'); return; }

    setSaving(true);

    try {
      // Faz upload direto ao R2 se houver um novo arquivo de imagem
      let imageKey = existingImageKey;
      if (imageFile) {
        imageKey = await uploadsApi.uploadToR2(imageFile, 'maps', existingImageKey || null);
      }

      const payload = {
        name:        form.name,
        description: form.description || '',
        tags:        form.tags,
        image_key:   imageKey,
        grid:        gridConfig.type === 'none'
          ? { type: 'none' }
          : { type: gridConfig.type, cell_size: gridConfig.cell_size },
      };

      if (isEdit) {
        await libraryApi.updateMap(libraryId, id, payload);
        toast.success('Salvo!', 'Mapa atualizado com sucesso.');
      } else {
        await libraryApi.createMap(libraryId, payload);
        toast.success('Criado!', 'Mapa adicionado à biblioteca.');
      }
      navigate(`/library/${libraryId}`);
    } catch (err) {
      toast.error('Erro', err.response?.data?.errors?.[0] || err.response?.data?.error || 'Não foi possível salvar.');
    } finally {
      setSaving(false);
    }
  };

  const previewSrc = imagePreview || existingImageUrl;

  if (loading) return (
    <div className="lib-page"><Navbar />
      <div className="container"><div className="chars-loading" style={{ marginTop: '6rem' }}>Carregando...</div></div>
    </div>
  );

  return (
    <div className="lib-page">
      <Navbar />
      <div className="container">
        <div className="lib-breadcrumb">
          <Link to="/library">Biblioteca</Link>
          <span>›</span>
          <Link to={`/library/${libraryId}`}>{libraryName || 'Biblioteca'}</Link>
          <span>›</span>
          <span>Mapas</span>
          <span>›</span>
          <span>{isEdit ? 'Editar' : 'Novo Mapa'}</span>
        </div>

        <div className="lib-form-header">
          <h1 className="chars-title">{isEdit ? 'Editar Mapa' : 'Novo Mapa'}</h1>
        </div>

        <form onSubmit={handleSubmit} className="lib-form">
          <div className="lib-form-body">
            <div className="lib-form-section">

              {/* Upload de imagem do mapa */}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                style={{ display: 'none' }}
                onChange={handleImageFile}
              />
              <div
                className={`lib-map-upload${previewSrc ? ' lib-map-upload--filled' : ''}`}
                onClick={() => previewSrc ? openZoomModal() : fileInputRef.current.click()}
                onDragOver={e => e.preventDefault()}
                onDrop={handleDrop}
              >
                {previewSrc ? (
                  <>
                    <img
                      ref={imgRef}
                      src={previewSrc}
                      alt="Preview do mapa"
                      className="lib-map-upload-img"
                      onLoad={() => setGridConfig(g => ({ ...g }))}
                    />
                    <div className="lib-map-upload-canvas-wrap">
                      <canvas ref={canvasRef} className="lib-map-upload-canvas" />
                    </div>
                    <div className="lib-map-upload-overlay">
                      <span className="lib-map-upload-overlay-text">Configurar Grade</span>
                    </div>
                    <button
                      type="button"
                      className="lib-map-change-btn"
                      onClick={e => { e.stopPropagation(); fileInputRef.current.click(); }}
                      title="Trocar imagem"
                    >
                      ↺
                    </button>
                    <button type="button" className="lib-thumb-remove" onClick={removeImage}>×</button>
                    {imageFile && (
                      <div className="lib-map-upload-file-info">
                        {imageFile.name} · {(imageFile.size / 1024 / 1024).toFixed(1)} MB
                      </div>
                    )}
                  </>
                ) : (
                  <div className="lib-map-upload-empty">
                    <svg className="lib-map-upload-icon" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <rect x="4" y="8" width="40" height="32" rx="3" stroke="currentColor" strokeWidth="2"/>
                      <path d="M4 32l10-10 8 8 8-10 14 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                      <circle cx="34" cy="18" r="3" stroke="currentColor" strokeWidth="2"/>
                    </svg>
                    <span className="lib-map-upload-empty-label">Clique ou arraste para adicionar o mapa</span>
                    <span className="lib-map-upload-empty-sub">PNG, JPG ou WebP · máx. 50 MB</span>
                  </div>
                )}
              </div>

              <div className="lib-form-grid-2">
                <div className="form-group lib-form-span-2">
                  <label className="form-label">Nome *</label>
                  <input
                    className="form-input"
                    value={form.name}
                    onChange={e => set('name', e.target.value)}
                    placeholder="Nome do mapa"
                    required
                  />
                </div>

                <div className="form-group lib-form-span-2">
                  <label className="form-label">Descrição</label>
                  <textarea
                    className="form-input"
                    rows={3}
                    value={form.description}
                    onChange={e => set('description', e.target.value)}
                    placeholder="Descreva o local representado no mapa..."
                  />
                </div>

                <div className="form-group lib-form-span-2">
                  <label className="form-label">Tags</label>
                  <TagInput
                    value={form.tags}
                    onChange={v => set('tags', v)}
                    placeholder="floresta, dungeon, cidade... (Enter para adicionar)"
                  />
                </div>
              </div>

            </div>
          </div>

          <div className="lib-form-footer">
            <Link to={`/library/${libraryId}`} className="btn btn-ghost">Cancelar</Link>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Salvando...' : isEdit ? 'Salvar Alterações' : 'Criar Mapa'}
            </button>
          </div>
        </form>
      </div>

      {zoomOpen && (
        <div className="lib-map-zoom-modal" onMouseMove={handleModalMouseMove} onMouseUp={handleModalMouseUp}>
          <div className="lib-map-zoom-backdrop" onClick={() => setZoomOpen(false)} />
          <div className="lib-map-zoom-panel">
            <div className="lib-map-zoom-header">
              <span className="lib-map-zoom-title">Pré-visualização do Mapa</span>
              <div className="lib-map-zoom-controls">
                <button type="button" className="lib-map-zoom-ctrl-btn" onClick={() => setModalZoom(z => Math.max(z / 1.25, 0.05))}>−</button>
                <span className="lib-map-zoom-pct">{Math.round(modalZoom * 100)}%</span>
                <button type="button" className="lib-map-zoom-ctrl-btn" onClick={() => setModalZoom(z => Math.min(z * 1.25, 8))}>+</button>
                <button type="button" className="lib-map-zoom-ctrl-btn lib-map-zoom-ctrl-fit" onClick={fitToScreen}>Ajustar</button>
              </div>
              <button type="button" className="btn btn-primary btn-sm lib-map-zoom-confirm" onClick={() => setZoomOpen(false)}>Definir</button>
              <button type="button" className="lib-map-zoom-close" onClick={() => setZoomOpen(false)}>×</button>
            </div>
            <div
              ref={modalAreaRef}
              className="lib-map-zoom-area"
              onMouseDown={handleModalMouseDown}
              style={{ cursor: modalDragging ? 'grabbing' : 'grab' }}
            >
              <div
                className="lib-map-zoom-content"
                style={{ transform: `translate(${modalPan.x}px, ${modalPan.y}px) scale(${modalZoom})`, transformOrigin: '0 0' }}
              >
                <img
                  ref={modalImgRef}
                  src={previewSrc}
                  alt="Mapa"
                  className="lib-map-zoom-img"
                  draggable={false}
                  onLoad={() => {
                    setGridConfig(g => ({ ...g }));
                  }}
                />
                {gridConfig.type === 'square' && (
                  <div
                    className="lib-map-zoom-grid-square"
                    style={{ backgroundSize: `${gridConfig.cell_size}px ${gridConfig.cell_size}px` }}
                  />
                )}
                {gridConfig.type === 'hex' && (
                  <canvas ref={modalCanvasRef} className="lib-map-zoom-grid-hex" />
                )}
              </div>
            </div>

            {/* Barra de configuração de grade */}
            <div className="lib-map-zoom-grid-bar">
              <div className="lib-map-zoom-grid-bar-types">
                {GRID_TYPES.map(({ value, label }) => (
                  <button
                    key={value}
                    type="button"
                    className={`lib-map-grid-type-btn${gridConfig.type === value ? ' lib-map-grid-type-btn--active' : ''}`}
                    onClick={() => setGridConfig(g => ({ ...g, type: value }))}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {gridConfig.type !== 'none' && (
                <div className="lib-map-zoom-grid-bar-size">
                  <input
                    type="range"
                    className="lib-map-grid-size-slider"
                    min={32}
                    max={140}
                    step={2}
                    value={gridConfig.cell_size}
                    onChange={e => setGridConfig(g => ({ ...g, cell_size: Number(e.target.value) }))}
                  />
                  <span className="lib-map-grid-size-value">{gridConfig.cell_size}px</span>
                  <div className="lib-map-grid-presets">
                    {PRESETS.map(px => (
                      <button
                        key={px}
                        type="button"
                        className={`lib-map-grid-preset-btn${gridConfig.cell_size === px ? ' lib-map-grid-preset-btn--active' : ''}`}
                        onClick={() => setGridConfig(g => ({ ...g, cell_size: px }))}
                      >
                        {px}px
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
