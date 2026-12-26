import { api } from '../../api/client.js'

// Starts an online payment and leaves this website. eSewa wants a posted form, Khalti a normal visit.
// phone: only for guests, who prove the order is theirs with its mobile number.
export async function goAndPay({ number, method, phone }) {
  const { data } = await api.post(phone ? '/payments/start/guest' : '/payments/start', { number, method, ...(phone && { phone }) })
  if (!data.fields) return window.location.assign(data.url)
  const form = Object.assign(document.createElement('form'), { method: 'POST', action: data.url, hidden: true })
  for (const [name, value] of Object.entries(data.fields)) form.append(Object.assign(document.createElement('input'), { type: 'hidden', name, value }))
  document.body.append(form)
  form.submit()
}
