import type { LeaveReason } from '../hooks/useLeave'

const reasons: { value: LeaveReason; label: string }[] = [
  { value: '', label: 'Not given' },
  { value: 'Holiday', label: 'Holiday' },
  { value: 'Medical', label: 'Medical' },
  { value: 'Personal', label: 'Personal' },
  { value: 'Other', label: 'Other' },
]

const cards = (count: number) => `${count} ${count === 1 ? 'card' : 'cards'}`

export const leave = {
  set: 'Set leave',
  edit: 'Edit leave',
  onLeave: (until: string) => `On leave until ${until}`,
  onLeaveTooltip: (until: string, reason: string) => `Not available until ${until}${reason && ` · ${reason}`}`,
  awayUntil: (date: string) => `Away until ${date}`,
  tooltip: (name: string, range: string) => `${name} · not available ${range}`,
  notice: (name: string, from: string, to: string) => `${name} is not available from ${from} to ${to}.`,
  handedOverTo: (names: string) => `Their open cards on this board were handed over to ${names}.`,
  dismiss: 'Dismiss',
  activity: {
    handedOver: (from: string) => `handed the card over from ${from} to`,
    givenBack: 'gave the card back to',
  },
  dialog: {
    title: (name: string) => `Leave for ${name}`,
    ownTitle: 'Set your leave',
    intro: (first: string) =>
      `Use this when ${first} can’t set it themselves, for example sudden medical leave. ${first} gets an email about it.`,
    ownIntro:
      'Let your team know you are not available, and hand your open cards to someone on the same board so work keeps moving.',
    close: 'Close',
    start: 'First day',
    days: 'Number of days',
    reason: 'Reason (optional)',
    reasonHint: 'Only Workspace Admins see the reason.',
    reasons,
    notAvailable: 'Not available',
    range: (from: string, to: string, days: number) => `from ${from} to ${to} (${days} ${days === 1 ? 'day' : 'days'})`,
    invalid: '— choose a first day and 1 to 90 days',
    past: '— the last day can’t be in the past',
    backOn: '· back on',
    handOver: 'Hand over open cards',
    cards,
    handAll: 'Hand all to',
    handAllLabel: 'Hand all cards to',
    choose: 'Choose a person…',
    handTo: (cardId: string) => `Hand ${cardId} to`,
    keepWith: (first: string) => `Keep with ${first}`,
    away: (name: string, until: string) => `${name} (away until ${until})`,
    note: 'Only members of each card’s board are listed. Cards in Done are not handed over.',
    giveBack: (first: string) => `Give the cards back to ${first} when the leave ends`,
    preview: (whose: string) => `Everyone on ${whose} boards will see:`,
    previewRest: (whose: string, whom: string) =>
      `It shows on ${whose} avatar, in the member list and on ${whose} cards, and as a warning if someone tries to assign ${whom} a card.`,
    noticeUnknown: (name: string) => `${name} is not available.`,
    end: 'End leave now',
    cancel: 'Cancel',
    save: 'Save changes',
    discard: 'Your changes to this leave have not been saved.',
    saved: (name: string | null, from: string, to: string, handed: number) =>
      `${name ? `Leave set for ${name}` : 'Leave set'} · ${from} to ${to}${handed > 0 ? ` · ${cards(handed)} handed over` : ''}`,
    ended: (first: string) => `${first}’s leave ended`,
    ownEnded: 'Welcome back. Your leave has ended',
  },
}
