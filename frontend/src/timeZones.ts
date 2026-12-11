/** Every world time zone. The names in this list are from the design; the rest come from the browser. */
export const timeZoneRegions = ['UTC', 'Asia', 'Americas', 'Europe', 'Africa', 'Oceania', 'Other'] as const

type Region = (typeof timeZoneRegions)[number]

export interface TimeZone {
  id: string
  region: Region
  /** Right now, so daylight saving is included. For example UTC+05:30. */
  offset: string
  name: string
}

const named: [region: Region, id: string, name: string][] = [
  ['UTC', 'Etc/UTC', 'Coordinated Universal Time (UTC)'],
  ['Asia', 'Asia/Kolkata', 'India (IST) — Kolkata, Mumbai, New Delhi, Chennai, Bengaluru'],
  ['Asia', 'Asia/Colombo', 'Sri Lanka — Colombo'],
  ['Asia', 'Asia/Kathmandu', 'Nepal — Kathmandu'],
  ['Asia', 'Asia/Karachi', 'Pakistan (PKT) — Karachi'],
  ['Asia', 'Asia/Dhaka', 'Bangladesh — Dhaka'],
  ['Asia', 'Asia/Dubai', 'Gulf (GST) — Dubai, Abu Dhabi, Muscat'],
  ['Asia', 'Asia/Riyadh', 'Arabia — Riyadh, Kuwait, Doha'],
  ['Asia', 'Asia/Tehran', 'Iran — Tehran'],
  ['Asia', 'Asia/Bangkok', 'Indochina — Bangkok, Hanoi'],
  ['Asia', 'Asia/Jakarta', 'Indonesia West (WIB) — Jakarta'],
  ['Asia', 'Asia/Singapore', 'Singapore (SGT)'],
  ['Asia', 'Asia/Kuala_Lumpur', 'Malaysia — Kuala Lumpur'],
  ['Asia', 'Asia/Manila', 'Philippines — Manila'],
  ['Asia', 'Asia/Shanghai', 'China (CST) — Beijing, Shanghai'],
  ['Asia', 'Asia/Hong_Kong', 'Hong Kong (HKT)'],
  ['Asia', 'Asia/Tokyo', 'Japan (JST) — Tokyo'],
  ['Asia', 'Asia/Seoul', 'Korea (KST) — Seoul'],
  ['Americas', 'America/New_York', 'US Eastern (ET) — New York, Washington DC, Miami'],
  ['Americas', 'America/Chicago', 'US Central (CT) — Chicago, Dallas, Houston'],
  ['Americas', 'America/Denver', 'US Mountain (MT) — Denver, Salt Lake City'],
  ['Americas', 'America/Phoenix', 'US Arizona (MST, no DST) — Phoenix'],
  ['Americas', 'America/Los_Angeles', 'US Pacific (PT) — Los Angeles, San Francisco, Seattle'],
  ['Americas', 'America/Anchorage', 'US Alaska (AKT) — Anchorage'],
  ['Americas', 'Pacific/Honolulu', 'US Hawaii (HST) — Honolulu'],
  ['Americas', 'America/Toronto', 'Canada Eastern — Toronto, Ottawa, Montréal'],
  ['Americas', 'America/Vancouver', 'Canada Pacific — Vancouver'],
  ['Americas', 'America/Mexico_City', 'Mexico — Mexico City'],
  ['Americas', 'America/Bogota', 'Colombia — Bogotá'],
  ['Americas', 'America/Sao_Paulo', 'Brazil (BRT) — São Paulo, Rio de Janeiro'],
  ['Americas', 'America/Argentina/Buenos_Aires', 'Argentina — Buenos Aires'],
  ['Europe', 'Europe/London', 'UK (GMT/BST) — London, Edinburgh'],
  ['Europe', 'Europe/Dublin', 'Ireland — Dublin'],
  ['Europe', 'Europe/Lisbon', 'Portugal — Lisbon'],
  ['Europe', 'Europe/Paris', 'Central Europe (CET) — Paris, Brussels'],
  ['Europe', 'Europe/Berlin', 'Central Europe (CET) — Berlin, Amsterdam, Vienna'],
  ['Europe', 'Europe/Madrid', 'Spain — Madrid'],
  ['Europe', 'Europe/Rome', 'Italy — Rome, Milan'],
  ['Europe', 'Europe/Athens', 'Eastern Europe (EET) — Athens, Bucharest'],
  ['Europe', 'Europe/Helsinki', 'Eastern Europe (EET) — Helsinki, Kyiv'],
  ['Europe', 'Europe/Istanbul', 'Türkiye — Istanbul'],
  ['Europe', 'Europe/Moscow', 'Russia (MSK) — Moscow'],
  ['Africa', 'Africa/Casablanca', 'Morocco — Casablanca'],
  ['Africa', 'Africa/Lagos', 'West Africa (WAT) — Lagos'],
  ['Africa', 'Africa/Cairo', 'Egypt — Cairo'],
  ['Africa', 'Africa/Johannesburg', 'South Africa (SAST) — Johannesburg'],
  ['Africa', 'Africa/Nairobi', 'East Africa (EAT) — Nairobi'],
  ['Oceania', 'Australia/Perth', 'Australia Western (AWST) — Perth'],
  ['Oceania', 'Australia/Adelaide', 'Australia Central (ACST) — Adelaide'],
  ['Oceania', 'Australia/Brisbane', 'Australia Eastern (AEST) — Brisbane'],
  ['Oceania', 'Australia/Sydney', 'Australia Eastern (AEST) — Sydney, Melbourne, Canberra'],
  ['Oceania', 'Pacific/Auckland', 'New Zealand (NZST) — Auckland, Wellington'],
  ['Oceania', 'Pacific/Fiji', 'Fiji — Suva'],
]

const regionByPrefix: Record<string, Region> = {
  Asia: 'Asia',
  America: 'Americas',
  Europe: 'Europe',
  Africa: 'Africa',
  Australia: 'Oceania',
  Pacific: 'Oceania',
}

// Old names some browsers still use for zones that are already in the list above.
const oldNames = ['UTC', 'Asia/Calcutta', 'Asia/Katmandu', 'America/Buenos_Aires']

function getOffset(id: string) {
  const parts = new Intl.DateTimeFormat('en', { timeZone: id, timeZoneName: 'longOffset' }).formatToParts(new Date())
  const value = parts.find((part) => part.type === 'timeZoneName')?.value.replace('GMT', '') ?? ''
  return `UTC${value === '' ? '+00:00' : value.replace('-', '−')}`
}

const namedIds = new Set([...named.map(([, id]) => id), ...oldNames])
const others = Intl.supportedValuesOf('timeZone')
  .filter((id) => !namedIds.has(id))
  .map((id): TimeZone => {
    const [prefix = '', ...rest] = id.split('/')
    return {
      id,
      region: regionByPrefix[prefix] ?? 'Other',
      offset: getOffset(id),
      name: rest.reverse().join(', ').replaceAll('_', ' ') || id,
    }
  })

export const timeZones: readonly TimeZone[] = [
  ...named.map(([region, id, name]) => ({ id, region, offset: getOffset(id), name })),
  ...others,
]

export const findTimeZone = (id: string) => timeZones.find((zone) => zone.id === id)
