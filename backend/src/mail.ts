import nodemailer, { type Transporter } from 'nodemailer'
import { config } from './config.js'

export type MailResult = 'sent' | 'failed' | 'not_configured'

const isConfigured = () => config.smtp.host !== '' && config.smtp.from !== ''

let transport: Transporter | undefined
const getTransport = () =>
  (transport ??= nodemailer.createTransport({
    host: config.smtp.host,
    port: config.smtp.port,
    // Port 465 is encrypted from the start; the others upgrade with STARTTLS.
    secure: config.smtp.port === 465,
    auth: config.smtp.user ? { user: config.smtp.user, pass: config.smtp.password } : undefined,
  }))

const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`)

/** The invitation of a new Platform Admin (Admin Users). */
export async function sendAdminInvitationEmail({ to, name, link, hours }: { to: string; name: string; link: string; hours: number }): Promise<MailResult> {
  if (!isConfigured()) {
    console.log(`\n[email not sent: SMTP is not set up in .env]\nPlatform Admin invitation for ${to}:\n${link}\n`)
    return 'not_configured'
  }
  try {
    await getTransport().sendMail({
      from: config.smtp.from,
      to,
      subject: 'You are invited as a Platform Admin on Internal Tracker',
      text: `Hi ${name},\n\nYou have been invited to be a Platform Admin on Internal Tracker.\n\nOpen this link to set your password and Microsoft Authenticator (it works for ${hours} hours):\n${link}\n\nIf you were not expecting this, you can ignore this email.`,
      html: `<p>Hi ${escapeHtml(name)},</p><p>You have been invited to be a <b>Platform Admin</b> on Internal Tracker.</p><p><a href="${escapeHtml(link)}">Set up your account</a><br>The link works for ${hours} hours.</p><p style="color:#666">If you were not expecting this, you can ignore this email.</p>`,
    })
    return 'sent'
  } catch (error) {
    console.error('Invitation email failed:', (error as Error).message)
    return 'failed'
  }
}

/** The invitation to a workspace's first admin (or to a person an admin invites). */
export async function sendInvitationEmail(options: {
  to: string
  name: string
  workspaceName: string
  link: string
  hours: number
}): Promise<MailResult> {
  const { to, name, workspaceName, link, hours } = options
  if (!isConfigured()) {
    // No mail account yet: show the link here so the flow can still be tested.
    console.log(`\n[email not sent: SMTP is not set up in .env]\nInvitation for ${to} (${workspaceName}):\n${link}\n`)
    return 'not_configured'
  }
  const greeting = name ? `Hi ${name},` : 'Hi,'
  try {
    await getTransport().sendMail({
      from: config.smtp.from,
      to,
      subject: `You are invited to ${workspaceName} on Internal Tracker`,
      text: `${greeting}\n\nYou have been invited to set up ${workspaceName} on Internal Tracker.\n\nOpen this link to get started (it works for ${hours} hours):\n${link}\n\nIf you were not expecting this, you can ignore this email.`,
      html: `<p>${escapeHtml(greeting)}</p><p>You have been invited to set up <b>${escapeHtml(workspaceName)}</b> on Internal Tracker.</p><p><a href="${escapeHtml(link)}">Set up your account</a><br>The link works for ${hours} hours.</p><p style="color:#666">If you were not expecting this, you can ignore this email.</p>`,
    })
    return 'sent'
  } catch (error) {
    console.error('Invitation email failed:', (error as Error).message)
    return 'failed'
  }
}
