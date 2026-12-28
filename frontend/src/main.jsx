import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './style.css'

const API = import.meta.env.VITE_API || 'http://localhost:8000/api'
const TODAY = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const roleNames = { PATIENT: 'Patient', RECEPTIONIST: 'Receptionist', DOCTOR: 'Doctor', ADMIN: 'Administrator' }
const roleNav = {
  PATIENT: [['overview', 'Overview'], ['book', 'Book appointment'], ['appointments', 'My appointments']],
  RECEPTIONIST: [['overview', 'Overview'], ['appointments', 'Appointments'], ['patients', 'Patients'], ['book', 'Book appointment']],
  DOCTOR: [['overview', 'Overview'], ['appointments', 'My queue']],
  ADMIN: [['overview', 'Overview'], ['appointments', 'Appointments'], ['patients', 'Patients'], ['book', 'Book appointment'], ['schedule', 'Schedules'], ['audit', 'Audit log']],
}

async function api(path, { method = 'GET', body } = {}) {
  const token = sessionStorage.getItem('mediflow_token')
  const response = await fetch(`${API}${path}`, {
    method,
    headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Token ${token}` } : {}) },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  })
  const data = await response.json().catch(() => null)
  if (!response.ok) {
    const message = data?.detail || Object.values(data || {}).flat().join(' ') || `Request failed (${response.status})`
    const error = new Error(message)
    error.status = response.status
    error.data = data
    throw error
  }
  return data
}

function Icon({ name }) {
  const common = { width: 19, height: 19, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }
  const paths = {
    overview: <><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>,
    appointments: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></>,
    book: <><path d="M12 5v14M5 12h14"/><circle cx="12" cy="12" r="9"/></>,
    patients: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M20 8v6M23 11h-6"/></>,
    schedule: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
    audit: <><path d="M8 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-3M8 3v4h8V3M8 12h8M8 16h5"/><circle cx="18" cy="6" r="3"/></>,
    logout: <><path d="M10 17l5-5-5-5M15 12H3"/><path d="M12 3h6a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3h-6"/></>,
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></>,
    arrow: <><path d="M5 12h14M13 6l6 6-6 6"/></>,
  }
  return <svg {...common}>{paths[name] || paths.overview}</svg>
}

function Field({ label, children, hint, className = '' }) {
  return <label className={`field ${className}`}><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>
}
function Notice({ notice, dismiss }) {
  if (!notice) return null
  return <div className={`notice ${notice.kind || 'success'}`} role="status"><span>{notice.text}</span><button className="notice-close" onClick={dismiss} aria-label="Dismiss">×</button></div>
}
function Empty({ title, detail, action }) {
  return <div className="empty"><div className="empty-mark"><Icon name="appointments" /></div><h3>{title}</h3><p>{detail}</p>{action}</div>
}
function Login({ onLogin }) {
  const [registering, setRegistering] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(event) {
    event.preventDefault()
    setBusy(true); setError('')
    const form = Object.fromEntries(new FormData(event.currentTarget))
    try {
      if (registering) await api('/register/', { method: 'POST', body: form })
      const result = await api('/login/', { method: 'POST', body: { username: form.email.trim().toLowerCase(), password: form.password } })
      sessionStorage.setItem('mediflow_token', result.token)
      await onLogin()
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }
  return <div className="auth-page">
    <div className="auth-art"><div className="brand brand-light"><span className="brand-symbol">M</span><span>MediFlow</span></div><div className="auth-copy"><span className="eyebrow">CARE, CONNECTED</span><h1>Better visits<br/>start here.</h1><p>Appointments, schedules and queues in one calm, clear place.</p></div><div className="art-card"><span className="art-dot"/><div><b>Care in good order</b><small>Your clinic day, made simpler.</small></div></div></div>
    <div className="auth-side"><form className="auth-form" onSubmit={submit}>
      <div className="mobile-brand brand"><span className="brand-symbol">M</span><span>MediFlow</span></div>
      <span className="eyebrow">{registering ? 'GET STARTED' : 'WELCOME BACK'}</span>
      <h2>{registering ? 'Create your account' : 'Sign in to MediFlow'}</h2>
      <p className="muted">{registering ? 'Set up a patient account to book and follow your visits.' : 'Enter your account details to continue.'}</p>
      {registering && <Field label="Full name"><input name="name" autoComplete="name" required placeholder="Your name"/></Field>}
      {registering && <Field label="Phone number"><input name="phone" autoComplete="tel" required placeholder="e.g. 01700 000000"/></Field>}
      <Field label="Email address"><input name="email" type="email" autoComplete="email" required placeholder="you@example.com"/></Field>
      <Field label="Password"><input name="password" type="password" autoComplete={registering ? 'new-password' : 'current-password'} minLength={registering ? 8 : undefined} required placeholder="Enter your password"/></Field>
      {error && <div className="form-error" role="alert">{error}</div>}
      <button className="button primary full" disabled={busy}>{busy ? 'Please wait…' : registering ? 'Create account' : 'Sign in'} <Icon name="arrow"/></button>
      <p className="auth-switch">{registering ? 'Already have an account?' : 'New to MediFlow?'} <button type="button" className="text-button" onClick={() => { setRegistering(!registering); setError('') }}>{registering ? 'Sign in' : 'Create patient account'}</button></p>
    </form><div className="auth-footer">MediFlow <span>·</span> Healthcare appointments made clearer</div></div>
  </div>
}

function App() {
  const [me, setMe] = useState(null)
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState('overview')
  const [appointments, setAppointments] = useState([])
  const [doctors, setDoctors] = useState([])
  const [notifications, setNotifications] = useState([])
  const [audit, setAudit] = useState([])
  const [notice, setNotice] = useState(null)
  const [busy, setBusy] = useState(false)
  const [query, setQuery] = useState('')
  const [patients, setPatients] = useState([])
  const [selectedPatient, setSelectedPatient] = useState('')
  const [reschedule, setReschedule] = useState(null)
  const [booking, setBooking] = useState({ doctor_branch: '', date: TODAY(), start: '' })
  const [slots, setSlots] = useState([])

  const role = me?.role
  const nav = roleNav[role] || roleNav.PATIENT
  const refresh = useCallback(async (currentRole = role) => {
    if (!currentRole) return
    try {
      const rows = await api('/appointments/')
      setAppointments(Array.isArray(rows) ? rows : [])
      if (currentRole === 'PATIENT') {
        const notes = await api('/notifications/')
        setNotifications(Array.isArray(notes) ? notes : [])
      }
    } catch (e) { setNotice({ kind: 'error', text: e.message }) }
  }, [role])
  const loadSession = useCallback(async () => {
    try {
      const user = await api('/me/')
      setMe(user)
      setPage('overview')
      await refresh(user.role)
      const choices = await api('/doctors/')
      setDoctors(Array.isArray(choices) ? choices : [])
    } catch {
      sessionStorage.removeItem('mediflow_token')
      setMe(null)
    } finally { setLoading(false) }
  }, [refresh])
  useEffect(() => { loadSession() }, [loadSession])
  useEffect(() => {
    if (!me) return undefined
    const timer = window.setInterval(() => refresh(me.role), 15000)
    return () => window.clearInterval(timer)
  }, [me, refresh])
  useEffect(() => {
    if (!booking.doctor_branch || !booking.date) { setSlots([]); return }
    let active = true
    api(`/doctors/${booking.doctor_branch}/slots/?date=${encodeURIComponent(booking.date)}`)
      .then(data => { if (active) setSlots(Array.isArray(data) ? data : []) })
      .catch(e => { if (active) { setSlots([]); setNotice({ kind: 'error', text: e.message }) } })
    return () => { active = false }
  }, [booking.doctor_branch, booking.date])

  async function run(path, { method = 'POST', body, success = 'Saved.' } = {}) {
    setBusy(true); setNotice(null)
    try {
      await api(path, { method, body })
      setNotice({ kind: 'success', text: success })
      await refresh()
      return true
    } catch (e) { setNotice({ kind: 'error', text: e.message }); return false }
    finally { setBusy(false) }
  }
  function logout() {
    sessionStorage.removeItem('mediflow_token')
    setMe(null); setAppointments([]); setNotifications([]); setPatients([]); setPage('overview')
  }
  async function searchPatients(event) {
    event.preventDefault()
    try { setPatients(await api(`/patients/?q=${encodeURIComponent(query.trim())}`)) }
    catch (e) { setNotice({ kind: 'error', text: e.message }) }
  }
  async function registerPatient(event) {
    event.preventDefault()
    const formElement = event.currentTarget
    const form = Object.fromEntries(new FormData(formElement))
    if (!form.date_of_birth) delete form.date_of_birth
    setBusy(true); setNotice(null)
    try {
      let patient
      try { patient = await api('/patients/', { method: 'POST', body: form }) }
      catch (e) {
        if (e.status !== 409 || !Array.isArray(e.data?.matches)) throw e
        const matches = e.data.matches.map(p => `${p.full_name} (${p.phone})`).join(', ')
        if (!window.confirm(`Possible duplicate patient found: ${matches}. Create a separate record anyway?`)) return
        patient = await api('/patients/', { method: 'POST', body: { ...form, confirm: true } })
      }
      setPatients(current => [patient, ...current.filter(p => p.id !== patient.id)])
      setSelectedPatient(String(patient.id))
      setNotice({ kind: 'success', text: 'Patient registered and selected for booking.' })
      formElement.reset()
    } catch (e) { setNotice({ kind: 'error', text: e.message }) }
    finally { setBusy(false) }
  }
  async function submitBooking(event) {
    event.preventDefault()
    const body = { ...booking }
    if (role !== 'PATIENT') body.patient = selectedPatient
    const ok = await run('/appointments/', { body, success: 'Appointment booked successfully.' })
    if (ok) { setBooking(current => ({ ...current, start: '' })); setPage('appointments') }
  }
  async function submitReschedule(event) {
    event.preventDefault()
    const body = Object.fromEntries(new FormData(event.currentTarget))
    const ok = await run(`/appointments/${reschedule.id}/reschedule/`, { body, success: 'Appointment rescheduled.' })
    if (ok) setReschedule(null)
  }
  async function openAudit() {
    try { setAudit(await api('/audit/')) }
    catch (e) { setNotice({ kind: 'error', text: e.message }) }
  }
  useEffect(() => { if (page === 'audit' && role === 'ADMIN') openAudit() }, [page, role])

  const todayAppointments = appointments.filter(a => a.date === TODAY())
  const waiting = appointments.filter(a => ['WAITING', 'CALLED', 'RECALLED', 'SKIPPED', 'IN_CONSULTATION'].includes(a.queue?.status))
  const upcoming = appointments.filter(a => a.date >= TODAY() && !['CANCELLED', 'COMPLETED', 'NO_SHOW'].includes(a.status))
  const unread = notifications.filter(n => !n.is_read)
  const filteredAppointments = useMemo(() => {
    if (role === 'DOCTOR') return appointments.filter(a => a.queue)
    return appointments
  }, [appointments, role])

  if (loading) return <div className="loading-screen"><span className="brand-symbol">M</span><p>Loading your workspace…</p></div>
  if (!me) return <Login onLogin={loadSession}/>

  const pageTitle = nav.find(item => item[0] === page)?.[1] || 'Overview'
  function statusClass(value = '') { return `status status-${value.toLowerCase().replaceAll('_', '-')}` }
  function AppointmentCard({ item }) {
    const q = item.queue
    const isStaff = role === 'RECEPTIONIST' || role === 'ADMIN'
    const canManage = role === 'PATIENT' || isStaff
    const action = (label, actionName, body) => <button className="button small secondary" key={actionName} disabled={busy} onClick={() => run(`/queue/${q.id}/${actionName}/`, { body, success: `${label} updated.` })}>{label}</button>
    return <article className="appointment-card">
      <div className="appointment-date"><b>{item.start}</b><span>{item.date === TODAY() ? 'Today' : new Date(`${item.date}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span></div>
      <div className="appointment-main"><div className="appointment-heading"><h3>{item.patient}</h3><span className={statusClass(item.status)}>{item.status.replaceAll('_', ' ')}</span></div><p>{item.doctor} <span>·</span> {item.branch}</p>
        {q && <div className="queue-detail"><span className="queue-number">#{q.serial}</span><span>Queue <b>{q.status.replaceAll('_', ' ').toLowerCase()}</b>{['WAITING', 'RECALLED'].includes(q.status) && <> <span>·</span> {q.ahead} ahead <span>·</span> about {q.eta} min</>}</span></div>}
      </div>
      <div className="appointment-actions">
        {isStaff && item.status === 'BOOKED' && <button className="button small primary" disabled={busy} onClick={() => run(`/appointments/${item.id}/check_in/`, { success: 'Patient checked in.' })}>Check in</button>}
        {isStaff && q && ['WAITING', 'RECALLED'].includes(q.status) && action('Call', 'call')}
        {isStaff && q && ['WAITING', 'CALLED', 'RECALLED'].includes(q.status) && action('Skip', 'skip')}
        {isStaff && q?.status === 'SKIPPED' && action('Recall', 'recall')}
        {isStaff && q && ['WAITING', 'CALLED', 'SKIPPED', 'RECALLED'].includes(q.status) && action('No-show', 'no_show')}
        {role === 'DOCTOR' && q?.status === 'CALLED' && action('Start consult', 'start')}
        {role === 'DOCTOR' && q?.status === 'IN_CONSULTATION' && action('Complete', 'complete')}
        {canManage && ['BOOKED', 'CHECKED_IN', 'NEEDS_RESCHEDULE'].includes(item.status) && <button className="button small quiet" disabled={busy} onClick={() => run(`/appointments/${item.id}/cancel/`, { success: 'Appointment cancelled.' })}>Cancel</button>}
        {canManage && ['BOOKED', 'NEEDS_RESCHEDULE'].includes(item.status) && <button className="button small secondary" onClick={() => {
          const assignment = doctors.find(d => d.label.includes(item.doctor) && d.label.endsWith(`, ${item.branch}`))
          setReschedule({ ...item, doctor_branch: assignment?.id })
          setBooking({ doctor_branch: String(assignment?.id || ''), date: item.date, start: '' })
        }}>Reschedule</button>}
      </div>
    </article>
  }

  return <div className="app-shell">
    <aside className="sidebar">
      <a className="brand" href="#home" onClick={e => { e.preventDefault(); setPage('overview') }}><span className="brand-symbol">M</span><span>MediFlow</span></a>
      <div className="workspace-label">WORKSPACE</div>
      <nav aria-label="Main navigation">{nav.map(([key, label]) => <button key={key} className={`nav-link ${page === key ? 'active' : ''}`} onClick={() => setPage(key)}><Icon name={key}/><span>{label}</span>{key === 'appointments' && role === 'PATIENT' && upcoming.length > 0 && <b className="nav-count">{upcoming.length}</b>}</button>)}</nav>
      <div className="sidebar-bottom"><div className="help-card"><span className="help-icon">✳</span><b>Here for your care</b><small>Manage your visit in one place.</small></div><button className="profile-button" onClick={logout}><span className="avatar">{me.name?.charAt(0)?.toUpperCase() || 'M'}</span><span className="profile-copy"><b>{me.name}</b><small>{roleNames[role]}</small></span><Icon name="logout"/></button></div>
    </aside>
    <main className="main-area">
      <header className="topbar"><div className="breadcrumb"><span>Workspace</span><b>/</b><strong>{pageTitle}</strong></div><div className="topbar-right"><span className="today-label">{new Date().toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</span>{role === 'PATIENT' && <button className="icon-button" title="Notifications" onClick={() => setPage('overview')}><Icon name="bell"/>{unread.length > 0 && <i/>}</button>}<span className="top-avatar">{me.name?.charAt(0)?.toUpperCase() || 'M'}</span></div></header>
      <div className="content-wrap"><Notice notice={notice} dismiss={() => setNotice(null)}/>
        {page === 'overview' && <>
          <section className="welcome-row"><div><span className="eyebrow">YOUR CARE DASHBOARD</span><h1>{role === 'DOCTOR' ? `Good day, ${me.name?.split(' ')[0] || 'Doctor'}` : `Hello, ${me.name?.split(' ')[0] || 'there'}`}</h1><p>{role === 'PATIENT' ? 'Your appointments and care updates, all together.' : role === 'DOCTOR' ? 'Here is the latest view of your consultation queue.' : 'A clear view of today’s clinic activity.'}</p></div>{role !== 'DOCTOR' && <button className="button primary" onClick={() => setPage(role === 'PATIENT' ? 'book' : 'book')}><Icon name="book"/> New appointment</button>}</section>
          {role === 'PATIENT' && unread.length > 0 && <section className="notifications-panel"><div className="section-heading"><div><span className="eyebrow">CARE UPDATES</span><h2>Notifications <span className="count-chip">{unread.length} new</span></h2></div></div>{unread.map(n => <div className="notification-row" key={n.id}><span className="notification-dot"/><p>{n.message}</p><button className="text-button" onClick={() => run(`/notifications/${n.id}/read/`, { success: 'Notification marked as read.' })}>Mark read</button></div>)}</section>}
          <section className="stat-grid">
            <div className="stat-card"><span className="stat-icon teal"><Icon name="appointments"/></span><div><small>{role === 'PATIENT' ? 'Upcoming visits' : role === 'DOCTOR' ? 'My appointments' : 'Appointments today'}</small><strong>{role === 'PATIENT' ? upcoming.length : role === 'DOCTOR' ? filteredAppointments.length : todayAppointments.length}</strong></div><span className="stat-foot">{role === 'PATIENT' ? 'scheduled' : 'in your view'}</span></div>
            <div className="stat-card"><span className="stat-icon blue"><Icon name="schedule"/></span><div><small>{role === 'DOCTOR' ? 'Queue in progress' : 'Active in queue'}</small><strong>{waiting.length}</strong></div><span className="stat-foot">waiting or consulting</span></div>
            <div className="stat-card"><span className="stat-icon amber"><Icon name="patients"/></span><div><small>{role === 'PATIENT' ? 'Unread updates' : 'Total listed'}</small><strong>{role === 'PATIENT' ? unread.length : appointments.length}</strong></div><span className="stat-foot">{role === 'PATIENT' ? 'care notifications' : 'appointments'}</span></div>
          </section>
          <section className="panel appointment-panel"><div className="section-heading"><div><span className="eyebrow">{role === 'DOCTOR' ? 'CONSULTATION QUEUE' : 'YOUR SCHEDULE'}</span><h2>{role === 'DOCTOR' ? 'Queue at a glance' : 'Next appointments'}</h2></div><button className="text-button" onClick={() => setPage('appointments')}>View all <Icon name="arrow"/></button></div>
            {(role === 'DOCTOR' ? filteredAppointments : appointments.filter(a => a.date >= TODAY())).slice(0, 4).map(item => <AppointmentCard key={item.id} item={item}/>)}
            {appointments.length === 0 && <Empty title="Nothing scheduled yet" detail={role === 'PATIENT' ? 'Book a visit to see it here.' : 'Appointments will appear here when they are created.'} action={role === 'PATIENT' && <button className="button primary" onClick={() => setPage('book')}>Book an appointment</button>}/>}
          </section>
        </>}

        {page === 'appointments' && <section><div className="page-heading"><div><span className="eyebrow">{role === 'DOCTOR' ? 'YOUR WORKLIST' : role === 'PATIENT' ? 'YOUR VISIT HISTORY' : 'CLINIC WORKLIST'}</span><h1>{role === 'DOCTOR' ? 'Consultation queue' : role === 'PATIENT' ? 'My appointments' : 'Appointments'}</h1><p>{role === 'DOCTOR' ? 'Manage your assigned consultation progression.' : 'Review appointment details and take the next action.'}</p></div>{role !== 'DOCTOR' && <button className="button primary" onClick={() => setPage('book')}><Icon name="book"/> Book appointment</button>}</div>
          <div className="panel list-panel">{filteredAppointments.length ? filteredAppointments.map(item => <AppointmentCard key={item.id} item={item}/>) : <Empty title="No appointments to show" detail="When appointments are available, they will appear in this list."/>}</div>
        </section>}

        {page === 'book' && <section><div className="page-heading"><div><span className="eyebrow">PLAN YOUR VISIT</span><h1>Book an appointment</h1><p>Choose a doctor, branch and available time.</p></div></div><form className="panel form-panel" onSubmit={submitBooking}>
          {role !== 'PATIENT' && <Field label="Patient" hint={patients.length ? 'Choose a patient you searched for or registered.' : 'Search or register a patient in the Patients section first.'}><select value={selectedPatient} onChange={e => setSelectedPatient(e.target.value)} required><option value="">Select patient</option>{patients.map(p => <option key={p.id} value={p.id}>{p.full_name} · {p.phone}</option>)}</select></Field>}
          <Field label="Doctor and branch"><select value={booking.doctor_branch} onChange={e => setBooking({ ...booking, doctor_branch: e.target.value, start: '' })} required><option value="">Choose a doctor and branch</option>{doctors.map(d => <option key={d.id} value={d.id}>{d.label}</option>)}</select></Field>
          <Field label="Appointment date"><input type="date" min={TODAY()} value={booking.date} onChange={e => setBooking({ ...booking, date: e.target.value, start: '' })} required/></Field>
          <div className="field slot-field"><span>Available times</span>{!booking.doctor_branch ? <p className="inline-hint">Choose a doctor and branch to see available slots.</p> : slots.length ? <div className="slot-grid">{slots.map(time => <button type="button" key={time} className={`slot ${booking.start === time ? 'selected' : ''}`} onClick={() => setBooking({ ...booking, start: time })}>{time}</button>)}</div> : <p className="inline-hint">No available appointments for this date. Try another day.</p>}</div>
          <div className="form-actions"><button className="button primary" disabled={busy || !booking.start}>{busy ? 'Booking…' : 'Confirm appointment'} <Icon name="arrow"/></button></div>
        </form></section>}

        {page === 'patients' && <section><div className="page-heading"><div><span className="eyebrow">PATIENT DIRECTORY</span><h1>Patients</h1><p>Find a patient or register a new record for clinic visits.</p></div></div><div className="two-column">
          <section className="panel inner-panel"><div className="section-heading"><div><h2>Find a patient</h2><p>Search by phone number.</p></div></div><form className="search-row" onSubmit={searchPatients}><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Enter phone number" aria-label="Search by phone number"/><button className="button primary">Search</button></form><div className="patient-results">{patients.map(p => <button className={`patient-result ${selectedPatient === String(p.id) ? 'selected' : ''}`} key={p.id} onClick={() => { setSelectedPatient(String(p.id)); setNotice({ kind: 'success', text: `${p.full_name} selected for booking.` }) }}><span className="patient-avatar">{p.full_name.charAt(0).toUpperCase()}</span><span><b>{p.full_name}</b><small>{p.phone}{p.date_of_birth ? ` · DOB ${p.date_of_birth}` : ''}</small></span><span className="result-action">{selectedPatient === String(p.id) ? 'Selected' : 'Select'}</span></button>)}{patients.length === 0 && <p className="inline-hint">Search results will appear here.</p>}</div></section>
          <section className="panel inner-panel"><div className="section-heading"><div><h2>Register patient</h2><p>Possible duplicates are flagged for review.</p></div></div><form className="stack-form" onSubmit={registerPatient}><Field label="Full name"><input name="full_name" required placeholder="Patient’s full name"/></Field><Field label="Phone number"><input name="phone" required placeholder="Phone number"/></Field><Field label="Date of birth"><input name="date_of_birth" type="date"/></Field><button className="button primary" disabled={busy}>{busy ? 'Saving…' : 'Register patient'}</button></form></section>
        </div></section>}

        {page === 'schedule' && role === 'ADMIN' && <section><div className="page-heading"><div><span className="eyebrow">AVAILABILITY MANAGEMENT</span><h1>Doctor schedules</h1><p>Create weekly availability or date-specific exceptions.</p></div></div><div className="two-column">
          <form className="panel inner-panel stack-form" onSubmit={e => { e.preventDefault(); const formElement = e.currentTarget; const values = Object.fromEntries(new FormData(formElement)); run('/schedules/weekly/', { body: values, success: 'Weekly availability created.' }).then(ok => { if (ok) formElement.reset() }) }}><div className="section-heading"><div><h2>Weekly availability</h2><p>Add an available time window for a branch.</p></div></div><Field label="Doctor and branch"><select name="doctor_branch" required><option value="">Choose assignment</option>{doctors.map(d => <option key={d.id} value={d.id}>{d.label}</option>)}</select></Field><Field label="Day of week"><select name="day_of_week" required><option value="">Choose day</option>{['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((day, index) => <option key={day} value={index}>{day}</option>)}</select><small>Sunday is day 0.</small></Field><div className="field-pair"><Field label="Starts at"><input type="time" name="start_time" required/></Field><Field label="Ends at"><input type="time" name="end_time" required/></Field></div><button className="button primary" disabled={busy}>Add weekly schedule</button></form>
          <form className="panel inner-panel stack-form" onSubmit={e => { e.preventDefault(); const formElement = e.currentTarget; const values = Object.fromEntries(new FormData(formElement)); run('/schedules/exception/', { body: values, success: 'Schedule exception saved.' }).then(ok => { if (ok) formElement.reset() }) }}><div className="section-heading"><div><h2>Date exception</h2><p>Mark a doctor unavailable or set special hours.</p></div></div><Field label="Doctor and branch"><select name="doctor_branch" required><option value="">Choose assignment</option>{doctors.map(d => <option key={d.id} value={d.id}>{d.label}</option>)}</select></Field><Field label="Date"><input type="date" name="exception_date" min={TODAY()} required/></Field><Field label="Exception type"><select name="exception_type" defaultValue="UNAVAILABLE" onChange={e => { const target = e.currentTarget.form; const special = e.target.value === 'SPECIAL_HOURS'; target.querySelectorAll('[data-special-hours]').forEach(el => { el.hidden = !special; el.querySelector('input').required = special }) }}><option value="UNAVAILABLE">Unavailable all day</option><option value="SPECIAL_HOURS">Special hours</option></select></Field><div className="field-pair" data-special-hours hidden><Field label="Starts at"><input type="time" name="start_time"/></Field><Field label="Ends at"><input type="time" name="end_time"/></Field></div><Field label="Reason (optional)"><input name="reason" placeholder="Add a short note"/></Field><button className="button primary" disabled={busy}>Save exception</button></form>
        </div></section>}

        {page === 'audit' && role === 'ADMIN' && <section><div className="page-heading"><div><span className="eyebrow">ACCOUNTABILITY</span><h1>Audit log</h1><p>Recent recorded system activity.</p></div><button className="button secondary" onClick={openAudit}>Refresh</button></div><div className="panel audit-panel">{audit.length ? <div className="audit-list">{audit.map(row => <article className="audit-row" key={row.id}><span className="audit-mark"/><div className="audit-main"><b>{row.action}</b><small>{row.entity_type} · record {row.entity_id}</small>{row.changes && <pre>{JSON.stringify(row.changes, null, 2)}</pre>}</div><time>{row.created_at ? new Date(row.created_at).toLocaleString() : ''}</time></article>)}</div> : <Empty title="No audit entries" detail="Recorded system activity will appear here."/>}</div></section>}
      </div>
    </main>
    {reschedule && <div className="modal-backdrop" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) setReschedule(null) }}><form className="modal" onSubmit={submitReschedule}><button type="button" className="modal-close" onClick={() => setReschedule(null)} aria-label="Close">×</button><span className="eyebrow">CHANGE VISIT TIME</span><h2>Reschedule appointment</h2><p className="muted">Choose another available date and time for {reschedule.patient}.</p><div className="reschedule-location">{reschedule.doctor} <span>·</span> {reschedule.branch}</div>{!reschedule.doctor_branch && <p className="form-error">Could not match this appointment to an available doctor and branch option.</p>}<Field label="New date"><input name="date" type="date" min={TODAY()} value={booking.date} required onChange={e => { setBooking({ doctor_branch: String(reschedule.doctor_branch || ''), date: e.target.value, start: '' }) }}/></Field><Field label="Available time"><select name="start" required defaultValue=""><option value="">Choose a time</option>{slots.map(time => <option key={time} value={time}>{time}</option>)}</select></Field><div className="modal-actions"><button type="button" className="button quiet" onClick={() => setReschedule(null)}>Keep current time</button><button className="button primary" disabled={busy || !reschedule.doctor_branch}>Save new time</button></div></form></div>}
  </div>
}

createRoot(document.getElementById('root')).render(<App />)
