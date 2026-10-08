import { useState, type CSSProperties, type ReactNode } from 'react'

type Props = {
  src?: string | null
  alt?: string
  className?: string
  wrapperClass?: string
  style?: CSSProperties
  fallback?: ReactNode
}

/** Skeleton enquanto carrega, fade-in ao carregar, `fallback` sem imagem ou em erro. */
export function ImageLoader(props: Props) {
  if (!props.src) return <div className={props.wrapperClass} style={props.style}>{props.fallback ?? null}</div>
  // `key` reinicia o estado quando a imagem muda (doc 05 §1.3).
  return <LoadingImage key={props.src} {...props} src={props.src} />
}

function LoadingImage({ src, alt = '', className = '', wrapperClass = '', style, fallback }: Props & { src: string }) {
  const [status, setStatus] = useState<'loading' | 'loaded' | 'error'>('loading')
  return (
    <div className={`img-loader-wrap ${wrapperClass}`} style={style}>
      {status === 'loading' && <div className="img-loader-skeleton skeleton-banner" />}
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
  )
}
