import { createContext, useContext, useRef, useState, type SubmitEvent } from 'react'
import { useNavigate } from 'react-router'
import { focusOnMount } from '../focusOnMount'
import { usePending } from '../hooks/usePending'
import type { adminForgotPassword } from '../text/adminForgotPassword'
import { common } from '../text/common'
import { validateEmail } from '../validation'
import { Button } from './Button'
import { CodeInput } from './CodeInput'
import { emptyCode } from '../emptyCode'
import { CheckIcon, MailIcon } from './icons'
import { PasswordRule } from './PasswordRule'
import { TextField } from './TextField'
import { TextLink } from './TextLink'

interface PasswordResetProps {
  text: typeof adminForgotPassword
  signInPath: string
  requestResetLink: () => Promise<void>
  resetPassword: (email: string, newPassword: string, code: string) => Promise<'success' | 'invalid' | 'locked'>
  getRules: (email: string, password: string) => { label: string; isMet: boolean }[]
  /** Shown below the authenticator code. */
  codeNote?: string
}

const ResetContext = createContext<PasswordResetProps | null>(null)

function useReset() {
  const value = useContext(ResetContext)
  if (!value) throw new Error('Must be used inside PasswordResetSteps')
  return value
}

const steps = ['email', 'sent', 'password', 'code', 'done'] as const
type Step = (typeof steps)[number]

/** The five "forgot password" steps, shared by Platform Admins and client users. */
export function PasswordResetSteps(props: PasswordResetProps) {
  const [step, setStep] = useState<Step>('email')
  const [email, setEmail] = useState('')
  const [newPassword, setNewPassword] = useState('')

  return (
    <ResetContext value={props}>
      <ProgressDots current={step} />
      {step === 'email' && <EmailStep email={email} onEmailChange={setEmail} onSent={() => setStep('sent')} />}
      {step === 'sent' && <SentStep email={email.trim()} onOpenLink={() => setStep('password')} />}
      {step === 'password' && (
        <PasswordStep
          email={email.trim()}
          onChosen={(password) => {
            setNewPassword(password)
            setStep('code')
          }}
        />
      )}
      {step === 'code' && (
        <CodeStep
          email={email}
          newPassword={newPassword}
          onUpdated={() => {
            setNewPassword('')
            setStep('done')
          }}
        />
      )}
      {step === 'done' && <DoneStep />}
    </ResetContext>
  )
}

function ProgressDots({ current }: { current: Step }) {
  return (
    <div aria-hidden="true" className="flex justify-center gap-1.5">
      {steps.map((step) => (
        <span
          key={step}
          className={`h-2 rounded-full ${step === current ? 'w-[22px] bg-primary' : 'w-2 bg-step'}`}
        />
      ))}
    </div>
  )
}

interface EmailStepProps {
  email: string
  onEmailChange: (email: string) => void
  onSent: () => void
}

function EmailStep({ email, onEmailChange, onSent }: EmailStepProps) {
  const { text, requestResetLink } = useReset()
  const { isPending, run } = usePending()
  const [error, setError] = useState<string>()
  const inputRef = useRef<HTMLInputElement>(null)

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isPending) return
    const emailError = validateEmail(email)
    setError(emailError)
    if (emailError) return inputRef.current?.focus()
    await run(requestResetLink)
    onSent()
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
      <div>
        <h2 className="mb-1.5 text-26 font-bold">{text.email.title}</h2>
        <p className="text-15 leading-normal text-muted">{text.email.intro}</p>
      </div>
      <TextField
        ref={inputRef}
        fieldSize="lg"
        label={text.email.label}
        type="email"
        autoComplete="username"
        value={email}
        error={error}
        onChange={(event) => {
          onEmailChange(event.target.value)
          setError(undefined)
        }}
      />
      <Button type="submit" size="lg" disabled={isPending}>
        {text.email.submit}
      </Button>
      <BackToSignIn />
    </form>
  )
}

function SentStep({ email, onOpenLink }: { email: string; onOpenLink: () => void }) {
  const { text, requestResetLink } = useReset()
  const { isPending, run } = usePending()
  const [isResent, setIsResent] = useState(false)

  async function resend() {
    await run(requestResetLink)
    setIsResent(true)
  }

  return (
    <div className="flex flex-col gap-[18px]">
      <span className="grid size-[52px] place-items-center rounded-icon bg-primary-soft text-link">
        <MailIcon size={26} />
      </span>
      <div>
        <StepHeading>{text.sent.title}</StepHeading>
        <p className="text-15 leading-[1.55] wrap-anywhere text-body">
          {text.sent.introStart} <b className="font-bold">{email}</b>
          {text.sent.introEnd}
        </p>
      </div>
      {/* Stands in for the real email. Remove it when the backend sends the link. */}
      <div
        role="group"
        aria-label={text.sent.previewLabel}
        className="overflow-hidden rounded-panel border border-border bg-inset"
      >
        <div className="border-b border-border px-3.5 py-2.5 text-12 text-muted">{text.sent.previewHeader}</div>
        <div className="flex flex-col gap-3 bg-surface px-3.5 py-4 text-14 text-label">
          <span>{text.sent.previewBody}</span>
          <Button size="sm" className="self-start px-[18px]" onClick={onOpenLink}>
            {text.sent.previewButton}
          </Button>
        </div>
      </div>
      <Button variant="secondary" size="lg" aria-live="polite" disabled={isPending} onClick={resend}>
        {isResent ? text.sent.resent : text.sent.resend}
      </Button>
      <BackToSignIn />
    </div>
  )
}

