import { useRef, useState, type ReactNode, type RefObject } from 'react'
import { formatTime, timeAgo } from '../dates'
import { useCard, type Comment, type CommentImage } from '../hooks/useCard'
import { useCommentDraft } from '../hooks/useCommentDraft'
import { useAddCard, useKanban } from '../hooks/useKanban'
import { usePeople, type Member } from '../hooks/usePeople'
import { useShowMessage } from '../hooks/useShowMessage'
import { fromText, isEmptyContent, isSameContent, toPlainText, type RichContent } from '../richContent'
import { cardPage } from '../text/cardPage'
import { pins as pinText } from '../text/pins'
import { review as reviewText } from '../text/review'
import { MAX_CARD_TITLE } from '../validation'
import { personal as personalText } from '../text/personal'
import { Button } from './Button'
import { AttachIcon, CloseIcon, LikeIcon, PencilIcon, PlusIcon, ReactIcon, ReplyIcon, TrashIcon } from './icons'
import { PersonAvatar } from './PersonAvatar'
import { PinnedImage } from './PinnedImage'
import { PinViewer } from './PinViewer'
import { RichText } from './RichText'
import { SavedRepliesDialog } from './SavedRepliesDialog'
import { RichTextEditor, type Editor } from './RichTextEditor'

const text = cardPage.comment
const IMAGE_LIMIT_BYTES = 10 * 1024 * 1024
const imageTypes = ['image/png', 'image/jpeg']
const emojis = ['👍', '❤️', '😂', '🎉', '👀', '✅']
const FLASH_MS = 1600

const toPreview = (comment: Comment) => toPlainText(comment.text) || (comment.image ? pinText.imageOnly : '')

interface CardCommentsProps {
  boardId: string
  cardId: string
  /** People with access to the board, who can be mentioned. */
  people: readonly Member[]
  isReadOnly: boolean
}

export function CardComments({ boardId, cardId, people, isReadOnly }: CardCommentsProps) {
  const { details, addComment } = useCard(boardId, cardId)
  const { currentPerson } = usePeople()
  const draft = useCommentDraft(cardId)
  const [replyToId, setReplyId] = useState(() => draft.read().replyTo)
  const setReplyToId = (id: number | undefined) => {
    setReplyId(id)
    draft.keep({ replyTo: id })
  }
  const [flashId, setFlashId] = useState<number>()
  const composerRef = useRef<Editor>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const find = (id?: number) => details.comments.find((comment) => comment.id === id)
  const replyTo = find(replyToId)

  function jumpTo(id: number) {
    const isCalm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    listRef.current
      ?.querySelector(`[data-comment-id="${id}"]`)
      ?.scrollIntoView({ block: 'center', behavior: isCalm ? 'auto' : 'smooth' })
    setFlashId(id)
    setTimeout(() => setFlashId(undefined), FLASH_MS)
  }

  return (
    <div>
      {!isReadOnly && (
        <div className="flex gap-3 pt-3.5 pb-1.5">
          <PersonAvatar {...currentPerson} className="size-9 text-12 font-bold max-tablet:hidden" />
          <div className="min-w-0 flex-1">
            {replyTo && (
              <div className="mb-2 flex items-center gap-2.5 rounded-control border border-card-hover bg-primary-soft px-2.5 py-2 text-13">
                <span className="w-[3px] self-stretch rounded-full bg-primary" />
                <span className="min-w-0 flex-1">
                  <b className="block text-12 text-link-strong">{text.replyingTo(replyTo.author.name)}</b>
                  <span className="block truncate text-body">{toPreview(replyTo)}</span>
                </span>
                <IconButton label={text.cancelReply} onClick={() => setReplyToId(undefined)}>
                  <CloseIcon size={16} />
                </IconButton>
              </div>
            )}
            <Composer
              cardId={cardId}
              editorRef={composerRef}
              people={people}
              submitLabel={replyTo ? text.reply : text.post}
              onSubmit={async (value, image) => {
                const to = replyTo?.id
                setReplyToId(undefined)
                const isSaved = await addComment(value, to, image)
                if (!isSaved) setReplyToId(to)
                return isSaved
              }}
            />
          </div>
        </div>
      )}
      <div ref={listRef}>
        {details.comments.length === 0 && <p className="py-4 text-14 text-muted">{text.none}</p>}
        {[...details.comments].reverse().map((comment) => (
          <CommentItem
            key={comment.id}
            boardId={boardId}
            cardId={cardId}
            comment={comment}
            original={find(comment.replyTo)}
            people={people}
            isReadOnly={isReadOnly}
            isFlashing={comment.id === flashId}
            onJump={jumpTo}
            onReply={() => {
              setReplyToId(comment.id)
              composerRef.current?.commands.focus()
            }}
          />
        ))}
      </div>
    </div>
  )
}

