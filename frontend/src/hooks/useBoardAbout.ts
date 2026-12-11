import { useSyncExternalStore } from 'react'
import { aboutStore, getAbout, setAbout, type BoardAbout } from '../data/boardAbout'
import { todayIso } from '../dates'
import { useRecordEvent } from './useAuditLog'
import { usePeople } from './usePeople'
import { useTenant } from './useTenant'

/** "About this board" of one board. */
export function useBoardAbout(boardId: string, boardName: string) {
  const { tenantId } = useTenant()
  const { currentPerson } = usePeople()
  const record = useRecordEvent()
  useSyncExternalStore(aboutStore.subscribe, aboutStore.get)

  return {
    about: getAbout(tenantId, boardId),
    saveAbout(values: Omit<BoardAbout, 'edited'>) {
      setAbout(tenantId, boardId, { ...values, edited: { by: currentPerson.name, on: todayIso() } })
      record({
        name: 'Board updated',
        id: 'board.updated',
        category: 'Boards & stages',
        target: boardName,
        change: 'About this board',
      })
    },
  }
}
