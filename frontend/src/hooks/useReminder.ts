import { useSyncExternalStore } from 'react'
import { addActivity, getDetails, getLastActivity, toDetailsKey } from '../data/cardDetails'
import { reminderStore, saveReminder } from '../data/reminders'
import { todayIso, toLocalDate } from '../dates'
import { cardPage } from '../text/cardPage'
import { useRecordEvent } from './useAuditLog'
import type { Card } from './useKanban'
import { usePeople } from './usePeople'
import { useTenant } from './useTenant'

/** Reminders sent by hand for one card. */
export function useReminder(card: Card) {
  const { tenantId } = useTenant()
  const { members, me, currentPerson } = usePeople()
  const record = useRecordEvent()
  const key = toDetailsKey(tenantId, card.id)
  const last = useSyncExternalStore(reminderStore.subscribe, reminderStore.get)[key]
  /** Everyone assigned, except the sender. */
  const recipients = members
    .filter(({ id }) => id !== me?.id && card.assigneeIds.includes(id))
    .map(({ name }) => name)

  return {
    recipients,
    lastActivity: getLastActivity(getDetails(key)),
    /** At most one a day. */
    sentToday: last && toLocalDate(new Date(last.time)) === todayIso() ? last : undefined,
    send() {
      saveReminder(key, recipients)
      addActivity(key, {
        who: currentPerson.name,
        action: cardPage.reminders.activity,
        result: new Intl.ListFormat('en-GB').format(recipients),
        isReminder: true,
      })
      record({
        name: 'Reminder sent',
        id: 'card.reminder_sent',
        category: 'Card activity',
        target: `${card.id} · ${card.title}`,
        change: 'Sent by hand',
      })
    },
  }
}
