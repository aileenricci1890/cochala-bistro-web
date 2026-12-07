import { useState } from 'react'
import Icon from './Icon'

const wikimediaThumbnailWidths = [
  { requested: 320, actual: 330 },
  { requested: 400, actual: 500 },
  { requested: 640, actual: 960 },
  { requested: 1200, actual: 1280 },
]

function getWikimediaThumbnails(src) {
  const prefix = 'https://commons.wikimedia.org/wiki/Special:FilePath/'
  if (typeof src !== 'string' || !src.startsWith(prefix)) return null

  const originalUrl = new URL(src)
  const thumbnailUrl = (requestedWidth) => {
    const url = new URL(originalUrl)
    url.searchParams.set('width', requestedWidth)
    return url.href
  }

  return {
    src: thumbnailUrl(400),
    srcSet: wikimediaThumbnailWidths
      .map(({ requested, actual }) => `${thumbnailUrl(requested)} ${actual}w`)
      .join(', '),
  }
}

export default function ImageWithFallback({
  src,
  alt,
  className = '',
  sizes = '100vw',
  loading = 'lazy',
  fetchPriority = 'auto',
}) {
  const [failed, setFailed] = useState(false)
  const optimizedImage = getWikimediaThumbnails(src)

  return (
    <div className={`image-frame ${className}`}>
      {failed ? (
        <div className="image-fallback" role="img" aria-label={alt}>
          <Icon>restaurant</Icon>
          <span>{alt}</span>
        </div>
      ) : (
        <img
          src={optimizedImage?.src || src}
          srcSet={optimizedImage?.srcSet}
          sizes={optimizedImage ? sizes : undefined}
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
