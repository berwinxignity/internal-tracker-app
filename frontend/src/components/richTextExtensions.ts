import type { Extensions } from '@tiptap/core'
import Highlight from '@tiptap/extension-highlight'
import Image from '@tiptap/extension-image'
import Mention, { type MentionOptions } from '@tiptap/extension-mention'
import { TableKit } from '@tiptap/extension-table'
import StarterKit from '@tiptap/starter-kit'
import { Attachment } from './attachmentExtension'

/** Everything formatted text can contain. The editor and the display must use the same list. */
export function getRichTextExtensions(suggestion?: MentionOptions['suggestion']): Extensions {
  return [
    StarterKit.configure({
      heading: { levels: [1, 2, 3] },
      link: {
        openOnClick: false,
        defaultProtocol: 'https',
        HTMLAttributes: { target: '_blank', rel: 'noopener noreferrer' },
      },
    }),
    Highlight.configure({ multicolor: true }),
    // The box around a table scrolls sideways, so a wide table does not widen the page.
    TableKit.configure({ table: { resizable: false, renderWrapper: true } }),
    Image,
    Attachment,
    Mention.configure({
      renderHTML: ({ node }) => ['span', { class: 'mention' }, `@${node.attrs.label}`],
      renderText: ({ node }) => `@${node.attrs.label}`,
      ...(suggestion && { suggestion }),
    }),
  ]
}
