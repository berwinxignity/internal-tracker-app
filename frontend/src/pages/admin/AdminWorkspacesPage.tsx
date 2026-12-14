import { useState } from 'react'
import { Link, Outlet, useSearchParams } from 'react-router'
import { Button } from '../../components/Button'
import { ClientAvatar } from '../../components/ClientAvatar'
import { KebabIcon, SearchIcon } from '../../components/icons'
import { PageHeading } from '../../components/PageHeading'
import { Select } from '../../components/Select'
import { WorkspaceStatusPill } from '../../components/WorkspaceStatusPill'
import { formatDate } from '../../formatDate'
import { useWorkspaces, type Workspace, type WorkspaceStatus } from '../../hooks/useWorkspaces'
import { paths } from '../../paths'
import { adminWorkspaces as text } from '../../text/adminWorkspaces'
import { tabTitle } from '../../text/common'

const ROWS_PER_PAGE = 25
const statuses: WorkspaceStatus[] = ['Pending', 'Active', 'Inactive']

const sorters = {
  newest: (a: Workspace, b: Workspace) => b.created.localeCompare(a.created),
  name: (a: Workspace, b: Workspace) => a.clientName.localeCompare(b.clientName),
  status: (a: Workspace, b: Workspace) => statuses.indexOf(a.status) - statuses.indexOf(b.status),
}
type Sort = keyof typeof sorters

const sortOptions: { value: Sort; label: string }[] = [
  { value: 'newest', label: text.sortOptions.newest },
  { value: 'name', label: text.sortOptions.name },
  { value: 'status', label: text.sortOptions.status },
]

const noteColors = { Sent: 'text-muted', Failed: 'text-danger', Expired: 'text-expired', Revoked: 'text-expired' }

export function AdminWorkspacesPage() {
  const { workspaces } = useWorkspaces()
  // The status is in the address, so other pages can link to a filtered list.
  const [searchParams, setSearchParams] = useSearchParams()
  const status = statuses.find((item) => item === searchParams.get('status'))
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState<Sort>('newest')
  const [page, setPage] = useState(0)

  const query = search.trim().toLowerCase()
  const found = workspaces
    .filter(
      (item) =>
        (!status || item.status === status) &&
        [item.clientName, item.email, item.domain].some((value) => value.toLowerCase().includes(query)),
    )
    .sort(sorters[sort])
  const lastPage = Math.max(0, Math.ceil(found.length / ROWS_PER_PAGE) - 1)
  const currentPage = Math.min(page, lastPage)
  const rows = found.slice(currentPage * ROWS_PER_PAGE, (currentPage + 1) * ROWS_PER_PAGE)

  return (
    <main className="flex flex-col gap-5 px-4 pt-[18px] pb-7 tablet:px-6 tablet:pt-6 tablet:pb-9 desktop:px-8 desktop:pt-7 desktop:pb-10">
      <title>{tabTitle(text.pageTitle)}</title>
      <PageHeading
        title={text.title}
        intro={text.intro}
        addLabel={text.create}
        addTo={paths.adminCreateWorkspace}
      />

      <div className="flex flex-wrap items-center gap-3">
        <div role="group" aria-label={text.statusFilter} className="flex w-full flex-wrap gap-1 rounded-box bg-tabs p-1 tablet:w-auto">
          {[undefined, ...statuses].map((item) => (
            <button
              key={item ?? text.all}
              type="button"
              aria-pressed={item === status}
              onClick={() => {
                setSearchParams(item ? { status: item } : {}, { replace: true, preventScrollReset: true })
                setPage(0)
              }}
              className={`inline-flex h-9 flex-auto items-center justify-center gap-1.5 rounded-control border px-1.5 text-14 font-semibold tablet:gap-2 tablet:px-3.5 ${
                item === status
                  ? 'border-input-border bg-surface text-text shadow-[0_1px_2px_var(--color-tab-shadow)]'
                  : 'border-transparent text-body'
              }`}
            >
              {item ?? text.all}
              <span className="text-12 font-medium text-muted">
                {item ? workspaces.filter((workspace) => workspace.status === item).length : workspaces.length}
              </span>
            </button>
          ))}
        </div>
        <div className="hidden flex-1 tablet:block" />
        <label className="flex h-10 flex-[1_1_100%] items-center gap-2 rounded-control border border-border bg-surface px-3 text-muted focus-within:outline-2 focus-within:outline-focus tablet:max-w-[300px] tablet:flex-[1_1_240px]">
          <SearchIcon size={16} />
          <input
            type="search"
            aria-label={text.search}
            placeholder={text.searchPlaceholder}
            value={search}
            onChange={(event) => {
              setSearch(event.target.value)
              setPage(0)
            }}
            className="min-w-0 flex-1 bg-transparent text-14 text-text outline-none placeholder:text-muted pointer-coarse:text-16"
          />
        </label>
        <div className="flex w-full items-center gap-2 text-13 text-body tablet:w-auto">
          {text.sort}
          <Select
            label={text.sort}
            value={sort}
            options={sortOptions}
            onChange={(value) => {
              setSort(value)
              setPage(0)
            }}
            className="flex-1 tablet:w-44 tablet:flex-none"
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-panel border border-card-border bg-surface">
        {rows.length === 0 && <p className="border-b border-divider p-4 text-14 text-muted">{text.noResults}</p>}
        <WorkspaceCards rows={rows} />
        <WorkspaceTable rows={rows} />
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-13 text-muted">
          <span aria-live="polite">{text.showing(rows.length, found.length)}</span>
          <div className="flex gap-1.5">
            <Button variant="secondary" size="xs" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>
              {text.previous}
            </Button>
            <Button
              variant="secondary"
              size="xs"
              disabled={currentPage === lastPage}
              onClick={() => setPage(currentPage + 1)}
            >
              {text.next}
            </Button>
          </div>
        </div>
      </div>

      {/* The Create workspace dialog. */}
      <Outlet />
    </main>
  )
}

