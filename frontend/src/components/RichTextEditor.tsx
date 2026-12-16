import { Placeholder } from '@tiptap/extensions'
import { EditorContent, useEditor, useEditorState, type Editor } from '@tiptap/react'
import type { SuggestionProps } from '@tiptap/suggestion'
import { useImperativeHandle, useRef, useState, type ReactNode, type Ref, type SubmitEvent, type SyntheticEvent } from 'react'
import type { Member } from '../hooks/usePeople'
import type { RichContent } from '../richContent'
import { richTextEditor as text } from '../text/richTextEditor'
import {
  AttachIcon,
  BoldIcon,
  BulletListIcon,
  ChevronDownIcon,
  CodeIcon,
  DividerIcon,
  FillIcon,
  ImageIcon,
  ItalicIcon,
  LinkIcon,
  NumberedListIcon,
  QuoteIcon,
  RedoIcon,
  StrikeIcon,
  TableIcon,
  TextSizeIcon,
  UnderlineIcon,
  UndoIcon,
} from './icons'
import { PersonAvatar } from './PersonAvatar'
import { getRichTextExtensions } from './richTextExtensions'

export type { Editor }

const FILE_LIMIT_BYTES = 10 * 1024 * 1024
const imageTypes = ['image/png', 'image/jpeg']

type Panel = 'style' | 'highlight' | 'link'

interface MentionList {
  people: readonly Member[]
  index: number
  pick: (person: Member) => void
}

interface RichTextEditorProps {
  label: string
  placeholder?: string
  /** Only read when the editor opens. */
  initialContent?: RichContent
  /** People who can be mentioned with @. */
  people: readonly Member[]
  shouldFocus?: boolean
  /** Smallest height of the writing area. */
  heightClass: string
  ref?: Ref<Editor | null>
  onChange: (content: RichContent) => void
  /** Ctrl+Enter. */
  onSubmit: () => void
}

