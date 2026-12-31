import { useEffect, useEffectEvent } from 'react'

const textFields = 'input, textarea, select, [contenteditable=true]'
const cardsIn = (stage: Element) => [...stage.querySelectorAll<HTMLElement>('[data-card-id]')]
const focusCard = (card?: HTMLElement) => card?.querySelector<HTMLElement>('a')?.focus()

/**
 * The board by keyboard: J / K or the up and down arrows choose a card, the left and right arrows change stage,
 * Enter opens it (it is a link), and Shift with left or right moves it. The chosen card is the focused one.
 */
export function useBoardKeys(onMove: (cardId: string, direction: -1 | 1) => void) {
  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return
    const target = event.target instanceof HTMLElement ? event.target : null
    if (!target || target.closest(textFields) || target.closest('[popover]') || document.querySelector('dialog[open], [aria-expanded=true][aria-haspopup]')) return
    const key = event.key.toLowerCase()
    const down = key === 'j' || key === 'arrowdown' ? 1 : key === 'k' || key === 'arrowup' ? -1 : 0
    const side = key === 'arrowright' ? 1 : key === 'arrowleft' ? -1 : 0
    if (!down && !side) return

    // Columns without a card to show (empty, filtered or collapsed) are stepped over.
    const stages = [...document.querySelectorAll<HTMLElement>('main [data-stage-id]')].filter((stage) => cardsIn(stage).length > 0)
    const card = target.closest<HTMLElement>('[data-card-id]')
    if (!card) {
      // J and K start on the first card. The arrows stay free for scrolling until a card is chosen.
      if (key !== 'j' && key !== 'k') return
      event.preventDefault()
      return focusCard(stages[0] && cardsIn(stages[0])[0])
    }
    event.preventDefault()
    if (side && event.shiftKey) {
      const id = card.dataset.cardId ?? ''
      onMove(id, side)
      // The card is drawn again in its new column.
      setTimeout(() => {
        if (!document.querySelector('dialog[open]')) focusCard(document.querySelector<HTMLElement>(`main [data-card-id="${id}"]`) ?? undefined)
      }, 50)
      return
    }
    const stage = stages.findIndex((item) => item.contains(card))
    const current = stages[stage]
    if (!current) return
    const row = cardsIn(current).indexOf(card)
    const next = stages[stage + side]
    if (!next) return
    const cards = cardsIn(next)
    focusCard(cards[Math.max(0, Math.min(cards.length - 1, row + down))])
  })

  useEffect(() => {
    const listener = (event: KeyboardEvent) => handleKeyDown(event)
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [])
}
