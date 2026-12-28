import { useEffect, useSyncExternalStore } from 'react'
import { addComment, toDetailsKey } from '../data/cardDetails'
import { toKanbanKey, updateCard } from '../data/kanban'
import * as data from '../data/meetingTickets'
import { fromMarkdown } from '../richContent'
import { getKanban, useAddCard, useAllKanbans } from './useKanban'
import { useTenant } from './useTenant'

export type { MeetingTickets, ReadMeeting, Suggestion, TicketType, Warning } from '../data/meetingTickets'

/** What the person changed before approving. */
export interface Approval {
  title: string
  description: string
  boardId: string
  ownerId: string
  priority: data.Suggestion['priority']
  due: string
  /** Add it to the existing card as a comment instead of making a new card. */
  isComment: boolean
}

/** Reading a meeting takes a while: look often then, and now and then otherwise for new ones. */
const BUSY_MS = 4000
const IDLE_MS = 30_000

/** Keeps the list fresh while the box is on screen. Call it once. */
export function useLoadMeetingTickets() {
  const { tenantId } = useTenant()
  const state = useSyncExternalStore(data.meetingTicketStore.subscribe, data.meetingTicketStore.get)
  const isBusy = state?.meetings.some((meeting) => meeting.status === 'queued' || meeting.status === 'processing') ?? false

  useEffect(() => {
    const load = () => void data.loadMeetingTickets().catch(() => undefined)
    load()
    const timer = setInterval(load, isBusy ? BUSY_MS : IDLE_MS)
    return () => clearInterval(timer)
  }, [tenantId, isBusy])

  return state
}

export function useMeetingTickets() {
  const { tenantId } = useTenant()
  const addCard = useAddCard()
  const kanbans = useAllKanbans()

  return {
    saveSettings: data.saveMeetingSettings,
    retry: data.analyseMeeting,
    reject: (id: string) => data.decideSuggestion(id, 'rejected'),
    async approve(suggestion: data.Suggestion, approval: Approval, meetingTitle: string, heading: string) {
      const quotes = suggestion.quotes.map((quote) => `- ${quote.speaker}: ${quote.text}`).join('\n')
      const body = [approval.description, `### ${heading} ${meetingTitle}`, quotes].filter(Boolean).join('\n\n')

      if (approval.isComment && suggestion.existingCard) {
        await addComment(toDetailsKey(tenantId, suggestion.existingCard), fromMarkdown(body))
        return data.decideSuggestion(suggestion.id, 'approved', suggestion.existingCard)
      }
      const stage = getKanban(kanbans, tenantId, approval.boardId).stages[0]
      if (!stage) return
      const card = await addCard(
        approval.boardId,
        { title: approval.title.trim(), stageId: stage.id, assigneeIds: approval.ownerId ? [approval.ownerId] : [] },
        fromMarkdown(body),
      )
      const label = suggestion.type.charAt(0).toUpperCase() + suggestion.type.slice(1)
      updateCard(toKanbanKey(tenantId, approval.boardId), card.id, { priority: approval.priority, due: approval.due || null, labels: [label] })
      await data.decideSuggestion(suggestion.id, 'approved', card.id)
      return card.id
    },
  }
}

/** False only when the backend has said the AI is not set up. */
export const useIsAiReady = () => useSyncExternalStore(data.meetingTicketStore.subscribe, data.meetingTicketStore.get)?.aiReady !== false

/** For the "Suggest tickets" button of a note. */
export const useSuggestTickets = () => data.analyseMeeting
