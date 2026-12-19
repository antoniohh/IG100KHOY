import { useEffect, useRef } from 'react'

type Particle = {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  color: string
  angle: number
  spin: number
  sway: number
  phase: number
  shape: 'rect' | 'circle'
}

const COLORS = ['#ffc06b', '#ff6b4a', '#e13d8a', '#9072ff', '#f7f2e8', '#ff4d79']

export function Confetti({ density = 120 }: { density?: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) {
      return
    }
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      return
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return
    }

    let width = window.innerWidth
    let height = window.innerHeight
    const dpr = Math.min(2, window.devicePixelRatio || 1)

    const resize = (): void => {
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    window.addEventListener('resize', resize)

    const makeParticle = (initial: boolean): Particle => ({
      x: Math.random() * width,
      y: initial ? Math.random() * height : -24 - Math.random() * height * 0.2,
      vx: (Math.random() - 0.5) * 36,
      vy: 55 + Math.random() * 95,
      size: 5 + Math.random() * 7,
      color: COLORS[Math.floor(Math.random() * COLORS.length)] ?? '#ff6b4a',
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 4.2,
      sway: 18 + Math.random() * 32,
      phase: Math.random() * Math.PI * 2,
      shape: Math.random() < 0.35 ? 'circle' : 'rect',
    })

    const particles: Particle[] = Array.from({ length: density }, () => makeParticle(true))
    let animationId = 0
    let lastTime = performance.now()

    const draw = (now: number): void => {
      const delta = Math.min(0.05, (now - lastTime) / 1000)
      lastTime = now
      ctx.clearRect(0, 0, width, height)

      for (const particle of particles) {
        particle.phase += delta * 1.5
        particle.x += (particle.vx + Math.sin(particle.phase) * particle.sway) * delta
        particle.y += particle.vy * delta
        particle.angle += particle.spin * delta

        if (particle.y > height + 32) {
          Object.assign(particle, makeParticle(false))
        }
        if (particle.x < -40) particle.x = width + 20
        if (particle.x > width + 40) particle.x = -20

        ctx.save()
        ctx.globalAlpha = particle.shape === 'circle' ? 0.8 : 0.92
        ctx.translate(particle.x, particle.y)
        ctx.rotate(particle.angle)
        ctx.fillStyle = particle.color
        if (particle.shape === 'circle') {
          ctx.beginPath()
          ctx.arc(0, 0, particle.size * 0.48, 0, Math.PI * 2)
          ctx.fill()
        } else {
          ctx.fillRect(-particle.size / 2, -particle.size * 0.34, particle.size, particle.size * 0.68)
        }
        ctx.restore()
      }

      animationId = requestAnimationFrame(draw)
    }

    animationId = requestAnimationFrame(draw)

    return () => {
      cancelAnimationFrame(animationId)
      window.removeEventListener('resize', resize)
    }
  }, [density])

  return <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none fixed inset-0 z-30 h-full w-full" />
}
