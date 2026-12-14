import { useId, useRef, useState, type SubmitEvent } from 'react'
import { Navigate, useParams } from 'react-router'
import { Button } from '../../components/Button'
import { ClientAvatar } from '../../components/ClientAvatar'
import { Dialog } from '../../components/Dialog'
import { CheckCircleIcon, CheckIcon, CloseIcon, PlusIcon, SendIcon, WarningIcon } from '../../components/icons'
import { TextField } from '../../components/TextField'
import { TextLink } from '../../components/TextLink'
import { WorkspaceStatusPill } from '../../components/WorkspaceStatusPill'
import { formatDate } from '../../formatDate'
import { useWorkspaces, type HistoryEntry, type Workspace, type WorkspaceEdit } from '../../hooks/useWorkspaces'
import { paths } from '../../paths'
import { adminWorkspace as text } from '../../text/adminWorkspace'
import { adminWorkspaces } from '../../text/adminWorkspaces'
import { validateWorkspace } from '../../workspaceForm'
import { tabTitle } from '../../text/common'

const card = 'min-w-0 rounded-panel border border-card-border bg-surface p-[18px] tablet:p-[22px]'

export function AdminWorkspacePage() {
  const { id } = useParams()
  const { workspaces } = useWorkspaces()
  const workspace = workspaces.find((item) => item.id === id)

  if (!workspace) return <Navigate to={paths.adminWorkspaces} replace />
  return <WorkspaceDetails key={workspace.id} workspace={workspace} />
}

function WorkspaceDetails({ workspace }: { workspace: Workspace }) {
  const { resendInvitation, revokeInvitation, reactivateWorkspace } = useWorkspaces()
  const [dialog, setDialog] = useState<'edit' | 'deactivate'>()
  const [wasResent, setWasResent] = useState(false)
  const { invitation } = workspace
  const isPending = workspace.status === 'Pending'
  const alert = isPending && invitation && invitation !== 'Sent' ? text.alerts[invitation] : undefined
  const canRevoke = isPending && (invitation === 'Sent' || invitation === 'Failed')

  function resend() {
    resendInvitation(workspace.id)
    setWasResent(true)
  }

  return (
    <main className="flex flex-col gap-5 px-4 pt-[18px] pb-7 wrap-anywhere tablet:px-6 tablet:pt-6 tablet:pb-9 desktop:px-8 desktop:pb-10">
      <title>{tabTitle(text.pageTitle(workspace.clientName))}</title>
      <nav aria-label={text.breadcrumb} className="text-13 text-muted">
        <TextLink to={paths.adminWorkspaces}>{text.workspaces}</TextLink> <span aria-hidden="true">/</span>{' '}
        {workspace.clientName}
      </nav>

      <div className="flex flex-wrap items-center gap-4">
        <ClientAvatar name={workspace.clientName} size="lg" />
        <div className="min-w-0 flex-1 basis-[200px] tablet:basis-60">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-22 font-bold tablet:text-24">{workspace.clientName}</h1>
            <WorkspaceStatusPill status={workspace.status} className="py-1" />
          </div>
          <p className="mt-1 text-14 text-muted">
            {text.created(formatDate(workspace.created), workspace.createdBy)}
          </p>
        </div>
        <div className="flex w-full gap-2 tablet:w-auto">
          <Button variant="secondary" size="bar" className="flex-1" onClick={() => setDialog('edit')}>
            {text.edit}
          </Button>
          {workspace.status === 'Inactive' ? (
            <Button size="bar" className="flex-1" onClick={() => reactivateWorkspace(workspace.id)}>
              {text.reactivate}
            </Button>
          ) : (
            <Button variant="dangerOutline" size="bar" className="flex-1" onClick={() => setDialog('deactivate')}>
              {text.deactivate}
            </Button>
          )}
        </div>
      </div>

      {alert && (
        <div className="flex flex-wrap items-center gap-3.5 rounded-panel border border-danger-border bg-danger-soft px-[18px] py-3.5">
          <span className="text-danger">
            <WarningIcon size={22} />
          </span>
          <div className="min-w-0 flex-1 basis-[200px] text-14 text-alert-text">
            <b>{alert.title}</b>
            {alert.detail(workspace.email)}
          </div>
          <Button size="bar" className="w-full tablet:w-auto" onClick={resend}>
            {text.resend}
          </Button>
        </div>
      )}
      {wasResent && isPending && invitation === 'Sent' && (
        <div
          role="status"
          className="flex items-center gap-3 rounded-panel border border-success-box-border bg-success-box px-[18px] py-3.5 text-14 text-success"
        >
          <CheckCircleIcon size={20} />
          <span>
            <b>{text.resent.title}</b>
            {text.resent.detail}
          </span>
        </div>
      )}

      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(380px,100%),1fr))] items-start gap-4">
        <Organization workspace={workspace} />
        <section className={card}>
          <h2 className="mb-3.5 text-16 font-semibold">{text.history}</h2>
          <ol>
            {workspace.history.map((entry, index) => (
              <HistoryItem key={workspace.history.length - index} entry={entry} />
            ))}
          </ol>
        </section>
      </div>

      {canRevoke && (
        <section className={`flex flex-wrap items-center gap-4 ${card}`}>
          <div className="min-w-0 flex-1 basis-[220px]">
            <h2 className="mb-1 text-16 font-semibold">{text.revoke.title}</h2>
            <p className="text-14 text-muted">{text.revoke.intro}</p>
          </div>
          <div className="flex w-full flex-col gap-2 tablet:w-auto tablet:flex-row">
            {invitation === 'Sent' && (
              <Button variant="secondary" size="bar" onClick={resend}>
                {text.resend}
              </Button>
            )}
            <Button variant="secondary" size="bar" onClick={() => revokeInvitation(workspace.id)}>
              {text.revoke.title}
            </Button>
          </div>
        </section>
      )}

      {dialog === 'edit' && <EditDialog workspace={workspace} onClose={() => setDialog(undefined)} />}
      {dialog === 'deactivate' && <DeactivateDialog workspace={workspace} onClose={() => setDialog(undefined)} />}
    </main>
  )
}

