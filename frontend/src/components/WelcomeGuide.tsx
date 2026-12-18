import { useId, useState } from 'react'
import { useWelcomeGuide } from '../hooks/useWelcome'
import { welcome as text } from '../text/welcome'
import { Button } from './Button'
import { Dialog } from './Dialog'

/** A few short steps on a person's first sign-in. Skipping or finishing is remembered; Esc counts as skipping. */
export function WelcomeGuide({ isAdmin }: { isAdmin: boolean }) {
  const { isOpen, close } = useWelcomeGuide()
  return isOpen ? <Steps steps={isAdmin ? text.admin : text.user} onClose={close} /> : null
}

function Steps({ steps, onClose }: { steps: typeof text.admin | typeof text.user; onClose: () => void }) {
  const [index, setIndex] = useState(0)
  const titleId = useId()
  const step = steps[index]
  if (!step) return null
  const isLast = index === steps.length - 1

  return (
    <Dialog size="sm" labelledBy={titleId} onClose={onClose}>
      <div className="flex flex-col gap-3 px-[18px] py-5 tablet:px-[22px] tablet:py-[22px]">
        <p className="text-12 font-bold tracking-[.06em] text-muted uppercase">{text.step(index + 1, steps.length)}</p>
        <h2 id={titleId} className="text-19 font-bold">
          {step.title}
        </h2>
        <p className="text-14 leading-[1.55] text-body">{step.body}</p>
        <div aria-hidden="true" className="flex gap-1.5">
          {steps.map((_, dot) => (
            <span key={dot} className={`h-1.5 w-6 rounded-full ${dot === index ? 'bg-primary' : 'bg-border'}`} />
          ))}
        </div>
        <div className="mt-2 flex flex-col-reverse gap-2.5 tablet:flex-row tablet:justify-end">
          {!isLast && (
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-2 text-14 font-semibold text-body hover:text-text tablet:mr-auto pointer-coarse:h-11"
            >
              {text.skip}
            </button>
          )}
          {index > 0 && (
            <Button variant="secondary" size="bar" onClick={() => setIndex(index - 1)}>
              {text.back}
            </Button>
          )}
          <Button
            // The next step is under the keyboard's hands: Enter goes on.
            key={index}
            data-autofocus
            size="bar"
            onClick={() => (isLast ? onClose() : setIndex(index + 1))}
          >
            {isLast ? text.finish : text.next}
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
