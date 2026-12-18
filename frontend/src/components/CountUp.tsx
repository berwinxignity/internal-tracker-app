import { useCountUp } from '../hooks/useCountUp'

/** A whole number that counts up when it appears or changes. */
export function CountUp({ value }: { value: number }) {
  return <span className="tabular-nums">{useCountUp(value).toLocaleString('en')}</span>
}
