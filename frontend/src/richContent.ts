import type { JSONContent } from '@tiptap/core'

/** Formatted text, as the editor stores it. Never HTML, so nothing harmful can be put into a page. */
export type RichContent = JSONContent

/** Lines that start with "- " become a list. */
export function fromText(text: string): RichContent {
  const toParagraph = (line: string): JSONContent => ({
    type: 'paragraph',
    content: line ? [{ type: 'text', text: line }] : [],
  })
  const content: JSONContent[] = []
  for (const line of text.split('\n')) {
    if (!line.startsWith('- ')) {
      content.push(toParagraph(line))
      continue
    }
    const item = { type: 'listItem', content: [toParagraph(line.slice(2))] }
    const last = content.at(-1)
    if (last?.type === 'bulletList') last.content?.push(item)
    else content.push({ type: 'bulletList', content: [item] })
  }
  return { type: 'doc', content }
}

/** **bold** and [links](https://…) inside one line. */
function toInline(line: string): JSONContent[] {
  return line
    .split(/(\*\*[^*]+\*\*|\[[^\]]+\]\(https?:\/\/[^)\s]+\))/)
    .filter(Boolean)
    .map((part) => {
      const bold = /^\*\*([^*]+)\*\*$/.exec(part)
      if (bold) return { type: 'text', text: bold[1], marks: [{ type: 'bold' }] }
      const link = /^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/.exec(part)
      if (link) return { type: 'text', text: link[1], marks: [{ type: 'link', attrs: { href: link[2] } }] }
      return { type: 'text', text: part }
    })
}

/** The Markdown of meeting summaries: headings, bullet and numbered lists (also inside each other), bold, links. */
export function fromMarkdown(markdown: string): RichContent {
  const content: JSONContent[] = []
  /** The lists that are open, the outermost first. */
  let lists: { indent: number; node: JSONContent }[] = []

  for (const line of markdown.split(/\r?\n/)) {
    if (!line.trim()) continue
    const item = /^(\s*)([-*+]|\d+\.)\s+(.*)$/.exec(line)
    if (item) {
      const [, spaces = '', marker = '', words = ''] = item
      const type = /\d/.test(marker) ? 'orderedList' : 'bulletList'
      lists = lists.filter((list) => list.indent <= spaces.length)
      let list = lists.at(-1)
      if (!list || list.indent < spaces.length || list.node.type !== type) {
        if (list && list.indent === spaces.length) lists.pop()
        const node: JSONContent = { type, content: [] }
        const parent = lists.at(-1)?.node.content?.at(-1)
        if (parent) parent.content?.push(node)
        else content.push(node)
        list = { indent: spaces.length, node }
        lists.push(list)
      }
      list.node.content?.push({ type: 'listItem', content: [{ type: 'paragraph', content: toInline(words) }] })
      continue
    }
    lists = []
    const heading = /^(#{1,6})\s+(.*)$/.exec(line)
    const [, hashes = '', title = ''] = heading ?? []
    if (heading) content.push({ type: 'heading', attrs: { level: Math.min(hashes.length, 3) }, content: toInline(title) })
    else content.push({ type: 'paragraph', content: toInline(line.trim()) })
  }
  return { type: 'doc', content: content.length > 0 ? content : [{ type: 'paragraph', content: [] }] }
}

const inlineTypes = ['text', 'mention', 'attachment']

/** The words only, on one line. */
export function toPlainText({ type, text, attrs, content = [] }: RichContent): string {
  if (type === 'text') return text ?? ''
  if (type === 'mention') return `@${attrs?.label}`
  if (type === 'image') return attrs?.alt || 'Image'
  if (type === 'attachment') return attrs?.name ?? ''
  // The parts of a paragraph belong together; everything else is on its own line.
  const isInline = content.every((part) => inlineTypes.includes(part.type ?? ''))
  return content.map(toPlainText).join(isInline ? '' : ' ').trim()
}

export interface PreviewLine {
  kind: 'heading' | 'item' | 'text'
  text: string
}

/** The first lines, for a short preview: headings and points stay apart. Lines without words ("---") are left out. */
export function toPreviewLines(content: RichContent, count: number): PreviewLine[] {
  const lines: PreviewLine[] = []
  function walk(node: RichContent, isItem: boolean) {
    if (lines.length >= count) return
    if (node.type === 'paragraph' || node.type === 'heading') {
      const text = toPlainText(node)
      if (!/[\p{L}\p{N}]/u.test(text)) return
      lines.push({ kind: node.type === 'heading' ? 'heading' : isItem ? 'item' : 'text', text })
    } else {
      for (const part of node.content ?? []) walk(part, isItem || node.type === 'listItem')
    }
  }
  walk(content, false)
  return lines
}

export const isEmptyContent = (content: RichContent) => toPlainText(content) === ''

export const isSameContent = (a: RichContent, b: RichContent) => JSON.stringify(a) === JSON.stringify(b)
