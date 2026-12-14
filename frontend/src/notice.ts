/** One short message at the bottom of the screen, for things that happen outside a page, such as a failed save. */
import { createStore } from './data/createStore'

const SHOW_MS = 6000

export const noticeStore = createStore('')
let timer: ReturnType<typeof setTimeout> | undefined

export function showNotice(message: string) {
  clearTimeout(timer)
  noticeStore.set(message)
  timer = setTimeout(() => noticeStore.set(''), SHOW_MS)
}
