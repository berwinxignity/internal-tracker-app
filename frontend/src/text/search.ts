export const search = {
  label: 'Search cards, boards and people',
  placeholder: 'Search everything',
  results: 'Search results',
  boards: 'Boards',
  cards: 'Cards',
  people: 'People',
  inLabel: (label: string) => `Label: ${label}`,
  inDescription: (words: string) => `In the description: ${words}`,
  inStep: (words: string) => `In a step: ${words}`,
  inComment: (words: string) => `In a comment: ${words}`,
  cardCount: (count: number) => `${count} ${count === 1 ? 'card' : 'cards'}`,
  none: (query: string) => `Nothing matches “${query}”.`,
}
