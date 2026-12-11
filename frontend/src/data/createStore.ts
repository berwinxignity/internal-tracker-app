/** Sample data kept in memory that tells the screens when it changes. Resets on refresh. */
export function createStore<State>(initial: State) {
  let state = initial
  const listeners = new Set<() => void>()

  return {
    get: () => state,
    set(next: State) {
      state = next
      listeners.forEach((listener) => listener())
    },
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
  }
}
