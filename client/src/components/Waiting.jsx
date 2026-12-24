import { Empty } from './ui.jsx'

// Shown while there is nothing to show yet: loading, or a failed request with a way to try again.
export default function Waiting({ on, title = 'This could not be loaded' }) {
  if (!on.error) return <p className="p-10 text-center" role="status">Loading…</p>
  return <Empty title={title} text={on.error.message}><button className="btn btn-dark" onClick={on.retry}>Try again</button></Empty>
}
