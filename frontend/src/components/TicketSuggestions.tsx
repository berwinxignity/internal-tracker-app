import { useConfirmStatus } from '../hooks/useConfirmStatus'
import { useState } from 'react'
import { formatTime, isDueDate, MIN_DUE } from '../dates'
import { useBoards } from '../hooks/useBoards'
import { useLoadMeetingTickets, useMeetingTickets, type ReadMeeting, type Suggestion } from '../hooks/useMeetingTickets'
import { usePeople } from '../hooks/usePeople'
import { usePending } from '../hooks/usePending'
import { useShowMessage } from '../hooks/useShowMessage'
import { useTenant } from '../hooks/useTenant'
import { paths } from '../paths'
import { common } from '../text/common'
import { meetingTickets as text } from '../text/meetingTickets'
import { MAX_CARD_TITLE } from '../validation'
import { Button } from './Button'
import { ButtonLink } from './ButtonLink'
import { Select } from './Select'
import { Switch } from './Switch'

const panel = 'rounded-panel border border-card-border bg-surface'
const row = 'border-t border-divider px-[18px] py-4 tablet:px-[22px]'
const input = 'w-full rounded-control border border-input-border bg-surface px-3 text-14 text-text pointer-coarse:text-16'
const label = 'mb-1 block text-12 font-semibold text-label'
const priorities = ['Low', 'Medium', 'High'] as const

/** Settings of the automatic reading, and the suggestions waiting for a decision. */
export function TicketSuggestions() {
  const showMessage = useShowMessage()
  const state = useLoadMeetingTickets()
  const { saveSettings } = useMeetingTickets()
  if (!state) return null

  return (
    <section aria-labelledby="ticket-suggestions" className={panel}>
      <div className="px-[18px] py-4 tablet:px-[22px]">
        <h2 id="ticket-suggestions" className="text-17 font-semibold">
          {text.title}
        </h2>
        <p className="mt-0.5 text-13 text-muted">{text.intro}</p>
        <div className="mt-3 flex items-start gap-3">
          <Switch
            label={text.auto}
            // Nothing is read while the AI is not set up. The choice is kept, and comes back with the AI.
            isOn={state.auto && state.aiReady}
            disabled={!state.aiReady}
            onToggle={() => {
              saveSettings({ auto: !state.auto })
                .then(() => showMessage(state.auto ? text.autoOff : text.autoOn))
                .catch(() => undefined)
            }}
          />
          <div className="min-w-0 text-13">
            <b className="text-14">{text.auto}</b>
            <p className="text-muted">{text.autoHint}</p>
            {!state.aiReady && <p className="text-danger">{text.errors.ai_not_set_up}</p>}
            {state.aiReady && state.auto && state.lastCheckedAt && <p className="text-muted">{text.checked(formatTime(state.lastCheckedAt))}</p>}
            {state.aiReady && state.auto && state.lastError && (
              <p className="text-danger">{text.errors[state.lastError as keyof typeof text.errors] ?? text.errors.failed}</p>
            )}
          </div>
        </div>
        <Webhook path={state.webhookPath} hasSecret={state.hasWebhookSecret} />
      </div>
      {state.meetings.length === 0 && <p className={`${row} text-14 text-muted`}>{text.none}</p>}
      {state.meetings.map((meeting) => (
        <Meeting key={meeting.noteId} meeting={meeting} aiReady={state.aiReady} />
      ))}
    </section>
  )
}

function Webhook({ path, hasSecret }: { path: string; hasSecret: boolean }) {
  const showMessage = useShowMessage()
  const { saveSettings } = useMeetingTickets()
  const [secret, setSecret] = useState('')
  const confirm = useConfirmStatus()

  return (
    <details className="mt-3 text-13">
      <summary className="cursor-pointer font-semibold text-link">{text.webhook}</summary>
      <p className="mt-2 text-muted">{text.webhookSteps}</p>
      <p className="mt-2 wrap-anywhere">
        <b>{text.address}:</b> {window.location.origin}
        {path}
      </p>
      <form
        className="mt-2 flex flex-wrap gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          confirm
            .run(() => saveSettings({ webhookSecret: secret }))
            .then(() => {
              setSecret('')
              showMessage(text.saved)
            })
            .catch(() => undefined)
        }}
      >
        <input
          type="password"
          autoComplete="off"
          aria-label={text.secret}
          placeholder={hasSecret ? text.secretSaved : text.secret}
          value={secret}
          onChange={(event) => setSecret(event.target.value)}
          className={`${input} h-10 flex-[1_1_220px]`}
        />
        <Button type="submit" size="bar" status={confirm.status} disabled={!secret.trim() && confirm.status === 'idle'}>
          {text.save}
        </Button>
      </form>
    </details>
  )
}

