/** Files of a card. Read from the backend each time the card is opened. */
import { api } from '../api'
import { readImage } from '../readImage'

export interface CardFile {
  id: string
  name: string
  /** In bytes. */
  size: number
  /** Who added it. */
  by: string
  /** ISO date and time it was added. */
  at: string
  /** Own files, and every file for a Workspace Admin. */
  canRemove: boolean
}

const path = (cardId: string) => `/workspace/cards/${encodeURIComponent(cardId)}/files`

export const fileAddress = (id: string) => `/api/workspace/files/${encodeURIComponent(id)}`

/** A file in the library, with the card it is on. */
export interface LibraryFile extends Omit<CardFile, 'canRemove'> {
  cardId: string
  cardTitle: string
  boardId: string
}

export const readLibrary = () => api<LibraryFile[]>('GET', '/workspace/files')

export const readFiles = (cardId: string) => api<CardFile[]>('GET', path(cardId))

export async function uploadFile(cardId: string, file: File) {
  const address = await readImage(file) // reads any file as a data address, not only pictures
  if (address === null) throw new Error('The file could not be read')
  return api<CardFile>('POST', path(cardId), { name: file.name, data: address.slice(address.indexOf(',') + 1) })
}

export const removeFile = (cardId: string, id: string) => api('POST', `${path(cardId)}/${encodeURIComponent(id)}/delete`)