const textButton = 'font-semibold text-link hover:text-link-hover max-tablet:py-2 pointer-coarse:py-2'

interface ComposerProps {
  cardId: string
  editorRef: RefObject<Editor | null>
  people: readonly Member[]
  submitLabel: string
  /** false: not saved. */
  onSubmit: (content: RichContent, image: CommentImage | undefined) => Promise<boolean>
}

function Composer({ cardId, editorRef, people, submitLabel, onSubmit }: ComposerProps) {
  const kept = useCommentDraft(cardId)
  const [initialContent] = useState(() => kept.read().content)
  const [draft, setDraft] = useState(initialContent)
  const [image, setPicture] = useState(() => kept.read().image)
  const setImage = (next: CommentImage | undefined) => {
    setPicture(next)
    kept.keep({ image: next })
  }
  const [isPinning, setIsPinning] = useState(false)
  const [isChoosingReply, setIsChoosingReply] = useState(false)
  const [error, setError] = useState('')
  const { currentPerson } = usePeople()
  const fileRef = useRef<HTMLInputElement>(null)
  const canSubmit = image !== undefined || (draft !== undefined && !isEmptyContent(draft))

  // Kept as a data address: that is what is sent to the backend.
  function attach(file: File) {
    if (!imageTypes.includes(file.type) || file.size > IMAGE_LIMIT_BYTES) return setError(pinText.error)
    setError('')
    const reader = new FileReader()
    reader.onload = () => {
      setImage({ src: String(reader.result), pins: [] })
      setIsPinning(true)
    }
    reader.onerror = () => setError(pinText.error)
    reader.readAsDataURL(file)
  }

  function removeImage() {
    setImage(undefined)
  }

  async function submit() {
    if (!canSubmit) return
    const content = draft ?? fromText('')
    const sent = image
    setPicture(undefined)
    editorRef.current?.commands.clearContent(true)
    // After clearing, which reports the empty text.
    kept.clear()
    if (await onSubmit(content, sent)) return
    // Not saved: the words and the picture come back.
    kept.keep({ content, image: sent })
    setImage(sent)
    editorRef.current?.commands.setContent(content, { emitUpdate: true })
  }

  return (
    <>
      <RichTextEditor
        ref={editorRef}
        label={text.write}
        placeholder={text.placeholder}
        people={people}
        heightClass="min-h-16"
        initialContent={initialContent}
        onChange={(content) => {
          setDraft(content)
          kept.keep({ content })
        }}
        onSubmit={submit}
      />
      {image && (
        <PinnedImage
          src={image.src}
          alt={pinText.toAttach}
          pins={image.pins}
          label={pinText.edit}
          className="max-w-[300px]"
          onOpen={() => setIsPinning(true)}
        >
          {pinText.count(image.pins.length)} ·{' '}
          <button type="button" onClick={() => setIsPinning(true)} className={textButton}>
            {pinText.edit}
          </button>{' '}
          ·{' '}
          <button type="button" onClick={removeImage} className={textButton}>
            {pinText.removeImage}
          </button>
        </PinnedImage>
      )}
      {error && (
        <p role="alert" className="mt-2 text-13 font-medium text-danger">
          {error}
        </p>
      )}
      {isChoosingReply && (
        <SavedRepliesDialog
          onClose={() => setIsChoosingReply(false)}
          onUse={(body) => {
            setIsChoosingReply(false)
            // As text, never as HTML: a reply may hold code.
            editorRef.current?.chain().focus('end').insertContent(fromText(body).content ?? []).run()
          }}
        />
      )}
      {isPinning && image && (
        <PinViewer
          image={image}
          person={currentPerson}
          title={pinText.yourImage}
          subtitle={pinText.notPosted(image.pins.length)}
          alt={pinText.yourImageAlt}
          onChange={(pins) => setImage({ ...image, pins })}
          onClose={() => setIsPinning(false)}
        />
      )}
      <div className="mt-2 flex items-center justify-between gap-2.5">
        <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <input
            ref={fileRef}
            type="file"
            hidden
            accept={imageTypes.join(',')}
            onChange={(event) => {
              const file = event.target.files?.[0]
              event.target.value = '' // So the same file can be chosen again.
              if (file) attach(file)
            }}
          />
          {!image && (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex h-[34px] items-center gap-1.5 rounded-control border border-input-border bg-surface px-2.5 text-13 font-semibold text-label hover:bg-inset hover:text-text max-tablet:h-10 pointer-coarse:h-10"
            >
              <AttachIcon size={16} />
              {pinText.attach}
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsChoosingReply(true)}
            className="inline-flex h-[34px] items-center rounded-control border border-input-border bg-surface px-2.5 text-13 font-semibold text-label hover:bg-inset hover:text-text max-tablet:h-10 pointer-coarse:h-10"
          >
            {personalText.replies}
          </button>
          <span className="text-12 text-muted">{pinText.rules}</span>
        </span>
        <Button size="xs" className="max-tablet:h-10 pointer-coarse:h-10" disabled={!canSubmit} onClick={submit}>
          {submitLabel}
        </Button>
      </div>
    </>
  )
}

interface IconButtonProps {
  label: string
  title?: string
  isPressed?: boolean
  isDanger?: boolean
  onClick: () => void
  children: ReactNode
}

function IconButton({ label, title = label, isPressed, isDanger, onClick, children }: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={isPressed}
      data-tooltip={title}
      onClick={onClick}
      className={`inline-flex h-8 min-w-8 flex-none items-center justify-center gap-[5px] rounded-control px-[7px] text-13 font-semibold max-tablet:h-10 max-tablet:min-w-10 pointer-coarse:h-10 pointer-coarse:min-w-10 ${
        isDanger ? 'text-body hover:bg-danger-soft hover:text-danger' : 'hover:bg-page-tint'
      } ${isPressed ? 'text-link-strong' : 'text-body'}`}
    >
      {children}
    </button>
  )
}

