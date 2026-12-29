import { AuthLayout } from '../../components/AuthLayout'
import { PasswordResetSteps } from '../../components/PasswordResetSteps'
import { paths } from '../../paths'
import { adminForgotPassword as text } from '../../text/adminForgotPassword'

export function AdminForgotPasswordPage({ link }: { link?: { token: string; email: string | null } }) {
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
        <PasswordResetSteps text={text} signInPath={paths.adminSignIn} link={link} />
      </div>
    </AuthLayout>
  )
}
