/** Files attached to cards. */
import { MAX_CARD_TITLE } from './validation'

/** The backend refuses a larger one. */
export const MAX_CARD_FILE_BYTES = 10 * 1024 * 1024

export const isFileSizeAllowed = (file: { size: number }) => file.size > 0 && file.size <= MAX_CARD_FILE_BYTES

/** "menu photo.pdf" makes a card called "menu photo". */
export const titleFromFile = (name: string) => (name.replace(/\.[^.]*$/, '').trim() || name.trim()).slice(0, MAX_CARD_TITLE).trim()

/** 1536 -> '2 KB'. */
export function formatFileSize(bytes: number) {
  const kilobytes = bytes / 1024
  return kilobytes < 1024 ? `${Math.max(1, Math.round(kilobytes))} KB` : `${(kilobytes / 1024).toFixed(1)} MB`
}
