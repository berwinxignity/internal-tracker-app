import { useId, useState, type SubmitEvent } from 'react'
import { Button } from '../../components/Button'
import { ButtonLink } from '../../components/ButtonLink'
import { Dialog } from '../../components/Dialog'
import { ErrorMessage } from '../../components/ErrorMessage'
import { MeetingDetails } from '../../components/MeetingDetails'
import { CheckIcon } from '../../components/icons'
import { Select } from '../../components/Select'
import { TicketSuggestions } from '../../components/TicketSuggestions'
import { TextField } from '../../components/TextField'
import { formatClock, formatTime, toDay } from '../../dates'
import { formatDate } from '../../formatDate'
import { useGranola, useLoadGranola, type GranolaNote } from '../../hooks/useGranola'
import { useIsAiReady, useSuggestTickets } from '../../hooks/useMeetingTickets'
import { usePending } from '../../hooks/usePending'
import { useShowMessage } from '../../hooks/useShowMessage'
import { useTenant } from '../../hooks/useTenant'
import { paths } from '../../paths'
import { fromMarkdown, toPreviewLines } from '../../richContent'
import { integrations as text } from '../../text/integrations'
import { meetingTickets as meetingText } from '../../text/meetingTickets'
import { tabTitle } from '../../text/common'

const panel = 'rounded-panel border border-card-border bg-surface'
/** Lines of a note shown in the list; "Meeting details" has all of it. */
const PREVIEW_LINES = 3

/** Apps connected to one workspace. Workspace Admins only. */
export function IntegrationsPage() {
  useLoadGranola()
  const { isKnown, connection, notes, isReading, problem, refresh } = useGranola()

  return (
    <main className="flex w-full max-w-[920px] flex-col gap-[18px] px-4 pt-[18px] pb-7 tablet:gap-6 tablet:px-6 tablet:pt-6 tablet:pb-9 desktop:px-8 desktop:pt-7 desktop:pb-10">
      <title>{tabTitle(text.title)}</title>
      <div>
        <h1 className="text-22 font-bold tracking-[-.01em] tablet:text-26">{text.title}</h1>
        <p className="mt-1.5 text-14 text-muted max-tablet:hidden">{text.intro}</p>
      </div>
      {isKnown && <GranolaBox />}
      {problem && (
        <ErrorMessage>{text.problems[problem]}</ErrorMessage>
      )}
      {connection && <TicketSuggestions />}
      {connection && (
        <section aria-labelledby="granola-notes" aria-busy={isReading} className={panel}>
          <div className="border-b border-divider px-[18px] py-4 tablet:px-[22px]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="granola-notes" className="text-17 font-semibold">
                {text.notes.title}
              </h2>
              <span className="flex items-center gap-3">
                {(notes.length > 0 || !isReading) && <span className="text-13 text-muted">{text.notes.count(notes.length)}</span>}
                <Button variant="secondary" size="xs" disabled={isReading} onClick={() => void refresh()}>
                  {text.notes.refresh}
                </Button>
              </span>
            </div>
            <p className="mt-0.5 text-13 text-muted">{text.notes.intro}</p>
          </div>
          {notes.length === 0 && !problem && isReading && <NotesPlaceholder />}
          {notes.length === 0 && !problem && !isReading && (
            <p role="status" className="px-[18px] py-4 text-14 text-muted tablet:px-[22px]">
              {text.notes.none}
            </p>
          )}
          <ul>
            {notes.map((note) => (
              <NoteRow key={note.id} note={note} />
            ))}
          </ul>
        </section>
      )}
    </main>
  )
}

