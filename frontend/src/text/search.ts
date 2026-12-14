export const search = {
  label: 'Search cards and boards',
  placeholder: 'Search cards and boards',
  results: 'Search results',
  boards: 'Boards',
  cards: 'Cards',
  cardCount: (count: number) => `${count} ${count === 1 ? 'card' : 'cards'}`,
  none: (query: string) => `No boards or cards match “${query}”.`,
}
