import { useRef, useState, type ReactNode, type SubmitEvent } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { BrandTile } from '../../components/BrandTile'
import { Button } from '../../components/Button'
import { CodeInput } from '../../components/CodeInput'
import { emptyCode } from '../../emptyCode'
import { CheckIcon, InfoIcon } from '../../components/icons'
import { PasswordRule } from '../../components/PasswordRule'
import { TextField } from '../../components/TextField'
import { TextLink } from '../../components/TextLink'
import { WorkspaceAuthCard } from '../../components/WorkspaceAuthCard'
import { focusOnMount } from '../../focusOnMount'
import { usePending } from '../../hooks/usePending'
import { usePlatformSettings } from '../../hooks/usePlatformSettings'
import { useTenant } from '../../hooks/useTenant'
import { useOnboarding, type OnboardingDetails } from '../../hooks/useWorkspaceAuth'
import { paths } from '../../paths'
import { common, tabTitle } from '../../text/common'
import { onboarding, passwordRules, platformOnboarding } from '../../text/workspaceAuth'

/** The words for this invitation: a Platform Admin has no workspace to talk about. */
function useText() {
  return useOnboarding().isPlatform ? platformOnboarding : onboarding
}

/** For a workspace's first admin, or with a number in the address for someone an admin invited. */
export function OnboardingPage() {
  const [searchParams] = useSearchParams()
  const { invitationId } = useParams()
  const { invited, status } = useOnboarding()
  if (status === 'loading') return null // checking the link with the backend
  // The backend decides whether a real link still works. ?link=expired is for testing the screen.
  if (searchParams.get('link') === 'expired' || status === 'invalid' || (invitationId && !invited)) return <ExpiredInvitation />
  return <Onboarding />
}

function ExpiredInvitation() {
  const text = useText()
  return (
    <WorkspaceAuthCard pageTitle={text.expired.title} widthClass="max-w-[440px]">
      <h1 className="text-22 font-bold">{text.expired.title}</h1>
      <p className="text-15 leading-[1.55] text-body">{text.expired.intro}</p>
      <TextLink to={paths.adminSignIn} className="text-14">
        {common.backToSignIn}
      </TextLink>
    </WorkspaceAuthCard>
  )
}

function Onboarding() {
  const text = useText()
  const { invitation, prepare } = useOnboarding()
  const [step, setStep] = useState(0)
  const [details, setDetails] = useState<OnboardingDetails>({
    workspaceName: invitation.workspaceName,
    name: invitation.name,
    password: '',
  })
  const back = () => setStep(step - 1)

  function saveAndContinue(changes: Partial<OnboardingDetails>) {
    const next = { ...details, ...changes }
    setDetails(next)
    // After the password, the backend makes the authenticator key and QR code for the next step.
    if (step === 1) void prepare(next)
    setStep(step + 1)
  }

  return (
    <div className="flex min-h-dvh flex-col bg-surface desktop:flex-row">
      <title>{tabTitle(text.pageTitle)}</title>
      <SidePanel step={step} workspaceName={invitation.workspaceName} hoursLeft={invitation.hoursLeft} />
      <main className="flex min-w-0 flex-1 justify-center px-4 py-6 tablet:px-6 tablet:py-8 desktop:items-center desktop:px-8 desktop:py-10">
        <div className="flex w-full max-w-[520px] flex-col gap-[18px]">
          <span className="text-13 font-semibold text-muted">{text.stepOf(step + 1)}</span>
          {step === 0 && <DetailsStep details={details} onContinue={saveAndContinue} />}
          {step === 1 && <PasswordStep details={details} onBack={back} onContinue={saveAndContinue} />}
          {step === 2 && <VerifyStep details={details} onBack={back} />}
        </div>
      </main>
    </div>
  )
}

interface SidePanelProps {
  step: number
  workspaceName: string
  hoursLeft: number
}

