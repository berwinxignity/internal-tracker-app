interface SwitchProps {
  label: string
  isOn: boolean
  disabled?: boolean
  onToggle: () => void
}

export function Switch({ label, isOn, disabled, onToggle }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={isOn}
      aria-label={label}
      disabled={disabled}
      onClick={onToggle}
      // The button is larger than the switch it draws, and the invisible "before" area adds to it, so it is easy to tap.
      className="group relative grid h-8 w-11 place-items-center rounded-full before:absolute before:-inset-y-1.5 before:inset-x-0 disabled:cursor-not-allowed disabled:opacity-60"
    >
      <span className="relative block h-[22px] w-10 rounded-full bg-input-border group-aria-checked:bg-primary">
        <span
          className={`absolute top-[3px] size-4 rounded-full bg-on-primary transition-[left] duration-150 ${
            isOn ? 'left-[21px]' : 'left-[3px]'
          }`}
        />
      </span>
    </button>
  )
}
