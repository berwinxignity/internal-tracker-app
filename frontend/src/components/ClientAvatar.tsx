const colors = [
  'bg-client-1 text-client-1-text',
  'bg-client-2 text-client-2-text',
  'bg-client-3 text-client-3-text',
  'bg-client-4 text-client-4-text',
  'bg-client-5 text-client-5-text',
  'bg-client-6 text-client-6-text',
  'bg-client-7 text-client-7-text',
  'bg-client-8 text-client-8-text',
]

/** Square with a client's initials. The same name always gets the same colour. */
export function ClientAvatar({ name, size = 'md' }: { name: string; size?: 'md' | 'lg' }) {
  const words = name.split(/\s+/).filter((word) => /^[\p{L}\p{N}]/u.test(word))
  const initials = words.slice(0, 2).map((word) => word.charAt(0).toUpperCase()).join('')
  const sum = [...name].reduce((total, letter) => total + (letter.codePointAt(0) ?? 0), 0)

  return (
    <span
      aria-hidden="true"
      className={`grid flex-none place-items-center font-bold ${
        size === 'lg' ? 'size-[52px] rounded-panel text-18' : 'size-[34px] rounded-control text-13'
      } ${colors[sum % colors.length]}`}
    >
      {initials}
    </span>
  )
}
