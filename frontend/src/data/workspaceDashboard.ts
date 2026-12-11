export interface Person {
  name: string
  /** Number of a --color-client colour in colors.css. */
  color: number
}

type InactiveMember = Person & { email: string; lastActive: string; signedOut: string }

const inactiveMembers: readonly InactiveMember[] = [
  { name: 'Carl Webb', color: 4, email: 'carl@halcyonfreight.com', lastActive: '23 Nov', signedOut: '30 Nov' },
  { name: 'Sofia Nunes', color: 1, email: 'sofia@halcyonfreight.com', lastActive: '24 Nov', signedOut: '1 Dec' },
  { name: 'Jae Park', color: 2, email: 'jae@halcyonfreight.com', lastActive: '25 Nov', signedOut: '2 Dec' },
]

/** People signed out because they did nothing for 7 days. */
export const getInactiveMembers = (tenantId: string) => (tenantId === '1001' ? inactiveMembers : [])
