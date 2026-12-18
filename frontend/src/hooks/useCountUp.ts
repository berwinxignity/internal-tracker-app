import { useEffect, useRef, useState } from 'react'

const DURATION_MS = 700

/** A number that counts up to its value, and from the old value to a new one. With "reduce motion" it just shows the value. */
export function useCountUp(target: number): number {
  const [shown, setShown] = useState(0)
  /** What is on the screen now, so a change continues from there. */
  const current = useRef(0)
  const isCalm = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  useEffect(() => {
    if (isCalm) return
    const from = current.current
    const start = performance.now()
    let frame = 0
    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / DURATION_MS)
      const value = Math.round(from + (target - from) * (1 - (1 - progress) ** 3))
      current.current = value
      setShown(value)
      if (progress < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [target, isCalm])

  return isCalm ? target : shown
}
