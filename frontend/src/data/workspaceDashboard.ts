export interface Person {
  name: string
  /** Number of a --color-client colour in colors.css. */
  color: number
}

type InactiveMember = Person & { email: string; lastActive: string; signedOut: string }

/** People signed out because they did nothing for 7 days. The backend does not record this yet, so it is empty. */
export const getInactiveMembers = (tenantId: string): readonly InactiveMember[] => (tenantId ? [] : [])
