import { useConfirmStatus } from '../../hooks/useConfirmStatus'
import { useId, useState, type ReactNode, type SubmitEvent } from 'react'
import { BrandTile } from '../../components/BrandTile'
import { Button } from '../../components/Button'
import { Select } from '../../components/Select'
import { SuccessMessage } from '../../components/SuccessMessage'
import { TimeZoneSelect } from '../../components/TimeZoneSelect'
import { UploadButton } from '../../components/UploadButton'
import { usePlatformSettings, type PlatformSettings } from '../../hooks/usePlatformSettings'
import { useTheme, type Theme } from '../../hooks/useTheme'
import { adminSettings } from '../../text/adminSettings'
import { tabTitle } from '../../text/common'

const text = adminSettings.platform
const card = 'rounded-panel border border-card-border bg-surface p-[18px] tablet:p-6'

export function AdminSettingsPage() {
  const { isLoaded } = usePlatformSettings()
  return (
    <main className="flex w-full max-w-[980px] flex-col gap-5 px-4 pt-[18px] pb-7 tablet:px-6 tablet:pt-6 tablet:pb-9 desktop:px-8 desktop:pt-7 desktop:pb-10">
      <title>{tabTitle(adminSettings.pageTitle)}</title>
      <div>
        <h1 className="text-22 font-bold tracking-[-.01em] tablet:text-26">{adminSettings.title}</h1>
        <p className="mt-1 text-14 text-muted">{adminSettings.intro}</p>
      </div>
      <Appearance />
      <Platform key={String(isLoaded)} />
    </main>
  )
}

const themes: { value: Theme; label: string; note?: string; page: string; line: string; box: string }[] = [
  {
    value: 'light',
    label: adminSettings.appearance.light,
    page: 'bg-preview-light',
    line: 'bg-preview-light-line',
    box: 'bg-preview-light-box',
  },
  {
    value: 'dark',
    label: adminSettings.appearance.dark,
    page: 'bg-preview-dark',
    line: 'bg-preview-dark-line',
    box: 'bg-preview-dark-box',
  },
  {
    value: 'system',
    label: adminSettings.appearance.system,
    note: adminSettings.appearance.systemNote,
    page: 'bg-linear-to-r from-preview-light from-50% to-preview-dark to-50%',
    line: 'bg-preview-system-line',
    box: 'bg-linear-to-r from-preview-light-box from-50% to-preview-dark-box to-50%',
  },
]

function Appearance() {
  const { theme, setTheme } = useTheme()
  const words = adminSettings.appearance

  return (
    <section className={card}>
      <h2 className="text-17 font-semibold">{words.title}</h2>
      <p className="mt-1 mb-[18px] text-14 text-muted">{words.intro}</p>
      <fieldset className="grid grid-cols-3 gap-2 tablet:gap-3.5">
        <legend className="sr-only">{words.label}</legend>
        {themes.map((item) => (
          <label
            key={item.value}
            className="relative min-w-0 cursor-pointer rounded-panel border border-input-border bg-surface p-1.5 has-checked:border-primary has-checked:ring-2 has-checked:ring-primary has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-focus tablet:p-2.5"
          >
            <input
              type="radio"
              name="theme"
              className="sr-only"
              checked={theme === item.value}
              onChange={() => setTheme(item.value)}
            />
            <span className="flex h-16 overflow-hidden rounded-control border border-border tablet:h-24">
              <span className="w-[30%] bg-nav" />
              <span className={`flex flex-1 flex-col gap-1.5 p-1.5 tablet:p-2.5 ${item.page}`}>
                <span className={`h-2 w-3/5 rounded-[4px] ${item.line}`} />
                <span className={`h-4 rounded-[6px] tablet:h-[26px] ${item.box}`} />
                <span className="h-2 w-2/5 rounded-[4px] bg-primary" />
              </span>
            </span>
            <span className="flex flex-wrap items-center justify-between px-1 pt-2.5 pb-0.5 text-14 font-semibold">
              {item.label}
              {item.note && <span className="text-12 font-medium text-muted max-tablet:hidden">{item.note}</span>}
            </span>
          </label>
        ))}
      </fieldset>
    </section>
  )
}

const retentionOptions = (['2', '3', '5', '7'] as const).map((value) => ({ value, label: text.years(value) }))

