import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { api, msg, useAccount, ErrorText } from './shared'
export default function Auth() {
  const loc = useLocation(),
    nav = useNavigate(),
    { login, logout } = useAccount()
  const mode = loc.pathname.slice(1)
  const reset = mode === 'reset',
    forgot = mode === 'forgot',
    register = mode === 'register'
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [done, setDone] = useState('')
  const title = register
    ? 'Create account'
    : forgot
      ? 'Forgot password?'
      : reset
        ? 'Set new password'
        : 'Welcome back'
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setBusy(true)
    setError('')
    const body = Object.fromEntries(new FormData(e.currentTarget))
    try {
      const { data } = await api.post(
        '/users/' + (forgot ? 'forgot-password' : reset ? 'reset-password' : mode),
        reset ? { ...body, token: loc.hash.slice(1) } : body,
      )
      if (forgot || reset) {
        if (reset) logout()
        setDone(data.message)
        return
      }
      login(data)
      nav(loc.state?.next || '/dashboard', { replace: true })
    } catch (e) {
      setError(msg(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="auth page">
      <div className="authImage" />
      <form className="stack" onSubmit={submit}>
        <h1>{title}</h1>
        {done ? (
          <p role="status">{done}</p>
        ) : (
          <>
            {forgot && <p>Enter your email to request a password reset link.</p>}
            {register && (
              <label>
                Full name
                <input name="name" autoComplete="name" required minLength={2} maxLength={80} />
              </label>
            )}
            {!reset && (
              <label>
                Email
                <input name="email" type="email" autoComplete="email" required />
              </label>
            )}
            {!forgot && (
              <label>
                {reset ? 'New password' : 'Password'}
                <input
                  name="password"
                  type="password"
                  minLength={8}
                  maxLength={72}
                  placeholder="At least 8 characters"
                  required
                  autoComplete={register || reset ? 'new-password' : 'current-password'}
                />
              </label>
            )}
            {mode === 'login' && (
              <Link className="link" to="/forgot">
                Forgot password?
              </Link>
            )}
            <ErrorText text={error} />
            <button className="btn primary" disabled={busy}>
              {busy
                ? 'Please wait…'
                : forgot
                  ? 'Send reset link'
                  : reset
                    ? 'Update password'
                    : register
                      ? 'Create account'
                      : 'Sign in'}
            </button>
          </>
        )}
        {mode === 'login' ? (
          <p>
            New to Estate?{' '}
            <Link className="link" to="/register" state={loc.state}>
              Create account
            </Link>
          </p>
        ) : (
          <Link className="link" state={loc.state} to="/login">
            Back to sign in
          </Link>
        )}
      </form>
    </div>
  )
}
