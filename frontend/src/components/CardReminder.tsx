import { useState } from 'react'
import { timeAgo } from '../dates'
import type { Card } from '../hooks/useKanban'
import { useReminder } from '../hooks/useReminder'
import { cardPage } from '../text/cardPage'
import { Button } from './Button'
import { BellIcon, CheckIcon } from './icons'

const text = cardPage.reminders
const listNames = (names: readonly string[]) => new Intl.ListFormat('en-GB').format(names)

interface CardReminderProps {
  card: Card
  /** Rule of the board. 0 is off. */
  reminderDays: number
}

/** The board's reminder rule, and a button to send a reminder by hand. */
export function CardReminder({ card, reminderDays }: CardReminderProps) {
  const { recipients, lastActivity, sentToday, send } = useReminder(card)
  const [isAsking, setIsAsking] = useState(false)
  const hasRecipients = recipients.length > 0

  function renderAction() {
    if (sentToday) {
      return (
        <div
          role="status"
          className="flex items-start gap-2 rounded-control bg-success-box px-2.5 py-2 wrap-anywhere text-success"
        >
          <span className="mt-0.5 flex-none">
            <CheckIcon size={16} />
          </span>
          {text.sent(listNames(sentToday.to), timeAgo(sentToday.time))}
        </div>
      )
    }
    if (isAsking && hasRecipients) {
      return (
        <>
          <div className="wrap-anywhere text-text">
            {text.ask} <b>{listNames(recipients)}</b>
            {text.askRest}
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="xs" className="pointer-coarse:h-10" onClick={() => setIsAsking(false)}>
              {cardPage.cancel}
            </Button>
            <Button size="xs" className="pointer-coarse:h-10" onClick={send}>
              {text.confirm}
            </Button>
          </div>
        </>
      )
    }
    return (
      <>
        <Button
          variant="secondary"
          size="xs"
          disabled={!hasRecipients}
          className="w-full gap-2 pointer-coarse:h-10"
          onClick={() => setIsAsking(true)}
        >
          <BellIcon size={16} />
          {text.send}
        </Button>
        {!hasRecipients && <div className="text-12 text-muted">{text.nobody}</div>}
      </>
    )
  }

  return (
    <div className="flex flex-col gap-2.5 rounded-box border border-border bg-surface p-3 text-13 leading-normal text-body">
      <div>
        {reminderDays > 0 ? (
          <>
            {text.rule.before} <b>{text.rule.days(reminderDays)}</b> {text.rule.after}
          </>
        ) : (
          text.noRule
        )}{' '}
        {lastActivity && text.lastActivity(timeAgo(lastActivity))}
      </div>
      {renderAction()}
    </div>
  )
}
