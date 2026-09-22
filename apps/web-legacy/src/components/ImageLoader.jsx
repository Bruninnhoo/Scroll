import { useState } from 'react';

/**
 * Exibe um skeleton animado enquanto a imagem carrega.
 * Ao carregar, faz fade-in na imagem. Em erro, mostra fallback.
 *
 * Props:
 *   src          – URL da imagem (presigned ou qualquer URL)
 *   alt          – texto alternativo
 *   className    – classe aplicada ao <img>
 *   wrapperClass – classe aplicada no container
 *   style        – estilos extras no container
 *   fallback     – JSX exibido quando src é null/vazio ou em erro
 */
export function ImageLoader({ src, alt = '', className = '', wrapperClass = '', style, fallback }) {
  const [status, setStatus] = useState('loading'); // 'loading' | 'loaded' | 'error'

  if (!src) {
    return <div className={wrapperClass} style={style}>{fallback ?? null}</div>;
  }

  return (
    <div className={`img-loader-wrap ${wrapperClass}`} style={style}>
      {status === 'loading' && (
        <div className="img-loader-skeleton skeleton-banner" />
      )}
      {status !== 'error' ? (
        <img
          src={src}
          alt={alt}
          className={`img-loader-img ${className}`}
          style={{ opacity: status === 'loaded' ? 1 : 0 }}
          onLoad={() => setStatus('loaded')}
          onError={() => setStatus('error')}
        />
      ) : (
        <div className="img-loader-fallback">{fallback ?? null}</div>
      )}
    </div>
  );
}
