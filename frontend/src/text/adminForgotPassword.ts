export const adminForgotPassword = {
  pageTitle: 'Reset password',
  eyebrow: 'Internal Tracker',
  heading: 'Reset your password securely',
  intro:
    'We email a one-time link to your registered address. After you choose a new password, you confirm with Microsoft Authenticator.',
  note: 'Reset links work once and expire after 30 minutes.',
  email: {
    title: 'Forgot your password?',
    intro: 'Enter the email address you use to sign in. We’ll send you a link to reset your password.',
    label: 'Email address',
    submit: 'Send reset link',
  },
  sent: {
    title: 'Check your email',
    introStart: 'If an account exists for',
    introEnd: ', we’ve sent a reset link. It expires in 30 minutes.',
    resend: 'Resend link',
    resent: 'Link sent again — check your inbox',
  },
  password: {
    title: 'Set a new password',
    forEmail: (email: string) => `For ${email}`,
    newPassword: 'New password',
    confirmPassword: 'Confirm new password',
    ruleLength: 'At least 12 characters',
    ruleBreached: 'Not found in known data breaches',
    ruleDifferent: 'Different from your last password',
    submit: 'Continue',
    errors: {
      rules: 'Choose a password that meets all the rules.',
      containsEmail: 'Your password must not contain your email address.',
      mismatch: 'The passwords do not match.',
    },
  },
  code: {
    title: 'Confirm it’s you',
    intro: 'Enter the 6-digit code from Microsoft Authenticator.',
    submit: 'Update password',
  },
  expired: {
    title: 'This link no longer works',
    intro: 'It has expired or was already used. Go back to sign in and ask for a new one.',
  },
  done: {
    title: 'Password updated',
    intro: 'You’ve been signed out of all other devices, and we’ve emailed you a confirmation.',
    submit: 'Sign in',
  },
}
