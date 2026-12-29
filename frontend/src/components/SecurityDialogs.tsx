import { useId, useState, type ReactNode, type SubmitEvent } from 'react'
import { Button } from './Button'
import { CodeInput } from './CodeInput'
import { emptyCode } from '../emptyCode'
import { Dialog } from './Dialog'
import { ErrorMessage } from './ErrorMessage'
import { PasswordRule } from './PasswordRule'
import { SuccessMessage } from './SuccessMessage'
import { TextField } from './TextField'
import { goToSignIn } from '../api'
import type { Outcome } from '../hooks/useAccountSecurity'
import { downloadFile } from '../downloadFile'
import { useDeviceSecurity, type NewDevice } from '../hooks/useAccountSecurity'
import { usePending } from '../hooks/usePending'
import type { PasswordResult } from '../hooks/usePasswordChanged'
import { adminAuthenticator } from '../text/adminAuthenticator'
import { adminProfile } from '../text/adminProfile'
import { common } from '../text/common'
import { MIN_PASSWORD_LENGTH } from '../validation'

const text = adminProfile.dialogs

interface SecurityDialogProps {
  title: string
  submit: string
  isPending?: boolean
  onSubmit: () => void
  onClose: () => void
  /** Finished: only a Done button is shown. */
  isDone?: boolean
  children: ReactNode
}

function SecurityDialog({ title, submit, isPending, onSubmit, onClose, isDone, children }: SecurityDialogProps) {
  const titleId = useId()

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isDone) onClose()
    else if (!isPending) onSubmit()
  }

  return (
    <Dialog size="sm" labelledBy={titleId} onClose={onClose}>
      <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4 px-[18px] py-6 tablet:px-7 tablet:py-[26px]">
        <h2 id={titleId} className="text-19 font-bold">
          {title}
        </h2>
        {children}
        <div className="flex flex-col-reverse justify-end gap-2.5 tablet:flex-row">
          {!isDone && (
            <Button variant="secondary" size="bar" onClick={onClose}>
              {text.cancel}
            </Button>
          )}
          <Button type="submit" size="bar" disabled={isPending}>
            {isDone ? text.done : submit}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}

interface CodeFieldProps {
  value: readonly string[]
  error?: string
  onChange: (value: readonly string[]) => void
}

function CodeField({ value, error, onChange }: CodeFieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-13 font-semibold text-label">{text.code}</span>
      <CodeInput label={text.code} value={value} error={error} onChange={onChange} />
    </div>
  )
}

/** A code box with its error. */
function useCodeStep() {
  const { isPending, run } = usePending()
  const [code, setCode] = useState(emptyCode)
  const [error, setError] = useState<string>()

  return {
    isPending,
    field: {
      value: code,
      error,
      onChange: (value: readonly string[]) => {
        setCode(value)
        setError(undefined)
      },
    },
    /** Sends the typed code. Returns what came back, or undefined after showing what is wrong. */
    async send<T>(call: (code: string) => Promise<Outcome<T>>): Promise<{ data: T } | undefined> {
      if (code.includes('')) return void setError(common.codeRequired)
      const outcome = await run(() => call(code.join('')))
      setCode(emptyCode)
      if (outcome.result === 'success') return setError(undefined), { data: outcome.data }
      setError(outcome.result === 'locked' ? common.locked : outcome.result === 'invalid' ? common.codeInvalid : common.serverError)
    },
  }
}

const emptyPasswords = { current: '', next: '', repeat: '' }
type PasswordField = keyof typeof emptyPasswords

interface ChangePasswordDialogProps {
  isAllowed: (password: string, current: string) => boolean
  onChange: (current: string, next: string, code: string) => Promise<PasswordResult>
  onClose: () => void
}

export function ChangePasswordDialog({ isAllowed, onChange, onClose }: ChangePasswordDialogProps) {
  const { isPending, run } = usePending()
  const [values, setValues] = useState(emptyPasswords)
  const [code, setCode] = useState(emptyCode)
  const [errors, setErrors] = useState<Partial<Record<PasswordField | 'code' | 'form', string>>>({})
  const [isDone, setIsDone] = useState(false)
  const words = text.password

  async function submit() {
    const found: typeof errors = {}
    if (!values.current) found.current = words.currentRequired
    if (!isAllowed(values.next, values.current)) found.next = words.invalid
    if (values.repeat !== values.next) found.repeat = words.mismatch
    if (code.includes('')) found.code = common.codeRequired
    setErrors(found)
    if (Object.keys(found).length > 0) return

    const result = await run(() => onChange(values.current, values.next, code.join('')))
    if (result === 'success') setIsDone(true)
    else if (result === 'invalidPassword') setErrors({ current: words.currentInvalid })
    else if (result === 'invalidCode') setErrors({ code: common.codeInvalid })
    else if (result === 'weakPassword') setErrors({ next: words.invalid })
    else setErrors({ form: result === 'locked' ? common.locked : common.serverError })
  }

  const fieldProps = (name: PasswordField) => ({
    type: 'password',
    fieldSize: 'sm' as const,
    value: values[name],
    error: errors[name],
    onChange: (event: { target: { value: string } }) => {
      setValues({ ...values, [name]: event.target.value })
      setErrors({ ...errors, [name]: undefined, form: undefined })
    },
  })

  return (
    <SecurityDialog
      title={words.title}
      submit={words.submit}
      isPending={isPending}
      isDone={isDone}
      onSubmit={() => void submit()}
      // Changing the password signed this device out too, so closing goes to the sign-in page.
      onClose={isDone ? goToSignIn : onClose}
    >
      {isDone ? (
        <SuccessMessage>{words.success}</SuccessMessage>
      ) : (
        <>
          {errors.form && <ErrorMessage>{errors.form}</ErrorMessage>}
          <TextField
            {...fieldProps('current')}
            label={words.current}
            revealName={words.current.toLowerCase()}
            autoComplete="current-password"
          />
          <TextField
            {...fieldProps('next')}
            label={words.next}
            revealName={words.next.toLowerCase()}
            autoComplete="new-password"
            hint={words.hint}
          />
          <ul className="relative -mt-2">
            <PasswordRule isMet={values.next.length >= MIN_PASSWORD_LENGTH} label={words.ruleLength} />
          </ul>
          <TextField
            {...fieldProps('repeat')}
            label={words.repeat}
            revealName={words.repeat.toLowerCase()}
            autoComplete="new-password"
          />
          <CodeField
            value={code}
            error={errors.code}
            onChange={(value) => {
              setCode(value)
              setErrors({ ...errors, code: undefined, form: undefined })
            }}
          />
        </>
      )}
    </SecurityDialog>
  )
}

