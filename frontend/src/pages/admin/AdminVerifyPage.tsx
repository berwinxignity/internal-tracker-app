import { useRef, useState, type SubmitEvent } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { AdminAuthCard } from '../../components/AdminAuthCard'
import { Button } from '../../components/Button'
import { CodeInput } from '../../components/CodeInput'
import { emptyCode } from '../../emptyCode'
import { TextField } from '../../components/TextField'
import { useAdminSession, type SignedInUser } from '../../hooks/useAdminSession'
import { usePending } from '../../hooks/usePending'
import { paths } from '../../paths'
import { adminVerify as text } from '../../text/adminVerify'
import { common } from '../../text/common'

/** Extra check when signing in from a new device: authenticator code, or a recovery code. */
export function AdminVerifyPage() {
  const navigate = useNavigate()
  const { session } = useAdminSession()
  const [method, setMethod] = useState<'code' | 'recovery'>('code')

  if (!session) return <Navigate to={paths.adminSignIn} replace />
  if (session.stage === 'setup') return <Navigate to={paths.adminAuthenticator} replace />
  if (session.stage === 'signedIn') return <Navigate to={paths.adminDashboard} replace />

  // The backend decides the role from the email; this page only follows it.
  function finish(user: SignedInUser) {
    if (user.role === 'platform_admin') return navigate(paths.adminDashboard, { replace: true })
    const tenantId = String(user.tenantRef)
    navigate(user.role === 'tenant_admin' ? paths.workspaceDashboard(tenantId) : paths.userBoards(tenantId), { replace: true })
  }

  return (
    <AdminAuthCard pageTitle={text.pageTitle}>
      <div className="flex flex-col gap-6">
        <div>
          <h1 className="mb-2 text-24 font-bold">{text[method].title}</h1>
          <p className="text-15 leading-[1.55] text-body">{text[method].intro}</p>
        </div>
        {method === 'code' ? <CodeForm onVerified={finish} /> : <RecoveryForm onVerified={finish} />}
        <button
          type="button"
          onClick={() => setMethod(method === 'code' ? 'recovery' : 'code')}
          className="-my-3 py-3 text-14 font-medium text-link hover:text-link-hover"
        >
          {text[method].switch}
        </button>
      </div>
    </AdminAuthCard>
  )
}

function CodeForm({ onVerified }: { onVerified: (user: SignedInUser) => void }) {
  const navigate = useNavigate()
  const { confirmSignIn } = useAdminSession()
  const { isPending, run } = usePending()
  const [code, setCode] = useState(emptyCode)
  const [error, setError] = useState<string>()
  const firstBoxRef = useRef<HTMLInputElement>(null)

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isPending) return
    if (code.includes('')) return setError(common.codeRequired)

    const outcome = await run(() => confirmSignIn(code.join('')))
    if (outcome.result === 'success') return onVerified(outcome.user)
    if (outcome.result === 'expired') return navigate(paths.adminSignIn, { replace: true }) // the 5 minutes ran out

    setError({ locked: common.locked, error: common.serverError, invalid: common.codeInvalid }[outcome.result])
    setCode(emptyCode)
    firstBoxRef.current?.focus()
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-6">
      <div className="flex flex-col gap-2.5">
        <span className="text-13 font-semibold text-label">{text.code.label}</span>
        <CodeInput
          size="lg"
          label={text.code.label}
          value={code}
          error={error}
          firstBoxRef={firstBoxRef}
          autoFocus
          onChange={(value) => {
            setCode(value)
            setError(undefined)
          }}
        />
      </div>
      <Button type="submit" disabled={isPending}>
        {text.code.submit}
      </Button>
    </form>
  )
}

function RecoveryForm({ onVerified }: { onVerified: (user: SignedInUser) => void }) {
  const navigate = useNavigate()
  const { confirmSignIn } = useAdminSession()
  const { isPending, run } = usePending()
  const [code, setCode] = useState('')
  const [error, setError] = useState<string>()
  const inputRef = useRef<HTMLInputElement>(null)

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isPending) return

    if (!code.trim()) {
      setError(text.recovery.required)
    } else {
      const outcome = await run(() => confirmSignIn(code))
      if (outcome.result === 'success') return onVerified(outcome.user)
      if (outcome.result === 'expired') return navigate(paths.adminSignIn, { replace: true })
      setError({ locked: common.locked, error: common.serverError, invalid: text.recovery.invalid }[outcome.result])
    }
    inputRef.current?.focus()
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-6">
      <TextField
        ref={inputRef}
        autoFocus
        fieldSize="lg"
        label={text.recovery.label}
        placeholder={text.recovery.placeholder}
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        value={code}
        error={error}
        onChange={(event) => {
          setCode(event.target.value)
          setError(undefined)
        }}
      />
      <Button type="submit" disabled={isPending}>
        {text.recovery.submit}
      </Button>
    </form>
  )
}
