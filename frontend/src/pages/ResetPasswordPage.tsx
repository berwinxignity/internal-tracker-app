import { useParams } from 'react-router'
import { useResetLink } from '../hooks/useAccountSecurity'
import { AdminForgotPasswordPage } from './admin/AdminForgotPasswordPage'
import { WorkspaceForgotPasswordPage } from './workspace/WorkspaceForgotPasswordPage'

/** The page behind the emailed reset link. "a." links are a Platform Admin's. */
export function ResetPasswordPage() {
  const { token = '' } = useParams()
  const email = useResetLink(token)
  if (email === undefined) return null
  const Page = token.startsWith('a.') ? AdminForgotPasswordPage : WorkspaceForgotPasswordPage
  return <Page key={token} link={{ token, email }} />
}
