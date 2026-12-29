import { useSyncExternalStore } from 'react'
import { getDetails, getLastActivity, reloadDetails, toDetailsKey } from '../data/cardDetails'
import { reloadReminders, reminderStore, sendReminder } from '../data/reminders'
import { todayIso, toLocalDate } from '../dates'
import type { Card } from './useKanban'
import { usePeople } from './usePeople'
import { useTenant } from './useTenant'

/** Reminders sent by hand for one card. */
export function useReminder(card: Card) {
  const { tenantId } = useTenant()
  const { members, me } = usePeople()
  const last = useSyncExternalStore(reminderStore.subscribe, reminderStore.get)[card.id]
  /** Everyone assigned, except the sender. */
  const recipients = members
    .filter(({ id }) => id !== me?.id && card.assigneeIds.includes(id))
    .map(({ name }) => name)
  const reload = () => Promise.all([reloadReminders(), reloadDetails()]).catch(() => undefined)

  return {
    recipients,
    lastActivity: getLastActivity(getDetails(toDetailsKey(tenantId, card.id))),
    /** At most one a day. */
    sentToday: last && toLocalDate(new Date(last.time)) === todayIso() ? last : undefined,
    send: () => void sendReminder(card.id).then(reload, reload),
  }
}