function GranolaBox() {
  const showMessage = useShowMessage()
  const { connection, disconnect } = useGranola()
  const [isConnecting, setIsConnecting] = useState(false)
  const words = text.granola

  return (
    <section className={`${panel} flex flex-wrap items-center gap-3 p-[18px] tablet:gap-3.5 tablet:p-[22px]`}>
      <span
        aria-hidden="true"
        className="grid size-10 flex-none place-items-center rounded-box bg-success-soft text-17 font-bold text-success"
      >
        G
      </span>
      <div className="min-w-0 flex-[1_1_220px]">
        <div className="flex flex-wrap items-center gap-2">
          <b className="text-15">{words.name}</b>
          {connection && (
            <span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2 py-0.5 text-12 font-semibold text-success">
              <CheckIcon size={12} />
              {words.connected}
            </span>
          )}
        </div>
        <div className="mt-0.5 text-13 wrap-anywhere text-muted">
          {connection
            ? words.connectedBy(connection.connectedBy, formatDate(toDay(connection.connectedAt)), connection.keyEnding)
            : words.about}
        </div>
      </div>
      {connection ? (
        <Button
          variant="dangerOutline"
          size="bar"
          className="flex-none max-tablet:h-9 max-tablet:px-3 max-tablet:text-13"
          onClick={() => {
            disconnect()
              .then(() => showMessage(words.disconnected))
              .catch(() => undefined) // not saved: a message says so
          }}
        >
          {words.disconnect}
        </Button>
      ) : (
        <Button size="bar" className="flex-none max-tablet:h-9 max-tablet:px-3 max-tablet:text-13" onClick={() => setIsConnecting(true)}>
          {words.connect}
        </Button>
      )}
      {isConnecting && (
        <ConnectDialog
          onClose={() => setIsConnecting(false)}
          onConnected={() => {
            setIsConnecting(false)
            showMessage(text.connectDialog.done)
          }}
        />
      )}
    </section>
  )
}

function ConnectDialog({ onClose, onConnected }: { onClose: () => void; onConnected: () => void }) {
  const { connect } = useGranola()
  const { isPending, run } = usePending()
  const [apiKey, setApiKey] = useState('')
  const [error, setError] = useState<string>()
  const titleId = useId()
  const words = text.connectDialog

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isPending) return
    if (!apiKey.trim()) return setError(words.keyRequired)
    const problem = await run(() => connect(apiKey))
    if (problem) setError(text.problems[problem])
    else onConnected()
  }

  return (
    <Dialog size="sm" labelledBy={titleId} onClose={onClose}>
      <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4 px-[18px] py-6 tablet:px-7 tablet:py-[26px]">
        <div>
          <h2 id={titleId} className="text-19 font-bold">
            {words.title}
          </h2>
          <p className="mt-1.5 text-14 leading-[1.55] text-body">{words.intro}</p>
        </div>
        <TextField
          data-autofocus
          fieldSize="sm"
          label={words.key}
          type="password"
          autoComplete="off"
          value={apiKey}
          error={error}
          onChange={(event) => {
            setApiKey(event.target.value)
            setError(undefined)
          }}
        />
        <div className="flex flex-col-reverse justify-end gap-2.5 tablet:flex-row">
          <Button variant="secondary" size="bar" onClick={onClose}>
            {words.cancel}
          </Button>
          <Button type="submit" size="bar" disabled={isPending}>
            {isPending ? words.connecting : words.submit}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}

