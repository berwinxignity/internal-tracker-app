import { useId, useState, type ComponentProps, type ReactNode } from 'react'
import { Navigate, useBlocker, useNavigate, useParams } from 'react-router'
import { BoardTile } from '../../components/BoardTile'
import { Button } from '../../components/Button'
import { DiscardDialog } from '../../components/DiscardDialog'
import { CloseIcon, LinkIcon, PlusIcon } from '../../components/icons'
import { SidePanel } from '../../components/SidePanel'
import { TextField } from '../../components/TextField'
import { formatDate } from '../../formatDate'
import { useBoardAbout } from '../../hooks/useBoardAbout'
import { useBoards, type Board } from '../../hooks/useBoards'
import { useShowMessage } from '../../hooks/useShowMessage'
import { useIsWorkspaceLoaded } from '../../hooks/useIsWorkspaceLoaded'
import { useTenant } from '../../hooks/useTenant'
import { paths } from '../../paths'
import { boardAbout as text } from '../../text/boardAbout'

const MAX_LINKS = 20
const iconButton =
  'grid size-9 flex-none place-items-center rounded-control text-body hover:bg-page-tint hover:text-text pointer-coarse:size-11'

/** The "About this board" panel, over the board. */
export function BoardAboutPage() {
  const { tenantId } = useTenant()
  const { boardId } = useParams()
  const { boards, archived } = useBoards()
  const isLoaded = useIsWorkspaceLoaded()
  const board = [...boards, ...archived].find((item) => item.id === boardId)

  if (!isLoaded && !board) return null
  if (!board) return <Navigate to={paths.workspaceBoards(tenantId)} replace />
  return <AboutPanel board={board} />
}

/** What is being edited. The rules are one text, with a rule on each line. */
interface Draft {
  purpose: string
  rules: string
  links: readonly { name: string; address: string }[]
  contact: string
}

function AboutPanel({ board }: { board: Board }) {
  const navigate = useNavigate()
  const { tenantId } = useTenant()
  const { about, saveAbout } = useBoardAbout(board.id, board.name)
  const showMessage = useShowMessage()
  const [draft, setDraft] = useState<Draft>()
  const titleId = useId()
  const saved: Draft = {
    purpose: about.purpose,
    rules: about.rules.join('\n'),
    links: about.links,
    contact: about.contact,
  }
  const isChanged = draft !== undefined && JSON.stringify(draft) !== JSON.stringify(saved)
  // Also asks when the browser's Back button is used.
  const blocker = useBlocker(isChanged)
  const close = () => void navigate(paths.workspaceBoard(tenantId, board.id), { preventScrollReset: true })

  function save() {
    if (!draft) return
    saveAbout({
      purpose: draft.purpose.trim(),
      rules: draft.rules
        .split('\n')
        .map((rule) => rule.trim())
        .filter(Boolean),
      links: draft.links
        .map(({ name, address }) => ({ name: name.trim() || address.trim(), address: address.trim() }))
        .filter(({ address }) => address),
      contact: draft.contact.trim(),
    })
    setDraft(undefined)
    showMessage(text.saved)
  }

  return (
    <SidePanel isWide labelledBy={titleId} onClose={close}>
      <div className="flex items-center gap-2.5 border-b border-card-border px-[18px] py-4">
        <BoardTile board={board} />
        <h2 id={titleId} className="min-w-0 flex-1 text-17 font-bold">
          {text.title}
        </h2>
        {!draft && board.status !== 'archived' && (
          <Button
            variant="secondary"
            size="xs"
            className="hover:bg-inset pointer-coarse:h-10"
            onClick={() => setDraft(saved)}
          >
            {text.edit}
          </Button>
        )}
        <button type="button" aria-label={text.close} onClick={close} className={iconButton}>
          <CloseIcon size={20} />
        </button>
      </div>
      <div className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-[22px] pt-2 pb-5">
        {draft ? <AboutForm draft={draft} onChange={setDraft} /> : <AboutText board={board} />}
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-card-border px-[18px] py-3.5 text-12 text-muted">
        {draft ? (
          <>
            <span className="mr-auto">{text.readers}</span>
            <Button variant="secondary" size="bar" onClick={() => setDraft(undefined)}>
              {text.cancel}
            </Button>
            <Button size="bar" onClick={save}>
              {text.save}
            </Button>
          </>
        ) : (
          <span className="mr-auto">
            {about.edited ? text.lastEdited(about.edited.by, formatDate(about.edited.on)) : text.adminsOnly}
          </span>
        )}
      </div>
      {blocker.state === 'blocked' && (
        <DiscardDialog body={text.unsaved} onKeep={blocker.reset} onDiscard={blocker.proceed} />
      )}
    </SidePanel>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="text-14 leading-[1.6] wrap-anywhere">
      <h3 className="mt-[18px] mb-2 text-12 font-bold tracking-[.06em] text-muted uppercase">{title}</h3>
      {children}
    </section>
  )
}