function Status({ workspace }: { workspace: Workspace }) {
  return (
    <>
      <WorkspaceStatusPill status={workspace.status} />
      {workspace.statusNote && (
        <span className={`text-12 font-medium ${workspace.invitation ? noteColors[workspace.invitation] : ''}`}>
          {workspace.statusNote}
        </span>
      )}
    </>
  )
}

/** The list on phones and tablets, where the table does not fit. */
function WorkspaceCards({ rows }: { rows: Workspace[] }) {
  const [, workspaceLabel, domainLabel, membersLabel, createdLabel] = text.columns

  return (
    <ul className="grid tablet:grid-cols-2 desktop:hidden">
      {rows.map((item) => (
        <li key={item.id} className="min-w-0 border-b border-divider tablet:odd:border-r">
          <Link to={paths.adminWorkspace(item.id)} className="flex h-full flex-col gap-3 p-4">
            <span className="flex items-center gap-3">
              <ClientAvatar name={item.clientName} />
              <span className="min-w-0 flex-1 wrap-anywhere">
                <b className="block text-14 font-semibold">{item.clientName}</b>
                <span className="text-13 text-muted">{item.email}</span>
              </span>
              <span className="flex-none text-body">
                <KebabIcon size={18} />
              </span>
            </span>
            <span className="flex flex-wrap items-center gap-2">
              <Status workspace={item} />
            </span>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-13 wrap-anywhere">
              {[
                [workspaceLabel, item.workspaceName],
                [domainLabel, item.domain || text.none],
                [membersLabel, item.members ?? text.none],
                [createdLabel, formatDate(item.created)],
              ].map(([label, value]) => (
                <div key={label} className="min-w-0">
                  <dt className="text-12 text-muted">{label}</dt>
                  <dd className="text-text">{value}</dd>
                </div>
              ))}
            </dl>
          </Link>
        </li>
      ))}
    </ul>
  )
}

function WorkspaceTable({ rows }: { rows: Workspace[] }) {
  const cell = 'border-b border-divider px-3 py-2.5 whitespace-nowrap group-hover:bg-row-hover tablet:px-4 tablet:py-3.5'
  const heading =
    'border-b border-card-border bg-inset px-3 py-2.5 text-left text-12 font-semibold tracking-[.04em] whitespace-nowrap text-body uppercase tablet:px-4 tablet:py-3'

  return (
    // "relative" keeps the hidden Actions heading inside this box; without it, it makes the page wider.
    <div className="relative hidden overflow-x-auto desktop:block" tabIndex={0} role="region" aria-label={text.title}>
      <table className="w-full border-collapse text-14">
        <thead>
          <tr>
            {text.columns.map((column) => (
              <th key={column} className={heading}>
                {column}
              </th>
            ))}
            <th className={heading}>
              <span className="sr-only">{text.actions}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((item) => (
            <tr key={item.id} className="group">
              <td className={cell}>
                <Link to={paths.adminWorkspace(item.id)} className="flex items-center gap-3">
                  <ClientAvatar name={item.clientName} />
                  <span>
                    <b className="block font-semibold">{item.clientName}</b>
                    <span className="text-13 text-muted">{item.email}</span>
                  </span>
                </Link>
              </td>
              <td className={cell}>{item.workspaceName}</td>
              <td className={`${cell} text-body`}>{item.domain || text.none}</td>
              <td className={cell}>{item.members ?? text.none}</td>
              <td className={`${cell} text-body`}>{formatDate(item.created)}</td>
              <td className={cell}>
                <span className="flex flex-col gap-[3px]">
                  <Status workspace={item} />
                </span>
              </td>
              <td className={cell}>
                <Link
                  to={paths.adminWorkspace(item.id)}
                  aria-label={text.actionsFor(item.clientName)}
                  className="grid size-8 place-items-center rounded-[6px] border border-transparent text-body hover:border-border hover:bg-surface"
                >
                  <KebabIcon size={18} />
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