function Organization({ workspace }: { workspace: Workspace }) {
  const labels = text.organization
  const signInLinks = [
    // One sign-in for everyone: the email decides whether it is an admin or a user.
    [labels.adminSignIn, paths.adminSignIn],
    [labels.userSignIn, paths.adminSignIn],
  ] as const
  const rows = [
    [labels.clientName, workspace.clientName],
    [labels.workspaceName, workspace.workspaceName],
    [labels.domain, workspace.domain || adminWorkspaces.none],
    [labels.contact, [workspace.contactName, workspace.email].filter(Boolean).join(' · ')],
    [labels.phone, workspace.phone || adminWorkspaces.none],
    [labels.members, workspace.members ?? labels.notAccepted],
  ]

  return (
    <section className={card}>
      <h2 className="mb-3.5 text-16 font-semibold">{labels.title}</h2>
      <dl className="flex flex-col gap-3 text-14">
        {rows.map(([label, value]) => (
          <div key={label} className="grid gap-x-4 gap-y-0.5 tablet:grid-cols-[160px_minmax(0,1fr)]">
            <dt className="text-muted">{label}</dt>
            <dd className="font-medium">{value}</dd>
          </div>
        ))}
        {signInLinks.map(([label, path]) => (
          <div key={label} className="grid gap-x-4 gap-y-0.5 tablet:grid-cols-[160px_minmax(0,1fr)]">
            <dt className="text-muted">{label}</dt>
            <dd className="font-medium">
              <TextLink to={path}>{window.location.origin + path}</TextLink>
            </dd>
          </div>
        ))}
        <div className="grid gap-x-4 gap-y-0.5 tablet:grid-cols-[160px_minmax(0,1fr)]">
          <dt className="text-muted">{labels.id}</dt>
          <dd className="font-[family-name:ui-monospace,Menlo,monospace] text-13 font-medium">{workspace.reference}</dd>
        </div>
      </dl>
    </section>
  )
}

const historyStyles: Record<HistoryEntry['kind'], { color: string; Icon: typeof PlusIcon }> = {
  created: { color: 'bg-page-tint text-body', Icon: PlusIcon },
  sent: { color: 'bg-avatar text-avatar-text', Icon: SendIcon },
  stopped: { color: 'bg-pill-failed text-pill-failed-text', Icon: CloseIcon },
  done: { color: 'bg-success-soft text-success', Icon: CheckIcon },
}

function HistoryItem({ entry }: { entry: HistoryEntry }) {
  const { color, Icon } = historyStyles[entry.kind]

  return (
    <li className="group relative flex gap-3.5 pb-[18px] last:pb-0">
      <span className="absolute top-7 bottom-0 left-[13.5px] w-px bg-border group-last:hidden" />
      <span className={`grid size-7 flex-none place-items-center rounded-full ${color}`}>
        <Icon size={14} />
      </span>
      <div className="min-w-0 text-14">
        <b>{entry.title}</b>
        <div className="text-13 text-muted">{entry.detail}</div>
      </div>
    </li>
  )
}

const dialogBody = 'flex flex-col gap-4 px-[18px] py-6 tablet:px-7 tablet:py-[26px]'
const dialogButtons = 'flex flex-col-reverse justify-end gap-2.5 tablet:flex-row'

