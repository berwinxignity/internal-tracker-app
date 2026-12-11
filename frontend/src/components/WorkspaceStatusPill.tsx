import type { WorkspaceStatus } from '../hooks/useWorkspaces'

const colors: Record<WorkspaceStatus, string> = {
  Active: 'bg-success-soft text-success',
  Pending: 'bg-pill-pending text-pill-pending-text',
  Inactive: 'bg-pill-inactive text-pill-inactive-text',
}

export function WorkspaceStatusPill({ status, className = 'py-[3px]' }: { status: WorkspaceStatus; className?: string }) {
  return <span className={`rounded-full px-2.5 text-12 font-semibold ${colors[status]} ${className}`}>{status}</span>
}
