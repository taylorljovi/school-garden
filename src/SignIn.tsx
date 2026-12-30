import { FirebaseError } from 'firebase/app'
import { signInWithEmailAndPassword, type Auth } from 'firebase/auth'
import { useState, type FormEvent } from 'react'

function messageFor(error: unknown): string {
  const code = error instanceof FirebaseError ? error.code : ''
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/invalid-email':
    case 'auth/user-not-found':
    case 'auth/wrong-password':
      return 'That email or password did not match. Please try again.'
    case 'auth/too-many-requests':
      return 'Too many tries. Please wait a few minutes, then try again.'
    case 'auth/network-request-failed':
      return 'No internet right now. Check the Wi-Fi, then try again.'
    default:
      return 'Sign-in did not work. Please try again.'
  }
}

export function SignIn({ auth }: { auth: Auth }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      // When this works, useSession moves on to the next screen.
      await signInWithEmailAndPassword(auth, email.trim(), password)
    } catch (problem) {
      setError(messageFor(problem))
      setBusy(false)
    }
  }

  return (
    <form className="panel" onSubmit={submit}>
      <h1>Sign in</h1>
      <label>
        Email
        <input
          type="email"
          name="email"
          autoComplete="username"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </label>
      <label>
        Password
        <input
          type="password"
          name="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </label>
      <p className="form-error" role="alert">
        {error}
      </p>
      <button type="submit" className="button" aria-disabled={busy}>
        {busy ? 'Signing in…' : 'Sign in'}
      </button>
    </form>
  )
}
