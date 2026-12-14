import { useRef, useState, type SubmitEvent } from 'react'
import { useNavigate } from 'react-router'
import { AuthLayout } from '../../components/AuthLayout'
import { Button } from '../../components/Button'
import { ErrorMessage } from '../../components/ErrorMessage'
import { ShieldIcon } from '../../components/icons'
import { TextField } from '../../components/TextField'
import { TextLink } from '../../components/TextLink'
import { useAdminSession } from '../../hooks/useAdminSession'
import { usePending } from '../../hooks/usePending'
import { paths } from '../../paths'
import { adminSignIn as text } from '../../text/adminSignIn'
import { validateEmail } from '../../validation'

const pathByStage = {
  setup: paths.adminAuthenticator,
  verify: paths.adminVerify,
  signedIn: paths.adminDashboard,
}

interface FormErrors {
  email?: string
  password?: string
  form?: string
}

function validate(email: string, password: string): FormErrors {
  return {
    email: validateEmail(email),
    password: password ? undefined : text.errors.passwordRequired,
  }
}

export function AdminSignInPage() {
  return (
    <AuthLayout
      pageTitle={text.pageTitle}
      panelClassName="px-[18px] desktop:flex-[1_1_520px]"
      mainClassName="px-[18px] py-8 tablet:px-6 tablet:py-12 desktop:basis-[480px]"
      panel={
        <>
          <div className="flex max-w-[460px] flex-col gap-5">
            <span className="text-12 font-semibold tracking-[.12em] text-brand-panel-eyebrow uppercase">
              {text.eyebrow}
            </span>
            <h1 className="text-40 leading-[1.15] font-bold tracking-[-.02em]">{text.heading}</h1>
            <p className="text-16 leading-[1.6] text-brand-panel-text">{text.intro}</p>
          </div>
          <div className="flex items-center gap-2.5 text-13 text-brand-panel-note">
            <ShieldIcon size={16} />
            {text.restricted}
          </div>
        </>
      }
    >
      <SignInForm />
    </AuthLayout>
  )
}

function SignInForm() {
  const navigate = useNavigate()
  const { signIn } = useAdminSession()
  const { isPending, run } = usePending()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<FormErrors>({})
  const emailRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isPending) return

    const fieldErrors = validate(email, password)
    setErrors(fieldErrors)
    if (fieldErrors.email) return emailRef.current?.focus()
    if (fieldErrors.password) return passwordRef.current?.focus()

    const outcome = await run(() => signIn(email, password))
    if (outcome.result === 'success') return navigate(pathByStage[outcome.stage])

    const form = { locked: text.errors.locked, error: text.errors.server, invalid: text.errors.invalidCredentials }[outcome.result]
    setErrors({ form })
    setPassword('')
    passwordRef.current?.focus()
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="flex w-full max-w-[400px] flex-col gap-5 short:gap-3">
      <div>
        <h2 className="mb-1.5 text-26 font-bold tracking-[-.01em]">{text.title}</h2>
        <p className="text-15 text-muted">{text.subtitle}</p>
      </div>
      {errors.form && <ErrorMessage>{errors.form}</ErrorMessage>}
      <TextField
        ref={emailRef}
        label={text.email}
        type="email"
        autoComplete="username"
        value={email}
        error={errors.email}
        onChange={(event) => {
          setEmail(event.target.value)
          setErrors((current) => ({ ...current, email: undefined }))
        }}
      />
      <TextField
        ref={passwordRef}
        label={text.password}
        labelAction={
          <TextLink to={paths.adminForgotPassword} className="relative font-medium before:absolute before:-inset-x-2 before:-top-[21px] before:-bottom-[7px]">
            {text.forgotPassword}
          </TextLink>
        }
        type="password"
        autoComplete="current-password"
        value={password}
        error={errors.password}
        onChange={(event) => {
          setPassword(event.target.value)
          setErrors((current) => ({ ...current, password: undefined }))
        }}
      />
      <Button type="submit" disabled={isPending}>
        {text.submit}
      </Button>
      <p className="text-center text-13 text-muted">{text.nextStep}</p>
    </form>
  )
}
