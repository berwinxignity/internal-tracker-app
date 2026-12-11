interface PersonAvatarProps {
  name: string
  /** Number of a --color-client colour in colors.css. */
  color: number
  /** Picture as a data address. Without it, the initials are shown. */
  photo?: string | null
  /** Size and text size. */
  className: string
  /** Set when the person is on leave: shows a yellow dot, and this text as the tooltip. */
  away?: string
}

/** Coloured circle with a person's initials. */
export function PersonAvatar({ away, ...props }: PersonAvatarProps) {
  if (!away) return <Circle {...props} tooltip={props.name} />
  return (
    <span className="relative flex flex-none">
      <Circle {...props} tooltip={away} />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -right-1 -bottom-1 size-2.5 rounded-full border-2 border-surface bg-away"
      />
    </span>
  )
}

function Circle({ name, color, photo, className, tooltip }: Omit<PersonAvatarProps, 'away'> & { tooltip: string }) {
  if (photo) {
    return (
      <img
        src={photo}
        alt={tooltip}
        data-tooltip={tooltip}
        className={`flex-none rounded-full object-cover ${className}`}
      />
    )
  }

  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join('')

  return (
    <span
      role="img"
      aria-label={tooltip}
      data-tooltip={tooltip}
      className={`grid flex-none place-items-center rounded-full ${className}`}
      style={{ background: `var(--color-client-${color})`, color: `var(--color-client-${color}-text)` }}
    >
      {initials}
    </span>
  )
}
