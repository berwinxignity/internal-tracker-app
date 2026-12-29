import { PasswordResetSteps } from '../../components/PasswordResetSteps'
import { WorkspaceAuthCard } from '../../components/WorkspaceAuthCard'
import { paths } from '../../paths'
import { workspaceForgotPassword as text, workspaceResetLostPhone } from '../../text/workspaceAuth'

/** Forgot password of client people. */
export function WorkspaceForgotPasswordPage({ link }: { link?: { token: string; email: string | null } }) {
  return (
    <WorkspaceAuthCard pageTitle={text.pageTitle} widthClass="max-w-[460px]">
      <PasswordResetSteps text={text} signInPath={paths.adminSignIn} link={link} codeNote={workspaceResetLostPhone} />
    </WorkspaceAuthCard>
  )
}
