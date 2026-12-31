import { useEffect, useState } from 'react'
import * as data from '../data/personal'

export type { SavedReply } from '../data/personal'

/** saved is undefined until it is read, and stays so when it cannot be read: nothing is overwritten blindly. */
export function usePrivateNote(cardId: string) {
  const [saved, setSaved] = useState<string>()
  useEffect(() => {
    data.readNote(cardId).then(({ note }) => setSaved(note), () => undefined)
  }, [cardId])

  return {
    saved,
    /** A failure shows a message by itself, and what was typed stays. */
    save: (note: string) => data.writeNote(cardId, note).then((kept) => setSaved(kept.note), () => undefined),
  }
}

export function useSavedReplies() {
  const [replies, setReplies] = useState<readonly data.SavedReply[]>([])
  useEffect(() => {
    data.readReplies().then(setReplies, () => undefined)
  }, [])

  return {
    replies,
    async add(name: string, body: string) {
      const added = await data.addReply(name, body)
      setReplies((list) => [...list, added])
    },
    remove(id: string) {
      data.deleteReply(id).then(
        () => setReplies((list) => list.filter((reply) => reply.id !== id)),
        () => undefined,
      )
    },
  }
}