/** Dark panel with the three steps. On tablets and phones it is a header. */
function SidePanel({ step, workspaceName, hoursLeft }: SidePanelProps) {
  const text = useText()
  const { settings } = usePlatformSettings()
  const { invited } = useOnboarding()

  return (
    <aside className="flex flex-col gap-4 bg-onboarding px-4 py-4 text-onboarding-text tablet:px-6 tablet:py-5 desktop:w-[400px] desktop:flex-none desktop:gap-10 desktop:px-9 desktop:py-10">
      <div className="flex items-center gap-2.5 text-16 font-bold text-onboarding-heading">
        <BrandTile iconSize={18} className="size-8 rounded-control" />
        {settings.name}
      </div>
      <div className="flex flex-col gap-1 desktop:gap-2.5">
        <span className="text-12 font-semibold tracking-[.1em] text-brand-panel-eyebrow uppercase">{text.invited}</span>
        <span className="text-18 leading-[1.3] font-bold text-onboarding-heading tablet:text-22">
          {invited ? text.joinStart : text.headingStart}
          <span className="text-onboarding-accent">{workspaceName}</span>
          {text.headingEnd}
        </span>
        <span className="hidden text-14 leading-[1.6] desktop:block">{text.invitedBy(invited?.invitedBy ?? text.platformTeam, invited?.role ?? 'Workspace Admin', hoursLeft)}</span>
      </div>
      <ol className="flex flex-wrap gap-x-4 gap-y-2 desktop:flex-col desktop:gap-0">
        {text.steps.map(({ label, detail }, index) => (
          <li
            key={label}
            aria-current={index === step ? 'step' : undefined}
            className="relative flex items-center gap-2 desktop:items-start desktop:gap-3.5 desktop:pb-7 desktop:last:pb-0"
          >
            {index < text.steps.length - 1 && (
              <span className="absolute top-[30px] bottom-0 left-[14.5px] hidden w-[1.5px] bg-onboarding-line desktop:block" />
            )}
            <span
              className={`grid size-[30px] flex-none place-items-center rounded-full border-[1.5px] text-13 font-bold max-tablet:size-6 ${
                index < step
                  ? 'border-onboarding-done bg-onboarding-done text-onboarding-heading'
                  : index === step
                    ? 'border-onboarding-heading bg-onboarding-heading text-onboarding'
                    : 'border-onboarding-step text-onboarding-text'
              }`}
            >
              {index < step ? '✓' : index + 1}
            </span>
            <span className={index === step ? '' : 'max-tablet:sr-only'}>
              <b className="block text-14 text-onboarding-heading desktop:text-15">{label}</b>
              <span className="hidden text-13 desktop:block">{detail}</span>
            </span>
          </li>
        ))}
      </ol>
    </aside>
  )
}

function Heading({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h1 ref={focusOnMount} tabIndex={-1} className="mb-1.5 text-22 font-bold outline-none tablet:text-26">
        {title}
      </h1>
      <p className="text-15 text-muted">{children}</p>
    </div>
  )
}

interface FooterProps {
  submitLabel: string
  disabled?: boolean
  onBack?: () => void
}

function Footer({ submitLabel, disabled, onBack }: FooterProps) {
  const text = useText()
  return (
    <div className="mt-1.5 flex justify-between gap-2.5">
      {onBack && (
        <Button variant="secondary" size="form" onClick={onBack}>
          {text.back}
        </Button>
      )}
      <Button type="submit" size="form" disabled={disabled} className="ml-auto">
        {submitLabel}
      </Button>
    </div>
  )
}

interface StepProps {
  details: OnboardingDetails
  onContinue: (changes: Partial<OnboardingDetails>) => void
}

