import { useState } from 'react'
import ProfileReading from './ProfileReading'
import { readStorage, writeStorage } from './storage'

export default function Profile({ user, titleRef, totals, onSave, onSignOut, onLibrary, onExport, ...reading }) {
  const [notice, setNotice] = useState(null)
  const [pending, setPending] = useState(false)
  const [palette, setPalette] = useState(() => readStorage('alexandria-profile-palette', 'forest', user?.id))
  async function submit(event) {
    event.preventDefault()
    const values = Object.fromEntries(new FormData(event.currentTarget))
    setPending(true)
    setNotice(null)
    try {
      await onSave({ ...values, goal: Number(values.goal) })
      setNotice({ text: 'Profile updated.' })
    } catch (error) {
      setNotice({ error: true, text: error.message })
    } finally {
      setPending(false)
    }
  }

  async function signOut() {
    setPending(true)
    setNotice(null)
    try { await onSignOut() }
    catch (error) {
      setNotice({ error: true, text: error.message })
      setPending(false)
    }
  }

  if (!user) return <section className="profile-page">
    <h1 id="profile-title" ref={titleRef} tabIndex={-1}>Your reading profile</h1>
    <p>Sign in to view your reading activity and edit your profile.</p>
    <button className="dark-action" onClick={() => document.getElementById('account-control')?.click()}>Sign in to continue</button>
  </section>

  const name = user.displayName || user.username
  const initials = Array.from(name).filter((character) => /[\p{L}\p{N}]/u.test(character)).slice(0, 2).join('').toUpperCase() || 'A'
  return <section className="profile-page">
    <header className="profile-hero" data-palette={palette}>
      <div className="profile-avatar" aria-hidden="true">{initials}</div>
      <div>
        <p className="kicker">YOUR READING PROFILE</p>
        <h1 id="profile-title" ref={titleRef} tabIndex={-1}>{name}</h1>
        <p>@{user.username}</p>
        {user.bio && <p className="profile-bio">{user.bio}</p>}
      </div>
      <button className="primary-button" onClick={onLibrary}>Open My Library ↗</button>
    </header>
    <ProfileReading {...reading} onLibrary={onLibrary} />
    <div className="profile-layout">
      <section className="profile-card" aria-labelledby="activity-title">
        <h2 id="activity-title">Reading activity</h2>
        <dl className="profile-stats">
          <div><dt>Saved</dt><dd>{totals.saved}</dd></div>
          <div><dt>Reading</dt><dd>{totals.reading}</dd></div>
          <div><dt>Finished</dt><dd>{totals.finished}</dd></div>
          <div><dt>Uploads</dt><dd>{totals.uploads}</dd></div>
        </dl>
        <div className="profile-goal-result">
          <strong>{Math.min(100, Math.round(totals.finished * 100 / user.goal))}%</strong>
          <span>{totals.finished >= user.goal ? 'Goal reached' : `${user.goal - totals.finished} to go`}</span>
        </div>
        <label className="profile-goal">Reading goal
          <progress max={user.goal} value={Math.min(totals.finished, user.goal)} />
          <span>{totals.finished} of {user.goal} books finished</span>
        </label>
        <p>Activity reflects the books in this browser.</p>
        <button className="text-button" onClick={onExport}>Export reading data ↓</button>
      </section>
      <section className="profile-card" aria-labelledby="profile-details-title">
        <h2 id="profile-details-title">Profile details</h2>
        <form className="profile-form" onSubmit={submit} aria-busy={pending}>
          <label>Display name <input name="displayName" defaultValue={user.displayName} maxLength="60" autoComplete="nickname" /></label>
          <label>About you <textarea name="bio" defaultValue={user.bio} maxLength="280" rows="3" /></label>
          <label>Reading goal in books <input name="goal" type="number" min="1" max="365" defaultValue={user.goal} required /></label>
          <div className="profile-actions">
            <button className="dark-action" disabled={pending}>Save profile</button>
            <button className="text-button" type="button" disabled={pending} onClick={signOut}>Sign out</button>
          </div>
        </form>
        <label className="profile-palette">Profile color
          <select value={palette} onChange={(event) => {
            const value = event.target.value
            setPalette(value)
            if (!writeStorage('alexandria-profile-palette', value, user.id)) setNotice({ error: true, text: 'Color is available for this visit.' })
          }}>
            <option value="forest">Forest</option><option value="plum">Plum</option><option value="midnight">Midnight</option>
          </select>
        </label>
        {notice && <p className={notice.error ? 'profile-error' : ''} role={notice.error ? 'alert' : 'status'}>{notice.text}</p>}
      </section>
    </div>
  </section>
}