interface CommentItemProps {
  boardId: string
  cardId: string
  comment: Comment
  /** The comment this one replies to. */
  original: Comment | undefined
  people: readonly Member[]
  isReadOnly: boolean
  isFlashing: boolean
  onJump: (id: number) => void
  onReply: () => void
}

function CommentItem({
  boardId,
  cardId,
  comment,
  original,
  people,
  isReadOnly,
  isFlashing,
  onJump,
  onReply,
}: CommentItemProps) {
  const { editComment, deleteComment, toggleLike, toggleReaction, addNote } = useCard(boardId, cardId)
  const { stages } = useKanban(boardId)
  const addCard = useAddCard()
  const showMessage = useShowMessage()
  const [isMaking, setIsMaking] = useState(false)
  const { currentPerson, isFormer } = usePeople()
  const [mode, setMode] = useState<'edit' | 'react' | 'delete' | 'image'>()
  const [draft, setDraft] = useState(comment.text)
  const { author, likes, image } = comment
  const isMine = author.name === currentPerson.name
  const isLiked = likes.includes(currentPerson.name)
  const reactions = Object.entries(comment.reactions).filter(([, names]) => names.length > 0)
  const close = () => setMode(undefined)

  // The new card takes its title from the words, so a picture alone cannot make one.
  const words = toPlainText(comment.text).slice(0, MAX_CARD_TITLE).trim()

  /** A problem mentioned in a comment becomes its own card, in the first stage of this board. */
  async function makeCard() {
    const first = stages[0]
    if (!first || isMaking) return // a second click must not add the card twice
    setIsMaking(true)
    try {
      const made = await addCard(boardId, { title: words, stageId: first.id, assigneeIds: [], fromCard: cardId }, comment.text)
      addNote(reviewText.madeActivity, made.id)
      showMessage(reviewText.made(made.id, first.name))
    } catch {
      // Not saved (a message says so).
    }
    setIsMaking(false)
  }

  // A picture needs no words.
  const canSave = image !== undefined || !isEmptyContent(draft)

  function saveEdit() {
    if (!canSave) return
    if (!isSameContent(draft, comment.text)) editComment(comment.id, draft)
    close()
  }

  return (
    <article
      data-comment-id={comment.id}
      className={`flex gap-2.5 rounded-panel px-1 py-3.5 transition-colors duration-[400ms] tablet:gap-3.5 tablet:px-2.5 tablet:py-4 ${
        isFlashing ? 'bg-comment-flash' : ''
      }`}
    >
      <PersonAvatar {...author} photo={isMine ? currentPerson.photo : null} className="size-9 text-12 font-bold" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2 text-13 text-muted">
          <b className="text-15 text-text">{isFormer(author.name) ? text.former(author.name) : author.name}</b>
          <span data-tooltip={formatTime(comment.time)}>{timeAgo(comment.time)}</span>
          {comment.isEdited && !comment.isDeleted && <span>{text.edited}</span>}
        </div>
        {original && (
          <button
            type="button"
            aria-label={text.goTo(original.author.name)}
            onClick={() => onJump(original.id)}
            className="mt-2 flex w-full max-w-[520px] flex-col gap-0.5 rounded-control bg-page-tint px-3 py-2 text-left shadow-[inset_3px_0_0_var(--color-primary)] hover:bg-border"
          >
            <b className="text-12 text-link-strong">{original.author.name}</b>
            <span className="max-w-full truncate text-13 text-body">
              {original.isDeleted ? text.originalDeleted : toPreview(original)}
            </span>
          </button>
        )}
        {comment.isDeleted && <p className="mt-2 text-15 text-muted italic">{text.deleted}</p>}
        {!comment.isDeleted && mode !== 'edit' && !isEmptyContent(comment.text) && (
          <div className="mt-2 text-15 leading-[1.55] wrap-anywhere">
            <RichText content={comment.text} />
          </div>
        )}
        {image && mode !== 'edit' && (
          <PinnedImage
            src={image.src}
            alt={pinText.attachedBy(author.name)}
            pins={image.pins}
            label={pinText.open(image.pins.length)}
            className="max-w-[520px]"
            onOpen={() => setMode('image')}
          >
            {pinText.openHint(image.pins.length)}
          </PinnedImage>
        )}
        {image && mode === 'image' && (
          <PinViewer
            image={image}
            person={author}
            title={author.name}
            subtitle={pinText.posted(image.pins.length, timeAgo(comment.time))}
            alt={pinText.attachedBy(author.name)}
            onReply={
              isReadOnly
                ? undefined
                : () => {
                    close()
                    onReply()
                  }
            }
            onClose={close}
          />
        )}
        {mode === 'edit' && (
          <div className="mt-2">
            <RichTextEditor
              shouldFocus
              label={text.editLabel}
              initialContent={comment.text}
              people={people}
              heightClass="min-h-16"
              onChange={setDraft}
              onSubmit={saveEdit}
            />
            <div className="mt-2 flex justify-end gap-2">
              <Button variant="secondary" size="xs" onClick={close}>
                {cardPage.cancel}
              </Button>
              <Button size="xs" disabled={!canSave} onClick={saveEdit}>
                {cardPage.save}
              </Button>
            </div>
          </div>
        )}
        {reactions.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {reactions.map(([emoji, names]) => (
              <button
                key={emoji}
                type="button"
                data-tooltip={names.join(', ')}
                aria-pressed={names.includes(currentPerson.name)}
                disabled={isReadOnly}
                onClick={() => toggleReaction(comment.id, emoji)}
                className={`inline-flex h-7 items-center gap-[5px] rounded-full border px-[9px] text-13 font-semibold max-tablet:h-9 pointer-coarse:h-9 ${
                  names.includes(currentPerson.name)
                    ? 'border-card-hover bg-primary-soft text-link-strong'
                    : 'border-border bg-surface text-label'
                }`}
              >
                {emoji} {names.length}
              </button>
            ))}
          </div>
        )}
        {!isReadOnly && !comment.isDeleted && mode !== 'edit' && (
          <div className="mt-2.5 -ml-[7px] flex flex-wrap items-center gap-1.5">
            <IconButton label={text.reply} onClick={onReply}>
              <ReplyIcon size={19} />
            </IconButton>
            <IconButton
              label={text.like}
              title={likes.length > 0 ? text.likedBy(likes.join(', ')) : text.like}
              isPressed={isLiked}
              onClick={() => toggleLike(comment.id)}
            >
              <LikeIcon size={19} />
              {likes.length > 0 && likes.length}
            </IconButton>
            <IconButton label={text.react} onClick={() => setMode(mode === 'react' ? undefined : 'react')}>
              <ReactIcon size={19} />
            </IconButton>
            {words && (
              <IconButton label={reviewText.make} onClick={makeCard}>
                <PlusIcon size={19} />
              </IconButton>
            )}
            {isMine && (
              <IconButton
                label={text.edit}
                onClick={() => {
                  setDraft(comment.text)
                  setMode('edit')
                }}
              >
                <PencilIcon size={18} />
              </IconButton>
            )}
            {/* A Workspace Admin can delete anyone's comment. */}
            <IconButton label={text.delete} isDanger onClick={() => setMode('delete')}>
              <TrashIcon size={18} />
            </IconButton>
          </div>
        )}
        {mode === 'react' && (
          <div
            role="group"
            aria-label={text.reactions}
            className="mt-1.5 inline-flex gap-0.5 rounded-full border border-border bg-surface p-1 shadow-[0_8px_20px_var(--color-menu-shadow)]"
          >
            {emojis.map((emoji) => (
              <button
                key={emoji}
                type="button"
                aria-label={text.reactWith(emoji)}
                onClick={() => {
                  toggleReaction(comment.id, emoji)
                  close()
                }}
                className="size-[34px] rounded-full text-18 hover:bg-page-tint max-tablet:size-10"
              >
                {emoji}
              </button>
            ))}
          </div>
        )}
        {mode === 'delete' && (
          <div className="mt-2.5 flex flex-wrap items-center justify-end gap-2.5 rounded-box border border-danger-border bg-danger-soft px-3 py-2.5 text-13 text-alert-text">
            <span className="flex-[1_1_160px]">{text.confirmDelete}</span>
            <Button variant="secondary" size="xs" onClick={close}>
              {cardPage.cancel}
            </Button>
            <Button
              variant="danger"
              size="xs"
              onClick={() => {
                deleteComment(comment.id)
                close()
              }}
            >
              {text.delete}
            </Button>
          </div>
        )}
      </div>
    </article>
  )
}
