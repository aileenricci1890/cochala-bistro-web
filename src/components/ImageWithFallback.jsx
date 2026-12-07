import { useState } from 'react'
import Icon from './Icon'

function getOptimizedSource(src) {
  const prefix = 'https://commons.wikimedia.org/wiki/Special:FilePath/'
  if (typeof src !== 'string' || !src.startsWith(prefix)) return src

  const url = new URL(src)
  url.searchParams.set('width', 400)
  return url.href
}

export default function ImageWithFallback({
  src,
  alt,
  className = '',
  loading = 'lazy',
  fetchPriority = 'auto',
}) {
  const [failed, setFailed] = useState(false)

  return (
    <div className={`image-frame ${className}`}>
      {failed ? (
        <div className="image-fallback" role="img" aria-label={alt}>
          <Icon>restaurant</Icon>
          <span>{alt}</span>
        </div>
      ) : (
        <img
          src={getOptimizedSource(src)}
          alt={alt}
          loading={loading}
          fetchPriority={fetchPriority}
          decoding="async"
          onError={() => setFailed(true)}
        />
      )}
    </div>
  )
}
