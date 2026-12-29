import { createContext, useContext, useRef, useState, type SubmitEvent } from 'react'
import { useNavigate } from 'react-router'
import { focusOnMount } from '../focusOnMount'
import { usePasswordReset } from '../hooks/useAccountSecurity'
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
  /** Set when the page was opened from the emailed link. email is null when the link no longer works. */
  link?: { token: string; email: string | null }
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
  const { link, text } = props
  const [step, setStep] = useState<Step>(link ? 'password' : 'email')
  const [email, setEmail] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [rejected, setRejected] = useState<'weak' | 'expired'>()
  const isExpired = rejected === 'expired' || link?.email === null

  return (
    <ResetContext value={props}>
      <ProgressDots current={step} />
      {isExpired ? (
        <Expired />
      ) : (
        <>
          {step === 'email' && <EmailStep email={email} onEmailChange={setEmail} onSent={() => setStep('sent')} />}
          {step === 'sent' && <SentStep email={email.trim()} />}
          {step === 'password' && (
            <PasswordStep
              email={link?.email ?? ''}
              firstError={rejected === 'weak' ? text.password.errors.rules : undefined}
              onChosen={(password) => {
                setNewPassword(password)
                setStep('code')
              }}
            />
          )}
          {step === 'code' && (
            <CodeStep
              newPassword={newPassword}
              onRejected={(why) => {
                setRejected(why)
                setStep('password')
              }}
              onUpdated={() => {
                setNewPassword('')
                setStep('done')
              }}
            />
          )}
          {step === 'done' && <DoneStep />}
        </>
      )}
    </ResetContext>
  )
}

/** The link ran out or was used: ask for a new one. */
function Expired() {
  const { text } = useReset()
  return (
    <div className="flex flex-col gap-[18px]">
      <div>
        <StepHeading>{text.expired.title}</StepHeading>
        <p className="text-15 leading-[1.55] text-body">{text.expired.intro}</p>
      </div>
      <BackToSignIn />
    </div>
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
  const { text } = useReset()
  const { requestResetLink } = usePasswordReset()
  const { isPending, run } = usePending()
  const [error, setError] = useState<string>()
  const inputRef = useRef<HTMLInputElement>(null)

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isPending) return
    const emailError = validateEmail(email)
    setError(emailError)
    if (emailError) return inputRef.current?.focus()
    const sent = await run(() => requestResetLink(email.trim()).then(() => true, () => false))
    if (!sent) return setError(common.serverError)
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

function SentStep({ email }: { email: string }) {
  const { text } = useReset()
  const { requestResetLink } = usePasswordReset()
  const { isPending, run } = usePending()
  const [isResent, setIsResent] = useState(false)

  async function resend() {
    const sent = await run(() => requestResetLink(email).then(() => true, () => false))
    if (sent) setIsResent(true)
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
      <Button variant="secondary" size="lg" aria-live="polite" disabled={isPending} onClick={() => void resend()}>
        {isResent ? text.sent.resent : text.sent.resend}
      </Button>
      <BackToSignIn />
    </div>
  )
}

interface PasswordStepProps {
  email: string
  /** Why the server turned the last one down. */
  firstError?: string
  onChosen: (password: string) => void
}

function PasswordStep({ email, firstError, onChosen }: PasswordStepProps) {
  const { text } = useReset()
  const { getPasswordChecks } = usePasswordReset()
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [errors, setErrors] = useState<{ password?: string; confirmation?: string }>({ password: firstError })
  const passwordRef = useRef<HTMLInputElement>(null)
  const confirmationRef = useRef<HTMLInputElement>(null)
  const checks = getPasswordChecks(password, [email])
  const rules = [
    { label: text.password.ruleLength, isMet: checks.longEnough },
    { label: text.password.ruleBreached, isMet: checks.notBreached },
    // The server compares with the last password; here it only needs to be filled in.
    { label: text.password.ruleDifferent, isMet: password !== '' },
  ]

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!rules.every((rule) => rule.isMet)) {
      setErrors({ password: text.password.errors.rules })
      passwordRef.current?.focus()
    } else if (!checks.notPersonal) {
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
  newPassword: string
  onRejected: (why: 'weak' | 'expired') => void
  onUpdated: () => void
}

function CodeStep({ newPassword, onRejected, onUpdated }: CodeStepProps) {
  const { text, link, codeNote } = useReset()
  const { resetPassword } = usePasswordReset()
  const { isPending, run } = usePending()
  const [code, setCode] = useState(emptyCode)
  const [error, setError] = useState<string>()
  const firstBoxRef = useRef<HTMLInputElement>(null)

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isPending || !link) return
    if (code.includes('')) return setError(common.codeRequired)

    const result = await run(() => resetPassword(link.token, newPassword, code.join('')))
    if (result === 'success') return onUpdated()
    if (result === 'weak' || result === 'expired') return onRejected(result)

    setError(result === 'locked' ? common.locked : result === 'invalid' ? common.codeInvalid : common.serverError)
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
