import { useEffect, useState } from 'react'
import { addActivity, toDetailsKey } from '../data/cardDetails'
import * as data from '../data/cardFiles'
import { isFileSizeAllowed, titleFromFile } from '../files'
import { useAddCard } from './useKanban'
import { usePeople } from './usePeople'
import { useTenant } from './useTenant'

export type { CardFile } from '../data/cardFiles'
export { fileAddress } from '../data/cardFiles'

/** More than this at once is more likely a mistake than a wish for that many cards. */
const MAX_AT_ONCE = 10

/** A line under the card's Activity. */
function useFileNote() {
  const { tenantId } = useTenant()
  const { currentPerson } = usePeople()
  return (cardId: string, action: string, name: string) =>
    addActivity(toDetailsKey(tenantId, cardId), { who: currentPerson.name, action, result: name })
}

/** The files of every board; undefined until the backend has answered. */
export function useFileLibrary() {
  const [files, setFiles] = useState<readonly data.LibraryFile[]>()
  const [isFailed, setIsFailed] = useState(false)
  useEffect(() => {
    data.readLibrary().then(setFiles, () => setIsFailed(true))
  }, [])
  return { files, isFailed }
}

/** The files of one card, and adding or removing them. */
export function useCardFiles(cardId: string) {
  const note = useFileNote()
  const [files, setFiles] = useState<readonly data.CardFile[]>()
  const [isFailed, setIsFailed] = useState(false)

  useEffect(() => {
    let isCurrent = true
    data
      .readFiles(cardId)
      .then((found) => isCurrent && setFiles(found))
      .catch(() => isCurrent && setIsFailed(true))
    return () => {
      isCurrent = false
    }
  }, [cardId])

  return {
    /** undefined until the backend has answered. */
    files,
    isFailed,
    /** A file that is not saved is left out; a message says so. */
    async add(chosen: readonly File[]) {
      for (const file of chosen) {
        try {
          const saved = await data.uploadFile(cardId, file)
          setFiles((current) => [...(current ?? []), saved])
          note(cardId, 'attached the file', saved.name)
        } catch {
          return
        }
      }
    },
    async remove(file: data.CardFile) {
      try {
        await data.removeFile(cardId, file.id)
        setFiles((current) => current?.filter(({ id }) => id !== file.id))
        note(cardId, 'removed the file', file.name)
      } catch {
        // A message says it was not saved.
      }
    },
  }
}

/** One new card for each file dropped on a stage, named after the file, with the file on it. */
export function useCardsFromFiles(boardId: string) {
  const addCard = useAddCard()
  const note = useFileNote()

  return async (chosen: readonly File[], stageId: string) => {
    const usable = chosen.filter(isFileSizeAllowed).slice(0, MAX_AT_ONCE)
    const added: { cardId: string; name: string }[] = []
    /** Cards made whose file could not be saved. */
    const withoutFile: string[] = []
    for (const file of usable) {
      let cardId: string
      try {
        cardId = (await addCard(boardId, { title: titleFromFile(file.name), stageId, assigneeIds: [] })).id
      } catch {
        break // a message says it was not saved
      }
      try {
        const saved = await data.uploadFile(cardId, file)
        note(cardId, 'attached the file', saved.name)
        added.push({ cardId, name: saved.name })
      } catch {
        withoutFile.push(cardId)
      }
    }
    return { added, withoutFile, leftOut: chosen.length - usable.length }
  }
}
