import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { uploadsApi } from '../api/uploads';
import { useToast } from '../contexts/ToastContext';

const PRESET_COLORS = [
  '#3B82F6', '#EF4444', '#10B981', '#F59E0B',
  '#8B5CF6', '#EC4899', '#06B6D4', '#F97316', '#e5c97a',
];

const MODAL_SIZE  = 260;
const OUTPUT_SIZE = 140;
const SCALE_RATIO = OUTPUT_SIZE / MODAL_SIZE;

/**
 * TokenEditor
 * Props:
 *   value       – { image_url, thumbnail_url, border_color, crop }
 *   onChange    – (tokenObj) => void
 *   externalSrc – string URL; quando muda para não-vazio abre o modal de crop
 */
export function TokenEditor({ value = {}, onChange, externalSrc, artUrl, artKey }) {
  const toast          = useToast();
  const fileRef        = useRef(null);
  const circleRef      = useRef(null);
  const popoverWrapRef = useRef(null);

  // ── Popover ────────────────────────────────────────────────────────────────
  const [popoverOpen, setPopoverOpen] = useState(false);

  // Fecha ao clicar fora
  useEffect(() => {
    if (!popoverOpen) return;
    const onDown = (e) => {
      if (popoverWrapRef.current && !popoverWrapRef.current.contains(e.target)) {
        setPopoverOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [popoverOpen]);

  // ── Modal de crop ──────────────────────────────────────────────────────────
  const [modalOpen, setModalOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [applying,  setApplying]  = useState(false);

  // ── Estado do crop ─────────────────────────────────────────────────────────
  const [previewUrl, setPreviewUrl] = useState('');
  const [imageUrl,   setImageUrl]   = useState('');
  const [imageKey,   setImageKey]   = useState('');
  const [naturalW,   setNaturalW]   = useState(1);
  const [naturalH,   setNaturalH]   = useState(1);
  const [offsetX,    setOffsetX]    = useState(0);
  const [offsetY,    setOffsetY]    = useState(0);
  const [imgScale,   setImgScale]   = useState(1);
  const [borderColor, setBorderColor] = useState(value.border_color || PRESET_COLORS[0]);

  useEffect(() => {
    if (value.border_color) setBorderColor(value.border_color);
  }, [value.border_color]);

  // Imagem externa (ex: arte do monstro usada como base do token)
  useEffect(() => {
    if (!externalSrc) return;
    setPreviewUrl(externalSrc);
    setImageUrl(externalSrc);
    setImageKey(artKey || '');
    setOffsetX(0);
    setOffsetY(0);
    setImgScale(1);
    setPopoverOpen(false);
    setModalOpen(true);
  }, [externalSrc]);

  // Trava scroll enquanto modal aberto
  useEffect(() => {
    document.body.style.overflow = modalOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [modalOpen]);

  // Calcula escala inicial quando imagem carrega
  useEffect(() => {
    if (!previewUrl) return;
    const img = new Image();
    img.onload = () => {
      setNaturalW(img.naturalWidth);
      setNaturalH(img.naturalHeight);
      setImgScale(MODAL_SIZE / Math.min(img.naturalWidth, img.naturalHeight));
      setOffsetX(0);
      setOffsetY(0);
    };
    img.src = previewUrl;
  }, [previewUrl]);

  // Zoom com roda do mouse dentro do círculo de crop
  useEffect(() => {
    const el = circleRef.current;
    if (!el || !modalOpen) return;
    const onWheel = (e) => {
      e.preventDefault();
      setImgScale(s => Math.max(0.2, Math.min(15, s * (e.deltaY < 0 ? 1.1 : 0.9))));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [modalOpen, previewUrl]);

  // ── Drag dentro do modal ───────────────────────────────────────────────────
  const handleMouseDown = (e) => {
    e.preventDefault();
    const startX = e.clientX, startY = e.clientY;
    const startOX = offsetX,  startOY = offsetY;
    const onMove = (ev) => {
      setOffsetX(startOX + ev.clientX - startX);
      setOffsetY(startOY + ev.clientY - startY);
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  // ── Usa a arte conceitual como base do token ──────────────────────────────
  const handleUseArt = () => {
    if (!artUrl) return;
    setPreviewUrl(artUrl);
    setImageUrl(artUrl);
    setOffsetX(0);
    setOffsetY(0);
    setImgScale(1);
    setPopoverOpen(false);
    setModalOpen(true);
  };

  // ── Upload de ficheiro → abre modal de crop ───────────────────────────────
  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPopoverOpen(false);
    setUploading(true);
    try {
      const objUrl = URL.createObjectURL(file);
      const key    = await uploadsApi.uploadToR2(file, 'tokens');
      setPreviewUrl(objUrl);
      setImageUrl(objUrl);
      setImageKey(key);
      setModalOpen(true);
    } catch {
      toast.error('Erro', 'Não foi possível enviar a imagem.');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleCancel = () => {
    setModalOpen(false);
    setPreviewUrl('');
    setImageUrl('');
  };

  // ── Aplica crop → gera thumbnail → persiste ───────────────────────────────
  const applyToken = async () => {
    setApplying(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = OUTPUT_SIZE;
      const ctx = canvas.getContext('2d');
      ctx.beginPath();
      ctx.arc(OUTPUT_SIZE / 2, OUTPUT_SIZE / 2, OUTPUT_SIZE / 2, 0, Math.PI * 2);
      ctx.clip();

      const img = new Image();
      img.src = previewUrl;
      await new Promise((res, rej) => { img.onload = res; img.onerror = rej; });

      const s  = imgScale * SCALE_RATIO;
      const w  = naturalW * s, h = naturalH * s;
      const ox = offsetX * SCALE_RATIO, oy = offsetY * SCALE_RATIO;
      ctx.drawImage(img, OUTPUT_SIZE / 2 + ox - w / 2, OUTPUT_SIZE / 2 + oy - h / 2, w, h);

      const blob         = await new Promise(r => canvas.toBlob(r, 'image/png'));
      const thumbFile    = new File([blob], 'token.png', { type: 'image/png' });
      const thumbnailKey = await uploadsApi.uploadToR2(thumbFile, 'tokens');

      onChange({
        image_key:     imageKey,
        image_url:     imageUrl,
        thumbnail_key: thumbnailKey,
        thumbnail_url: URL.createObjectURL(blob),
        border_color:  borderColor,
        crop:          { offsetX, offsetY, scale: imgScale },
      });
      setModalOpen(false);
      setPreviewUrl('');
    } catch {
      toast.error('Erro', 'Não foi possível gerar o token.');
    } finally {
      setApplying(false);
    }
  };

  // ── Cor da borda (no popover, fora do modal) ───────────────────────────────
  const handleColorClick = (c) => {
    setBorderColor(c);
    if (value.thumbnail_url && !modalOpen) {
      onChange({ ...value, border_color: c });
    }
  };

  // ── Posicionamento da imagem no modal ──────────────────────────────────────
  const dispW   = naturalW * imgScale;
  const dispH   = naturalH * imgScale;
  const imgLeft = MODAL_SIZE / 2 + offsetX - dispW / 2;
  const imgTop  = MODAL_SIZE / 2 + offsetY - dispH / 2;

  const hasThumbnail = Boolean(value.thumbnail_url || value.thumbnail_key);

  return (
    <>
      {/* ── Widget inline: só o círculo ── */}
      <div className="token-editor" ref={popoverWrapRef}>
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          style={{ display: 'none' }}
          onChange={handleFileChange}
        />

        {/* Círculo — clique abre o popover */}
        <div
          className={`token-editor-thumb${popoverOpen ? ' token-editor-thumb--active token-editor-thumb--open' : ''}`}
          style={{ borderColor }}
          onClick={() => setPopoverOpen(p => !p)}
          title="Configurar token"
        >
          {hasThumbnail ? (
            <img src={value.thumbnail_url} alt="Token" draggable={false} />
          ) : (
            <span className="token-editor-placeholder">
              {uploading ? '…' : '+'}
            </span>
          )}
          <div className="token-editor-thumb-overlay">
            {uploading ? '…' : '⚙'}
          </div>
        </div>

        {/* Popover: upload + cores */}
        {popoverOpen && (
          <div className="token-popover">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              style={{ width: '100%' }}
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
            >
              {uploading ? 'Enviando…' : hasThumbnail ? '↻ Alterar imagem' : '+ Enviar imagem'}
            </button>

            {artUrl && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ width: '100%', marginTop: '0.35rem' }}
                onClick={handleUseArt}
              >
                ⟳ Usar arte como base
              </button>
            )}

            {hasThumbnail && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ width: '100%', marginTop: '0.35rem' }}
                onClick={() => { setPopoverOpen(false); onChange({ ...value, thumbnail_url: '' }); }}
              >
                ✕ Remover token
              </button>
            )}

            <div className="token-popover-divider" />

            <p className="token-popover-label">Cor da borda</p>
            <div className="token-editor-colors">
              {PRESET_COLORS.map(c => (
                <button
                  key={c}
                  type="button"
                  className={`token-color-swatch${borderColor === c ? ' token-color-swatch--active' : ''}`}
                  style={{ background: c }}
                  onClick={() => handleColorClick(c)}
                  title={c}
                />
              ))}
            </div>

            <div className="token-popover-footer">
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setPopoverOpen(false)}
              >
                Fechar
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── Modal de crop — renderizado via portal para escapar de stacking contexts ── */}
      {modalOpen && createPortal(
        <div className="token-modal-backdrop" onClick={handleCancel}>
          <div className="token-modal-card" onClick={e => e.stopPropagation()}>
            <h3 className="token-modal-title">Configurar Token</h3>
            <p className="token-modal-hint">Arraste para reposicionar · Scroll para zoom</p>

            <div
              ref={circleRef}
              className="token-modal-circle"
              style={{ borderColor }}
              onMouseDown={handleMouseDown}
            >
              {previewUrl && (
                <img
                  src={previewUrl}
                  alt=""
                  style={{
                    position: 'absolute',
                    width: dispW, height: dispH,
                    left: imgLeft, top: imgTop,
                    pointerEvents: 'none',
                    userSelect: 'none',
                  }}
                  draggable={false}
                />
              )}
            </div>

            <div className="token-editor-colors" style={{ justifyContent: 'center' }}>
              {PRESET_COLORS.map(c => (
                <button
                  key={c}
                  type="button"
                  className={`token-color-swatch${borderColor === c ? ' token-color-swatch--active' : ''}`}
                  style={{ background: c, width: 28, height: 28 }}
                  onClick={() => setBorderColor(c)}
                  title={c}
                />
              ))}
            </div>

            <div className="token-modal-actions">
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={handleCancel}
                disabled={applying}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={applyToken}
                disabled={applying}
              >
                {applying ? 'Aplicando…' : '✓ Aplicar Token'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
