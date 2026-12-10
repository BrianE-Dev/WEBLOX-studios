// @ts-nocheck
import { useCallback, useEffect, useState } from 'react'
import { Menu, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react'
import { authRequest, clearStaffSession, staffRequest, startStaffPresence } from './lib/staffAuth.ts'
import { useThemePreference } from './components/ThemeSettings.tsx'
import ImageLibrary from './components/ImageLibrary.tsx'
import ThemeAwareLogo from './components/ThemeAwareLogo.tsx'
import PageLoadingSkeleton from './components/PageLoadingSkeleton.tsx'
import DashboardNavIcon from './components/DashboardNavIcon.tsx'
import WorkspaceAccountMenu, { WorkspaceNotificationButton } from '../components/workspace-account-menu'
import WorkspaceProfileSettings from '../components/workspace-profile-settings'
import WorkspaceMobileNav from '../components/workspace-mobile-nav'

export default function StaffDashboard() {
  const [staff, setStaff] = useState(null)
  const [page, setPage] = useState('overview')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [theme, setTheme] = useThemePreference()
  const [attendance, setAttendance] = useState(null)
  const [attendanceLoaded, setAttendanceLoaded] = useState(false)
  const [attendanceNotice, setAttendanceNotice] = useState('')
  const [attendanceError, setAttendanceError] = useState('')
  const [inbox, setInbox] = useState([])
  const [inboxError, setInboxError] = useState('')
  const [portfolio, setPortfolio] = useState(null)
  const [portfolioLoaded, setPortfolioLoaded] = useState(false)
  const [portfolioError, setPortfolioError] = useState('')

  useEffect(() => {
    if (location.hash) history.replaceState(null, '', `${location.pathname}${location.search}`)
  }, [])

  useEffect(() => {
    let current = true
    authRequest('/session').then(({ account }) => {
      if (!current) return
      if (!account || account.accountType !== 'staff') {
        clearStaffSession()
        location.replace('/sign-in')
        return
      }
      setStaff(account)
    }).catch(() => {
      if (!current) return
      clearStaffSession()
      location.replace('/sign-in')
    })
    return () => { current = false }
  }, [])

  useEffect(() => {
    if (staff) window.webloxDismissBrandedLoader?.()
  }, [staff?.id])

  useEffect(() => staff ? startStaffPresence() : undefined, [staff?.id])

  const loadInbox = useCallback(async () => {
    try {
      const { messages } = await staffRequest('/api/workspace/inbox')
      setInbox(messages)
      setInboxError('')
    } catch (error) {
      setInboxError(error.message || 'Could not load your inbox.')
    }
  }, [])

  useEffect(() => {
    if (!staff) return
    staffRequest('/api/staff/attendance').then(({ attendance: today }) => { setAttendance(today); setAttendanceLoaded(true) }).catch((error) => { setAttendanceError(error.message); setAttendanceLoaded(true) })
    staffRequest('/api/portfolios/me').then(({ portfolio: saved }) => { setPortfolio(saved); setPortfolioLoaded(true) }).catch((error) => { setPortfolioError(error.message || 'Portfolio details are temporarily unavailable.'); setPortfolioLoaded(true) })
    loadInbox()
  }, [staff?.id, loadInbox])

  const showPage = (nextPage) => {
    if (nextPage === 'portfolio') {
      location.assign('/staff-portfolio.html')
      return
    }
    const selected = ['overview', 'inbox', 'images', 'settings'].includes(nextPage) ? nextPage : 'overview'
    setPage(selected)
    if (selected === 'inbox') loadInbox()
    requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: 'smooth' }))
  }

  const handleSidebarItem = (nextPage) => {
    setSidebarOpen(false)
    showPage(nextPage)
  }

  const updateAttendance = async (action) => {
    setAttendanceNotice('')
    setAttendanceError('')
    try {
      const { attendance: updated } = await staffRequest('/api/staff/attendance', action
        ? { method: 'POST', body: JSON.stringify({ action }) }
        : {})
      setAttendance(updated)
      setAttendanceNotice(action === 'clock_in' ? 'Clock-in recorded.' : action === 'clock_out' ? 'Clock-out recorded.' : '')
    } catch (error) {
      setAttendanceError(error.message || 'Could not update attendance.')
    }
  }

  const markAsRead = async (messageId) => {
    try {
      await staffRequest(`/api/workspace/inbox/${encodeURIComponent(messageId)}/read`, { method: 'POST' })
      await loadInbox()
    } catch (error) {
      setInboxError(error.message || 'Could not update this message.')
    }
  }

  const signOut = async () => {
    await authRequest('/logout', { method: 'POST' }).catch(() => {})
    clearStaffSession()
    location.assign('/sign-in')
  }

  if (!staff) return <PageLoadingSkeleton label="Loading staff dashboard" />

  const unreadCount = inbox.filter((message) => !message.readAt).length
  const portfolioDraft = portfolio?.draft || {}
  const portfolioProgress = [portfolioDraft.name && portfolioDraft.title, portfolioDraft.biography, portfolioDraft.skills?.length, portfolioDraft.projects?.length, portfolioDraft.experience?.length, portfolioDraft.education?.length]
  const completion = Math.round((portfolioProgress.filter(Boolean).length / portfolioProgress.length) * 100)

  return (
    <main className={`staff-dash${sidebarCollapsed ? ' is-collapsed' : ''}`}>
      <header className="dash-head">
        <button className="workspace-sidebar-toggle workspace-rail-toggle" type="button" onClick={() => { if (matchMedia('(max-width: 800px)').matches) setSidebarOpen((value) => !value); else setSidebarCollapsed((value) => !value) }} aria-label={sidebarOpen ? 'Close navigation' : sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'} title={sidebarOpen ? 'Close navigation' : sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}><span className="workspace-desktop-sidebar-icon">{sidebarCollapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}</span><span className="workspace-mobile-nav-icon">{sidebarOpen ? <X size={18} /> : <Menu size={18} />}</span></button>
        <h1 className="workspace-topbar-title">{page === 'overview' ? 'Overview' : page === 'inbox' ? 'Inbox' : page === 'portfolio' ? 'Portfolio builder' : page === 'images' ? 'My files' : 'Settings'}</h1>
        <div className="dash-actions">
          <WorkspaceNotificationButton unreadCount={unreadCount} onClick={() => handleSidebarItem('inbox')} />
          {staff && <WorkspaceAccountMenu account={staff} roleLabel={staff.role || 'Staff'} onOpenProfileSettings={() => showPage('settings')} onSignOut={signOut} />}
        </div>
      </header>

      <aside id="staffSidebar" className={`dash-panel${sidebarOpen ? ' is-open' : ''}`}>
        <div className="dashboard-sidebar-content" id="staffSidebarContent">
        <a href="/" className="staff-sidebar-brand"><ThemeAwareLogo alt="" small /><span className="workspace-sidebar-copy"><b>webloxel</b><small>STAFF WORKSPACE</small></span></a>
        <div className="dash-sidebar-profile">
          <span className="eyebrow">SIGNED IN AS</span>
          <strong>{staff.name || 'Staff member'}</strong>
          <small>{staff.role} · {staff.email}</small>
        </div>
        <nav className="dash-nav" aria-label="Staff dashboard navigation">
          <button className={page === 'overview' ? 'active' : ''} aria-label="Overview" title="Overview" aria-current={page === 'overview' ? 'page' : undefined} type="button" onClick={() => handleSidebarItem('overview')}><DashboardNavIcon name="overview" /><span className="dashboard-nav-label">Overview</span></button>
          <button className={page === 'inbox' ? 'active' : ''} aria-label="Inbox" title="Inbox" aria-current={page === 'inbox' ? 'page' : undefined} type="button" onClick={() => handleSidebarItem('inbox')}><DashboardNavIcon name="inbox" /><span className="dashboard-nav-label">Inbox</span><span className={`inbox-unread${unreadCount ? '' : ' hidden'}`} aria-label={`${unreadCount} unread messages`}>{unreadCount > 99 ? '99+' : unreadCount}</span></button>
          <button className={page === 'portfolio' ? 'active' : ''} aria-label="Portfolio builder" title="Portfolio builder" aria-current={page === 'portfolio' ? 'page' : undefined} type="button" onClick={() => handleSidebarItem('portfolio')}><DashboardNavIcon name="portfolio" /><span className="dashboard-nav-label">Portfolio builder</span></button>
          <button className={page === 'images' ? 'active' : ''} aria-label="My files" title="My files" aria-current={page === 'images' ? 'page' : undefined} type="button" onClick={() => handleSidebarItem('images')}><DashboardNavIcon name="images" /><span className="dashboard-nav-label">My files</span></button>
          <button className={page === 'settings' ? 'active' : ''} aria-label="Settings" title="Settings" aria-current={page === 'settings' ? 'page' : undefined} type="button" onClick={() => handleSidebarItem('settings')}><DashboardNavIcon name="settings" /><span className="dashboard-nav-label">Settings</span></button>
        </nav>
        <section className="dash-attendance" aria-label="Attendance">
          <span className="eyebrow">TODAY’S ATTENDANCE</span>
          <p>{attendance ? `Clock in: ${attendance.clockInAt ? new Date(attendance.clockInAt).toLocaleTimeString() : 'not recorded'} · Clock out: ${attendance.clockOutAt ? new Date(attendance.clockOutAt).toLocaleTimeString() : 'not recorded'}` : attendanceError || (attendanceLoaded ? 'No attendance recorded today.' : 'Loading attendance…')}</p>
          <div className="dash-clock-actions">
            <button className="button" type="button" onClick={() => updateAttendance('clock_in')}>Clock in</button>
            <button className="button secondary" type="button" onClick={() => updateAttendance('clock_out')}>Clock out</button>
          </div>
          {attendanceNotice && <p className="dash-notice" role="status">{attendanceNotice}</p>}
          {attendanceError && <p className="dash-error" role="alert">{attendanceError}</p>}
        </section>
        </div>
      </aside>

      <div className="dash-main-content">

      <section className="dash-hero">
        <div><span className="eyebrow">STAFF DASHBOARD</span><h1>Welcome, {staff.name?.split(' ')[0] || 'Staff member'}.</h1><p>Your studio work and professional portfolio live here.</p></div>
        <span className="dash-role">{(staff.role || 'STAFF').toUpperCase()}</span>
      </section>

      {page === 'overview' && <section className="workspace-kpis" aria-label="Workspace snapshot">
        <article><span>Portfolio completion</span><b>{completion}%</b><small>Profile and work details</small></article>
        <article><span>Unread messages</span><b>{unreadCount}</b><small>Team announcements and reports</small></article>
        <article><span>Today’s attendance</span><b>{attendance?.clockInAt ? 'Clocked in' : 'Not started'}</b><small>{attendance?.clockInAt ? new Date(attendance.clockInAt).toLocaleTimeString() : 'Record your start of day'}</small></article>
      </section>}

      {page === 'overview' && (
        <section id="overview" className="dash-grid" aria-label="Overview">
          <article className="dash-panel"><span className="eyebrow">YOUR PROFILE</span><h2>{staff.name || 'Staff member'}</h2><p>{staff.role} · {staff.email}</p>
            {portfolioError ? <div className="dash-muted">{portfolioError}</div> : portfolio ? <div className="dash-muted"><strong>{portfolio.status === 'published' ? 'Published' : portfolio.status === 'unpublished' ? 'Unpublished' : 'Draft'}</strong><p>Portfolio completion: {completion}%</p><p>Last saved: {portfolio.updatedAt ? new Date(portfolio.updatedAt).toLocaleString() : 'Not saved yet'}</p>{portfolio.status === 'published' && portfolio.slug && <a className="dash-public-link" href={`/portfolio.html?slug=${encodeURIComponent(portfolio.slug)}`} target="_blank" rel="noopener noreferrer">Open public portfolio →</a>}<button className="button secondary dash-secondary dash-edit-portfolio" type="button" onClick={() => showPage('portfolio')}>Edit portfolio</button></div> : portfolioLoaded ? <div className="dash-muted">Your portfolio is empty. Add your profile and work to get started.</div> : <div className="dash-muted">Loading portfolio…</div>}
          </article>
          <article className="dash-panel"><span className="eyebrow">PROFESSIONAL PORTFOLIO</span><h2>Show the work you do.</h2><p>Build a simple portfolio with your introduction, skills, and selected projects. Save it and share your link.</p><button className="button" type="button" onClick={() => showPage('portfolio')}>Open portfolio builder →</button></article>
        </section>
      )}

      {page === 'inbox' && (
        <section id="inbox" className="dash-panel" aria-label="Workspace inbox">
          <span className="eyebrow">WORKSPACE INBOX</span><h2>Reports and announcements</h2>
          {inboxError ? <p className="dash-error" role="alert">{inboxError}</p> : <p>{unreadCount ? `${unreadCount} unread message(s)` : 'You’re up to date.'}</p>}
          {!inboxError && inbox.length === 0 && <div className="dash-muted">Reports and announcements will appear here.</div>}
          {inbox.map((message) => <article className="dash-muted inbox-message" key={message.id}><b>{message.subject}</b><p>{message.type === 'announcement' ? 'Announcement' : 'Weekly report'} · {message.senderName} · {new Date(message.createdAt).toLocaleString()}</p><p className="inbox-message-body">{message.body}</p>{!message.readAt && <button className="button secondary dash-secondary" type="button" onClick={() => markAsRead(message.id)}>Mark as read</button>}</article>)}
        </section>
      )}

      {page === 'settings' && staff && <div id="settings" className="dash-settings"><WorkspaceProfileSettings account={staff} roleLabel={staff.role || 'Staff'} theme={theme} onThemeChange={setTheme} onAccountChange={(updates) => setStaff((current) => current ? { ...current, ...updates } : current)} /></div>}
      {page === 'images' && <div id="images"><ImageLibrary /></div>}
      </div>
      {staff && <WorkspaceMobileNav items={[
        { id: 'overview', label: 'Overview', icon: <DashboardNavIcon name="overview" />, onSelect: () => showPage('overview') },
        { id: 'inbox', label: 'Inbox', icon: <DashboardNavIcon name="inbox" />, onSelect: () => showPage('inbox') },
        { id: 'portfolio', label: 'Portfolio', icon: <DashboardNavIcon name="portfolio" />, onSelect: () => showPage('portfolio') },
        { id: 'images', label: 'My files', icon: <DashboardNavIcon name="images" />, onSelect: () => showPage('images') },
        { id: 'settings', label: 'Settings', icon: <DashboardNavIcon name="settings" />, onSelect: () => showPage('settings') },
      ]} activeId={page} />}
    </main>
  )
}
