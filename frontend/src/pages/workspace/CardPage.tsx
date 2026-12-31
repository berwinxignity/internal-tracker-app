import { useBoardPaths } from '../../hooks/useBoardPaths'
import { useActiveSlide } from '../../hooks/useActiveSlide'
import { SlideMarker } from '../../components/SlideMarker'
import { useEffect, useId, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router'
import { Button } from '../../components/Button'
import { CardComments } from '../../components/CardComments'
import { CardFields } from '../../components/CardFields'
import { CardFamily } from '../../components/CardFamily'
import { CardFiles } from '../../components/CardFiles'
import { CardHelp } from '../../components/CardHelp'
import { CardHours } from '../../components/CardHours'
import { CardPrivateNote } from '../../components/CardPrivateNote'
import { CardSteps } from '../../components/CardSteps'
import { Dialog } from '../../components/Dialog'
import { LargeDialog } from '../../components/LargeDialog'
import { CloseIcon } from '../../components/icons'
import { RichText } from '../../components/RichText'
import { RichTextEditor } from '../../components/RichTextEditor'
import { formatTime } from '../../dates'
import { useBoards, type Board } from '../../hooks/useBoards'
import { useCard } from '../../hooks/useCard'
import { askForReviewNote, isReviewStage } from '../../hooks/useReviewAsk'
import { useCardBoard, type Card } from '../../hooks/useKanban'
import { usePeople, type Member } from '../../hooks/usePeople'
import { useIsWorkspaceLoaded } from '../../hooks/useIsWorkspaceLoaded'
import { useKanban } from '../../hooks/useKanban'
import { isEmptyContent, type RichContent } from '../../richContent'
import { review as reviewText } from '../../text/review'
import { cardPage as text } from '../../text/cardPage'
import { notFound, tabTitle } from '../../text/common'
import { MAX_CARD_TITLE } from '../../validation'

/** An open card, in a popup over its board. */
export function CardPage() {
  const boardPaths = useBoardPaths()
  const { boardId = '', cardId = '' } = useParams()
  const { boards, archived } = useBoards()
  const { card } = useCard(boardId, cardId)
  const board = [...boards, ...archived].find((item) => item.id === boardId)
  const movedTo = useCardBoard(cardId)
  const isLoaded = useIsWorkspaceLoaded()
  // k-3 is the card K-3.
  const sameKey = useKanban(boardId).cards.find(({ id }) => id !== cardId && id.toLowerCase() === cardId.toLowerCase())

  if (!card && sameKey) return <Navigate to={boardPaths.card(boardId, sameKey.id)} replace />
  if (!card && movedTo && movedTo !== boardId) return <Navigate to={boardPaths.card(movedTo, cardId)} replace />
  if (!isLoaded && (!board || !card)) return null
  // A board that is missing says so itself.
  if (!board) return <Navigate to={boardPaths.board(boardId)} replace />
  if (!card) return <CardNotFound boardId={boardId} cardId={cardId} />
  return <CardPopup key={card.id} board={board} card={card} />
}

function CardNotFound({ boardId, cardId }: { boardId: string; cardId: string }) {
  const navigate = useNavigate()
  const boardPaths = useBoardPaths()
  const titleId = useId()
  const back = () => navigate(boardPaths.board(boardId), { replace: true })

  return (
    <Dialog size="sm" labelledBy={titleId} onClose={back}>
      <title>{tabTitle(notFound.card.title)}</title>
      <div className="flex flex-col items-center gap-3 px-[18px] py-7 text-center">
        <h2 id={titleId} className="text-20 font-bold">
          {notFound.card.title}
        </h2>
        <p className="text-14 leading-[1.55] wrap-anywhere text-body">{notFound.card.intro(cardId)}</p>
        <Button size="bar" onClick={back}>
          {notFound.card.back}
        </Button>
      </div>
    </Dialog>
  )
}

function CardPopup({ board, card }: { board: Board; card: Card }) {
  const navigate = useNavigate()
  const boardPaths = useBoardPaths()
  const { getBoardPeople } = usePeople()
  const { details, stage } = useCard(board.id, card.id)
  const [tab, setTab] = useState<'comments' | 'activity'>('comments')
  /** Which way the new tab comes from: from the right when it is further right. */
  const [direction, setDirection] = useState<1 | -1>(1)
  const { container: tabsBox, marker: tabsMarker } = useActiveSlide<HTMLDivElement>(tab, '[aria-pressed="true"]', 'underline')
  const titleId = useId()
  const isReadOnly = board.status === 'archived'
  const people = getBoardPeople(board.memberIds)
  const close = () => navigate(boardPaths.board(board.id))
  // However it is closed, keyboard users go back to the card they were on, not to the top of the page.
  useEffect(
    () => () => {
      document.querySelector<HTMLElement>(`[data-card-id="${card.id}"] a`)?.focus()
    },
    [card.id],
  )
  const tabs = [
    { id: 'comments', label: text.comments(details.comments.filter((comment) => !comment.isDeleted).length) },
    // Users see comments only.
    ...(boardPaths.isUser ? [] : [{ id: 'activity' as const, label: text.activity }]),
  ] as const

  return (
    <LargeDialog labelledBy={titleId} onClose={close}>
      <title>{tabTitle(card.title)}</title>
      <div className="flex flex-none items-center gap-2.5 px-4 py-3 max-tablet:border-b max-tablet:border-card-border tablet:px-8 tablet:pt-5 tablet:pb-2">
        <span className="rounded-[6px] bg-page-tint px-2 py-[3px] font-[family-name:ui-monospace,Menlo,monospace] text-13 whitespace-nowrap text-body">
          {card.id}
        </span>
        <span className="min-w-0 flex-1 truncate text-13 text-muted">{board.name}</span>
        <button
          type="button"
          aria-label={text.close}
          onClick={close}
          className="grid size-9 flex-none place-items-center rounded-control text-body hover:bg-page-tint hover:text-text pointer-coarse:size-11"
        >
          <CloseIcon size={20} />
        </button>
      </div>
      {/* One scrolling page on phones. On larger screens the two columns scroll separately. */}
      <div className="relative min-h-0 flex-1 overscroll-contain [overflow-anchor:none] max-tablet:overflow-y-auto">
        <div className="flex flex-col max-tablet:min-h-full tablet:h-full tablet:flex-row">
          <div className="flex min-w-0 flex-1 flex-col divide-y divide-divider *:py-[18px] *:first:pt-0 *:last:pb-0 px-4 py-[18px] [overflow-anchor:none] tablet:relative tablet:overflow-y-auto tablet:px-8 tablet:pt-3 tablet:pb-6">
            <div>
              <Title boardId={board.id} card={card} titleId={titleId} isReadOnly={isReadOnly} />
            </div>
            {isReviewStage(stage?.name) && <ReviewNote boardId={board.id} card={card} isReadOnly={isReadOnly} />}
            <CardHelp boardId={board.id} cardId={card.id} people={people} isReadOnly={isReadOnly} />
            <Description boardId={board.id} cardId={card.id} people={people} isReadOnly={isReadOnly} />
            <CardFamily boardId={board.id} cardId={card.id} isReadOnly={isReadOnly} />
            <CardSteps boardId={board.id} cardId={card.id} isReadOnly={isReadOnly} />
            <CardFiles cardId={card.id} isReadOnly={isReadOnly} />
            <CardHours cardId={card.id} isReadOnly={isReadOnly} />
            <CardPrivateNote cardId={card.id} />
            <div>
              <div ref={tabsBox} className="relative flex gap-[18px] border-b border-border">
                <SlideMarker ref={tabsMarker} className="rounded-full bg-primary" />
                {tabs.map(({ id, label }, index) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={id === tab}
                    onClick={() => {
                      setDirection(index > tabs.findIndex((item) => item.id === tab) ? 1 : -1)
                      setTab(id)
                    }}
                    className={`h-[38px] border-b-2 border-transparent px-0.5 text-14 font-semibold max-tablet:h-11 pointer-coarse:h-11 ${
                      id === tab ? 'text-text' : 'text-muted'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div key={tab} className={direction > 0 ? 'motion-safe:animate-tab-right' : 'motion-safe:animate-tab-left'}>
              {tab === 'comments' ? (
                <CardComments boardId={board.id} cardId={card.id} people={people} isReadOnly={isReadOnly} />
              ) : (
                <ul className="pt-3">
                  {details.activity.map((entry, index) => (
                    <li key={details.activity.length - index} className="py-1.5 text-13 wrap-anywhere text-body">
                      <b className="text-text">{entry.who}</b> {entry.action}{' '}
                      {entry.result && <b className="text-text">{entry.result}</b>} · {formatTime(entry.time)}
                    </li>
                  ))}
                </ul>
              )}
              </div>
            </div>
          </div>
          <CardFields
            boardId={board.id}
            boardName={board.name}
            reminderDays={board.reminderDays}
            card={card}
            people={people}
            isReadOnly={isReadOnly}
          />
        </div>
      </div>
    </LargeDialog>
  )
}

/** What the reviewer was asked to check. Shown while the card is in review. */
function ReviewNote({ boardId, card, isReadOnly }: { boardId: string; card: Card; isReadOnly: boolean }) {
  const link = 'min-h-6 text-13 font-semibold text-link hover:text-link-hover max-tablet:min-h-10 pointer-coarse:min-h-10'
  const action = !isReadOnly && (
    <button type="button" onClick={() => askForReviewNote(boardId, card.id)} className={link}>
      {card.reviewNote ? reviewText.edit : reviewText.add}
    </button>
  )
  if (!card.reviewNote) return action ? <div>{action}</div> : null
  return (
    <div>
      <div className="rounded-box border border-card-hover bg-primary-soft px-3 py-2.5">
        <b className="block text-12 text-link-strong">{reviewText.asks(card.reviewBy ?? '')}</b>
        <p className="text-14 leading-[1.55] wrap-anywhere whitespace-pre-line">{card.reviewNote}</p>
      </div>
      {action}
    </div>
  )
}

interface TitleProps {
  boardId: string
  card: Card
  titleId: string
  isReadOnly: boolean
}

function Title({ boardId, card, titleId, isReadOnly }: TitleProps) {
  const { update } = useCard(boardId, card.id)
  const [draft, setDraft] = useState<string>()

  function save() {
    const title = draft?.trim().slice(0, MAX_CARD_TITLE).trim()
    if (title && draft !== card.title && title !== card.title) update({ title }, text.actions.title, title)
    setDraft(undefined)
  }

  if (draft !== undefined) {
    return (
      <textarea
        autoFocus
        rows={2}
        maxLength={MAX_CARD_TITLE}
        aria-label={text.title}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={save}
        onKeyDown={(event) => {
          if (event.key !== 'Enter') return
          event.preventDefault()
          save()
        }}
        className="-mx-2 w-[calc(100%+16px)] resize-none rounded-control border border-input-border bg-surface px-2 py-1 text-20 leading-[1.3] font-bold tablet:text-22"
      />
    )
  }

  return (
    <h2 id={titleId} className="text-20 leading-[1.3] font-bold wrap-anywhere tablet:text-22">
      {isReadOnly ? (
        card.title
      ) : (
        <button
          type="button"
          data-tooltip={text.editTitle}
          onClick={() => setDraft(card.title)}
          className="-mx-2 cursor-text rounded-control px-2 py-1 text-left hover:bg-inset"
        >
          {card.title}
        </button>
      )}
    </h2>
  )
}

interface DescriptionProps {
  boardId: string
  cardId: string
  people: readonly Member[]
  isReadOnly: boolean
}

function Description({ boardId, cardId, people, isReadOnly }: DescriptionProps) {
  const { details, setDescription } = useCard(boardId, cardId)
  const [draft, setDraft] = useState<RichContent>()
  /** The description as it was when editing began. */
  const [started, setStarted] = useState<RichContent>()
  const { description } = details
  const hasDescription = !isEmptyContent(description)

  async function save() {
    const mine = draft
    setDraft(undefined)
    // Not saved: the words come back, to be saved again or copied.
    if (mine && !(await setDescription(mine, started ?? description))) {
      setStarted(undefined)
      setDraft(mine)
    }
  }

  return (
    <div>
      <div className="mb-2 flex items-center justify-between text-12 font-bold tracking-[.06em] text-muted uppercase">
        {text.description}
      </div>
      {draft !== undefined ? (
        <>
          <RichTextEditor
            shouldFocus
            label={text.description}
            initialContent={draft}
            people={people}
            heightClass="min-h-32"
            onChange={setDraft}
            onSubmit={save}
          />
          <div className="mt-2 flex justify-end gap-2">
            <Button variant="secondary" size="xs" onClick={() => setDraft(undefined)}>
              {text.cancel}
            </Button>
            <Button size="xs" onClick={save}>
              {text.save}
            </Button>
          </div>
        </>
      ) : (
        <>
          {hasDescription && (
            <div className="text-14 leading-[1.65] wrap-anywhere text-label">
              <RichText content={description} />
            </div>
          )}
          {!isReadOnly && (
            <button
              type="button"
              onClick={() => {
                setStarted(description)
                setDraft(description)
              }}
              className="mt-1.5 min-h-6 text-13 font-semibold text-link hover:text-link-hover max-tablet:min-h-10 pointer-coarse:min-h-10"
            >
              {hasDescription ? text.editDescription : text.noDescription}
            </button>
          )}
        </>
      )}
    </div>
  )
}
