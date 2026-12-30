import { Component, type ReactNode } from 'react'

/** Shows a kind message in place of a blank page if something breaks. */
export class ErrorPage extends Component<{ children: ReactNode }, { broken: boolean }> {
  state = { broken: false }

  static getDerivedStateFromError() {
    return { broken: true }
  }

  render() {
    if (!this.state.broken) return this.props.children
    return (
      <main className="center">
        <div className="panel">
          <h1>Oops!</h1>
          <p>This page got stuck. Your saved work is safe.</p>
          <button type="button" className="button" onClick={() => window.location.reload()}>
            Try again
          </button>
        </div>
      </main>
    )
  }
}