/** Always a web address, so a link can never run code. */
const toWebAddress = (address: string) => (/^https?:\/\//i.test(address) ? address : `https://${address}`)

/** Sections that are empty are not shown. */
function AboutText({ board }: { board: Board }) {
  const { about } = useBoardAbout(board.id, board.name)
  const { purpose, rules, links, contact } = about
  const isEmpty = !purpose && !contact && rules.length + links.length === 0

  if (isEmpty) return <p className="mt-[18px] text-14 text-muted">{text.empty}</p>
  return (
    <>
      {purpose && (
        <Section title={text.purpose}>
          <p className="whitespace-pre-line">{purpose}</p>
        </Section>
      )}
      {rules.length > 0 && (
        <Section title={text.rules}>
          <ul className="flex list-disc flex-col gap-1 pl-5">
            {rules.map((rule, index) => (
              <li key={index}>{rule}</li>
            ))}
          </ul>
        </Section>
      )}
      {links.length > 0 && (
        <Section title={text.links}>
          {links.map(({ name, address }, index) => (
            <a
              key={index}
              href={toWebAddress(address)}
              target="_blank"
              rel="noopener noreferrer"
              className="-mx-2.5 flex items-center gap-2.5 rounded-control px-2.5 py-[9px] hover:bg-page-tint"
            >
              <span className="text-primary">
                <LinkIcon size={18} />
              </span>
              <span className="min-w-0 leading-normal">
                <b className="block font-semibold">{name}</b>
                <span className="block text-12 text-muted">{address}</span>
              </span>
            </a>
          ))}
        </Section>
      )}
      {contact && (
        <Section title={text.contact}>
          <p>{contact}</p>
        </Section>
      )}
    </>
  )
}

const label = 'mt-3.5 mb-2 block text-13 font-semibold text-label'
const input =
  'w-full rounded-control border border-input-border bg-surface px-3 text-14 text-text placeholder:text-muted pointer-coarse:text-16'

function AboutForm({ draft, onChange }: { draft: Draft; onChange: (draft: Draft) => void }) {
  const change = (changes: Partial<Draft>) => onChange({ ...draft, ...changes })
  const changeLink = (index: number, changes: Partial<Draft['links'][number]>) =>
    change({ links: draft.links.map((link, position) => (position === index ? { ...link, ...changes } : link)) })

  return (
    <>
      <TextArea
        title={text.purpose}
        rows={4}
        maxLength={2000}
        value={draft.purpose}
        onChange={(event) => change({ purpose: event.target.value })}
      />
      <TextArea
        title={text.rules}
        hint={text.rulesHint}
        rows={5}
        maxLength={4000}
        value={draft.rules}
        onChange={(event) => change({ rules: event.target.value })}
      />
      <div className={label}>{text.links}</div>
      {draft.links.map((link, index) => (
        <div key={index} className="mb-2 flex items-center gap-2">
          <input
            aria-label={text.linkName(index + 1)}
            placeholder={text.namePlaceholder}
            maxLength={100}
            value={link.name}
            onChange={(event) => changeLink(index, { name: event.target.value })}
            className={`${input} h-10 min-w-0 flex-1`}
          />
          <input
            aria-label={text.linkAddress(index + 1)}
            placeholder={text.addressPlaceholder}
            inputMode="url"
            autoCapitalize="none"
            maxLength={500}
            value={link.address}
            onChange={(event) => changeLink(index, { address: event.target.value })}
            className={`${input} h-10 min-w-0 flex-1`}
          />
          <button
            type="button"
            aria-label={text.removeLink(index + 1)}
            onClick={() => change({ links: draft.links.filter((_, position) => position !== index) })}
            className={iconButton}
          >
            <CloseIcon size={18} />
          </button>
        </div>
      ))}
      {draft.links.length < MAX_LINKS && (
        <button
          type="button"
          onClick={() => change({ links: [...draft.links, { name: '', address: '' }] })}
          className="flex items-center gap-2 rounded-control p-2.5 text-13 font-medium text-body hover:bg-border hover:text-text"
        >
          <PlusIcon size={16} />
          {text.addLink}
        </button>
      )}
      <div className="mt-3.5">
        <TextField
          fieldSize="sm"
          label={text.contact}
          maxLength={200}
          value={draft.contact}
          onChange={(event) => change({ contact: event.target.value })}
        />
      </div>
    </>
  )
}

function TextArea({ title, hint, ...props }: ComponentProps<'textarea'> & { title: string; hint?: string }) {
  return (
    <label className={label}>
      {title} {hint && <span className="font-normal text-muted">{hint}</span>}
      <textarea
        className={`${input} mt-2 block min-h-11 resize-y py-[9px] leading-[1.45] font-normal`}
        {...props}
      />
    </label>
  )
}
