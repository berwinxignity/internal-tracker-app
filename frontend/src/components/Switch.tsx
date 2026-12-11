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
      // The invisible "before" area makes it easier to tap.
      className="relative block h-[22px] w-10 rounded-full bg-input-border before:absolute before:-inset-x-1 before:-inset-y-[11px] disabled:cursor-not-allowed disabled:opacity-60 aria-checked:bg-primary"
    >
      <span
        className={`absolute top-[3px] size-4 rounded-full bg-on-primary transition-[left] duration-150 ${
          isOn ? 'left-[21px]' : 'left-[3px]'
        }`}
      />
    </button>
  )
}
