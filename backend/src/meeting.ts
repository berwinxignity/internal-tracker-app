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

/**
 * When the meeting ended: when the last line of the transcript ends. Granola has no field for it
 * (updated_at changes whenever the note is edited). null without a transcript with usable times.
 */
export function endOf(items: readonly TranscriptItem[]): string | null {
  const first = Math.min(...items.map((item) => Date.parse(item.start_time)))
  const last = Math.max(...items.map((item) => Date.parse(item.end_time)))
  // Some phone recordings give every line the same time: the moment the transcript was written.
  return items.length > 0 && last > first ? new Date(last).toISOString() : null
}

/** Minutes from the first line of the transcript to the last. null without usable times. */
export function lengthOf(items: readonly TranscriptItem[]): number | null {
  const first = Math.min(...items.map((item) => Date.parse(item.start_time)))
  const last = Math.max(...items.map((item) => Date.parse(item.end_time)))
  const minutes = Math.round((last - first) / 60_000)
  return items.length > 0 && minutes > 0 ? minutes : null
}

/** Talk time and the length of the meeting, both estimated from the times of the lines. */
export function summarise(items: readonly TranscriptItem[]) {
  const totals = new Map<string, { seconds: number; lines: number }>()
  for (const item of items) {
    const start = Date.parse(item.start_time)
    const end = Date.parse(item.end_time)
    const total = totals.get(speakerLabel(item)) ?? { seconds: 0, lines: 0 }
    total.lines++
    if (end > start) total.seconds += (end - start) / 1000
    totals.set(speakerLabel(item), total)
  }
  const spoken = [...totals.values()].reduce((sum, total) => sum + total.seconds, 0)

  return {
    endedAt: endOf(items),
    actualMinutes: lengthOf(items),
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