export function ReplaceDeviceDialog({ onClose }: { onClose: () => void }) {
  const { startDevice, completeDevice } = useDeviceSecurity()
  const { isPending, field, send } = useCodeStep()
  const [device, setDevice] = useState<NewDevice>()
  const [isDone, setIsDone] = useState(false)
  const step = isDone ? 'done' : device ? 'scan' : 'confirm'
  const words = text.replace

  async function submit() {
    if (!device) {
      const started = await send(startDevice)
      if (started) setDevice(started.data)
    } else if (await send((code) => completeDevice(device.setup, code))) {
      setIsDone(true)
    }
  }

  return (
    <SecurityDialog
      title={words.title}
      submit={step === 'confirm' ? words.next : words.submit}
      isPending={isPending}
      isDone={step === 'done'}
      onSubmit={() => void submit()}
      onClose={onClose}
    >
      {step === 'done' ? (
        <SuccessMessage>{words.success}</SuccessMessage>
      ) : (
        <>
          <p className="text-14 leading-[1.55] text-body">{step === 'confirm' ? words.confirm : words.scan}</p>
          {step === 'scan' && device && (
            <>
              <svg
                role="img"
                aria-label={adminAuthenticator.scan.qrLabel}
                viewBox={`0 0 ${device.qrSize} ${device.qrSize}`}
                shapeRendering="crispEdges"
                className="size-[150px] self-center rounded-panel border border-border bg-qr-background p-2.5"
              >
                <path className="fill-qr" d={device.qrPath} />
              </svg>
              <p className="text-center text-13 text-body">
                {words.key} <span className="font-mono font-medium text-text">{device.setupKey}</span>
              </p>
            </>
          )}
          <CodeField key={step} {...field} />
        </>
      )}
    </SecurityDialog>
  )
}

interface RecoveryCodesDialogProps {
  /** New codes were made. */
  onDone: () => void
  onClose: () => void
}

export function RecoveryCodesDialog({ onDone, onClose }: RecoveryCodesDialogProps) {
  const { newRecoveryCodes } = useDeviceSecurity()
  const { isPending, field, send } = useCodeStep()
  const [codes, setCodes] = useState<readonly string[]>()
  const [copyLabel, setCopyLabel] = useState(adminAuthenticator.codes.copy)
  const words = text.codes
  const buttons = adminAuthenticator.codes
  const codesAsText = codes?.join('\n') ?? ''

  async function copy() {
    try {
      await navigator.clipboard.writeText(codesAsText)
      setCopyLabel(buttons.copied)
    } catch {
      setCopyLabel(buttons.copyFailed)
    }
  }

  async function submit() {
    const made = await send(newRecoveryCodes)
    if (!made) return
    setCodes(made.data.codes)
    onDone()
  }

  return (
    <SecurityDialog
      title={words.title}
      submit={words.submit}
      isPending={isPending}
      isDone={codes !== undefined}
      onSubmit={() => void submit()}
      onClose={onClose}
    >
      <p className="text-14 leading-[1.55] text-body">{codes ? words.save : words.confirm}</p>
      {codes ? (
        <>
          <ul className="grid grid-cols-2 gap-2 text-center font-mono text-14 font-medium">
            {codes.map((code) => (
              <li key={code} className="rounded-control border border-border bg-inset p-2">
                {code}
              </li>
            ))}
          </ul>
          <div className="flex gap-2.5">
            <Button
              variant="secondary"
              size="bar"
              className="flex-1"
              onClick={() => downloadFile(buttons.fileName, codesAsText, 'text/plain')}
            >
              {buttons.download}
            </Button>
            <Button variant="secondary" size="bar" className="flex-1" aria-live="polite" onClick={() => void copy()}>
              {copyLabel}
            </Button>
          </div>
        </>
      ) : (
        <CodeField {...field} />
      )}
    </SecurityDialog>
  )
}