function NoteRow({ note }: { note: GranolaNote }) {
  const { tenantId } = useTenant()
  const showMessage = useShowMessage()
  const { boards, getCard, createCard } = useGranola()
  const { isPending, run } = usePending()
  const [boardId, setBoardId] = useState('')
  const [isShowingMeeting, setIsShowingMeeting] = useState(false)
  const suggestTickets = useSuggestTickets()
  const isAiReady = useIsAiReady()
  const made = getCard(note)
  const words = text.notes

  async function create() {
    if (isPending) return // a second click must not add the card twice
    if (!boardId) return showMessage(text.notes.chooseBoard)
    const board = boards.find(({ id }) => id === boardId)
    try {
      const card = await run(() => createCard(note, boardId))
      if (card && board) showMessage(words.created(card.id, board.name))
    } catch {
      // not saved: a message says so
    }
  }

  return (
    <li className="flex flex-col gap-3 border-b border-divider px-[18px] py-4 last:border-b-0 tablet:px-[22px]">
      <div className="min-w-0">
        <b className="text-15 wrap-anywhere">{note.title}</b>
        <div className="mt-0.5 text-12 text-muted">
          {words.meeting(formatTime(note.time), note.actualMinutes, note.minutes, note.attendees.length)}
          {note.endedAt && ` · ${words.ended(formatClock(note.endedAt))}`}
          {note.url && (
            <>
              {' · '}
              <a href={note.url} target="_blank" rel="noopener noreferrer" className="text-link hover:text-link-hover">
                {words.openNote}
              </a>
            </>
          )}
        </div>
        <div className="mt-1.5 text-13 leading-normal text-body">
          {toPreviewLines(fromMarkdown(note.content), PREVIEW_LINES).map((line, index) => (
            // The lines of one note never move, so their place is their identity.
            <p key={index} className={`flex gap-1.5 ${line.kind === 'heading' ? 'font-semibold' : ''}`}>
              {line.kind === 'item' && <span aria-hidden="true">•</span>}
              <span className="min-w-0 truncate">{line.text}</span>
            </p>
          ))}
        </div>
        <Button variant="secondary" size="xs" className="mt-2.5 pointer-coarse:h-10" onClick={() => setIsShowingMeeting(true)}>
          {text.meeting.open}
        </Button>
        <Button
          variant="secondary"
          size="xs"
          className="mt-2.5 ml-2 pointer-coarse:h-10"
          onClick={() => {
            if (!isAiReady) return showMessage(meetingText.errors.ai_not_set_up)
            suggestTickets(note.id)
              .then(() => showMessage(text.notes.suggesting))
              .catch(() => undefined) // not saved: a message says so
          }}
        >
          {text.notes.suggest}
        </Button>
        {isShowingMeeting && <MeetingDetails note={note} onClose={() => setIsShowingMeeting(false)} />}
      </div>
      {made ? (
        <div className="flex flex-wrap items-center gap-2.5 rounded-box bg-success-box px-3 py-2 text-13 text-success">
          <CheckIcon size={16} />
          <span className="min-w-0 flex-1 wrap-anywhere">{words.created(made.card.id, made.board.name)}</span>
          <ButtonLink variant="secondary" size="sm" to={paths.workspaceCard(tenantId, made.board.id, made.card.id)}>
            {words.open}
          </ButtonLink>
        </div>
      ) : boards.length === 0 ? (
        <p className="text-13 text-muted">{words.noBoards}</p>
      ) : (
        <div className="flex flex-wrap items-center gap-2.5">
          <Select
            label={words.boardFor(note.title)}
            value={boardId}
            options={[{ value: '', label: words.choose }, ...boards.map(({ id, name }) => ({ value: id, label: name }))]}
            onChange={setBoardId}
            className="flex-[1_1_220px] tablet:max-w-[320px]"
          />
          <Button size="bar" disabled={isPending} className="max-tablet:flex-[1_1_100%]" onClick={create}>
            {isPending ? words.creating : words.create}
          </Button>
        </div>
      )}
    </li>
  )
}

/** Grey rows in the shape of notes, while Granola is being asked. */
function NotesPlaceholder() {
  return (
    <div role="status">
      <span className="sr-only">{text.notes.reading}</span>
      {[1, 2, 3].map((row) => (
        <div key={row} aria-hidden="true" className="animate-pulse border-t border-divider px-[18px] py-4 first-of-type:border-t-0 motion-reduce:animate-none tablet:px-[22px]">
          <div className="h-4 w-2/5 rounded-control bg-border" />
          <div className="mt-2 h-3 w-4/5 rounded-control bg-border" />
        </div>
      ))}
    </div>
  )
}
