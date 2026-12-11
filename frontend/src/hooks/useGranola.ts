import { useSyncExternalStore } from 'react'
import * as data from '../data/granola'
import { useRecordEvent } from './useAuditLog'
import { useBoards } from './useBoards'
import { getKanban, useAddCard, useAllKanbans } from './useKanban'
import { usePeople } from './usePeople'
import { useTenant } from './useTenant'

export type { GranolaNote } from '../data/granola'

/** The Granola connection of the workspace in the address, its notes, and turning notes into cards. */
export function useGranola() {
  const { tenantId } = useTenant()
  const { currentPerson } = usePeople()
  const { boards } = useBoards()
  const kanbans = useAllKanbans()
  const addCard = useAddCard()
  const record = useRecordEvent()
  const all = useSyncExternalStore(data.granolaStore.subscribe, data.granolaStore.get)
  const connection = all.find((item) => item.tenantId === tenantId)
  const recordIntegration = (name: string, id: string, change: string) =>
    record({ name, id, category: 'Account settings', target: 'Granola', change })

  return {
    connection,
    /** Newest first. Only while connected. */
    notes: connection ? data.sampleNotes : [],
    boards,
    /** The card made from a note, if it still exists. */
    getCard(noteId: string) {
      const saved = connection?.cards[noteId]
      const boardId = saved && (data.findCardBoardId(tenantId, saved.cardId) ?? saved.boardId)
      const board = boards.find(({ id }) => id === boardId)
      const card = board && getKanban(kanbans, tenantId, board.id).cards.find(({ id }) => id === saved?.cardId)
      return board && card ? { board, card } : undefined
    },
    async connect(apiKey: string) {
      const isConnected = await data.connectGranola(tenantId, apiKey, currentPerson.name)
      if (isConnected) recordIntegration('Integration connected', 'integration.connected', 'Connected')
      return isConnected
    },
    disconnect() {
      data.disconnectGranola(tenantId)
      recordIntegration('Integration disconnected', 'integration.disconnected', 'Disconnected')
    },
    /** Adds the note as a card in the first stage of the board. Returns the card. */
    createCard(note: data.GranolaNote, boardId: string) {
      const stage = getKanban(kanbans, tenantId, boardId).stages[0]
      if (!stage) return undefined
      const card = addCard(boardId, { title: note.title, stageId: stage.id, assigneeIds: [] }, note.content)
      data.saveNoteCard(tenantId, note.id, boardId, card.id)
      return card
    },
  }
}