function DetailsStep({ details, onContinue }: StepProps) {
  const text = useText()
  const { invitation, invited, isPlatform } = useOnboarding()
  const [values, setValues] = useState({
    workspaceName: details.workspaceName,
    name: details.name,
  })
  const [errors, setErrors] = useState<Partial<typeof values>>({})
  const formRef = useRef<HTMLFormElement>(null)
  const words = text.details

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const cleaned = {
      workspaceName: values.workspaceName.trim(),
      name: values.name.trim(),
    }
    const found: typeof errors = {}
    if (cleaned.workspaceName.length < 2 || cleaned.workspaceName.length > 60) {
      found.workspaceName = words.errors.workspaceName
    }
    if (!cleaned.name) found.name = words.errors.name
    setErrors(found)

    const firstWrong = (['workspaceName', 'name'] as const).find((field) => found[field])
    if (firstWrong) formRef.current?.querySelector<HTMLInputElement>(`[name="${firstWrong}"]`)?.focus()
    else onContinue(cleaned)
  }

  const fieldProps = (name: keyof typeof values) => ({
    name,
    fieldSize: 'lg' as const,
    value: values[name],
    error: errors[name],
    onChange: (event: { target: { value: string } }) => {
      setValues({ ...values, [name]: event.target.value })
      setErrors({ ...errors, [name]: undefined })
    },
  })

  return (
    <form ref={formRef} noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
      <Heading title={words.title}>{invited ? words.joinIntro : words.intro}</Heading>
      {!isPlatform && (
        <>
          <TextField
            {...fieldProps('workspaceName')}
            readOnly={invited !== undefined}
            label={words.workspaceName}
            maxLength={60}
            autoComplete="organization"
            hint={invited ? undefined : words.workspaceNameHint}
          />
          <div className="my-1 h-px bg-border" />
        </>
      )}
      <TextField {...fieldProps('name')} label={words.name} maxLength={100} autoComplete="name" />
      <TextField fieldSize="lg" label={words.email} value={invitation.email} readOnly />
      <Footer submitLabel={text.next} />
    </form>
  )
}

function getStrength(password: string) {
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z\d]/].filter((kind) => kind.test(password)).length
  return [password.length >= 8, password.length >= 12, password.length >= 16, password.length >= 12 && kinds >= 2].filter(
    Boolean,
  ).length
}

function PasswordStep({ details, onBack, onContinue }: StepProps & { onBack: () => void }) {
  const text = useText()
  const { invitation, getPasswordChecks } = useOnboarding()
  const [password, setPassword] = useState(details.password)
  const [confirmation, setConfirmation] = useState(details.password)
  const [hasAgreed, setHasAgreed] = useState(false)
  const words = text.password
  const checks = getPasswordChecks(password, [invitation.email])
  const isMatch = password !== '' && password === confirmation
  const isReady = Object.values(checks).every(Boolean) && isMatch && hasAgreed
  const strength = getStrength(password)

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        if (isReady) onContinue({ password })
      }}
    >
      <Heading title={words.title}>{words.intro}</Heading>
      <TextField
        fieldSize="lg"
        label={words.password}
        type="password"
        autoComplete="new-password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
      />
      <div
        role="meter"
        aria-label={words.strength}
        aria-valuemin={0}
        aria-valuemax={4}
        aria-valuenow={strength}
        aria-valuetext={words.strengthValue(strength)}
        className="flex gap-1.5"
      >
        {[1, 2, 3, 4].map((level) => (
          <span key={level} className={`h-1.5 flex-1 rounded-full ${level <= strength ? 'bg-active' : 'bg-border'}`} />
        ))}
      </div>
      <ul className="flex flex-col gap-2">
        <PasswordRule isMet={checks.longEnough} label={passwordRules.length} />
        <PasswordRule isMet={checks.notBreached} label={passwordRules.breached} />
        <PasswordRule isMet={checks.notPersonal} label={passwordRules.personal} />
      </ul>
      <TextField
        fieldSize="lg"
        label={words.confirm}
        type="password"
        autoComplete="new-password"
        value={confirmation}
        onChange={(event) => setConfirmation(event.target.value)}
        hint={
          isMatch && (
            <span className="flex items-center gap-2 text-13 font-medium text-success">
              <CheckIcon size={16} />
              {words.match}
            </span>
          )
        }
      />
      <div className="my-0.5 h-px bg-border" />
      <div className="flex flex-col gap-2.5">
        <span className="text-13 font-semibold text-label">{words.terms}</span>
        <div
          tabIndex={0}
          role="region"
          aria-label={words.terms}
          className="flex h-[120px] flex-col gap-4 overflow-y-auto rounded-box border border-border bg-inset px-4 py-3.5 text-13 leading-[1.6] text-body"
        >
          {words.termsText.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>
        <label className="flex cursor-pointer items-start gap-2.5 text-14 leading-[1.45]">
          <input
            type="checkbox"
            checked={hasAgreed}
            onChange={(event) => setHasAgreed(event.target.checked)}
            className="mt-px size-[18px] flex-none accent-primary"
          />
          {words.agree}
        </label>
        {!hasAgreed && <span className="text-12 text-muted">{words.agreeHint}</span>}
      </div>
      <Footer submitLabel={text.next} disabled={!isReady} onBack={onBack} />
    </form>
  )
}