function PasswordStep({ email, onChosen }: { email: string; onChosen: (password: string) => void }) {
  const { text, getRules } = useReset()
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [errors, setErrors] = useState<{ password?: string; confirmation?: string }>({})
  const passwordRef = useRef<HTMLInputElement>(null)
  const confirmationRef = useRef<HTMLInputElement>(null)
  const rules = getRules(email, password)

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!rules.every((rule) => rule.isMet)) {
      setErrors({ password: text.password.errors.rules })
      passwordRef.current?.focus()
    } else if (password.toLowerCase().includes(email.toLowerCase())) {
      setErrors({ password: text.password.errors.containsEmail })
      passwordRef.current?.focus()
    } else if (password !== confirmation) {
      setErrors({ confirmation: text.password.errors.mismatch })
      confirmationRef.current?.focus()
    } else {
      onChosen(password)
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-[18px]">
      <div>
        <StepHeading>{text.password.title}</StepHeading>
        <p className="text-15 wrap-anywhere text-muted">{text.password.forEmail(email)}</p>
      </div>
      <TextField
        ref={passwordRef}
        fieldSize="lg"
        label={text.password.newPassword}
        type="password"
        autoComplete="new-password"
        value={password}
        error={errors.password}
        onChange={(event) => {
          setPassword(event.target.value)
          setErrors({})
        }}
      />
      <ul className="flex flex-col gap-1.5">
        {rules.map((rule) => (
          <PasswordRule key={rule.label} {...rule} />
        ))}
      </ul>
      <TextField
        ref={confirmationRef}
        fieldSize="lg"
        label={text.password.confirmPassword}
        type="password"
        autoComplete="new-password"
        value={confirmation}
        error={errors.confirmation}
        onChange={(event) => {
          setConfirmation(event.target.value)
          setErrors({})
        }}
      />
      <Button type="submit" size="lg">
        {text.password.submit}
      </Button>
    </form>
  )
}

interface CodeStepProps {
  email: string
  newPassword: string
  onUpdated: () => void
}

function CodeStep({ email, newPassword, onUpdated }: CodeStepProps) {
  const { text, resetPassword, codeNote } = useReset()
  const { isPending, run } = usePending()
  const [code, setCode] = useState(emptyCode)
  const [error, setError] = useState<string>()
  const firstBoxRef = useRef<HTMLInputElement>(null)

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isPending) return
    if (code.includes('')) return setError(common.codeRequired)

    const result = await run(() => resetPassword(email, newPassword, code.join('')))
    if (result === 'success') return onUpdated()

    setError(result === 'locked' ? common.locked : common.codeInvalid)
    setCode(emptyCode)
    firstBoxRef.current?.focus()
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-[18px]">
      <div>
        <StepHeading>{text.code.title}</StepHeading>
        <p className="text-15 text-muted">{text.code.intro}</p>
      </div>
      <CodeInput
        label={text.code.intro}
        value={code}
        error={error}
        firstBoxRef={firstBoxRef}
        autoFocus
        onChange={(value) => {
          setCode(value)
          setError(undefined)
        }}
      />
      <Button type="submit" size="lg" disabled={isPending}>
        {text.code.submit}
      </Button>
      {codeNote && <p className="text-13 text-muted">{codeNote}</p>}
    </form>
  )
}

function DoneStep() {
  const { text, signInPath } = useReset()
  const navigate = useNavigate()
  return (
    <div className="flex flex-col items-start gap-[18px]">
      <span className="grid size-[52px] place-items-center rounded-icon bg-success-soft text-success">
        <CheckIcon size={26} />
      </span>
      <div>
        <StepHeading>{text.done.title}</StepHeading>
        <p className="text-15 leading-[1.55] text-body">{text.done.intro}</p>
      </div>
      <Button size="lg" className="w-full" onClick={() => navigate(signInPath)}>
        {text.done.submit}
      </Button>
    </div>
  )
}

function StepHeading({ children }: { children: string }) {
  return (
    <h2 ref={focusOnMount} tabIndex={-1} className="mb-1.5 text-24 font-bold outline-none">
      {children}
    </h2>
  )
}

function BackToSignIn() {
  const { signInPath } = useReset()
  return (
    <TextLink to={signInPath} className="text-center text-14">
      {common.backToSignIn}
    </TextLink>
  )
}
