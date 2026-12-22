// @ts-nocheck
import { useCallback, useEffect, useState } from 'react'
import { Menu, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react'
import { authRequest, clearStaffSession, staffRequest } from './lib/staffAuth.ts'
import { useThemePreference } from './components/ThemeSettings.tsx'
import ImageLibrary from './components/ImageLibrary.tsx'
import ThemeAwareLogo from './components/ThemeAwareLogo.tsx'
import LoginLogo from '../components/login-logo'
import PageLoadingSkeleton from './components/PageLoadingSkeleton.tsx'
import DashboardNavIcon from './components/DashboardNavIcon.tsx'
import WorkspaceAccountMenu, { WorkspaceNotificationButton } from '../components/workspace-account-menu'
import WorkspaceProfileSettings from '../components/workspace-profile-settings'
import WorkspaceMobileNav from '../components/workspace-mobile-nav'

function getInternTitle(role) {
  const value = String(role || '').trim()
  if (!value) return 'Intern'
  return /\bintern\b/i.test(value) ? value : `${value} Intern`
}

export default function InternPortal() {
  const [intern, setIntern] = useState(null)
  const [sessionChecked, setSessionChecked] = useState(false)
  const [loginNotice, setLoginNotice] = useState('')
  const [loginBusy, setLoginBusy] = useState(false)
  const [checkins, setCheckins] = useState([])
  const [drafts, setDrafts] = useState({ morning: '', evening: '' })
  const [inbox, setInbox] = useState([])
  const [certificates, setCertificates] = useState([])
  const [portalNotice, setPortalNotice] = useState('')
  const [portalError, setPortalError] = useState('')
  const [busySlot, setBusySlot] = useState('')
  const [page, setPage] = useState('dashboard')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [theme, setTheme] = useThemePreference()
  const [mobileActiveId, setMobileActiveId] = useState('dashboard')
  const internTitle = getInternTitle(intern?.role)

  const showInternPage = (next) => {
    setPage(next)
    setMobileActiveId(next)
    requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: 'smooth' }))
  }

  const handleSidebarItem = (next) => {
    setSidebarOpen(false)
    showInternPage(next)
  }

  const loadCheckins = useCallback(async () => {
    const { checkins: entries } = await staffRequest('/api/intern/me/checkins')
    setCheckins(entries)
    const today = new Date().toISOString().slice(0, 10)
    const current = entries.find((entry) => String(entry.date).slice(0, 10) === today)
    setDrafts({ morning: current?.morning || '', evening: current?.evening || '' })
  }, [])

  const loadInbox = useCallback(async () => {
    const { messages } = await staffRequest('/api/workspace/inbox')
    setInbox(messages)
  }, [])

  const loadCertificates = useCallback(async () => {
    const { certificates: issued } = await staffRequest('/api/intern/me/certificates')
    setCertificates(issued)
  }, [])

  useEffect(() => {
    let active = true
    authRequest('/session').then(({ account }) => {
      if (!active) return
      if (account?.accountType === 'intern') setIntern(account)
      else clearStaffSession()
      setSessionChecked(true)
    }).catch(() => { clearStaffSession(); setSessionChecked(true) })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (sessionChecked) window.webloxDismissBrandedLoader?.()
  }, [sessionChecked])

  useEffect(() => {
    if (!intern) return
    setPortalError('')
    Promise.all([loadCheckins(), loadInbox(), loadCertificates()]).catch((error) => setPortalError(error.message || 'Could not load your workspace.'))
  }, [intern?.id, loadCheckins, loadInbox, loadCertificates])

  const signIn = async (event) => {
    event.preventDefault()
    const form = event.currentTarget
    setLoginNotice('')
    setLoginBusy(true)
    try {
      const { account } = await authRequest('/login', {
        method: 'POST',
        body: JSON.stringify({ email: form.elements.email.value.trim().toLowerCase(), password: form.elements.password.value }),
      })
      if (account?.accountType !== 'intern') {
        await authRequest('/logout', { method: 'POST' }).catch(() => {})
        throw new Error('This account is not an intern account.')
      }
      window.webloxShowBrandedLoader?.('/intern-portal.html')
      location.assign('/intern-portal.html')
    } catch (error) {
      setLoginNotice(error.message || 'Could not sign in.')
    } finally {
      setLoginBusy(false)
    }
  }

  const submitCheckin = async (event, slot) => {
    event.preventDefault()
    setBusySlot(slot)
    setPortalNotice('')
    setPortalError('')
    try {
      await staffRequest('/api/intern/me/checkins', {
        method: 'POST',
        body: JSON.stringify({ slot, text: drafts[slot] }),
      })
      setPortalNotice(`${slot} check-in saved.`)
      await loadCheckins()
    } catch (error) {
      setPortalError(error.message || 'Could not save your check-in.')
    } finally {
      setBusySlot('')
    }
  }

  const markRead = async (messageId) => {
    setPortalError('')
    try {
      await staffRequest(`/api/workspace/inbox/${encodeURIComponent(messageId)}/read`, { method: 'POST' })
      await loadInbox()
    } catch (error) {
      setPortalError(error.message || 'Could not mark the message as read.')
    }
  }

  const signOut = async () => {
    await authRequest('/logout', { method: 'POST' }).catch(() => {})
    clearStaffSession()
    location.assign('/sign-in')
  }

  const updateDraft = (slot, value) => setDrafts((current) => ({ ...current, [slot]: value }))

  return (
    !sessionChecked ? <PageLoadingSkeleton label="Loading intern portal" /> :
    <main className={`intern-shell${intern ? ' has-sidebar' : ''}${sidebarCollapsed ? ' is-collapsed' : ''}`}>
      {!intern ? (
        <section className="intern-card intern-login"><a className="intern-brand" href="/"><LoginLogo className="public-brand-mark" /> webloxel</a><span className="eyebrow">webloxel INTERNSHIP PROGRAM</span><h1>Intern sign in</h1><p>Use the email and temporary password provided by your administrator.</p>
          <form className="intern-form" onSubmit={signIn}><label>Email address<input name="email" type="email" autoComplete="username" required /></label><label>Password<input name="password" type="password" autoComplete="current-password" required /></label><button className="button" type="submit" disabled={loginBusy}>{loginBusy ? 'Signing in…' : 'Sign in'}</button></form>
          {loginNotice && <div className="intern-notice" role="alert">{loginNotice}</div>}
        </section>
      ) : (
        <>
          <aside className={`intern-sidebar${sidebarOpen ? ' is-open' : ''}`}>
            <div className="dashboard-sidebar-content" id="internSidebarContent">
            <a className="intern-brand" href="/"><ThemeAwareLogo alt="" small /> <span className="workspace-sidebar-copy">webloxel<small>INTERNSHIP PORTAL</small></span></a>
            <div className="intern-profile">
              <div className="intern-avatar">{intern.profilePhotoUrl ? <img src={intern.profilePhotoUrl} alt={`${intern.name}'s profile`} /> : <span>{intern.name?.trim()?.[0]?.toUpperCase() || 'I'}</span>}</div>
              <b>{intern.name}</b><small>{internTitle}</small>
            </div>
            <nav className="intern-side-nav" aria-label="Intern dashboard navigation">
              <button className={page === 'dashboard' ? 'active' : ''} aria-label="Dashboard" title="Dashboard" type="button" onClick={() => handleSidebarItem('dashboard')}><DashboardNavIcon name="dashboard" /><span className="dashboard-nav-label">Dashboard</span></button>
              <button className={page === 'images' ? 'active' : ''} aria-label="My files" title="My files" type="button" onClick={() => handleSidebarItem('images')}><DashboardNavIcon name="images" /><span className="dashboard-nav-label">My files</span></button>
              <button className={page === 'settings' ? 'active' : ''} aria-label="Settings" title="Settings" type="button" onClick={() => handleSidebarItem('settings')}><DashboardNavIcon name="settings" /><span className="dashboard-nav-label">Settings</span></button>
            </nav>
            </div>
          </aside>
          <div className="intern-main-content">
          <header className="intern-card intern-head"><button className="workspace-sidebar-toggle workspace-rail-toggle intern-mobile-nav-toggle" type="button" onClick={() => { if (matchMedia('(max-width: 800px)').matches) setSidebarOpen((value) => !value); else setSidebarCollapsed((value) => !value) }} aria-label={sidebarOpen ? 'Close navigation' : sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'} title={sidebarOpen ? 'Close navigation' : sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}><span className="workspace-desktop-sidebar-icon">{sidebarCollapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}</span><span className="workspace-mobile-nav-icon">{sidebarOpen ? <X size={18} /> : <Menu size={18} />}</span></button><div className="workspace-page-heading"><h1>{page === 'images' ? `${internTitle} Files` : page === 'settings' ? `${internTitle} Settings` : `${internTitle} Dashboard`}</h1></div><div className="workspace-header-actions"><WorkspaceNotificationButton unreadCount={inbox.filter((item) => !item.readAt).length} onClick={() => { if (page !== 'dashboard') showInternPage('dashboard'); requestAnimationFrame(() => document.getElementById('workspace-inbox')?.scrollIntoView({ behavior: 'smooth', block: 'start' })) }} />{intern && <WorkspaceAccountMenu account={intern} roleLabel={internTitle} onOpenProfileSettings={() => showInternPage('settings')} onSignOut={signOut} />}</div></header>
          {page === 'dashboard' && <>
          <section className="workspace-kpis" aria-label="Internship snapshot">
            <article><span>Unread updates</span><b>{inbox.filter((item) => !item.readAt).length}</b><small>Messages from your team</small></article>
            <article><span>Check-ins submitted</span><b>{checkins.length}</b><small>Progress updates on record</small></article>
            <article><span>Certificates</span><b>{certificates.length}</b><small>Credentials issued to you</small></article>
          </section>
          <section id="workspace-inbox" className="intern-card"><span className="eyebrow">WORKSPACE INBOX</span><h2>Reports and announcements</h2><p>{inbox.filter((item) => !item.readAt).length ? `${inbox.filter((item) => !item.readAt).length} unread message(s)` : 'You’re up to date.'}</p>
            {inbox.length === 0 ? <div className="intern-empty">Reports and announcements will appear here.</div> : inbox.map((item) => <article className="intern-row" key={item.id}><b>{item.subject}</b><small>{item.type === 'announcement' ? 'Announcement' : 'Weekly report'} · {item.senderName} · {new Date(item.createdAt).toLocaleString()}</small><p>{item.body}</p>{!item.readAt && <button className="button secondary" type="button" onClick={() => markRead(item.id)}>Mark as read</button>}</article>)}
          </section>
          {(['morning', 'evening']).map((slot) => <section id={`intern-checkin-${slot}`} className="intern-card" key={slot}><span className="eyebrow">{slot === 'morning' ? 'START OF DAY' : 'END OF DAY'}</span><h2>{slot === 'morning' ? 'Morning check-in' : 'Evening check-in'}</h2>
            <form className="intern-form" onSubmit={(event) => submitCheckin(event, slot)}><label>{slot === 'morning' ? 'What are you focusing on today?' : 'What did you complete, and what needs follow-up?'}<textarea name="text" rows="4" maxLength="3000" required value={drafts[slot]} onChange={(event) => updateDraft(slot, event.target.value)} /></label><button className="button" type="submit" disabled={busySlot === slot}>{busySlot === slot ? 'Saving…' : drafts[slot] ? `Update ${slot} check-in` : `Submit ${slot} check-in`}</button></form>
          </section>)}
          <section className="intern-card"><span className="eyebrow">YOUR ACTIVITY</span><h2>Previous check-ins</h2>
            {checkins.length === 0 ? <div className="intern-empty">Your submitted check-ins will appear here.</div> : checkins.map((entry) => <article className="intern-row" key={String(entry.date)}><small>{String(entry.date).slice(0, 10)}</small><div>Morning: {entry.morning || 'Not submitted'}</div><div>Evening: {entry.evening || 'Not submitted'}</div></article>)}
          </section>
          <section id="intern-certificates" className="intern-card"><span className="eyebrow">YOUR CREDENTIALS</span><h2>Certificates of internship</h2><p>Certificates issued by the webloxel master administrator are available here to view, share, and download.</p>{certificates.length ? <div className="intern-certificate-list">{certificates.map((certificate) => <article className="intern-certificate-card" key={certificate.id}><img src={certificate.imageUrl} alt={`Certificate of internship for ${certificate.certificateData.name}`} /><div><b>{certificate.certificateData.name}</b><small>{certificate.certificateData.track} · Issued {certificate.certificateData.issuedAt}</small><code>Credential ID: {certificate.credentialId}</code><label>Certificate image URL<input readOnly value={new URL(certificate.imageUrl, location.origin).href} onFocus={(event) => event.currentTarget.select()} /></label><a className="button" href={certificate.pdfUrl}>Download certificate PDF</a></div></article>)}</div> : <div className="intern-empty">No certificate has been issued to your account yet.</div>}</section>
          {portalError && <div className="intern-notice" role="alert">{portalError}</div>}
          {portalNotice && <div className="intern-notice success" role="status">{portalNotice}</div>}
          </>}
          {page === 'images' && <ImageLibrary />}
          {page === 'settings' && intern && <WorkspaceProfileSettings account={intern} roleLabel={internTitle} theme={theme} onThemeChange={setTheme} onAccountChange={(updates) => setIntern((current) => current ? { ...current, ...updates } : current)} />}
          </div>
        </>
      )}
      {intern && <WorkspaceMobileNav items={[
        { id: 'dashboard', label: 'Dashboard', icon: <DashboardNavIcon name="dashboard" />, onSelect: () => showInternPage('dashboard') },
        { id: 'checkins', label: 'Check-ins', icon: <DashboardNavIcon name="history" />, onSelect: () => { showInternPage('dashboard'); setMobileActiveId('checkins'); requestAnimationFrame(() => document.getElementById('intern-checkin-morning')?.scrollIntoView({ behavior: 'smooth', block: 'start' })) } },
        { id: 'inbox', label: 'Inbox', icon: <DashboardNavIcon name="inbox" />, onSelect: () => { showInternPage('dashboard'); setMobileActiveId('inbox'); requestAnimationFrame(() => document.getElementById('workspace-inbox')?.scrollIntoView({ behavior: 'smooth', block: 'start' })) } },
        { id: 'images', label: 'My files', icon: <DashboardNavIcon name="images" />, onSelect: () => showInternPage('images') },
        { id: 'settings', label: 'Settings', icon: <DashboardNavIcon name="settings" />, onSelect: () => showInternPage('settings') },
        { id: 'certificates', label: 'Certificates', icon: <DashboardNavIcon name="certificates" />, onSelect: () => { showInternPage('dashboard'); setMobileActiveId('certificates'); requestAnimationFrame(() => document.getElementById('intern-certificates')?.scrollIntoView({ behavior: 'smooth', block: 'start' })) } },
      ]} activeId={mobileActiveId} />}
    </main>
  )
}
