import { useEffect, useRef, useState } from 'react'

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function useAnimatedNumber(target: number, durationMs = 750): number {
  const [value, setValue] = useState(target)
  const currentRef = useRef(target)
  const frameRef = useRef<number | null>(null)

  useEffect(() => {
    const startValue = currentRef.current
    if (startValue === target) {
      setValue(target)
      return
    }
    if (prefersReducedMotion()) {
      currentRef.current = target
      setValue(target)
      return
    }

    const startedAt = performance.now()
    const tick = (now: number): void => {
      const progress = Math.min(1, (now - startedAt) / durationMs)
      const eased = 1 - Math.pow(1 - progress, 3)
      const next = startValue + (target - startValue) * eased
      currentRef.current = next
      setValue(next)
      if (progress < 1) {
        frameRef.current = requestAnimationFrame(tick)
      } else {
        currentRef.current = target
        setValue(target)
      }
    }
    frameRef.current = requestAnimationFrame(tick)

    return () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current)
    }
  }, [target, durationMs])

  return value
}
