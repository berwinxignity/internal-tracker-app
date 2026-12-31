import * as data from '../data/kanban'
import { useCard } from './useCard'
import { usePeople } from './usePeople'
import { useTenant } from './useTenant'
import { help as text } from '../text/help'

/** "Where I stopped" and "I need help" of one card. */
export function useCardHelp(boardId: string, cardId: string) {
  const { tenantId } = useTenant()
  const { card, addNote } = useCard(boardId, cardId)
  const { me, currentPerson, members } = usePeople()
  const key = data.toKanbanKey(tenantId, boardId)
  const nameOf = (id?: string | null) => members.find((member) => member.id === id)?.name ?? ''

  return {
    card,
    myId: me?.id,
    nameOf,
    /** An empty line means work goes on again. */
    stop(note: string) {
      data.changeCard(key, cardId, { stoppedNote: note, stoppedBy: currentPerson.name, stoppedAt: new Date().toISOString() }, { stopped: note })
      addNote(note ? text.activity.stopped : text.activity.resumed, note || undefined)
    },
    ask(from: string, note: string) {
      data.changeCard(key, cardId, { helpNote: note, helpFrom: from, helpBy: currentPerson.name, helpTaken: false }, { help: { from, note } })
      addNote(text.activity.asked, nameOf(from))
    },
    take() {
      data.changeCard(key, cardId, { helpTaken: true }, { helpTaken: true })
      addNote(text.activity.taken)
    },
    closeRequest() {
      data.changeCard(key, cardId, { helpNote: '', helpFrom: null, helpBy: null, helpTaken: false }, { help: null })
      addNote(text.activity.closed)
    },
  }
}
