import { useRef, useState, type ReactNode, type SubmitEvent } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { AdminAuthCard } from '../../components/AdminAuthCard'
import { Button } from '../../components/Button'
import { CodeInput } from '../../components/CodeInput'
import { emptyCode } from '../../emptyCode'
import { CheckCircleIcon } from '../../components/icons'
import { downloadFile } from '../../downloadFile'
import { focusOnMount } from '../../focusOnMount'
import { useAdminSession } from '../../hooks/useAdminSession'
import { useAuthenticatorSetup } from '../../hooks/useAuthenticatorSetup'
import { usePending } from '../../hooks/usePending'
import { paths } from '../../paths'
import { adminAuthenticator as text } from '../../text/adminAuthenticator'
import { common } from '../../text/common'

export function AdminAuthenticatorPage() {
  const { session } = useAdminSession()
  const [isVerified, setIsVerified] = useState(false)

  if (!session) return <Navigate to={paths.adminSignIn} replace />
  if (session.stage === 'verify') return <Navigate to={paths.adminVerify} replace />
  if (session.stage === 'signedIn') return <Navigate to={paths.adminDashboard} replace />

  return (
    <AdminAuthCard
      pageTitle={text.pageTitle}
      steps={
        <div className="flex flex-wrap items-center justify-center gap-4 tablet:gap-5">
          <Step state={isVerified ? 'done' : 'current'} number={1} label={text.stepScan} />
          <span className="hidden h-[1.5px] w-10 bg-step tablet:block" />
          <Step state={isVerified ? 'current' : 'next'} number={2} label={text.stepCodes} />
        </div>
      }
    >
      {isVerified ? <RecoveryCodes /> : <ScanQrCode email={session.email} onVerified={() => setIsVerified(true)} />}
    </AdminAuthCard>
  )
}

const stepStyles = {
  next: 'border-step text-muted',
  current: 'border-primary bg-primary text-on-primary',
  done: 'border-success-line bg-success-soft text-success',
}

function Step({ state, number, label }: { state: keyof typeof stepStyles; number: number; label: string }) {
  return (
    <span
      aria-current={state === 'current' ? 'step' : undefined}
      className="flex items-center gap-2 text-13 font-semibold text-muted"
    >
      <span className={`grid size-[26px] place-items-center rounded-full border-[1.5px] text-12 ${stepStyles[state]}`}>
        {state === 'done' ? '✓' : number}
      </span>
      {label}
    </span>
  )
}

function ScanQrCode({ email, onVerified }: { email: string; onVerified: () => void }) {
  const { verifyCode } = useAdminSession()
  const { setupKey, qrPath } = useAuthenticatorSetup()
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
      <div>
        <h1 className="mb-2 text-24 font-bold">{text.scan.title}</h1>
        <p className="text-15 leading-[1.55] text-body">{text.scan.intro}</p>
      </div>
      <div className="flex flex-wrap items-center gap-6">
        <svg
          role="img"
          aria-label={text.scan.qrLabel}
          viewBox="0 0 29 29"
          shapeRendering="crispEdges"
          className="size-[168px] flex-none rounded-panel border border-border bg-qr-background p-2.5"
        >
          <path className="fill-qr" d={qrPath} />
        </svg>
        <div className="flex flex-[1_1_220px] flex-col gap-2.5 text-14 leading-normal text-body">
          <span>
            <b className="font-bold text-text">{text.scan.cantScan}</b> {text.scan.enterKey}
          </span>
          <CodeBox>{setupKey}</CodeBox>
          <span className="wrap-anywhere">{text.scan.account(email)}</span>
        </div>
      </div>
      <div className="flex flex-col gap-2.5">
        <span className="text-13 font-semibold text-label">{text.scan.codeLabel}</span>
        <CodeInput
          size="lg"
          label={text.scan.codeLabel}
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
        {text.scan.submit}
      </Button>
    </form>
  )
}

function RecoveryCodes() {
  const navigate = useNavigate()
  const { completeSignIn } = useAdminSession()
  const { recoveryCodes } = useAuthenticatorSetup()
  const [isSaved, setIsSaved] = useState(false)
  const [copyLabel, setCopyLabel] = useState(text.codes.copy)
  const codesAsText = recoveryCodes.join('\n')

  async function copy() {
    try {
      await navigator.clipboard.writeText(codesAsText)
      setCopyLabel(text.codes.copied)
    } catch {
      setCopyLabel(text.codes.copyFailed)
    }
  }

  return (
    <div className="flex flex-col gap-[22px]">
      <div className="flex items-center gap-3 rounded-box border border-success-box-border bg-success-box px-3.5 py-3 text-14 font-medium text-success">
        <CheckCircleIcon size={20} />
        {text.codes.verified}
      </div>
      <div>
        <h1 ref={focusOnMount} tabIndex={-1} className="mb-2 text-24 font-bold outline-none">
          {text.codes.title}
        </h1>
        <p className="text-15 leading-[1.55] text-body">{text.codes.intro}</p>
      </div>
      <div className="grid grid-cols-2 gap-2.5 text-center">
        {recoveryCodes.map((code) => (
          <CodeBox key={code}>{code}</CodeBox>
        ))}
      </div>
      <div className="flex flex-wrap gap-2.5">
        <Button variant="secondary" size="sm" className="flex-1" onClick={() => downloadFile(text.codes.fileName, codesAsText, 'text/plain')}>
          {text.codes.download}
        </Button>
        <Button variant="secondary" size="sm" className="flex-1" onClick={copy} aria-live="polite">
          {copyLabel}
        </Button>
      </div>
      <label className="flex items-center gap-2.5 text-14 text-label">
        <input
          type="checkbox"
          className="my-[3px] mr-[3px] ml-1 size-[18px] accent-primary"
          checked={isSaved}
          onChange={(event) => setIsSaved(event.target.checked)}
        />
        {text.codes.saved}
      </label>
      <Button
        disabled={!isSaved}
        onClick={() => {
          completeSignIn()
          navigate(paths.adminDashboard, { replace: true })
        }}
      >
        {text.codes.submit}
      </Button>
    </div>
  )
}

function CodeBox({ children }: { children: ReactNode }) {
  return (
    <span className="rounded-control border border-border bg-inset px-3 py-2.5 font-mono text-15 font-medium text-text">
      {children}
    </span>
  )
}
