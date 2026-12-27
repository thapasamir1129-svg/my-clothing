import { useWaking } from '../api/waking.js'
import { Empty } from './ui.jsx'

export function Loading() {
  const waking = useWaking()
  return <p className="p-10 text-center" role="status">{waking ? 'The server is waking up. This can take about a minute. The page opens by itself when it is ready.' : 'Loading…'}</p>
}

// Shown while there is nothing to show yet: loading, or a failed request with a way to try again.
export default function Waiting({ on, title = 'This could not be loaded' }) {
  if (!on.error) return <Loading />
  return <Empty title={title} text={on.error.message}><button className="btn btn-dark" onClick={on.retry}>Try again</button></Empty>
}
