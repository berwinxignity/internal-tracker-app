import { common } from '../text/common'
import { CheckIcon } from './icons'

/** One password rule with a check mark that turns green when it is met. */
export function PasswordRule({ isMet, label }: { isMet: boolean; label: string }) {
  return (
    <li className={`flex items-center gap-2 text-13 font-medium ${isMet ? 'text-success' : 'text-muted'}`}>
      <CheckIcon size={16} />
      {label}
      <span className="sr-only">({isMet ? common.ruleMet : common.ruleNotMet})</span>
    </li>
  )
}
