import { useRef, useState, type SubmitEvent } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '../../components/Button'
import { CodeInput, emptyCode } from '../../components/CodeInput'
import { ErrorMessage } from '../../components/ErrorMessage'
import { PhoneIcon } from '../../components/icons'
import { TextField } from '../../components/TextField'
import { TextLink } from '../../components/TextLink'
import { WorkspaceAuthCard } from '../../components/WorkspaceAuthCard'
import { focusOnMount } from '../../focusOnMount'
import { usePending } from '../../hooks/usePending'
import { useTenant } from '../../hooks/useTenant'
import { useWorkspaceSession } from '../../hooks/useWorkspaceAuth'
import { paths } from '../../paths'
import { common } from '../../text/common'
import { workspaceSignIn as text } from '../../text/workspaceAuth'
import { validateEmail } from '../../validation'

type Role = 'Workspace Admin' | 'User'

/** Sign-in of Workspace Admins or of Users. */
export function WorkspaceSignInPage({ role }: { role: Role }) {
  const { session } = useWorkspaceSession()
  const isUser = role === 'User'

  return (
    <WorkspaceAuthCard
      pageTitle={text.pageTitle}
      hasBackground={!isUser}
      widthClass="max-w-[440px]"
      footer={isUser ? undefined : text.help}
    >
      {session?.stage === 'code' && session.role === role ? (
        <CodeForm email={session.email} isUser={isUser} />
      ) : (
        <PasswordForm role={role} />
      )}
    </WorkspaceAuthCard>
  )
}

const textButton = 'text-primary hover:text-primary-hover pointer-coarse:-my-3 pointer-coarse:py-3'

function PasswordForm({ role }: { role: Role }) {
  const isUser = role === 'User'
  const { tenantId } = useTenant()
  const { signIn } = useWorkspaceSession()
  const { isPending, run } = usePending()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({})
  const emailRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isPending) return
    const found = {
      email: validateEmail(email),
      password: password ? undefined : text.errors.passwordRequired,
    }
    setErrors(found)
    if (found.email) return emailRef.current?.focus()
    if (found.password) return passwordRef.current?.focus()

    const result = await run(() => signIn(email, password, role))
    if (result === 'success') return // The session changes, so the page shows the code step.
    setErrors({ form: result === 'locked' ? common.locked : text.errors.invalid })
    setPassword('')
    passwordRef.current?.focus()
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-5 short:gap-3">
      <div>
        <h1 className="mb-1.5 text-24 font-bold">{text.title}</h1>
        <p className="text-15 text-muted">{text.intro}</p>
      </div>
      {errors.form && <ErrorMessage>{errors.form}</ErrorMessage>}
      <TextField
        ref={emailRef}
        fieldSize="lg"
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
        fieldSize="lg"
        label={text.password}
        labelAction={
          <TextLink
            to={isUser ? paths.userForgotPassword(tenantId) : paths.workspaceForgotPassword(tenantId)}
            className="font-medium"
          >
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
      <Button type="submit" size="lg" disabled={isPending}>
        {text.submit}
      </Button>
      {!isUser && (
        <div className="text-right text-13">
          <TextLink to={paths.invitation(tenantId)}>{text.haveInvitation}</TextLink>
        </div>
      )}
    </form>
  )
}

function CodeForm({ email, isUser }: { email: string; isUser: boolean }) {
  const navigate = useNavigate()
  const { tenantId } = useTenant()
  const { verifyCode, signOut } = useWorkspaceSession()
  const { isPending, run } = usePending()
  const [code, setCode] = useState(emptyCode)
  const [error, setError] = useState<string>()
  const firstBoxRef = useRef<HTMLInputElement>(null)

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isPending) return
    if (code.includes('')) return setError(common.codeRequired)

    const result = await run(() => verifyCode(code.join('')))
    if (result === 'success') {
      return navigate(isUser ? paths.userBoards(tenantId) : paths.workspaceDashboard(tenantId), { replace: true })
    }

    setError(result === 'locked' ? common.locked : common.codeInvalid)
    setCode(emptyCode)
    firstBoxRef.current?.focus()
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
      <button type="button" onClick={signOut} className={`self-start text-left text-14 wrap-anywhere font-semibold ${textButton}`}>
        ← {email}
      </button>
      <div className="flex items-center gap-3.5">
        {!isUser && (
          <span className="grid size-[46px] flex-none place-items-center rounded-panel bg-primary-soft text-link-strong">
            <PhoneIcon size={24} />
          </span>
        )}
        <div>
          <h1 ref={focusOnMount} tabIndex={-1} className="mb-1 text-20 font-bold outline-none tablet:text-21">
            {text.code.title}
          </h1>
          <p className="text-14 text-muted">{text.code.intro}</p>
        </div>
      </div>
      <CodeInput
        label={text.code.title}
        value={code}
        error={error}
        firstBoxRef={firstBoxRef}
        onChange={(value) => {
          setCode(value)
          setError(undefined)
        }}
      />
      <Button type="submit" size="lg" disabled={isPending}>
        {text.code.submit}
      </Button>
      <p className="text-center text-13 text-muted">{text.code.lostPhone}</p>
    </form>
  )
}
