import { useEffect, useId, useRef, useState, type SubmitEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { Button } from '../../components/Button'
import { ButtonLink } from '../../components/ButtonLink'
import { Dialog } from '../../components/Dialog'
import { ErrorMessage } from '../../components/ErrorMessage'
import { CheckIcon, CloseIcon, InfoIcon } from '../../components/icons'
import { TextField } from '../../components/TextField'
import { focusOnMount } from '../../focusOnMount'
import { usePending } from '../../hooks/usePending'
import { DuplicateError, useWorkspaces, type NewWorkspace, type Workspace } from '../../hooks/useWorkspaces'
import { paths } from '../../paths'
import { adminWorkspaces } from '../../text/adminWorkspaces'
import { isClientNameValid, validateWorkspace } from '../../workspaceForm'
import { tabTitle } from '../../text/common'

const text = adminWorkspaces.form
const doneText = adminWorkspaces.done

/** Popup shown over the workspace list. */
export function AdminCreateWorkspacePage() {
  const navigate = useNavigate()
  const titleId = useId()
  const [created, setCreated] = useState<Workspace>()

  return (
    <Dialog labelledBy={titleId} onClose={() => navigate(paths.adminWorkspaces)}>
      <title>{tabTitle(text.pageTitle)}</title>
      {created ? (
        <WorkspaceCreated titleId={titleId} workspace={created} />
      ) : (
        <CreateForm titleId={titleId} onCreated={setCreated} />
      )}
    </Dialog>
  )
}

type Field = keyof NewWorkspace
type Errors = Partial<Record<Field, string>>

const emptyForm: NewWorkspace = { clientName: '', workspaceName: '', domain: '', contactName: '', email: '', phone: '' }

function CreateForm({ titleId, onCreated }: { titleId: string; onCreated: (workspace: Workspace) => void }) {
  const { createWorkspace, findDuplicates } = useWorkspaces()
  const { isPending, run } = usePending()
  const [values, setValues] = useState(emptyForm)
  const [errors, setErrors] = useState<Errors>({})
  const [formError, setFormError] = useState<string>()
  const formRef = useRef<HTMLFormElement>(null)
  const isNameFree = isClientNameValid(values.clientName) && !findDuplicates(values).includes('clientName')

  const focusField = (name: Field) => formRef.current?.querySelector<HTMLInputElement>(`[name="${name}"]`)?.focus()

  useEffect(() => focusField('clientName'), [])

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isPending) return

    const clientName = values.clientName.trim()
    const cleaned: NewWorkspace = {
      clientName,
      workspaceName: values.workspaceName.trim() || clientName,
      domain: values.domain.trim().toLowerCase(),
      contactName: values.contactName.trim(),
      email: values.email.trim().toLowerCase(),
      phone: values.phone.trim(),
    }

    const found = validateWorkspace(cleaned)
    for (const field of findDuplicates(cleaned)) found[field] ??= text.errors.duplicate[field]
    setErrors(found)
    const firstWrong = (['clientName', 'domain', 'email', 'phone'] as const).find((field) => found[field])
    if (firstWrong) return focusField(firstWrong)

    setFormError(undefined)
    try {
      onCreated(await run(() => createWorkspace(cleaned)))
    } catch (error) {
      // Someone else took the name, domain or email a moment ago.
      if (error instanceof DuplicateError && error.fields.length) {
        const taken: Errors = Object.fromEntries(error.fields.map((field) => [field, text.errors.duplicate[field]]))
        setErrors(taken)
        return focusField(error.fields[0] ?? 'clientName')
      }
      setFormError(text.errors.server)
    }
  }

  const fieldProps = (name: Field) => ({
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

  const sectionTitle = 'text-12 font-bold tracking-[.06em] text-body uppercase'
  const pair = 'grid items-start gap-4 tablet:grid-cols-2'

  return (
    <form ref={formRef} noValidate onSubmit={handleSubmit} className="flex flex-col">
      <div className="flex items-start justify-between gap-4 px-[18px] pt-6 pb-2 tablet:px-7">
        <div>
          <h2 id={titleId} className="text-20 font-bold">
            {text.title}
          </h2>
          <p className="mt-1.5 text-14 text-muted">{text.intro}</p>
        </div>
        <Link
          to={paths.adminWorkspaces}
          aria-label={text.close}
          className="grid size-9 flex-none place-items-center rounded-control text-body hover:bg-page-tint hover:text-text"
        >
          <CloseIcon size={20} />
        </Link>
      </div>
      <div className="flex flex-col gap-[18px] px-[18px] pt-4 pb-2 tablet:px-7">
        <div className={sectionTitle}>{text.organization}</div>
        <div className={pair}>
          <TextField
            {...fieldProps('clientName')}
            label={text.clientName}
            aria-required="true"
            hint={
              isNameFree && (
                <span className="flex items-center gap-1.5 font-medium text-success">
                  <CheckIcon size={14} />
                  {text.clientNameFree}
                </span>
              )
            }
          />
          <TextField
            {...fieldProps('workspaceName')}
            label={text.workspaceName}
            placeholder={values.clientName}
            hint={text.workspaceNameHint}
          />
        </div>
        <TextField {...fieldProps('domain')} label={<Optional>{text.domain}</Optional>} hint={text.domainHint} />
        <div className={`mt-1.5 ${sectionTitle}`}>{text.contact}</div>
        <div className={pair}>
          <TextField {...fieldProps('contactName')} label={<Optional>{text.contactName}</Optional>} />
          <TextField {...fieldProps('email')} label={text.email} type="email" aria-required="true" />
          <TextField {...fieldProps('phone')} label={<Optional>{text.phone}</Optional>} type="tel" />
        </div>
        {formError && <ErrorMessage>{formError}</ErrorMessage>}
        <div className="flex gap-3 rounded-box bg-primary-soft px-4 py-3.5 text-13 leading-normal text-info-text">
          <span className="mt-px">
            <InfoIcon size={18} />
          </span>
          <span>
            {text.info.start}
            <b>{text.info.hours}</b>
            {text.info.middle}
            <b>{text.info.pending}</b>
            {text.info.end}
          </span>
        </div>
      </div>
      <div className="mt-3 flex flex-col-reverse justify-end gap-2.5 border-t border-divider px-[18px] pt-[18px] pb-6 tablet:flex-row tablet:px-7">
        <ButtonLink to={paths.adminWorkspaces} variant="secondary" size="lg">
          {text.cancel}
        </ButtonLink>
        <Button type="submit" size="dialog" disabled={isPending}>
          {text.submit}
        </Button>
      </div>
    </form>
  )
}

function Optional({ children }: { children: string }) {
  return (
    <>
      {children} <span className="text-12 font-normal text-muted">{text.optional}</span>
    </>
  )
}

function WorkspaceCreated({ titleId, workspace }: { titleId: string; workspace: Workspace }) {
  return (
    <div className="flex flex-col items-center gap-4 px-[18px] py-9 text-center wrap-anywhere tablet:px-8">
      <span className="grid size-14 place-items-center rounded-full bg-success-soft text-success">
        <CheckIcon size={28} />
      </span>
      <h2 id={titleId} ref={focusOnMount} tabIndex={-1} className="text-20 font-bold outline-none">
        {doneText.title}
      </h2>
      <p className="max-w-[440px] text-15 leading-[1.55] text-body">
        <b>{workspace.clientName}</b>
        {doneText.isNow}
        <b>{doneText.pending}</b>
        {workspace.invitation === 'Failed' ? doneText.notSent(workspace.email) : doneText.sent(workspace.email)}
      </p>
      <div className="mt-2 flex w-full flex-col-reverse justify-center gap-2.5 tablet:flex-row">
        <ButtonLink to={paths.adminWorkspaces} variant="secondary" size="lg">
          {doneText.back}
        </ButtonLink>
        <ButtonLink to={paths.adminWorkspace(workspace.id)} size="lg">
          {doneText.view}
        </ButtonLink>
      </div>
    </div>
  )
}
