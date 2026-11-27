import { useEffect, useState } from 'react'
import { assetUrl } from '../audio/AudioEngine'

interface BackgroundProps {
  src: string
  night?: boolean
  reducedMotion?: boolean
  className?: string
}

export function CrossfadeBackground({ src, night, reducedMotion, className = '' }: BackgroundProps) {
  const [current, setCurrent] = useState(src)
  const [previous, setPrevious] = useState<string | null>(null)

  useEffect(() => {
    if (src === current) return
    setPrevious(current)
    setCurrent(src)
    const timer = window.setTimeout(() => setPrevious(null), 1900)
    return () => window.clearTimeout(timer)
  }, [src, current])

  return (
    <div className={`scene-bg ${night ? 'scene-bg-night' : ''} ${className}`} aria-hidden="true">
      {previous && (
        <img className="bg-layer bg-layer-old" src={assetUrl(previous)} alt="" draggable={false} />
      )}
      <img
        key={current}
        className={`bg-layer bg-layer-current ${reducedMotion ? 'still' : ''}`}
        src={assetUrl(current)}
        alt=""
        draggable={false}
      />
      <div className="scene-grade" />
      <div className="scene-scrim" />
    </div>
  )
}
