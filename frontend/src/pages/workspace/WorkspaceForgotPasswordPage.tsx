import { PasswordResetSteps } from '../../components/PasswordResetSteps'
import { WorkspaceAuthCard } from '../../components/WorkspaceAuthCard'
import { useTenant } from '../../hooks/useTenant'
import { useWorkspacePasswordReset } from '../../hooks/useWorkspaceAuth'
import { paths } from '../../paths'
import { passwordRules, workspaceForgotPassword, workspaceResetLostPhone } from '../../text/workspaceAuth'

/** Forgot password of Workspace Admins or of Users. */
export function WorkspaceForgotPasswordPage({ isUser = false }: { isUser?: boolean }) {
  const { requestEmail, resetPassword, getChecks } = useWorkspacePasswordReset()
  const { tenantId, workspace } = useTenant()
  const text = workspaceForgotPassword(workspace?.workspaceName ?? '')

  return (
    <WorkspaceAuthCard pageTitle={text.pageTitle} widthClass="max-w-[460px]">
      <PasswordResetSteps
        text={text}
        signInPath={isUser ? paths.userSignIn(tenantId) : paths.workspaceSignIn(tenantId)}
        requestResetLink={requestEmail}
        resetPassword={resetPassword}
        codeNote={workspaceResetLostPhone}
        getRules={(email, password) => {
          const checks = getChecks(email, password)
          return [
            { label: passwordRules.length, isMet: checks.longEnough },
            { label: passwordRules.breached, isMet: checks.notBreached },
            { label: passwordRules.personal, isMet: checks.notPersonal },
          ]
        }}
      />
    </WorkspaceAuthCard>
  )
}
