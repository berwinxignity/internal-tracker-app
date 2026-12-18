import { useEffect, useState } from 'react'
import { addActivity, toDetailsKey } from '../data/cardDetails'
import * as data from '../data/cardTime'
import { reloadKanban } from '../data/kanban'
import { formatMinutes } from '../hours'
import { usePeople } from './usePeople'
import { useTenant } from './useTenant'

export type { TimeEntry } from '../data/cardTime'

/** The hours spent on a card, and adding or removing them. A change is also noted under Activity. */
export function useCardTime(cardId: string) {
  const { tenantId } = useTenant()
  const { currentPerson } = usePeople()
  const [entries, setEntries] = useState<readonly data.TimeEntry[]>()
  const [isFailed, setIsFailed] = useState(false)
  /** When the running timer started, by this device's clock. null: not running. */
  const [startedAt, setStartedAt] = useState<number | null>(null)

  useEffect(() => {
    let isCurrent = true
    data
      .readTime(cardId)
      .then((found) => {
        if (!isCurrent) return
        setEntries(found.entries)
        setStartedAt(found.runningSeconds === null ? null : Date.now() - found.runningSeconds * 1000)
      })
      .catch(() => isCurrent && setIsFailed(true))
    return () => {
      isCurrent = false
    }
  }, [cardId])

  const note = (action: string, minutes: number, id = cardId) =>
    addActivity(toDetailsKey(tenantId, id), { who: currentPerson.name, action, result: formatMinutes(minutes) })

  /** The board shows the time of every card. */
  const updateBoard = () => void reloadKanban().catch(() => undefined)

  return {
    /** undefined until the backend has answered. */
    entries,
    isFailed,
    total: entries?.reduce((sum, entry) => sum + entry.minutes, 0) ?? 0,
    startedAt,
    /** The timer that was stopped on another card to start this one, or null. */
    async start() {
      try {
        const { stopped } = await data.startTimer(cardId)
        setStartedAt(Date.now())
        if (!stopped?.minutes) return null
        note('spent', stopped.minutes, stopped.cardId)
        updateBoard()
        return stopped
      } catch {
        return null
      }
    },
    /** false: the timer ran for less than a minute, so nothing was added. */
    async stop() {
      try {
        const { entry } = await data.stopTimer(cardId)
        setStartedAt(null)
        if (!entry) return false
        setEntries((current) => [entry, ...(current ?? [])])
        note('spent', entry.minutes)
        updateBoard()
      } catch {
        // A message says it was not saved.
      }
      return true
    },
    /** false: not saved (a message says so). */
    async add(minutes: number, text: string) {
      try {
        const entry = await data.addTime(cardId, minutes, text)
        setEntries((current) => [entry, ...(current ?? [])])
        note('spent', minutes)
        updateBoard()
        return true
      } catch {
        return false
      }
    },
    async remove(entry: data.TimeEntry) {
      try {
        await data.removeTime(cardId, entry.id)
        setEntries((current) => current?.filter(({ id }) => id !== entry.id))
        note('removed logged time of', entry.minutes)
        updateBoard()
      } catch {
        // A message says it was not saved.
      }
    },
  }
}