function DeactivateDialog({ workspace, onClose }: { workspace: Workspace; onClose: () => void }) {
  const { deactivateWorkspace } = useWorkspaces()
  const titleId = useId()
  const reasonId = useId()
  const errorId = useId()
  const [reason, setReason] = useState('')
  const [hasError, setHasError] = useState(false)
  const reasonRef = useRef<HTMLTextAreaElement>(null)

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!reason.trim()) {
      setHasError(true)
      reasonRef.current?.focus()
      return
    }
    deactivateWorkspace(workspace.id, reason.trim())
    onClose()
  }

  return (
    <Dialog size="sm" labelledBy={titleId} onClose={onClose}>
      <form noValidate onSubmit={handleSubmit} className={dialogBody}>
        <h2 id={titleId} className="text-19 font-bold">
          {text.deactivateDialog.title(workspace.clientName)}
        </h2>
        <ul className="list-disc pl-5 text-14 leading-[1.7] text-body">
          {text.deactivateDialog.points.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
        <div className="flex flex-col gap-1.5 text-13 font-semibold text-label">
          <label htmlFor={reasonId}>{text.deactivateDialog.reason}</label>
          <textarea
            id={reasonId}
            ref={reasonRef}
            aria-invalid={hasError || undefined}
            aria-describedby={hasError ? errorId : undefined}
            placeholder={text.deactivateDialog.placeholder}
            value={reason}
            onChange={(event) => {
              setReason(event.target.value)
              setHasError(false)
            }}
            className="min-h-[84px] w-full resize-y rounded-control border border-input-border bg-surface px-3 py-2.5 text-14 font-normal text-text pointer-coarse:text-16 aria-invalid:border-danger"
          />
          {hasError && (
            <span id={errorId} className="font-medium text-danger">
              {text.deactivateDialog.reasonRequired}
            </span>
          )}
        </div>
        <div className={dialogButtons}>
          <Button variant="secondary" size="bar" onClick={onClose}>
            {text.cancel}
          </Button>
          <Button type="submit" variant="danger" size="bar">
            {text.deactivateDialog.submit}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}

function EditDialog({ workspace, onClose }: { workspace: Workspace; onClose: () => void }) {
  const { editWorkspace, findDuplicates } = useWorkspaces()
  const titleId = useId()
  const formRef = useRef<HTMLFormElement>(null)
  const [values, setValues] = useState<WorkspaceEdit>({
    clientName: workspace.clientName,
    workspaceName: workspace.workspaceName,
    domain: workspace.domain,
    email: workspace.email,
    phone: workspace.phone,
  })
  const [errors, setErrors] = useState<Partial<Record<keyof WorkspaceEdit, string>>>({})
  const isPending = workspace.status === 'Pending'
  const labels = adminWorkspaces.form

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const clientName = values.clientName.trim()
    const cleaned: WorkspaceEdit = {
      clientName,
      workspaceName: values.workspaceName.trim() || clientName,
      domain: values.domain.trim().toLowerCase(),
      email: values.email.trim().toLowerCase(),
      phone: values.phone.trim(),
    }

    const found = validateWorkspace(cleaned)
    for (const field of findDuplicates(cleaned, workspace.id)) found[field] ??= labels.errors.duplicate[field]
    setErrors(found)
    const firstWrong = (['clientName', 'domain', 'email', 'phone'] as const).find((field) => found[field])
    if (firstWrong) {
      formRef.current?.querySelector<HTMLInputElement>(`[name="${firstWrong}"]`)?.focus()
      return
    }
    editWorkspace(workspace.id, cleaned)
    onClose()
  }

  const fieldProps = (name: keyof WorkspaceEdit) => ({
    name,
    fieldSize: 'sm' as const,
    autoComplete: 'off',
    value: values[name],
    error: errors[name],
    onChange: (event: { target: { value: string } }) => {
      const { value } = event.target
      setValues((current) => ({ ...current, [name]: value }))
      setErrors((current) => ({ ...current, [name]: undefined }))
    },
  })

  return (
    <Dialog size="sm" labelledBy={titleId} onClose={onClose}>
      <form ref={formRef} noValidate onSubmit={handleSubmit} className={dialogBody}>
        <h2 id={titleId} className="text-19 font-bold">
          {text.editDialog.title}
        </h2>
        <TextField {...fieldProps('clientName')} label={labels.clientName} aria-required="true" />
        <TextField {...fieldProps('workspaceName')} label={labels.workspaceName} hint={labels.workspaceNameHint} />
        <TextField {...fieldProps('domain')} label={labels.domain} />
        <TextField
          {...fieldProps('email')}
          label={labels.email}
          type="email"
          aria-required="true"
          readOnly={!isPending}
          hint={isPending ? text.editDialog.emailPending : text.editDialog.emailFixed}
        />
        <TextField {...fieldProps('phone')} label={labels.phone} type="tel" />
        <div className={dialogButtons}>
          <Button variant="secondary" size="bar" onClick={onClose}>
            {text.cancel}
          </Button>
          <Button type="submit" size="bar">
            {text.editDialog.submit}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
