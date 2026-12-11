import { renderToReactElement } from '@tiptap/static-renderer/pm/react'
import { useMemo } from 'react'
import type { RichContent } from '../richContent'
import { getRichTextExtensions } from './richTextExtensions'

const extensions = getRichTextExtensions()

/** Shows text written with RichTextEditor. */
export function RichText({ content }: { content: RichContent }) {
  const element = useMemo(() => renderToReactElement({ content, extensions }), [content])
  return <div className="rich-text">{element}</div>
}
