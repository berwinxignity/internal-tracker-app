/** Finds cards that may be about the same work as a title being typed. */

/** Words that say nothing about which job it is: "Update the privacy page" is not "Update the home page". */
const IGNORED = new Set(
  'a an and are at be by for from in is it its of on or our the this to with not no new add change check create fix make update'.split(' '),
)

const MAX_MATCHES = 3

/** Words of any language, in small letters, with an English plural "s" taken off. */
const words = (title: string) => title.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? []

const keyWords = (title: string) =>
  new Set(
    words(title)
      .filter((word) => word.length > 1 && !IGNORED.has(word))
      .map((word) => (word.length > 3 && word.endsWith('s') ? word.slice(0, -1) : word)),
  )

/**
 * The cards most like the title, best first. A card counts when its title is the same, or when at least two
 * words that matter are shared and they are half or more of the shorter title.
 */
export function findSimilar<T extends { title: string }>(title: string, cards: readonly T[]): T[] {
  const same = words(title).join(' ')
  if (!same) return []
  const typed = keyWords(title)
  return cards
    .map((card) => {
      if (words(card.title).join(' ') === same) return { card, score: 2 }
      const theirs = keyWords(card.title)
      const shared = [...typed].filter((word) => theirs.has(word)).length
      const score = shared >= 2 ? shared / Math.min(typed.size, theirs.size) : 0
      return { card, score }
    })
    .filter(({ score }) => score >= 0.5)
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_MATCHES)
    .map(({ card }) => card)
}
