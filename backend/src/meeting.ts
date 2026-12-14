// Works out who spoke, and for how long, from a Granola transcript.

export interface TranscriptItem {
  speaker: {
    source: 'microphone' | 'speaker'
    attribution?: 'me' | 'them'
    /** Speaker A, Speaker B...: phone and watch recordings only. */
    diarization_label?: string
    /** Only when Granola could tell who it was. */
    name?: string
  }
  text: string
  start_time: string
  end_time: string
}

/** A real name when Granola has one, else as much as it could tell apart. */
export function speakerLabel({ speaker }: TranscriptItem): string {
  if (speaker.name) return speaker.name
  if (speaker.attribution === 'me') return 'Me'
  if (speaker.attribution === 'them') return 'Them'
  return speaker.diarization_label ?? 'Unknown speaker'
}

/** Talk time and the length of the meeting, both estimated from the times of the lines. */
export function summarise(items: readonly TranscriptItem[]) {
  const totals = new Map<string, { seconds: number; lines: number }>()
  let first = Infinity
  let last = -Infinity
  for (const item of items) {
    const start = Date.parse(item.start_time)
    const end = Date.parse(item.end_time)
    const total = totals.get(speakerLabel(item)) ?? { seconds: 0, lines: 0 }
    total.lines++
    if (end > start) total.seconds += (end - start) / 1000
    totals.set(speakerLabel(item), total)
    if (start < first) first = start
    if (end > last) last = end
  }
  const spoken = [...totals.values()].reduce((sum, total) => sum + total.seconds, 0)
  // Some phone recordings give every line the same time: then there is nothing to work out.
  const minutes = Math.round((last - first) / 60_000)

  return {
    actualMinutes: minutes > 0 ? minutes : null,
    speakers: [...totals]
      .map(([label, { seconds, lines }]) => ({
        label,
        lines,
        seconds: Math.round(seconds),
        /** Percent of the talking. null: no usable times. */
        share: spoken > 0 ? Math.round((seconds / spoken) * 100) : null,
      }))
      .sort((a, b) => b.seconds - a.seconds || b.lines - a.lines),
    lines: items.map((item) => ({ speaker: speakerLabel(item), text: item.text })),
  }
}