function VerifyStep({ details, onBack }: { details: OnboardingDetails; onBack: () => void }) {
  const text = useText()
  const navigate = useNavigate()
  const { tenantId: routeTenantId } = useTenant()
  const { invitation, invited, isPlatform, completeOnboarding, getTenantRef } = useOnboarding()
  const { isPending, run } = usePending()
  const [code, setCode] = useState(emptyCode)
  const [error, setError] = useState<string>()
  const firstBoxRef = useRef<HTMLInputElement>(null)
  const words = text.verify

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isPending) return
    if (code.includes('')) return setError(common.codeRequired)

    const result = await run(() => completeOnboarding(details, code.join('')))
    if (result === 'success') {
      // A new Platform Admin saves the recovery codes next.
      if (isPlatform) return navigate(paths.adminAuthenticator, { replace: true })
      const isUser = invited?.role === 'User'
      const tenantRef = getTenantRef()
      const tenantId = tenantRef ? String(tenantRef) : routeTenantId
      return navigate(isUser ? paths.userBoards(tenantId) : paths.workspaceDashboard(tenantId), { replace: true })
    }

    setError(result === 'locked' ? common.locked : common.codeInvalid)
    setCode(emptyCode)
    firstBoxRef.current?.focus()
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
      <Heading title={words.title}>
        {words.introStart}
        <b>{words.plus}</b>
        {words.introEnd}
      </Heading>
      <div className="flex flex-wrap items-center gap-[22px]">
        <svg
          role="img"
          aria-label={words.qrLabel}
          viewBox={`-3 -3 ${invitation.qrSize + 6} ${invitation.qrSize + 6}`}
          shapeRendering="crispEdges"
          className="size-[168px] flex-none rounded-panel border border-border bg-qr-background p-2.5 max-tablet:size-[140px]"
        >
          <path className="fill-qr" d={invitation.qrPath} />
        </svg>
        <div className="flex flex-[1_1_200px] flex-col gap-2 text-14 text-body">
          <b className="text-text">{words.cantScan}</b>
          {words.enterKey}
          <span className="rounded-control border border-border bg-inset px-3 py-2.5 font-mono text-15 font-medium text-text">
            {invitation.setupKey}
          </span>
          <span className="text-12 wrap-anywhere text-muted">{words.account(invitation.email, details.workspaceName)}</span>
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-13 font-semibold text-label">{words.code}</span>
        <CodeInput
          label={words.code}
          value={code}
          error={error}
          firstBoxRef={firstBoxRef}
          onChange={(value) => {
            setCode(value)
            setError(undefined)
          }}
        />
      </div>
      <div className="flex gap-2.5 rounded-box bg-primary-soft px-3.5 py-3 text-13 leading-normal text-info-text">
        <span className="mt-px">
          <InfoIcon size={18} />
        </span>
        {invited?.role === 'User' ? words.userNote : words.note}
      </div>
      <Footer submitLabel={words.submit} disabled={isPending} onBack={onBack} />
    </form>
  )
}
