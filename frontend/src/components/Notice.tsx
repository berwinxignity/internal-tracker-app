import { useSyncExternalStore } from 'react'
import { noticeStore } from '../notice'
import { ShortMessage } from './ShortMessage'

export function Notice() {
  return <ShortMessage>{useSyncExternalStore(noticeStore.subscribe, noticeStore.get)}</ShortMessage>
}
