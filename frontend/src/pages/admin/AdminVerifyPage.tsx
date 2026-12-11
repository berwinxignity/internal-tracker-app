import { useRef, useState, type SubmitEvent } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { AdminAuthCard } from '../../components/AdminAuthCard'
import { Button } from '../../components/Button'
import { CodeInput, emptyCode } from '../../components/CodeInput'
import { TextField } from '../../components/TextField'
import { useAdminSession } from '../../hooks/useAdminSession'
import { usePending } from '../../hooks/usePending'
import { paths } from '../../paths'
import { adminVerify as text } from '../../text/adminVerify'
import { common } from '../../text/common'

/** Extra check when signing in from a new device: authenticator code, or a recovery code. */
export function AdminVerifyPage() {
  const navigate = useNavigate()
  const { session, completeSignIn } = useAdminSession()
  const [method, setMethod] = useState<'code' | 'recovery'>('code')

  if (!session) return <Navigate to={paths.adminSignIn} replace />
  if (session.stage === 'setup') return <Navigate to={paths.adminAuthenticator} replace />
  if (session.stage === 'signedIn') return <Navigate to={paths.adminDashboard} replace />

  function finish() {
    completeSignIn()
    navigate(paths.adminDashboard, { replace: true })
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
          className="-my-3 py-3 text-14 font-medium text-primary hover:text-primary-hover"
        >
          {text[method].switch}
        </button>
      </div>
    </AdminAuthCard>
  )
}

function CodeForm({ onVerified }: { onVerified: () => void }) {
  const { verifyCode } = useAdminSession()
  const { isPending, run } = usePending()
  const [code, setCode] = useState(emptyCode)
  const [error, setError] = useState<string>()
  const firstBoxRef = useRef<HTMLInputElement>(null)

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isPending) return
    if (code.includes('')) return setError(common.codeRequired)

    const result = await run(() => verifyCode(code.join('')))
    if (result === 'success') return onVerified()

    setError(result === 'locked' ? common.locked : common.codeInvalid)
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

function RecoveryForm({ onVerified }: { onVerified: () => void }) {
  const { verifyRecoveryCode } = useAdminSession()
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
      const result = await run(() => verifyRecoveryCode(code))
      if (result === 'success') return onVerified()
      setError(result === 'locked' ? common.locked : text.recovery.invalid)
    }
    inputRef.current?.focus()
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-6">
      <TextField
        ref={inputRef}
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
