import { useSyncExternalStore } from 'react'
import { leaveStore } from '../data/leave'
import { todayIso } from '../dates'
import { formatRange, formatShortDate } from '../formatDate'
import { leave as text } from '../text/leave'
import { useTenant } from './useTenant'

/** Who is on leave today, and the words to show for it. */
export function useAway() {
  const { tenantId } = useTenant()
  const all = useSyncExternalStore(leaveStore.subscribe, leaveStore.get)
  const today = todayIso()

  return {
    /** undefined when the person is not away. */
    getAway({ id, name }: { id: string; name: string }) {
      const found = all.find(
        (item) => item.tenantId === tenantId && item.memberId === id && item.start <= today && item.end >= today,
      )
      if (!found) return undefined
      const { start, end, reason, handovers } = found
      return {
        start,
        /** For example '10 Dec'. */
        until: formatShortDate(end),
        notice: text.notice(name, formatShortDate(start), formatShortDate(end)),
        tooltip: text.tooltip(name, formatRange(start, end)),
        reason,
        handovers,
      }
    },
  }
}
