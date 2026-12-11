import { useState } from 'react'

/** Tracks whether an action is still running, for example to disable its button. */
export function usePending() {
  const [isPending, setIsPending] = useState(false)

  async function run<T>(action: () => Promise<T>): Promise<T> {
    setIsPending(true)
    try {
      return await action()
    } finally {
      setIsPending(false)
    }
  }

  return { isPending, run }
}
