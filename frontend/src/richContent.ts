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

export const isEmptyContent = (content: RichContent) => toPlainText(content) === ''

export const isSameContent = (a: RichContent, b: RichContent) => JSON.stringify(a) === JSON.stringify(b)
