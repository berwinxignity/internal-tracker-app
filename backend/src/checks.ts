// What the AI proposed, checked against what really exists. Anything that does not match is emptied and flagged.
import type { ExtractedTicket, MeetingInput } from './extract.js'

export type Warning = 'no_owner' | 'no_board' | 'no_evidence' | 'speaker_unknown' | 'may_exist'

export interface CheckedTicket extends ExtractedTicket {
  lines: { speaker: string; text: string }[]
  warnings: Warning[]
}

const isDay = (value: string | null) => value !== null && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value))

export function checkTicket(ticket: ExtractedTicket, input: MeetingInput): CheckedTicket {
  const owner_id = input.members.some((member) => member.id === ticket.owner_id) ? ticket.owner_id : null
  const board_id = input.boards.some((board) => board.id === ticket.board_id) ? ticket.board_id : null
  const existing = input.openCards.find((card) => card.id === ticket.existing_card_id)
  // The words shown as evidence come from our copy of the transcript, never from the AI.
  const lines = [...new Set(ticket.quotes)].flatMap((number) => input.meeting.transcript[number - 1] ?? []).slice(0, 5)

  const warnings: Warning[] = []
  if (!owner_id) warnings.push('no_owner')
  if (!board_id && !existing) warnings.push('no_board')
  if (lines.length === 0) warnings.push('no_evidence')
  else if (lines.every((line) => line.speaker === 'Me' || line.speaker === 'Them')) warnings.push('speaker_unknown')
  if (existing) warnings.push('may_exist')

  return {
    ...ticket,
    title: ticket.title.trim().slice(0, 120),
    owner_id,
    board_id: existing ? existing.boardId : board_id,
    existing_card_id: existing?.id ?? null,
    due_date: isDay(ticket.due_date) ? ticket.due_date : null,
    lines,
    warnings,
  }
}

/** Formatted text from the editor, as stored: null when it is missing or far too long. */
export const asRich = (value: unknown): string | null => {
  if (typeof value !== 'object' || value === null) return null
  const text = JSON.stringify(value)
  return text.length <= 200_000 ? text : null
}
