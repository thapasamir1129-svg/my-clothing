import nodemailer from 'nodemailer'

// A slow email server is given up on after 8 seconds without an answer. The library's own limits are up to 10 minutes.
const TIMEOUT = 8000

// Returns a send({ to, subject, text }) function.
export function createMailer({ smtpUrl, from, timeout = TIMEOUT }) {
  if (!smtpUrl) {
    return async ({ to, subject, text }) => console.log(`\n--- Email to ${to} (not sent: SMTP_URL is empty) ---\n${subject}\n\n${text}\n---\n`)
  }
  const transport = nodemailer.createTransport({ url: smtpUrl, connectionTimeout: timeout, greetingTimeout: timeout, socketTimeout: timeout })
  return (message) => transport.sendMail({ from, ...message })
}

// Only codes: the message of an email error can contain the buyer's address.
export const logEmailError = (what, error) => console.error(`${what} not sent:`, [error?.code, error?.responseCode].filter(Boolean).join(' ') || 'unknown error')

// Sends in the background, so nobody waits for the email server and a failure never undoes the order it is about.
const sending = new Set()
export function sendLater(sendEmail, message) {
  const job = Promise.resolve().then(() => sendEmail(message)).catch((error) => logEmailError('Order email', error)).finally(() => sending.delete(job))
  sending.add(job)
}
// For a tidy stop of the server.
export const emailsFinished = () => Promise.all(sending)
