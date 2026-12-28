import { adminForgotPassword } from './adminForgotPassword'

export const workspaceForgotPassword = (workspaceName: string): typeof adminForgotPassword => ({
  ...adminForgotPassword,
  pageTitle: 'Reset password',
  email: {
    ...adminForgotPassword.email,
    intro: 'Enter the email address registered to your account. We’ll email you a link to reset your password.',
  },
  sent: {
    ...adminForgotPassword.sent,
    previewBody:
      `Hi, we received a request to reset the password for your ${workspaceName} account. If this wasn’t you, ignore this email.`,
  },
})

export const workspaceResetLostPhone = 'Lost your phone? Ask your workspace admin to reset your authenticator.'

export const passwordRules = {
  length: 'At least 12 characters',
  breached: 'Not found in known data breaches',
  personal: 'Doesn’t contain your email',
}

export const onboarding = {
  pageTitle: 'Set up your workspace',
  invited: 'You’re invited',
  headingStart: 'Set up the ',
  joinStart: 'Join the ',
  platformTeam: 'the platform team',
  headingEnd: ' workspace',
  invitedBy: (name: string, role: string, hours: number) =>
    `Invited by ${name} as ${role}. This link expires in ${hours} hours.`,
  steps: [
    { label: 'Workspace & details', detail: 'Workspace name, your name' },
    { label: 'Password & terms', detail: 'Create a password, accept the terms' },
    { label: 'Two-step verification', detail: 'Scan the QR code in Microsoft Authenticator' },
  ],
  stepOf: (step: number) => `Step ${step} of 3`,
  back: 'Back',
  next: 'Continue',
  details: {
    title: 'Your workspace and details',
    intro: 'Confirm your workspace name and your name. You’ll sign in with your email.',
    joinIntro: 'Enter your name. You’ll sign in with your email.',
    workspaceName: 'Workspace name',
    workspaceNameHint: 'Set by the platform team. You can change it now. Everyone in your workspace will see it.',
    name: 'Full name',
    email: 'Email',
    errors: {
      workspaceName: 'Enter a workspace name of 2 to 60 characters.',
      name: 'Enter your full name.',
    },
  },
  password: {
    title: 'Create a password',
    intro: 'Use a long passphrase you don’t use anywhere else.',
    password: 'Password',
    confirm: 'Confirm password',
    match: 'Passwords match',
    strength: 'Password strength',
    strengthValue: (score: number) => `${score} of 4`,
    terms: 'Terms of use',
    termsText: [
      '[TERMS OF USE AND PRIVACY NOTICE TEXT — to be supplied by the business owner.]',
      'By continuing you agree to use the workspace for your organization’s work, keep your sign-in details private, and follow your organization’s policies on data you add to boards and cards.',
    ],
    agree: 'I agree to the Terms of use and Privacy notice',
    agreeHint: 'Tick the box to continue.',
  },
  verify: {
    title: 'Set up two-step verification',
    introStart: 'Every sign-in needs a code from your phone. Open Microsoft Authenticator, tap ',
    plus: '+',
    introEnd: ', then scan this QR code.',
    qrLabel: 'QR code for authenticator setup',
    cantScan: 'Can’t scan?',
    enterKey: 'Enter this setup key in the app:',
    account: (email: string, workspace: string) => `Account: ${email} · ${workspace}`,
    code: 'Enter the 6-digit code from the app',
    note: 'If you lose your phone, ask another Workspace Admin or the platform team to reset your authenticator.',
    userNote: 'If you lose your phone, ask your Workspace Admin to reset your authenticator.',
    submit: 'Verify & open workspace',
  },
  expired: {
    title: 'This invitation no longer works',
    intro: 'The link has expired or was cancelled. Ask your administrator to send you a new invitation.',
  },
}

/** The words that differ when a Platform Admin accepts an invitation (there is no workspace). */
export const platformOnboarding: typeof onboarding = {
  ...onboarding,
  pageTitle: 'Set up your account',
  headingStart: 'Join as ',
  headingEnd: '',
  invitedBy: (name: string, _role: string, hours: number) => `Invited by ${name}. This link expires in ${hours} hours.`,
  steps: [{ label: 'Your details', detail: 'Your name' }, ...onboarding.steps.slice(1)],
  details: { ...onboarding.details, title: 'Your details', intro: 'Enter your name. You’ll sign in with your email.' },
  verify: {
    ...onboarding.verify,
    note: 'If you lose your phone, use a recovery code or ask another Platform Admin to reset your authenticator.',
    submit: 'Verify & continue',
  },
}
