import { Component } from 'react'
import { Empty } from './ui.jsx'

// Shown instead of a blank page when a page breaks or its file cannot be fetched, for example after a new version went online.
export default class PageError extends Component {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  // Opening another page tries again.
  componentDidUpdate(before) { if (this.state.failed && before.path !== this.props.path) this.setState({ failed: false }) }
  render() {
    if (!this.state.failed) return this.props.children
    return <Empty title="This page could not be opened" text="Check your connection and try again."><button className="btn btn-dark" onClick={() => location.reload()}>Try again</button></Empty>
  }
}
