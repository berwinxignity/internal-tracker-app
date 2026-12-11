import { common } from './common'

export const adminSignIn = {
  pageTitle: 'Platform Admin – Sign in',
  eyebrow: 'Platform Admin',
  heading: 'Provision and oversee every client workspace from one place.',
  intro:
    'Create workspaces, invite client contacts, and review a tamper-evident audit trail of everything that happens on the platform.',
  restricted: 'Restricted to authorized platform administrators. All sign-ins are audited.',
  title: 'Sign in',
  subtitle: 'Use your administrator email and password.',
  email: 'Email address',
  password: 'Password',
  forgotPassword: 'Forgot password?',
  submit: 'Sign in',
  nextStep: 'Next, you’ll confirm with Microsoft Authenticator.',
  errors: {
    passwordRequired: 'Enter your password.',
    invalidCredentials: 'The email address or password is incorrect.',
    locked: common.locked,
  },
}
