import { AuthLayout } from '../../components/AuthLayout'
import { PasswordResetSteps } from '../../components/PasswordResetSteps'
import { usePasswordReset } from '../../hooks/usePasswordReset'
import { paths } from '../../paths'
import { adminForgotPassword as text } from '../../text/adminForgotPassword'

export function AdminForgotPasswordPage() {
  const { requestResetLink, getPasswordChecks, resetPassword } = usePasswordReset()

  return (
    <AuthLayout
      pageTitle={text.pageTitle}
      panelClassName="px-5 desktop:flex-[1_1_480px]"
      mainClassName="px-5 py-10 desktop:basis-[460px]"
      panel={
        <>
          <div className="flex max-w-[440px] flex-col gap-4">
            <span className="text-12 font-semibold tracking-[.12em] text-brand-panel-eyebrow uppercase">
              {text.eyebrow}
            </span>
            <h1 className="text-34 leading-[1.2] font-bold">{text.heading}</h1>
            <p className="text-15 leading-[1.6] text-brand-panel-text">{text.intro}</p>
          </div>
          <span className="text-13 text-brand-panel-note">{text.note}</span>
        </>
      }
    >
      <div className="flex w-full max-w-[420px] flex-col gap-[22px]">
        <PasswordResetSteps
          text={text}
          signInPath={paths.adminSignIn}
          requestResetLink={requestResetLink}
          resetPassword={resetPassword}
          getRules={(email, password) => {
            const checks = getPasswordChecks(email, password)
            return [
              { label: text.password.ruleLength, isMet: checks.longEnough },
              { label: text.password.ruleBreached, isMet: checks.notBreached },
              { label: text.password.ruleDifferent, isMet: checks.differentFromLast },
            ]
          }}
        />
      </div>
    </AuthLayout>
  )
}