function Meeting({ meeting, aiReady }: { meeting: ReadMeeting; aiReady: boolean }) {
  const { retry } = useMeetingTickets()
  const { status, suggestions } = meeting

  return (
    <article className={row}>
      <h3 className="text-15 font-bold wrap-anywhere">{meeting.title}</h3>
      {status === 'queued' && <p className="mt-1 text-13 text-muted">{text.queued}</p>}
      {status === 'processing' && <p className="mt-1 text-13 text-muted">{text.processing}</p>}
      {/* Why is said once, at the top of the box. */}
      {status === 'failed' && !aiReady && <p className="mt-1 text-13 text-muted">{text.notRead}</p>}
      {status === 'failed' && aiReady && (
        <div className="mt-1.5 flex flex-wrap items-center gap-2.5 text-13">
          <span className="min-w-0 flex-1 text-danger">{text.errors[meeting.error as keyof typeof text.errors] ?? text.errors.failed}</span>
          <Button variant="secondary" size="xs" onClick={() => void retry(meeting.noteId).catch(() => undefined)}>
            {text.retry}
          </Button>
        </div>
      )}
      {meeting.summary && <p className="mt-1 text-13 text-body">{meeting.summary}</p>}
      <Points title={text.decisions} points={meeting.decisions} />
      <Points title={text.questions} points={meeting.questions} />
      {status === 'done' && suggestions.length === 0 && <p className="mt-2 text-13 text-muted">{text.noTickets}</p>}
      <ul className="mt-3 flex flex-col gap-3">
        {suggestions.map((suggestion) => (
          <li key={suggestion.id} className="rounded-box border border-border bg-inset p-3.5">
            {suggestion.status === 'pending' ? (
              <Pending suggestion={suggestion} meetingTitle={meeting.title} />
            ) : (
              <Decided suggestion={suggestion} />
            )}
          </li>
        ))}
      </ul>
    </article>
  )
}

