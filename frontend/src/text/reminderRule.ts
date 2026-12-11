export const reminderRule = {
  title: 'Reminder rule',
  intro:
    'When a card has had no activity for this long, its assignees get a reminder. Activity means a comment, a move or any change to the card. Cards in Done are skipped.',
  after: 'Remind after',
  /** 0 is off. */
  option: (days: number) => (days === 0 ? 'Off' : `${days} days`),
  help: (days: number) =>
    days === 0
      ? 'No automatic reminders on this board. People can still send a reminder by hand from a card.'
      : `The reminder repeats every ${days} days until someone updates the card. Users get it by email; Workspace Admins by email and in Notifications. Anyone on the board can also send a reminder by hand from the card.`,
  cancel: 'Cancel',
  save: 'Save rule',
  saved: (days: number) =>
    days === 0
      ? 'Automatic reminders turned off for this board'
      : `Reminder rule saved · after ${days} days without activity`,
}
