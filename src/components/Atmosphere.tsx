import { useEffect, useRef } from 'react'
import type { AreaId, Phase } from '../game/types'

interface AtmosphereProps {
  area?: AreaId
  phase?: Phase
  reducedMotion: boolean
  night?: boolean
}

type Particle = {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  alpha: number
  phase: number
  twinkle: number
}

function seeded(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

export function Atmosphere({ area = 'ashfall', phase = 'dusk', reducedMotion, night }: AtmosphereProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const particles = useRef<Particle[]>([])
  const raf = useRef<number>(0)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const isRain = area === 'tide'
    const isEmber = area === 'orchard' && (phase === 'night' || night)
    const isWard = area === 'ward'
    const isChoir = area === 'choir'
    const count = reducedMotion ? 26 : isRain ? 100 : isEmber ? 62 : 54

    let width = window.innerWidth
    let height = window.innerHeight
    const dpr = Math.min(window.devicePixelRatio || 1, 2)

    const rand = seeded(isRain ? 31 : isEmber ? 77 : isWard ? 11 : 54)
    const makeParticle = (initial = false): Particle => ({
      x: rand() * width,
      y: initial ? rand() * height : isEmber ? height + rand() * 60 : -20 - rand() * 80,
      vx: isRain ? -80 - rand() * 110 : isEmber ? (rand() - 0.5) * 9 : (rand() - 0.5) * 7,
      vy: isRain ? 480 + rand() * 420 : isEmber ? -12 - rand() * 26 : 7 + rand() * 20,
      size: isRain ? 0.6 + rand() * 1.1 : 0.5 + rand() * 1.9,
      alpha: isRain ? 0.06 + rand() * 0.16 : isEmber ? 0.15 + rand() * 0.45 : 0.08 + rand() * 0.34,
      phase: rand() * Math.PI * 2,
      twinkle: 0.6 + rand() * 2.4,
    })

    particles.current = Array.from({ length: count }, () => makeParticle(true))

    const resize = () => {
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    window.addEventListener('resize', resize)

    let last = performance.now()
    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      ctx.clearRect(0, 0, width, height)
      for (const p of particles.current) {
        p.x += p.vx * dt
        p.y += p.vy * dt
        p.phase += dt * p.twinkle
        if (isRain) {
          if (p.y > height + 30 || p.x < -30) {
            p.x = rand() * (width + 200)
            p.y = -30 - rand() * height * 0.4
          }
          ctx.strokeStyle = `rgba(190, 210, 214, ${p.alpha})`
          ctx.lineWidth = p.size
          ctx.beginPath()
          ctx.moveTo(p.x, p.y)
          ctx.lineTo(p.x + 5, p.y - 18 - p.size * 6)
          ctx.stroke()
        } else {
          const driftOut = p.x < -30 || p.x > width + 30 || (p.vy > 0 ? p.y > height + 30 : p.y < -40)
          if (driftOut) {
            const replacement = makeParticle(false)
            if (isEmber) {
              p.x = rand() * width
              p.y = height + 20
            } else {
              p.x = replacement.x
              p.y = replacement.y
            }
            p.vx = replacement.vx
            p.vy = replacement.vy
            p.size = replacement.size
            p.alpha = replacement.alpha
          }
          const flicker = 0.55 + 0.45 * Math.sin(p.phase)
          const a = p.alpha * flicker
          if (isEmber) {
            ctx.fillStyle = `rgba(214, 110, 58, ${a})`
            ctx.shadowColor = 'rgba(220, 110, 50, .5)'
            ctx.shadowBlur = 5
          } else if (isWard || isChoir) {
            ctx.fillStyle = `rgba(226, 218, 196, ${a * 0.7})`
            ctx.shadowBlur = 0
          } else {
            ctx.fillStyle = `rgba(214, 212, 198, ${a})`
            ctx.shadowBlur = 0
          }
          ctx.beginPath()
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2)
          ctx.fill()
          ctx.shadowBlur = 0
        }
      }
      if (!reducedMotion) raf.current = requestAnimationFrame(draw)
    }
    raf.current = requestAnimationFrame(draw)

    return () => {
      cancelAnimationFrame(raf.current)
      window.removeEventListener('resize', resize)
    }
  }, [area, phase, night, reducedMotion])

  return (
    <div className={`atmosphere area-${area} ${night || phase === 'night' ? 'is-night' : ''}`} aria-hidden="true">
      <div className="fog fog-a" />
      <div className="fog fog-b" />
      {area === 'ward' && <div className="light-flicker" />}
      <canvas ref={canvasRef} className="particle-canvas" />
    </div>
  )
}