function Platform() {
  const { settings, saveSettings } = usePlatformSettings()
  const [draft, setDraft] = useState<PlatformSettings>(settings)
  const [logoError, setLogoError] = useState<string>()
  const [hasNameError, setHasNameError] = useState(false)
  const [isSaved, setIsSaved] = useState(false)
  const nameId = useId()
  const nameErrorId = useId()

  function change(changes: Partial<PlatformSettings>) {
    setDraft({ ...draft, ...changes })
    setIsSaved(false)
  }

  const confirm = useConfirmStatus()

  function discard() {
    setDraft(settings)
    setLogoError(undefined)
    setHasNameError(false)
    setIsSaved(false)
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const name = draft.name.trim()
    setHasNameError(!name)
    if (!name) return document.getElementById(nameId)?.focus()
    const cleaned = { ...draft, name }
    // A failed save shows its own message.
    confirm.run(() => saveSettings(cleaned)).then(
      () => setIsSaved(true),
      () => undefined,
    )
    setDraft(cleaned)
  }

  return (
    <form noValidate onSubmit={handleSubmit} className={`${card} pb-2! tablet:pb-2!`}>
      <h2 className="text-17 font-semibold">{text.title}</h2>
      <p className="mt-1 mb-3.5 text-14 text-muted">{text.intro}</p>
      <Row label={<label htmlFor={nameId}>{text.name}</label>}>
        <div className="w-full max-w-[420px]">
          <input
            id={nameId}
            value={draft.name}
            maxLength={60}
            aria-invalid={hasNameError || undefined}
            aria-describedby={hasNameError ? nameErrorId : undefined}
            onChange={(event) => {
              change({ name: event.target.value })
              setHasNameError(false)
            }}
            className="h-[42px] w-full rounded-control border border-input-border bg-surface px-3 text-14 text-text pointer-coarse:text-16 aria-invalid:border-danger"
          />
          {hasNameError && (
            <p id={nameErrorId} className="mt-1.5 text-13 font-medium text-danger">
              {text.nameRequired}
            </p>
          )}
        </div>
      </Row>
      <Row label={text.logo} hint={text.logoHint}>
        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2">
          <BrandTile logo={draft.logo} iconSize={26} className="size-12 rounded-panel" />
          <UploadButton
            label={text.upload}
            types={['image/png', 'image/svg+xml']}
            errorText={text.logoError}
            onError={setLogoError}
            onPick={(logo) => {
              change({ logo })
              setLogoError(undefined)
            }}
          />
          <button
            type="button"
            onClick={() => change({ logo: null })}
            className="h-10 px-2 text-14 font-semibold text-danger"
          >
            {text.remove}
          </button>
          {logoError && (
            <p role="alert" className="w-full text-13 font-medium text-danger">
              {logoError}
            </p>
          )}
        </div>
      </Row>
      <Row label={text.timeZone} hint={text.timeZoneHint}>
        <TimeZoneSelect
          label={text.timeZone}
          value={draft.timeZone}
          onChange={(timeZone) => change({ timeZone })}
          className="max-w-[460px]"
        />
      </Row>
      <Row label={text.language} hint={text.languageHint}>
        <div className="flex h-[42px] w-full max-w-[420px] items-center rounded-control border border-input-border bg-inset px-3 text-14 text-muted">
          {text.english}
        </div>
      </Row>
      <Row label={text.retention} hint={text.retentionHint}>
        <Select
          label={text.retention}
          value={draft.auditRetention}
          options={retentionOptions}
          onChange={(auditRetention) => change({ auditRetention })}
          className="w-full max-w-[420px]"
        />
      </Row>
      <Row label={text.signOut} hint={text.signOutHint}>
        <div className="flex flex-wrap items-center gap-2.5 text-14">
          <span className="rounded-control bg-page-tint px-3 py-1.5 font-semibold">{text.signOutValue}</span>
          <span className="text-muted">{text.signOutNote}</span>
        </div>
      </Row>
      {isSaved && <SuccessMessage>{text.saved}</SuccessMessage>}
      <div className="flex justify-end gap-2.5 border-t border-divider pt-4 pb-3">
        <Button variant="secondary" size="bar" onClick={discard}>
          {text.discard}
        </Button>
        <Button type="submit" size="bar" status={confirm.status}>
          {text.save}
        </Button>
      </div>
    </form>
  )
}

function Row({ label, hint, children }: { label: ReactNode; hint?: string; children: ReactNode }) {
  return (
    <div className="grid items-center gap-x-5 gap-y-2.5 border-t border-divider py-[18px] tablet:grid-cols-[220px_minmax(0,1fr)]">
      <div className="text-14 font-semibold">
        {label}
        {hint && <span className="mt-0.5 block text-12 font-normal text-muted">{hint}</span>}
      </div>
      {children}
    </div>
  )
}
