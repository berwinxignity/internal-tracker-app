export const common = {
  buttonBusy: 'Working…',
  buttonDone: 'Done',
  skipToMain: 'Skip to main content',
  backToSignIn: 'Back to sign in',
  emailRequired: 'Enter your email address.',
  emailInvalid: 'Enter a valid email address.',
  codeRequired: 'Enter all 6 digits.',
  codeInvalid: 'That code is not correct. Try again.',
  locked: 'Too many failed attempts. Try again in 15 minutes.',
  serverError: 'Something went wrong on our side. Try again in a moment.',
  saveFailed: 'That change could not be saved. Check your connection and try again.',
  saveBlocked: 'That change was blocked, so it was not saved. Text that looks like code can cause this.',
  changedElsewhere: 'Someone else changed this while you were editing. Check it, then save again.',
  saveRefused: 'That change was not accepted, so it was not saved.',
  emailNotSent: 'Saved, but the invitation email could not be sent. Check the email settings.',
  digit: (position: number) => `Digit ${position}`,
  timeZone: {
    search: 'Search time zones',
    placeholder: 'Search country, city, abbreviation or UTC offset',
    none: 'No time zones match.',
    note: 'Every world time zone is available. Daylight saving is applied automatically.',
  },
  showPassword: (name: string) => `Show ${name}`,
  hidePassword: (name: string) => `Hide ${name}`,
  dueInvalid: 'Enter a date from the year 2000 on.',
  ruleMet: 'met',
  ruleNotMet: 'not met',
  pageNotFound: 'Page not found',
  loading: 'Loading…',
}

export const notFound = {
  page: { title: 'Page not found', intro: 'This page doesn’t exist. Check the address.' },
  board: { title: 'Board not found', intro: 'This board doesn’t exist, was deleted, or you don’t have access to it.' },
  workspace: { title: 'Workspace not found or no access', intro: 'You are signed in to another workspace.' },
  card: {
    title: 'Card not found',
    intro: (cardId: string) => `This board has no card ${cardId}. It may have been deleted, or you may not have access to it.`,
    back: 'Back to board',
  },
  toDashboard: 'Go to Dashboard',
  toWorkspace: 'Go to your workspace',
}

/** Title of the browser tab: "Trail · Internal Tracker". */
export const tabTitle = (page: string) => (page.includes('Internal Tracker') ? page : `${page} · Internal Tracker`)
