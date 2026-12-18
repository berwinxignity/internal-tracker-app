import type { Card, Stage } from '../hooks/useKanban'
import { findSimilar } from '../similarCards'
import { addCard as text } from '../text/addCard'

interface SimilarCardsProps {
  /** What is being typed. */
  title: string
  /** The cards of the board the new card goes to. */
  cards: readonly Card[]
  stages: readonly Stage[]
}

/** A warning under a card title when the board already has a card like it. Adding the card is still allowed. */
export function SimilarCards({ title, cards, stages }: SimilarCardsProps) {
  const matches = findSimilar(title, cards)

  return (
    <div aria-live="polite" className="contents">
      {matches.length > 0 && (
        <div className="mt-2 rounded-box border border-notice-border bg-notice px-3.5 py-2.5 text-13 leading-[1.45] text-notice-text">
          <b className="text-notice-strong">{text.similar}</b>
          <ul className="mt-1">
            {matches.map((card) => (
              <li key={card.id} className="wrap-anywhere">
                {text.similarCard(card.id, card.title, stages.find(({ id }) => id === card.stageId)?.name ?? '')}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
