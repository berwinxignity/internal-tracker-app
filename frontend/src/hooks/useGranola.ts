import { useEffect, useState, useSyncExternalStore } from 'react'
import * as data from '../data/granola'
import { fromMarkdown } from '../richContent'
import { MAX_CARD_TITLE } from '../validation'
import { useBoards } from './useBoards'
import { getKanban, useAddCard, useAllKanbans } from './useKanban'
import { useTenant } from './useTenant'

export type { GranolaNote, GranolaProblem, Meeting } from '../data/granola'

/** The details of one meeting, read when they are opened. */
export function useMeeting(noteId: string) {
  const [meeting, setMeeting] = useState<data.Meeting>()
  const [problem, setProblem] = useState<data.GranolaProblem>()

  useEffect(() => {
    let isCurrent = true
    data
      .readMeeting(noteId)
      .then((found) => isCurrent && setMeeting(found))
      .catch((error: unknown) => isCurrent && setProblem(data.problemOf(error)))
    return () => {
      isCurrent = false
    }
  }, [noteId])

  return { meeting, problem }
}

/** Asks the backend about the connection and the notes when the page opens. */
export function useLoadGranola() {
  const { tenantId } = useTenant()
  useEffect(() => {
    void data.loadGranola(tenantId)
  }, [tenantId])
}

/** The Granola connection of the workspace in the address, its notes, and turning notes into cards. */
export function useGranola() {
  const { tenantId } = useTenant()
  const { boards } = useBoards()
  const kanbans = useAllKanbans()
  const addCard = useAddCard()
  const state = useSyncExternalStore(data.granolaStore.subscribe, data.granolaStore.get)

  return {
    ...state,
    boards,
    /** The card made from a note, if it still exists. */
    getCard({ card: saved }: data.GranolaNote) {
      // The card may have been moved to another board since the notes were read.
      const boardId = saved && (data.findCardBoardId(tenantId, saved.id) ?? saved.boardId)
      const board = boards.find(({ id }) => id === boardId)
      const card = board && getKanban(kanbans, tenantId, board.id).cards.find(({ id }) => id === saved?.id)
      return board && card ? { board, card } : undefined
    },
    connect: (apiKey: string) => data.connectGranola(tenantId, apiKey.trim()),
    disconnect: data.disconnectGranola,
    refresh: data.readNotes,
    /** Adds the note as a card in the first stage of the board. Returns the card. */
    async createCard(note: data.GranolaNote, boardId: string) {
      const stage = getKanban(kanbans, tenantId, boardId).stages[0]
      if (!stage) return undefined
      const title = note.title.slice(0, MAX_CARD_TITLE)
      const card = await addCard(boardId, { title, stageId: stage.id, assigneeIds: [] }, fromMarkdown(`${note.content}\n\nGranola note ID: ${note.id}`))
      await data.saveNoteCard(note.id, { id: card.id, boardId })
      return card
    },
  }
}
