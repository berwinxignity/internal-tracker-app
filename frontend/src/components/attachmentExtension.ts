import { Node } from '@tiptap/core'
import { formatFileSize } from '../files'

/** A file inside formatted text. A click downloads it. */
export const Attachment = Node.create({
  name: 'attachment',
  group: 'inline',
  inline: true,
  atom: true,
  addAttributes: () => ({
    name: { default: '', rendered: false },
    size: { default: 0, rendered: false },
    url: { default: '', rendered: false },
  }),
  renderHTML({ node }) {
    const { name, size, url } = node.attrs
    // Other addresses, such as "javascript:", could be harmful.
    const href = /^(blob|https):/.test(url) ? url : undefined
    return ['a', { class: 'attachment', download: name, ...(href && { href }) }, `${name} · ${formatFileSize(size)}`]
  },
  renderText: ({ node }) => node.attrs.name,
})