export function RichTextEditor({
  label,
  placeholder = '',
  initialContent,
  people,
  shouldFocus = false,
  heightClass,
  ref,
  onChange,
  onSubmit,
}: RichTextEditorProps) {
  const [mentions, setMentions] = useState<MentionList>()
  const [error, setError] = useState('')
  const [extensions] = useState(() => [
    ...getRichTextExtensions(createSuggestion(people, setMentions)),
    Placeholder.configure({ placeholder }),
  ])
  const editor = useEditor({
    extensions,
    content: initialContent,
    autofocus: shouldFocus ? 'end' : false,
    editorProps: {
      attributes: {
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-label': label,
        class: `rich-text px-3 py-2.5 text-14 leading-[1.6] outline-none pointer-coarse:text-16 ${heightClass}`,
      },
    },
    onUpdate: (event) => onChange(event.editor.getJSON()),
  })
  useImperativeHandle(ref, () => editor, [editor])

  function addImage(file: File, position?: number) {
    if (!imageTypes.includes(file.type) || file.size > FILE_LIMIT_BYTES) return setError(text.imageError)
    setError('')
    const chain = editor.chain().focus()
    if (position !== undefined) chain.setTextSelection(position)
    // Files stay in this browser tab until there is a backend to store them.
    chain.setImage({ src: URL.createObjectURL(file), alt: file.name }).run()
  }

  /** Pasted or dropped pictures. Anything with text is left to the editor. */
  function takeImages(event: SyntheticEvent, data: DataTransfer, position?: number) {
    const images = [...data.files].filter((file) => file.type.startsWith('image/'))
    if (images.length === 0 || data.types.includes('text/plain')) return
    event.preventDefault()
    event.stopPropagation()
    for (const file of images) addImage(file, position)
  }

  return (
    <div
      onPasteCapture={(event) => takeImages(event, event.clipboardData)}
      onDropCapture={(event) =>
        takeImages(event, event.dataTransfer, editor.view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos)
      }
      onKeyDownCapture={(event) => {
        if (event.key !== 'Enter' || !(event.ctrlKey || event.metaKey)) return
        // Otherwise the editor also starts a new line.
        event.preventDefault()
        event.stopPropagation()
        onSubmit()
      }}
      className="rounded-box border border-input-border bg-surface text-text focus-within:border-primary"
    >
      <Toolbar editor={editor} error={error} onError={setError} onImage={addImage} />
      <EditorContent editor={editor} className="wrap-anywhere" />
      {mentions && mentions.people.length > 0 && (
        <div role="group" aria-label={text.mention} className="border-t border-border p-1">
          {mentions.people.map((person, index) => (
            <button
              key={person.id}
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => mentions.pick(person)}
              className={`flex w-full items-center gap-2 rounded-[6px] px-2 py-[7px] text-left text-14 font-medium hover:bg-page-tint pointer-coarse:min-h-11 ${
                index === mentions.index ? 'bg-page-tint' : ''
              }`}
            >
              <PersonAvatar name={person.name} color={person.color} photo={person.photo} className="size-[26px] text-[10px] font-bold" />
              {person.name}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/** Opens the list of people after an @. Arrow keys and Enter work too. */
function createSuggestion(people: readonly Member[], onChange: (list: MentionList | undefined) => void) {
  return {
    items: ({ query }: { query: string }) =>
      people
        .filter(({ name }) =>
          [name, ...name.split(' ')].some((part) => part.toLowerCase().startsWith(query.toLowerCase())),
        )
        .slice(0, 5),
    render: () => {
      let list: MentionList | undefined
      function show(next: MentionList | undefined) {
        list = next
        onChange(next)
      }
      const open = (props: SuggestionProps<Member, { id: string | null; label?: string | null }>) =>
        show({
          people: props.items,
          index: 0,
          pick: ({ id, name }) => props.command({ id, label: name }),
        })
      return {
        onStart: open,
        onUpdate: open,
        onExit: () => show(undefined),
        onKeyDown({ event }: { event: KeyboardEvent }) {
          if (!list || list.people.length === 0) return false
          const { people: shown, index } = list
          if (event.key === 'Escape') {
            // Closes the list, not the whole popup.
            event.preventDefault()
            show(undefined)
            return true
          }
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            const step = event.key === 'ArrowDown' ? 1 : -1
            show({ ...list, index: (index + step + shown.length) % shown.length })
            return true
          }
          const person = shown[index]
          if ((event.key !== 'Enter' && event.key !== 'Tab') || !person) return false
          list.pick(person)
          return true
        },
      }
    },
  }
}

interface ToolbarProps {
  editor: Editor
  error: string
  onError: (error: string) => void
  onImage: (file: File) => void
}

function Toolbar({ editor, error, onError, onImage }: ToolbarProps) {
  const [panel, setPanel] = useState<Panel>()
  const state = useEditorState({
    editor,
    selector: ({ editor: current }) => ({
      isBold: current.isActive('bold'),
      isItalic: current.isActive('italic'),
      isStrike: current.isActive('strike'),
      isUnderline: current.isActive('underline'),
      headingLevel: [1, 2, 3].find((level) => current.isActive('heading', { level })) ?? 0,
      highlight: current.getAttributes('highlight').color as string | undefined,
      isLink: current.isActive('link'),
      isQuote: current.isActive('blockquote'),
      isCode: current.isActive('codeBlock'),
      isBulletList: current.isActive('bulletList'),
      isNumberedList: current.isActive('orderedList'),
      isTable: current.isActive('table'),
      canUndo: current.can().undo(),
      canRedo: current.can().redo(),
    }),
  })
  const run = () => editor.chain().focus()
  const toggle = (next: Panel) => setPanel(panel === next ? undefined : next)
  function addFile(file: File) {
    if (file.size > FILE_LIMIT_BYTES) return onError(text.fileError)
    onError('')
    const attrs = { name: file.name, size: file.size, url: URL.createObjectURL(file) }
    run()
      .insertContent([
        { type: 'attachment', attrs },
        { type: 'text', text: ' ' },
      ])
      .run()
  }

  const closePanel = () => setPanel(undefined)

  return (
    <>
      <div
        role="toolbar"
        aria-label={text.toolbar}
        className="flex flex-wrap items-center gap-0.5 border-b border-border p-1"
      >
        <FileTool label={text.image} accept={imageTypes.join(',')} onPick={onImage}>
          <ImageIcon size={17} />
        </FileTool>
        <FileTool label={text.file} onPick={addFile}>
          <AttachIcon size={17} />
        </FileTool>
        <Line />
        <Tool label={text.bold} shortcut="Ctrl+B" isOn={state.isBold} onClick={() => run().toggleBold().run()}>
          <BoldIcon size={17} />
        </Tool>
        <Tool label={text.italic} shortcut="Ctrl+I" isOn={state.isItalic} onClick={() => run().toggleItalic().run()}>
          <ItalicIcon size={17} />
        </Tool>
        <Tool label={text.strike} shortcut="Ctrl+Shift+S" isOn={state.isStrike} onClick={() => run().toggleStrike().run()}>
          <StrikeIcon size={17} />
        </Tool>
        <Tool label={text.underline} shortcut="Ctrl+U" isOn={state.isUnderline} onClick={() => run().toggleUnderline().run()}>
          <UnderlineIcon size={17} />
        </Tool>
        <Line />
        <Tool
          label={text.style}
          isOn={state.headingLevel > 0}
          isOpen={panel === 'style'}
          onClick={() => toggle('style')}
        >
          <TextSizeIcon size={18} />
          <ChevronDownIcon size={11} />
        </Tool>
        <Tool
          label={text.highlight}
          isOn={Boolean(state.highlight)}
          isOpen={panel === 'highlight'}
          onClick={() => toggle('highlight')}
        >
          <FillIcon size={17} />
          <ChevronDownIcon size={11} />
        </Tool>
        <Tool label={text.link} isOn={state.isLink} isOpen={panel === 'link'} onClick={() => toggle('link')}>
          <LinkIcon size={17} />
        </Tool>
        <Line />
        <Tool label={text.quote} shortcut="Ctrl+Shift+B" isOn={state.isQuote} onClick={() => run().toggleBlockquote().run()}>
          <QuoteIcon size={17} />
        </Tool>
        <Tool label={text.code} shortcut="Ctrl+Alt+C" isOn={state.isCode} onClick={() => run().toggleCodeBlock().run()}>
          <CodeIcon size={17} />
        </Tool>
        <Tool label={text.bulletList} shortcut="Ctrl+Shift+8" isOn={state.isBulletList} onClick={() => run().toggleBulletList().run()}>
          <BulletListIcon size={17} />
        </Tool>
        <Tool label={text.numberedList} shortcut="Ctrl+Shift+7" isOn={state.isNumberedList} onClick={() => run().toggleOrderedList().run()}>
          <NumberedListIcon size={17} />
        </Tool>
        <Line />
        <Tool
          label={text.table}
          isOn={state.isTable}
          isDisabled={state.isTable}
          onClick={() => run().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}
        >
          <TableIcon size={17} />
        </Tool>
        <Tool label={text.divider} onClick={() => run().setHorizontalRule().run()}>
          <DividerIcon size={17} />
        </Tool>
        <span className="ml-auto flex gap-0.5">
          <Tool label={text.undo} shortcut="Ctrl+Z" isDisabled={!state.canUndo} onClick={() => run().undo().run()}>
            <UndoIcon size={17} />
          </Tool>
          <Tool label={text.redo} shortcut="Ctrl+Shift+Z" isDisabled={!state.canRedo} onClick={() => run().redo().run()}>
            <RedoIcon size={17} />
          </Tool>
        </span>
      </div>
      {error && (
        <p role="alert" className="border-b border-border px-3 py-1.5 text-13 text-danger">
          {error}
        </p>
      )}
      {panel === 'style' && (
        <PanelRow>
          {text.styles.map((name, level) => (
            <Choice
              key={name}
              isOn={level === state.headingLevel}
              onClick={() => {
                if (level === 1 || level === 2 || level === 3) run().setHeading({ level }).run()
                else run().setParagraph().run()
                closePanel()
              }}
            >
              {name}
            </Choice>
          ))}
        </PanelRow>
      )}
      {panel === 'highlight' && (
        <PanelRow>
          {Object.entries(text.highlights).map(([id, name]) => {
            const color = `var(--color-highlight-${id})`
            return (
              <button
                key={id}
                type="button"
                aria-label={name}
                aria-pressed={state.highlight === color}
                data-tooltip={name}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  run().setHighlight({ color }).run()
                  closePanel()
                }}
                style={{ background: color }}
                className={`size-7 rounded-full border border-swatch-border max-tablet:size-9 pointer-coarse:size-9 ${
                  state.highlight === color ? 'ring-2 ring-primary' : ''
                }`}
              />
            )
          })}
          <Choice
            isOn={!state.highlight}
            onClick={() => {
              run().unsetHighlight().run()
              closePanel()
            }}
          >
            {text.noHighlight}
          </Choice>
        </PanelRow>
      )}
      {panel === 'link' && <LinkPanel editor={editor} isLink={state.isLink} onClose={closePanel} />}
      {state.isTable && (
        <PanelRow>
          <Choice onClick={() => run().addRowAfter().run()}>{text.tableTools.addRow}</Choice>
          <Choice onClick={() => run().addColumnAfter().run()}>{text.tableTools.addColumn}</Choice>
          <Choice onClick={() => run().deleteRow().run()}>{text.tableTools.deleteRow}</Choice>
          <Choice onClick={() => run().deleteColumn().run()}>{text.tableTools.deleteColumn}</Choice>
          <Choice onClick={() => run().deleteTable().run()}>{text.tableTools.deleteTable}</Choice>
        </PanelRow>
      )}
    </>
  )
}

interface LinkPanelProps {
  editor: Editor
  isLink: boolean
  onClose: () => void
}

function LinkPanel({ editor, isLink, onClose }: LinkPanelProps) {
  const [address, setAddress] = useState<string>(() => editor.getAttributes('link').href ?? '')
  const [isInvalid, setIsInvalid] = useState(false)

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const typed = address.trim()
    const href = /^(https?:\/\/|mailto:)/i.test(typed) ? typed : `https://${typed}`
    if (!typed || !URL.canParse(href)) {
      setIsInvalid(true)
      return
    }
    const chain = editor.chain().focus()
    if (editor.state.selection.empty && !isLink) {
      chain.insertContent({ type: 'text', text: typed, marks: [{ type: 'link', attrs: { href } }] }).run()
    } else {
      chain.extendMarkRange('link').setLink({ href }).run()
    }
    onClose()
  }

  return (
    <form noValidate onSubmit={handleSubmit}>
      <PanelRow>
        <input
          type="url"
          autoFocus
          aria-label={text.linkAddress}
          aria-invalid={isInvalid}
          placeholder={text.linkPlaceholder}
          value={address}
          onChange={(event) => {
            setAddress(event.target.value)
            setIsInvalid(false)
          }}
          className="h-8 min-w-0 flex-[1_1_180px] rounded-[6px] border border-input-border bg-surface px-2.5 text-14 pointer-coarse:h-10 pointer-coarse:text-16"
        />
        <Choice isSubmit>{text.addLink}</Choice>
        {isLink && (
          <Choice
            onClick={() => {
              editor.chain().focus().extendMarkRange('link').unsetLink().run()
              onClose()
            }}
          >
            {text.removeLink}
          </Choice>
        )}
        {isInvalid && (
          <span role="alert" className="w-full text-12 text-danger">
            {text.linkInvalid}
          </span>
        )}
      </PanelRow>
    </form>
  )
}

function Line() {
  return <span className="mx-1 h-5 w-px bg-border max-tablet:hidden" />
}

function PanelRow({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-1.5 border-b border-border px-2 py-1.5">{children}</div>
}

interface ToolProps {
  label: string
  shortcut?: string
  isOn?: boolean
  /** For a button that opens a row of choices. */
  isOpen?: boolean
  isDisabled?: boolean
  onClick: () => void
  children: ReactNode
}

function Tool({ label, shortcut, isOn = false, isOpen, isDisabled, onClick, children }: ToolProps) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={isOn}
      aria-expanded={isOpen}
      data-tooltip={label}
      data-shortcut={shortcut}
      disabled={isDisabled}
      // Keeps the selected text selected.
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      className={`inline-flex h-8 min-w-8 items-center justify-center gap-0.5 rounded-[6px] px-1.5 disabled:opacity-40 max-tablet:h-10 max-tablet:min-w-9 pointer-coarse:h-10 pointer-coarse:min-w-9 ${
        isOn || isOpen ? 'bg-primary-soft text-link-strong' : 'text-body enabled:hover:bg-page-tint'
      }`}
    >
      {children}
    </button>
  )
}

interface FileToolProps {
  label: string
  accept?: string
  onPick: (file: File) => void
  children: ReactNode
}

function FileTool({ label, accept, onPick, children }: FileToolProps) {
  const inputRef = useRef<HTMLInputElement>(null)

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = '' // So the same file can be chosen again.
          if (file) onPick(file)
        }}
      />
      <Tool label={label} onClick={() => inputRef.current?.click()}>
        {children}
      </Tool>
    </>
  )
}

interface ChoiceProps {
  isOn?: boolean
  isSubmit?: boolean
  onClick?: () => void
  children: ReactNode
}

function Choice({ isOn = false, isSubmit = false, onClick, children }: ChoiceProps) {
  return (
    <button
      type={isSubmit ? 'submit' : 'button'}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      className={`h-8 rounded-[6px] px-2.5 text-13 font-semibold max-tablet:h-10 pointer-coarse:h-10 ${
        isOn ? 'bg-primary-soft text-link-strong' : 'text-body hover:bg-page-tint'
      }`}
    >
      {children}
    </button>
  )
}