function Points({ title, points }: { title: string; points: readonly string[] }) {
  if (points.length === 0) return null
  return (
    <div className="mt-2 text-13">
      <b>{title}</b>
      <ul className="list-disc pl-5 text-body">
        {points.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>
    </div>
  )
}

function Decided({ suggestion }: { suggestion: Suggestion }) {
  const { tenantId } = useTenant()
  const words = text.ticket

  return (
    <div className="flex flex-wrap items-center gap-2.5 text-13">
      <b className="min-w-0 flex-1 wrap-anywhere">{suggestion.title}</b>
      <span className="text-muted">{suggestion.status === 'rejected' ? words.rejected : suggestion.card && words.added(suggestion.card)}</span>
      {suggestion.card && suggestion.cardBoardId && (
        <ButtonLink variant="secondary" size="sm" to={paths.workspaceCard(tenantId, suggestion.cardBoardId, suggestion.card)}>
          {words.open}
        </ButtonLink>
      )}
    </div>
  )
}

/** A suggestion the person can change before approving it. */
function Pending({ suggestion, meetingTitle }: { suggestion: Suggestion; meetingTitle: string }) {
  const showMessage = useShowMessage()
  const { boards } = useBoards()
  const { getBoardPeople } = usePeople()
  const { approve, reject } = useMeetingTickets()
  const { isPending, run } = usePending()
  const [title, setTitle] = useState(suggestion.title)
  const [description, setDescription] = useState(suggestion.description)
  const [boardId, setBoardId] = useState(suggestion.boardId ?? '')
  const [ownerId, setOwnerId] = useState(suggestion.ownerId ?? '')
  const [priority, setPriority] = useState(suggestion.priority)
  const [due, setDue] = useState(suggestion.due ?? '')
  const [isComment, setIsComment] = useState(suggestion.existingCard !== null)
  const words = text.ticket
  const board = boards.find(({ id }) => id === boardId)
  const people = getBoardPeople(board?.memberIds ?? [])
  const isDueWrong = due !== '' && !isDueDate(due)
  const isReady = isComment || (title.trim() !== '' && board !== undefined && !isDueWrong)

  async function handleApprove() {
    if (isPending) return // a second click must not create the card twice
    try {
      await run(() =>
        approve(
          suggestion,
          { title, description, boardId, ownerId: people.some(({ id }) => id === ownerId) ? ownerId : '', priority, due, isComment },
          meetingTitle,
          text.fromMeeting,
        ),
      )
    } catch {
      // not saved: a message says so
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-1.5">
        <span className="rounded-full bg-primary-soft px-2 py-0.5 text-12 font-semibold text-link-strong capitalize">{suggestion.type}</span>
        {suggestion.warnings.map((warning) => (
          <span key={warning} className="rounded-full bg-pill-pending px-2 py-0.5 text-12 font-semibold text-pill-pending-text">
            {text.warnings[warning]}
          </span>
        ))}
        {!suggestion.ownerId && suggestion.ownerName && <span className="text-12 text-muted">“{suggestion.ownerName}”</span>}
      </div>
      {suggestion.existingCard && (
        <label className="flex items-start gap-2 text-13">
          <input type="checkbox" checked={isComment} onChange={(event) => setIsComment(event.target.checked)} className="mt-0.5 size-4" />
          {words.existing(suggestion.existingCard)}
        </label>
      )}
      <div>
        <span className={label}>{words.title}</span>
        <input aria-label={words.title} maxLength={MAX_CARD_TITLE} value={title} onChange={(event) => setTitle(event.target.value)} className={`${input} h-10`} />
      </div>
      <div>
        <span className={label}>{words.description}</span>
        <textarea
          aria-label={words.description}
          rows={3}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          className={`${input} py-2`}
        />
      </div>
      {!isComment && (
        <div className="grid grid-cols-1 gap-3 tablet:grid-cols-2">
          <div className="min-w-0">
            <span className={label}>{words.board}</span>
            <Select
              label={words.board}
              value={boardId}
              options={[{ value: '', label: words.chooseBoard }, ...boards.map(({ id, name }) => ({ value: id, label: name }))]}
              onChange={setBoardId}
            />
          </div>
          <div className="min-w-0">
            <span className={label}>{words.owner}</span>
            <Select
              label={words.owner}
              value={ownerId}
              options={[{ value: '', label: words.noOwner }, ...people.map(({ id, name }) => ({ value: id, label: name }))]}
              onChange={setOwnerId}
            />
          </div>
          <div className="min-w-0">
            <span className={label}>{words.priority}</span>
            <Select label={words.priority} value={priority} options={priorities.map((value) => ({ value, label: value }))} onChange={setPriority} />
          </div>
          <div className="min-w-0">
            <span className={label}>{words.due}</span>
            <input type="date" min={MIN_DUE} aria-label={words.due} value={due} onChange={(event) => setDue(event.target.value)} className={`${input} h-10`} />
            {isDueWrong && (
              <span role="alert" className="text-12 font-medium text-danger">
                {common.dueInvalid}
              </span>
            )}
          </div>
        </div>
      )}
      {suggestion.quotes.length > 0 && (
        <div className="text-13">
          <span className={label}>{words.evidence}</span>
          {suggestion.quotes.map((quote, index) => (
            // The lines never change or move, so their place is their identity.
            <p key={index} className="border-l-2 border-border pl-2.5 text-body wrap-anywhere">
              <b>{quote.speaker}</b> {quote.text}
            </p>
          ))}
        </div>
      )}
      <div className="flex gap-2">
        <Button size="bar" disabled={!isReady || isPending} onClick={handleApprove}>
          {isPending ? words.approving : words.approve}
        </Button>
        <Button
          variant="secondary"
          size="bar"
          disabled={isPending}
          onClick={() => {
            reject(suggestion.id)
              .then(() => showMessage(words.rejected))
              .catch(() => undefined)
          }}
        >
          {words.reject}
        </Button>
      </div>
    </div>
  )
}
