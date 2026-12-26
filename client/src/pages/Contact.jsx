import { Link } from 'react-router-dom'
import { FiHelpCircle, FiMail, FiPackage, FiTruck } from 'react-icons/fi'
import Messages from '../components/Messages.jsx'
import { useStore } from '../store/store.jsx'

const help = [
  [FiPackage, 'Track an order', 'See where it is with your order number.', '/track'],
  [FiTruck, 'Delivery and returns', 'Fees, delivery times and how to send something back.', '/delivery'],
  [FiHelpCircle, 'FAQ', 'Short answers to common questions.', '/faq'],
]

const Row = ({ icon: Icon, children }) => (
  <li className="flex gap-3">
    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-beige"><Icon aria-hidden="true" /></span>
    <div className="min-w-0 text-sm">{children}</div>
  </li>
)

// Shows only the contact details that exist. The support email is set by the admin under Settings.
export default function Contact() {
  const { supportEmail } = useStore().catalog.settings
  return (
    <>
      <header className="mx-auto mb-8 max-w-2xl text-center">
        <h1 className="text-4xl">Contact us</h1>
        <p className="mt-3 text-ink/70">Do you have a question about an order, a return or selling here? Send us a message. If it is about an order, add the order number so we can find it.</p>
      </header>
      <div className="grid items-start gap-6 lg:grid-cols-3">
        <div className="space-y-6">
          {supportEmail && (
            <section aria-labelledby="reach-us" className="card">
              <h2 id="reach-us" className="mb-4 text-2xl">Reach us</h2>
              <ul><Row icon={FiMail}><p className="text-ink/70">Email</p><a className="link break-words" href={`mailto:${supportEmail}`}>{supportEmail}</a></Row></ul>
            </section>
          )}
          <section aria-labelledby="quick-help" className="card">
            <h2 id="quick-help" className="mb-4 text-2xl">Quick help</h2>
            <ul className="space-y-4">{help.map(([icon, title, text, to]) => <Row key={to} icon={icon}><Link className="link" to={to}>{title}</Link><p className="text-ink/70">{text}</p></Row>)}</ul>
          </section>
        </div>
        <div className="lg:col-span-2"><Messages title="Send us a message" stacked /></div>
      </div>
    </>
  )
}
