import { useEffect, useRef } from 'react'

const RUNES = 'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟ'
const pick = () => RUNES[Math.floor(Math.random() * RUNES.length)]!

/** 45 runas flutuantes ao fundo (landing, login, registro). */
export function RuneCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current!
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    let animId = 0
    let runes: {
      x: number; y: number; char: string; size: number; speed: number
      opacity: number; drift: number; phase: number; phaseSpeed: number
    }[] = []

    const resize = () => {
      canvas.width = window.innerWidth
      canvas.height = window.innerHeight
      runes = Array.from({ length: 45 }, () => ({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        char: pick(),
        size: Math.random() * 22 + 10,
        speed: Math.random() * 0.25 + 0.08,
        opacity: Math.random() * 0.12 + 0.02,
        drift: (Math.random() - 0.5) * 0.2,
        phase: Math.random() * Math.PI * 2,
        phaseSpeed: Math.random() * 0.4 + 0.2,
      }))
    }

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      const time = Date.now() / 1000
      for (const rune of runes) {
        const opacity = rune.opacity * (0.4 + 0.6 * Math.sin(time * rune.phaseSpeed + rune.phase))
        ctx.font = `${rune.size}px 'Cinzel', serif`
        ctx.fillStyle = `rgba(220, 185, 75, ${opacity})`
        ctx.shadowColor = `rgba(220, 185, 75, ${opacity * 0.5})`
        ctx.shadowBlur = 8
        ctx.fillText(rune.char, rune.x, rune.y)
        ctx.shadowBlur = 0
        rune.y -= rune.speed
        rune.x += rune.drift
        if (rune.y < -50) {
          rune.y = canvas.height + 50
          rune.x = Math.random() * canvas.width
          rune.char = pick()
        }
        if (rune.x < -60 || rune.x > canvas.width + 60) rune.x = Math.random() * canvas.width
      }
      animId = requestAnimationFrame(draw)
    }

    resize()
    draw()
    window.addEventListener('resize', resize)
    return () => {
      cancelAnimationFrame(animId)
      window.removeEventListener('resize', resize)
    }
  }, [])

  return <canvas ref={canvasRef} style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 3 }} />
}
