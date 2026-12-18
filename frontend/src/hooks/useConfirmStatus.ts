import { useEffect, useRef, useState } from 'react'

const DONE_MS = 1500

/**
 * For a Save button: it shows a spinner while the work runs, a tick when it worked, and then goes back.
 * Give `status` to Button. A failed save puts the button back at once and throws, so the caller can say why.
 */
export function useConfirmStatus() {
  const [status, setStatus] = useState<'idle' | 'busy' | 'done'>('idle')
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => () => clearTimeout(timer.current), [])

  async function run<T>(work: () => T | Promise<T>): Promise<T> {
    clearTimeout(timer.current)
    setStatus('busy')
    try {
      const result = await work()
      setStatus('done')
      timer.current = setTimeout(() => setStatus('idle'), DONE_MS)
      return result
    } catch (error) {
      setStatus('idle')
      throw error
    }
  }

  return { status, run }
}
