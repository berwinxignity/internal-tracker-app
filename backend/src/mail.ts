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
  /** Set for someone an admin invites: they join the workspace; the first admin sets it up. */
  member?: { invitedBy: string; role: string; boards: string[] }
}): Promise<MailResult> {
  const { to, name, workspaceName, link, hours, member } = options
  if (!isConfigured()) {
    // No mail account yet: show the link here so the flow can still be tested.
    console.log(`\n[email not sent: SMTP is not set up in .env]\nInvitation for ${to} (${workspaceName}):\n${link}\n`)
    return 'not_configured'
  }
  const greeting = name ? `Hi ${name},` : 'Hi,'
  if (member) return sendMemberInvitation(to, name, workspaceName, link, hours, member)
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

/** The words of the invitation email design (P2 "Invitation email"). */
async function sendMemberInvitation(to: string, name: string, workspaceName: string, link: string, hours: number, member: { invitedBy: string; role: string; boards: string[] }): Promise<MailResult> {
  const first = name.split(' ')[0]
  const title = `Hi${first ? ` ${first}` : ''}, ${member.invitedBy} invited you to ${workspaceName}`
  const added = `You’ve been added as a ${member.role}.`
  const boardsIntro = member.boards.length ? 'You’ll be able to work on cards in these boards:' : ''
  const note = `This link works once and expires in ${hours} hours. You’ll set a password and set up Microsoft Authenticator. If you weren’t expecting this, you can ignore this email.`
  try {
    await getTransport().sendMail({
      from: config.smtp.from,
      to,
      subject: `You’re invited to join ${workspaceName}`,
      text: [title, `${added} ${boardsIntro}`.trim(), ...member.boards.map((board) => `- ${board}`), `Accept invitation: ${link}`, note].join('\n\n'),
      html: `<h2>${escapeHtml(title)}</h2><p>${escapeHtml(added)} ${escapeHtml(boardsIntro)}</p>${member.boards.length ? `<ul>${member.boards.map((board) => `<li>${escapeHtml(board)}</li>`).join('')}</ul>` : ''}<p><a href="${escapeHtml(link)}">Accept invitation</a></p><p style="color:#666">${escapeHtml(note)}</p>`,
    })
    return 'sent'
  } catch (error) {
    console.error('Invitation email failed:', (error as Error).message)
    return 'failed'
  }
}

/** A short note about a card or board, sent when the person asked for that kind by email. */
export async function sendNoticeEmail({ to, name, subject, detail, link }: { to: string; name: string; subject: string; detail: string; link: string }): Promise<MailResult> {
  if (!isConfigured()) return 'not_configured'
  const off = 'You can switch these emails off under Profile & Settings.'
  try {
    await getTransport().sendMail({
      from: config.smtp.from,
      to,
      subject,
      text: `Hi ${name},\n\n${subject}.\n${detail}\n\nOpen it: ${link}\n\n${off}`,
      html: `<p>Hi ${escapeHtml(name)},</p><p><b>${escapeHtml(subject)}</b><br>${escapeHtml(detail)}</p><p><a href="${escapeHtml(link)}">Open it</a></p><p style="color:#666">${off}</p>`,
    })
    return 'sent'
  } catch (error) {
    console.error('Notification email failed:', (error as Error).message)
    return 'failed'
  }
}

async function send(to: string, subject: string, text: string, html: string): Promise<MailResult> {
  try {
    await getTransport().sendMail({ from: config.smtp.from, to, subject, text, html })
    return 'sent'
  } catch (error) {
    console.error('Email failed:', (error as Error).message)
    return 'failed'
  }
}

export async function sendPasswordResetEmail({ to, name, link, minutes }: { to: string; name: string; link: string; minutes: number }): Promise<MailResult> {
  if (!isConfigured()) {
    console.log(`\n[email not sent: SMTP is not set up in .env]\nPassword reset for ${to}:\n${link}\n`)
    return 'not_configured'
  }
  const intro = 'We received a request to reset your password. If this wasn’t you, ignore this email.'
  const works = `The link works once and expires after ${minutes} minutes.`
  return send(
    to,
    'Reset your password',
    `Hi ${name},\n\n${intro}\n\nReset password: ${link}\n${works}`,
    `<p>Hi ${escapeHtml(name)},</p><p>${intro}</p><p><a href="${escapeHtml(link)}">Reset password</a></p><p style="color:#666">${works}</p>`,
  )
}

export async function sendPasswordChangedEmail({ to, name }: { to: string; name: string }): Promise<MailResult> {
  if (!isConfigured()) return 'not_configured'
  const words = 'Your Internal Tracker password was changed. If this wasn’t you, tell your admin straight away.'
  return send(to, 'Your password was changed', `Hi ${name},\n\n${words}`, `<p>Hi ${escapeHtml(name)},</p><p>${words}</p>`)
}
