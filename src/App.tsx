import { signOut } from 'firebase/auth'
import type { ReactNode } from 'react'
import { HashRouter, Navigate, NavLink, Route, Routes } from 'react-router'
import { backend, type Backend } from './firebase'
import { SignIn } from './SignIn'
import { useSession, type Role } from './useSession'

function Message({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <main className="center">
      <div className="panel">
        <h1>{title}</h1>
        {children}
      </div>
    </main>
  )
}

export function App() {
  if (!backend) {
    return (
      <Message title="Not ready yet">
        <p>The site is missing its settings.</p>
      </Message>
    )
  }
  return <Gate backend={backend} />
}

/** Nothing past this point is shown until a listed family member signs in. */
function Gate({ backend }: { backend: Backend }) {
  const { session, retry } = useSession(backend)
  const leave = () => void signOut(backend.auth)

  switch (session.status) {
    case 'loading':
      return (
        <main className="center">
          <p role="status">One moment…</p>
        </main>
      )
    case 'signedOut':
      return (
        <main className="center">
          <SignIn auth={backend.auth} />
        </main>
      )
    case 'notMember':
      return (
        <Message title="No access">
          <p>This login is not on the family list.</p>
          <button type="button" className="button" onClick={leave}>
            Sign out
          </button>
        </Message>
      )
    case 'error':
      return (
        <Message title="Can’t connect">
          <p>Check the internet, then try again.</p>
          <button type="button" className="button" onClick={retry}>
            Try again
          </button>
          <button type="button" className="button button-quiet" onClick={leave}>
            Sign out
          </button>
        </Message>
      )
    case 'member':
      return <Site role={session.role} onSignOut={leave} />
  }
}

function Site({ role, onSignOut }: { role: Role; onSignOut: () => void }) {
  function confirmSignOut() {
    // The iPad is meant to stay signed in, so a stray tap should not sign it out.
    const ok = role === 'parent' || window.confirm('Sign out? A grown-up must sign in again.')
    if (ok) onSignOut()
  }

  return (
    <HashRouter>
      <header className="site-header">
        <nav aria-label="Main">
          <NavLink to="/">Today</NavLink>
          {role === 'parent' && <NavLink to="/parents">Parents</NavLink>}
        </nav>
        <button type="button" className="button button-light" onClick={confirmSignOut}>
          Sign out
        </button>
      </header>
      <main className="page">
        <Routes>
          <Route
            path="/"
            element={
              <>
                <h1>You’re in!</h1>
                <p>Lessons will grow here soon.</p>
              </>
            }
          />
          {role === 'parent' && (
            <Route
              path="/parents"
              element={
                <>
                  <h1>Parents</h1>
                  <p>Only parent logins can open this page. The tools come in a later stage.</p>
                </>
              }
            />
          )}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </HashRouter>
  )
}
