export const adminAuthenticator = {
  pageTitle: 'Platform Admin – Authenticator setup',
  area: '· Platform Admin',
  stepScan: 'Scan QR code',
  stepCodes: 'Save recovery codes',
  scan: {
    title: 'Set up Microsoft Authenticator',
    intro:
      'Multi-factor authentication is required for every Platform Admin account. Open Microsoft Authenticator, add an account, and scan this code.',
    qrLabel: 'QR code for authenticator enrollment',
    cantScan: 'Can’t scan?',
    enterKey: 'Enter this setup key manually:',
    account: (email: string) => `Account: ${email}`,
    codeLabel: 'Enter the 6-digit code from the app',
    submit: 'Verify and continue',
  },
  codes: {
    verified: 'Authenticator verified. MFA is now active on your account.',
    title: 'Save your recovery codes',
    intro: 'Each code works once if you lose your phone. Store them somewhere safe — they won’t be shown again.',
    download: 'Download .txt',
    fileName: 'internal-tracker-recovery-codes.txt',
    copy: 'Copy all',
    copied: 'Copied',
    copyFailed: 'Could not copy',
    saved: 'I have saved my recovery codes',
    submit: 'Go to dashboard',
  },
}
