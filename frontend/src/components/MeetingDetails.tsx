import { useId, useState, type ReactNode } from 'react'
import { formatTime } from '../dates'
import { useMeeting, type GranolaNote, type Meeting } from '../hooks/useGranola'
import { fromMarkdown } from '../richContent'
import { integrations } from '../text/integrations'
import { Button } from './Button'
import { CloseIcon } from './icons'
import { RichText } from './RichText'
import { SidePanel } from './SidePanel'

const text = integrations.meeting
/** Lines shown at first; a long meeting has thousands. */
const FIRST_LINES = 100

/** A meeting: Granola's notes, who was in it, how long it took and who said what. Not stored. */
export function MeetingDetails({ note, onClose }: { note: GranolaNote; onClose: () => void }) {
  const titleId = useId()
  const { meeting, problem } = useMeeting(note.id)

  return (
    <SidePanel labelledBy={titleId} onClose={onClose} isWide>
      <div className="flex flex-none items-start gap-3 border-b border-card-border px-[18px] py-4">
        <h2 id={titleId} className="min-w-0 flex-1 text-18 font-bold wrap-anywhere">
          {note.title}
        </h2>
        <button
          type="button"
          aria-label={text.close}
          onClick={onClose}
          className="grid size-9 flex-none place-items-center rounded-control text-body hover:bg-page-tint hover:text-text pointer-coarse:size-11"
        >
          <CloseIcon size={20} />
        </button>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-[18px] py-5">
        {/* The notes as Granola wrote them: headings and points. */}
        <Section title={text.summary}>
          {note.content ? (
            <div className="text-14 leading-[1.6] wrap-anywhere [&_h3]:mt-4 [&_h3:first-child]:mt-0">
              <RichText content={fromMarkdown(note.content)} />
            </div>
          ) : (
            <p className="text-13 text-muted">{text.noSummary}</p>
          )}
        </Section>
        {meeting ? (
          <Details meeting={meeting} />
        ) : (
          <p role="status" className="text-14 text-muted">
            {problem ? integrations.problems[problem] : text.reading}
          </p>
        )}
      </div>
    </SidePanel>
  )
}

function Details({ meeting }: { meeting: Meeting }) {
  const facts = [
    [text.when, formatTime(meeting.time)],
    [text.ended, meeting.endedAt === null ? text.unknown : formatTime(meeting.endedAt)],
    [text.planned, meeting.plannedMinutes === null ? text.unknown : text.minutes(meeting.plannedMinutes)],
    [text.actual, meeting.actualMinutes === null ? text.unknown : text.about(meeting.actualMinutes)],
    [text.organiser, meeting.organiser ?? text.unknown],
    [text.noteId, meeting.id],
    [text.eventId, meeting.eventId ?? text.unknown],
  ]

  return (
    <>
      <dl className="flex flex-col gap-2.5 text-13">
        {facts.map(([label, value]) => (
          <div key={label} className="grid grid-cols-[112px_minmax(0,1fr)] gap-x-3">
            <dt className="text-muted">{label}</dt>
            <dd className="wrap-anywhere">{value}</dd>
          </div>
        ))}
      </dl>
      <Section title={text.people(meeting.people.length)}>
        {meeting.people.length === 0 && <p className="text-13 text-muted">{text.noPeople}</p>}
        <ul className="flex flex-col gap-2">
          {meeting.people.map((person) => (
            <li key={person.email} className="text-14 wrap-anywhere">
              <b className="font-semibold">{person.name ?? person.email}</b>
              {person.name && <span className="block text-12 text-muted">{person.email}</span>}
            </li>
          ))}
        </ul>
      </Section>
      <Transcript meeting={meeting} />
    </>
  )
}

function Transcript({ meeting }: { meeting: Meeting }) {
  const [isOpen, setIsOpen] = useState(false)
  const [isShowingAll, setIsShowingAll] = useState(false)
  const { transcript, lines, speakers, isCut } = meeting

  if (transcript !== 'ok') {
    return (
      <Section title={text.transcript}>
        <p className="text-13 text-muted">{transcript === 'off' ? text.transcriptOff : text.noTranscript}</p>
      </Section>
    )
  }

  if (!isOpen) {
    return (
      <Button variant="secondary" size="bar" onClick={() => setIsOpen(true)} className="flex-none">
        {text.showTranscript}
      </Button>
    )
  }

  return (
    <>
      <Section title={text.talkTime}>
        <ul className="flex flex-col gap-3">
          {speakers.map((speaker) => (
            <li key={speaker.label} className="text-13">
              <div className="flex justify-between gap-3">
                <b className="min-w-0 font-semibold wrap-anywhere">{speaker.label}</b>
                <span className="flex-none text-muted">
                  {speaker.share === null ? text.lines(speaker.lines) : text.share(speaker.share, speaker.seconds)}
                </span>
              </div>
              {speaker.share !== null && (
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-border">
                  <div className="h-full rounded-full bg-primary" style={{ width: `${speaker.share}%` }} />
                </div>
              )}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-12 text-muted">{text.estimate}</p>
      </Section>
      <Section title={text.transcript}>
        <ol className="flex flex-col gap-3">
          {(isShowingAll ? lines : lines.slice(0, FIRST_LINES)).map((line, index) => (
            // The lines never change or move, so their place is their identity.
            <li key={index} className="text-13 leading-normal wrap-anywhere">
              <b className="mr-2 font-semibold">{line.speaker}</b>
              <span className="text-body">{line.text}</span>
            </li>
          ))}
        </ol>
        {!isShowingAll && lines.length > FIRST_LINES && (
          <button type="button" onClick={() => setIsShowingAll(true)} className="mt-3 min-h-6 text-13 font-semibold text-link">
            {text.showAll(lines.length)}
          </button>
        )}
        {isCut && <p className="mt-3 text-12 text-muted">{text.cut}</p>}
      </Section>
    </>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-2.5 text-12 font-bold tracking-[.06em] text-muted uppercase">{title}</h3>
      {children}
    </section>
  )
}
