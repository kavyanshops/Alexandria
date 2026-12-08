import { useEffect, useRef, useState } from 'react'
import App from './App'

const guestOnly = import.meta.env.VITE_ALEXANDRIA_GUEST_ONLY === 'true'

async function accountRequest(action, values, signal) {
  const response = await fetch(`/api/account/${action}`, values ? {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(values),
  } : { signal })
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('Sign-in is unavailable. Start Alexandria with its account server.')
  }
  const result = await response.json()
  if (!response.ok) throw new Error(result.error || 'Could not complete the account request.')
  return result.user
}

function AccountControl({ onChange }) {
  const dialog = useRef(null)
  const [register, setRegister] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')

  async function submit(event) {
    event.preventDefault()
    const form = event.currentTarget
    setBusy(true)
    setNotice('')
    try {
      const values = Object.fromEntries(new FormData(form))
      const next = await accountRequest(register ? 'register' : 'sign-in', values)
      dialog.current.close()
      onChange(next)
      requestAnimationFrame(() => (document.getElementById('profile-title') || document.getElementById('account-control'))?.focus())
    } catch (error) {
      setNotice(error.message || 'Could not connect to the account service.')
    } finally {
      setBusy(false)
    }
  }

  return <>
    <button id="account-control" className="account-trigger" aria-haspopup="dialog"
      onClick={() => { setNotice(''); setRegister(false); dialog.current.showModal() }}>
      Sign in
    </button>
    <dialog ref={dialog} className="account-dialog" aria-labelledby="account-title"
      onCancel={(event) => { if (busy) event.preventDefault() }}>
      <div className="account-dialog-close">
        <button type="button" aria-label="Close account dialog" disabled={busy} onClick={() => dialog.current.close()}>×</button>
      </div>
      <h2 id="account-title">{register ? 'Create an account' : 'Sign in to Alexandria'}</h2>
      <p>Keep a separate reading profile on this browser.</p>
      <form onSubmit={submit} aria-busy={busy}>
          <label>Username <input name="username" autoComplete="username" required minLength="3" maxLength="32"
            pattern="[a-zA-Z0-9][a-zA-Z0-9_.\-]{2,31}" /></label>
          <label>Password <input name="password" type="password" minLength="12" maxLength="128" required
            autoComplete={register ? 'new-password' : 'current-password'} /></label>
          {register && <p className="form-help">Use 3–32 letters, numbers, dots, dashes or underscores for your username, and at least 12 characters for your password.</p>}
        {notice && <p className="account-error" role="alert">{notice}</p>}
        <button className="dark-action" disabled={busy}>
          {busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'}
        </button>
      </form>
      <button className="text-button" disabled={busy} onClick={() => { setRegister(!register); setNotice('') }}>
        {register ? 'Already have an account? Sign in' : 'New to Alexandria? Create an account'}
      </button>
    </dialog>
  </>
}

export default function AccountApp() {
  const [user, setUser] = useState(guestOnly ? null : undefined)

  useEffect(() => {
    if (guestOnly) return
    let request
    async function restore() {
      request?.abort()
      request = new AbortController()
      const { signal } = request
      try {
        const next = await accountRequest('session', null, signal)
        if (!signal.aborted) setUser(next)
      } catch {
        if (!signal.aborted) setUser((current) => current ?? null)
      }
    }
    void restore()
    window.addEventListener('focus', restore)
    return () => {
      request?.abort()
      window.removeEventListener('focus', restore)
    }
  }, [])

  if (user === undefined) return <main className="shell account-loading"><p role="status">Opening Alexandria…</p></main>

  return <App key={user?.id ?? 'guest'} profile={user?.id} user={user}
    onSaveProfile={async (details) => setUser(await accountRequest('profile', details))}
    onSignOut={async () => {
      const next = await accountRequest('sign-out', {})
      history.replaceState(null, '', '/')
      setUser(next)
      requestAnimationFrame(() => document.getElementById('account-control')?.focus())
    }}
    accountControl={!guestOnly && <AccountControl onChange={setUser} />} />
}
