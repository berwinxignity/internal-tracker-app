export interface WelcomeStep {
  title: string
  body: string
}

const cards: WelcomeStep = {
  title: 'Add a card',
  body: 'A card is one piece of work. Press C on a board to add one. Click a card to open it, and add steps, comments, files and hours.',
}
const stages: WelcomeStep = {
  title: 'Move work along',
  body: 'Drag a card to the next stage as the work moves ahead. On a phone, or with the keyboard, use the arrow button on the card.',
}
const shortcuts: WelcomeStep = {
  title: 'Find things fast',
  body: 'Press / to search and ? to see every keyboard shortcut. You can see these steps again from the How to use button on a board, or from that list.',
}

export const welcome = {
  admin: [
    {
      title: 'Welcome to Internal Tracker',
      body: 'Your work lives on boards. Open a board from the side menu or from Your Boards (press B).',
    },
    cards,
    stages,
    {
      title: 'Invite your team',
      body: 'Open People (press P), invite your team, and choose which boards each person can open.',
    },
    shortcuts,
  ] satisfies readonly WelcomeStep[],
  user: [
    {
      title: 'Welcome to Internal Tracker',
      body: 'Your work lives on boards. Open a board from the side menu or from My Boards (press B).',
    },
    cards,
    stages,
    shortcuts,
  ] satisfies readonly WelcomeStep[],
  step: (number: number, total: number) => `Step ${number} of ${total}`,
  skip: 'Skip',
  back: 'Back',
  next: 'Next',
  finish: 'Get started',
}
