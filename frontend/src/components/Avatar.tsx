interface AvatarProps {
  name: string
  photo?: string | null
  /** Size and text size. */
  className: string
}

/** Round picture of a person, or their initials. */
export function Avatar({ name, photo, className }: AvatarProps) {
  if (photo) return <img src={photo} alt="" className={`flex-none rounded-full object-cover ${className}`} />

  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join('')
  return (
    <span
      aria-hidden="true"
      className={`grid flex-none place-items-center rounded-full bg-avatar font-semibold text-avatar-text ${className}`}
    >
      {initials}
    </span>
  )
}
