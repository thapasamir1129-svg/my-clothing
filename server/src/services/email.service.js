import nodemailer from 'nodemailer'

// Returns a send({ to, subject, text }) function.
export function createMailer({ smtpUrl, from }) {
  if (!smtpUrl) {
    return async ({ to, subject, text }) => console.log(`\n--- Email to ${to} (not sent: SMTP_URL is empty) ---\n${subject}\n\n${text}\n---\n`)
  }
  const transport = nodemailer.createTransport(smtpUrl)
  return (message) => transport.sendMail({ from, ...message })
}
