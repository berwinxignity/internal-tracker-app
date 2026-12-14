import { common } from './common'

export const adminSignIn = {
  pageTitle: 'Sign in',
  eyebrow: 'Internal Tracker',
  heading: 'Your team’s boards and cards, in one place.',
  intro: 'Sign in to see your workspace, follow your cards and work with your team.',
  restricted: 'For invited people only. All sign-ins are audited.',
  title: 'Sign in',
  subtitle: 'Use your work email and password.',
  email: 'Email address',
  password: 'Password',
  forgotPassword: 'Forgot password?',
  submit: 'Sign in',
  nextStep: 'Next, you’ll confirm with Microsoft Authenticator.',
  errors: {
    passwordRequired: 'Enter your password.',
    invalidCredentials: 'The email address or password is incorrect.',
    locked: common.locked,
    server: common.serverError,
  },
}
