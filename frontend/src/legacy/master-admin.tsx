// @ts-nocheck
﻿import { useCallback, useEffect, useState } from 'react'
import { authRequest, clearStaffSession, saveStaffSession } from './lib/staffAuth.ts'
import { PanelLeftClose, PanelLeftOpen, RefreshCw } from 'lucide-react'
import { useThemePreference } from './components/ThemeSettings.tsx'
import ThemeAwareLogo from './components/ThemeAwareLogo.tsx'
import PageLoadingSkeleton from './components/PageLoadingSkeleton.tsx'
import DashboardNavIcon from './components/DashboardNavIcon.tsx'
import { uploadWorkspaceFile } from './lib/imageLibrary.ts'
import WorkspaceAccountMenu, { WorkspaceNotificationButton } from '../components/workspace-account-menu'
import WorkspaceProfileSettings from '../components/workspace-profile-settings'
import WorkspaceMobileNav from '../components/workspace-mobile-nav'

const workspaceRoleLabels = { admin: 'Administrator', staff: 'Staff member', intern: 'Intern', marketer: 'Digital marketer', marketing_lead: 'Marketing team lead', master_admin: 'Master administrator' }
const assignableWorkspaceRoles = Object.entries(workspaceRoleLabels).filter(([value]) => value !== 'master_admin')
const fmt = (value) => value ? new Date(value).toLocaleString() : '—'
const date = (value) => value ? new Date(value).toLocaleDateString() : '—'
async function adminRequest(path, options = {}) {
  const response = await fetch(path, { ...options, credentials: 'include', headers: { 'content-type': 'application/json', ...options.headers } })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.error || 'Request failed.')
  return data
}

function Notice({ children, success = false, warning = false }) {
  return <p className={`master-notice${success ? ' success' : warning ? ' warning' : ''}`} role="status">{children}</p>
}

export default function MasterAdmin() {
  const [account, setAccount] = useState(null)
  const [loginReady, setLoginReady] = useState(false)
  const [page, setPage] = useState('overview')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [loginNotice, setLoginNotice] = useState('')
  const [loginBusy, setLoginBusy] = useState(false)
  const [staff, setStaff] = useState([])
  const [onlineStaff, setOnlineStaff] = useState(null)
  const [onlineStaffError, setOnlineStaffError] = useState('')
  const [selectedAttendancePerson, setSelectedAttendancePerson] = useState(null)
  const [selectedAttendanceHistory, setSelectedAttendanceHistory] = useState([])
  const [attendanceHistoryLoading, setAttendanceHistoryLoading] = useState(false)
  const [attendanceHistoryError, setAttendanceHistoryError] = useState('')
  const [interns, setInterns] = useState([])
  const [admins, setAdmins] = useState([])
  const [users, setUsers] = useState([])
  const [roleUsersLoaded, setRoleUsersLoaded] = useState(false)
  const [roleUsersError, setRoleUsersError] = useState('')
  const [selectedRoleUserId, setSelectedRoleUserId] = useState('')
  const [selectedRole, setSelectedRole] = useState('')
  const [roleDrafts, setRoleDrafts] = useState({})
  const [userSearch, setUserSearch] = useState('')
  const [userRoleFilter, setUserRoleFilter] = useState('all')
  const [userStatusFilter, setUserStatusFilter] = useState('all')
  const [roleAssignmentBusy, setRoleAssignmentBusy] = useState(false)
  const [roleConfirmOpen, setRoleConfirmOpen] = useState(false)
  const [roleAssignmentNotice, setRoleAssignmentNotice] = useState({ text: '', success: false })
  const [applications, setApplications] = useState([])
  const [enquiries, setEnquiries] = useState([])
  const [enquiriesError, setEnquiriesError] = useState('')
  const [applicantNotice, setApplicantNotice] = useState('')
  const [internshipTracks, setInternshipTracks] = useState([])
  const [trackToRemove, setTrackToRemove] = useState(null)
  const [trackNotice, setTrackNotice] = useState({ text: '', success: false })
  const [trackBusy, setTrackBusy] = useState('')
  const [activity, setActivity] = useState({ staffActivity: [], internCheckins: [], audit: [] })
  const [workspace, setWorkspace] = useState({ recipients: [], sentMessages: [] })
  const [marketingNotifications, setMarketingNotifications] = useState([])
  const [staffInviteRole, setStaffInviteRole] = useState('')
  const [staffInvite, setStaffInvite] = useState(null)
  const [staffInviteNotice, setStaffInviteNotice] = useState('')
  const [staffInviteEmailSent, setStaffInviteEmailSent] = useState(false)
  const [staffInviteBusy, setStaffInviteBusy] = useState(false)
  const [notice, setNotice] = useState({ text: '', success: false })
  const [lastSyncedAt, setLastSyncedAt] = useState(null)
  const [syncHasErrors, setSyncHasErrors] = useState(false)
  const [messageNotice, setMessageNotice] = useState('')
  const [selectedRecipients, setSelectedRecipients] = useState([])
  const [messageBusy, setMessageBusy] = useState(false)
  const [theme, setTheme] = useThemePreference()
  const [certificates, setCertificates] = useState([])
  const [certificateNotice, setCertificateNotice] = useState('')
  const [certificateBusy, setCertificateBusy] = useState(false)
  const [certificateSignatures, setCertificateSignatures] = useState({ signature1Url: '', signature2Url: '' })

  useEffect(() => { document.documentElement.dataset.theme = localStorage.getItem('weblox-theme') || 'dark' }, [])
  useEffect(() => {
    if (!trackToRemove) return
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !trackBusy) setTrackToRemove(null)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [trackToRemove, trackBusy])

  const refreshStaff = useCallback(async () => setStaff((await adminRequest('/api/admin/staff')).staff), [])
  const refreshOnlineStaff = useCallback(async () => {
    try {
      const result = await adminRequest('/api/admin/staff/online')
      setOnlineStaff(result.staff || [])
      setOnlineStaffError('')
      return true
    } catch {
      setOnlineStaff(null)
      setOnlineStaffError('Online staff could not be loaded. Check the server session and try Refresh.')
      return false
    }
  }, [])
  const openAttendanceHistory = useCallback(async (person) => {
    setSelectedAttendancePerson(person)
    setSelectedAttendanceHistory([])
    setAttendanceHistoryError('')
    setAttendanceHistoryLoading(true)
    try {
      const result = await adminRequest(`/api/admin/staff/${encodeURIComponent(person.id)}/attendance`)
      setSelectedAttendanceHistory(result.history || [])
    } catch (error) {
      setAttendanceHistoryError(error.message || 'Could not load attendance history.')
    } finally {
      setAttendanceHistoryLoading(false)
    }
  }, [])
  const refreshInterns = useCallback(async () => setInterns((await adminRequest('/api/admin/interns')).interns), [])
  const refreshAdmins = useCallback(async () => setAdmins((await adminRequest('/api/admin/admins')).admins), [])
  const refreshRoleUsers = useCallback(async () => {
    try {
      const { users: records } = await adminRequest('/api/admin/users')
      setUsers(records || [])
      setRoleUsersLoaded(true)
      setRoleUsersError('')
    } catch (error) {
      setRoleUsersLoaded(true)
      setRoleUsersError(error.message || 'Could not load user accounts. Use Refresh data to try again.')
      throw error
    }
  }, [])
  const refreshApplicants = useCallback(async () => setApplications((await adminRequest('/api/admin/internship-applications')).applications), [])
  const refreshEnquiries = useCallback(async () => {
    try {
      const result = await adminRequest('/api/admin/enquiries')
      setEnquiries(result.enquiries || [])
      setEnquiriesError('')
    } catch (error) {
      setEnquiriesError(error.message || 'Project enquiries could not be loaded.')
      throw error
    }
  }, [])
  const refreshInternshipTracks = useCallback(async () => setInternshipTracks((await adminRequest('/api/admin/internship-tracks')).tracks), [])
  const refreshCertificates = useCallback(async () => setCertificates((await adminRequest('/api/admin/certificates')).certificates), [])
  const refreshActivity = useCallback(async () => {
    const data = await adminRequest('/api/admin/activity')
    setActivity({ staffActivity: data.staffActivity || [], internCheckins: data.internCheckins || [], audit: data.audit || [] })
  }, [])
  const refreshWorkspace = useCallback(async () => setWorkspace(await adminRequest('/api/admin/workspace/recipients')), [])
  const refreshNotifications = useCallback(async () => setMarketingNotifications((await adminRequest('/api/marketing/notifications')).notifications || []), [])

  const loadAll = useCallback(async () => {
    const results = await Promise.allSettled([refreshStaff(), refreshOnlineStaff(), refreshInterns(), refreshAdmins(), refreshRoleUsers(), refreshApplicants(), refreshEnquiries(), refreshInternshipTracks(), refreshActivity(), refreshWorkspace(), refreshCertificates(), refreshNotifications()])
    const error = results.find((result) => result.status === 'rejected')
    const hasErrors = Boolean(error) || results.some((result) => result.status === 'fulfilled' && result.value === false)
    setSyncHasErrors(hasErrors)
    if (!hasErrors) setLastSyncedAt(new Date())
    if (error) setNotice({ text: error.reason?.message || 'Some administrator data could not be loaded.', success: false })
  }, [refreshStaff, refreshOnlineStaff, refreshInterns, refreshAdmins, refreshRoleUsers, refreshApplicants, refreshEnquiries, refreshInternshipTracks, refreshActivity, refreshWorkspace, refreshCertificates, refreshNotifications])

  useEffect(() => {
    let active = true
    authRequest('/session').then(async ({ account: current }) => {
      if (!active) return
      if (current?.accountType !== 'master_admin') {
        await authRequest('/logout', { method: 'POST' }).catch(() => {})
        clearStaffSession()
        location.replace('/sign-in')
        return
      }
      saveStaffSession(current)
      setAccount(current)
      setLoginReady(true)
    }).catch(() => { if (active) { clearStaffSession(); location.replace('/sign-in') } })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (loginReady) window.webloxDismissBrandedLoader?.()
  }, [loginReady])

  useEffect(() => {
    if (!loginReady) return undefined
    let active = true
    loadAll().then(() => { if (!active) return })
    const refreshLiveData = async () => {
      const results = await Promise.allSettled([refreshStaff(), refreshOnlineStaff(), refreshInterns(), refreshAdmins(), refreshRoleUsers(), refreshApplicants(), refreshEnquiries(), refreshInternshipTracks(), refreshActivity(), refreshWorkspace(), refreshCertificates(), refreshNotifications()])
      if (!active) return
      const hasErrors = results.some((result) => result.status === 'rejected' || (result.status === 'fulfilled' && result.value === false))
      setSyncHasErrors(hasErrors)
      if (!hasErrors) setLastSyncedAt(new Date())
    }
    const timer = setInterval(() => { void refreshLiveData() }, 15_000)
    return () => { active = false; clearInterval(timer) }
  }, [loginReady, loadAll, refreshStaff, refreshInterns, refreshAdmins, refreshRoleUsers, refreshApplicants, refreshEnquiries, refreshInternshipTracks, refreshActivity, refreshWorkspace, refreshCertificates, refreshNotifications])

  useEffect(() => {
    if (!loginReady) return undefined
    refreshOnlineStaff()
    const timer = setInterval(refreshOnlineStaff, 15_000)
    const onFocus = () => refreshOnlineStaff()
    window.addEventListener('focus', onFocus)
    return () => { clearInterval(timer); window.removeEventListener('focus', onFocus) }
  }, [loginReady, refreshOnlineStaff])

  useEffect(() => {
    if (location.hash) history.replaceState(null, '', `${location.pathname}${location.search}`)
  }, [])

  const showPage = (next) => {
    setPage(next)
    if (next === 'applicants') refreshApplicants().catch((error) => setNotice({ text: error.message, success: false }))
    if (next === 'tracks') refreshInternshipTracks().catch((error) => setTrackNotice({ text: error.message, success: false }))
    if (next === 'history') refreshWorkspace().catch((error) => setMessageNotice(error.message))
    requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: 'smooth' }))
  }

  const handleSidebarItem = (event, key) => {
    event.preventDefault()
    setSidebarOpen(false)
    showPage(key)
  }

  const signIn = async (event) => {
    event.preventDefault(); setLoginBusy(true); setLoginNotice('')
    const form = event.currentTarget
    try {
      const { account: current } = await authRequest('/login', { method: 'POST', body: JSON.stringify({ email: form.elements.email.value.trim().toLowerCase(), password: form.elements.password.value }) })
      if (current.accountType !== 'master_admin') {
        await authRequest('/logout', { method: 'POST' }).catch(() => {})
        clearStaffSession()
        throw new Error('This login is not a master administrator account.')
      }
      saveStaffSession(current); setAccount(current); setLoginReady(true)
      window.webloxShowBrandedLoader?.()
      location.assign('/master-admin.html')
    } catch (error) { setLoginNotice(error.message || 'Could not sign in.') }
    finally { setLoginBusy(false) }
  }

  const signOut = async () => {
    await authRequest('/logout', { method: 'POST' }).catch(() => {})
    clearStaffSession(); location.assign('/sign-in')
  }

  const submitForm = async (event, path, onSuccess, successText, noticeTarget = 'main') => {
    event.preventDefault()
    const form = event.currentTarget
    try {
      await adminRequest(path, { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(form))) })
      form.reset()
      if (form.elements.role && noticeTarget === 'intern') form.elements.role.value = 'Intern'
      await onSuccess?.()
      setNotice({ text: successText, success: true })
    } catch (error) { setNotice({ text: error.message || 'Request failed.', success: false }) }
  }

  const inviteStaff = async (event) => {
    event.preventDefault()
    const form = event.currentTarget
    setStaffInvite(null)
    setStaffInviteNotice('')
    setStaffInviteEmailSent(false)
    setStaffInviteBusy(true)
    try {
      const result = await adminRequest('/api/admin/staff/invitations', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(form))) })
      setStaffInvite(result.inviteUrl)
      setStaffInviteEmailSent(Boolean(result.emailSent))
      setStaffInviteNotice(result.emailSent
        ? `Brevo accepted the invitation email for ${form.elements.email.value}. The link expires in ${result.expiresInHours} hours.`
        : 'Invitation created, but the email could not be sent. Copy the secure link below and share it with the new team member.')
      form.reset()
      setStaffInviteRole('')
      await refreshStaff()
    } catch (error) {
      setStaffInviteNotice(error.message || 'Could not create the staff invitation.')
    } finally { setStaffInviteBusy(false) }
  }

  const copyStaffInvite = async () => {
    if (!staffInvite) return
    try {
      await navigator.clipboard.writeText(staffInvite)
      setStaffInviteNotice(staffInviteEmailSent ? 'Invitation link copied.' : 'Invitation link copied. Email delivery failed, so share this link manually.')
    } catch {
      setStaffInviteNotice('Copy failed. Select and copy the invitation link below.')
    }
  }

  const updatePerson = async (person, type, action) => {
    if (action === 'remove' && !confirm(`Remove ${person.email} from active ${type}?`)) return
    try {
      if (type === 'staff' && !person.activated) {
        if (action === 'restore') return
        await adminRequest(`/api/admin/staff-directory/${encodeURIComponent(person.email)}`, { method: 'DELETE' })
      } else {
        const path = `/api/admin/${type}/${encodeURIComponent(person.id)}${action === 'restore' ? '/restore' : ''}`
        await adminRequest(path, { method: action === 'remove' ? 'DELETE' : 'POST' })
      }
      await Promise.all([refreshStaff(), refreshInterns()])
    } catch (error) { setNotice({ text: error.message, success: false }) }
  }

  const editPerson = async (person, type) => {
    const name = prompt(`${type === 'staff' ? 'Staff member' : 'Intern'} name`, person.name || '')
    if (name === null) return
    const email = prompt('Email address', person.email || '')
    if (email === null) return
    const role = prompt(type === 'staff' ? 'Staff role' : 'Program or track', person.role || '')
    if (role === null) return
    const jobType = prompt('Job type', person.jobType || (type === 'staff' ? 'Full-time' : 'Internship'))
    if (jobType === null) return
    const gender = prompt('Gender (Male or Female)', person.gender || '')
    if (gender === null) return
    try {
      if (type === 'staff' && !person.activated) {
        await adminRequest(`/api/admin/staff-directory/${encodeURIComponent(person.email)}`, { method: 'PUT', body: JSON.stringify({ name, role, jobType }) })
      } else {
        await adminRequest(`/api/admin/${type}/${encodeURIComponent(person.id)}`, { method: 'PUT', body: JSON.stringify({ ...(type === 'staff' ? { oldEmail: person.email } : {}), name, email, role, jobType, gender }) })
      }
      await Promise.all([refreshStaff(), refreshInterns()])
    } catch (error) { setNotice({ text: error.message || 'Could not update account.', success: false }) }
  }

  const reviewUserRole = (userId, nextRole) => {
    const selectedUser = users.find((user) => user.id === userId && user.accountType !== 'master_admin')
    if (!selectedUser || !nextRole) return
    setSelectedRoleUserId(userId)
    setSelectedRole(nextRole)
    if (selectedUser.accountType === nextRole) {
      setRoleAssignmentNotice({ text: `${selectedUser.name || selectedUser.email} already has the ${workspaceRoleLabels[nextRole]} role.`, success: true })
      return
    }
    setRoleAssignmentNotice({ text: '', success: false })
    setRoleConfirmOpen(true)
  }

  const assignUserRole = async () => {
    const selectedUser = users.find((user) => user.id === selectedRoleUserId)
    if (!selectedUser || !selectedRole) return
    const nextLabel = workspaceRoleLabels[selectedRole]
    setRoleAssignmentBusy(true)
    setRoleConfirmOpen(false)
    setRoleAssignmentNotice({ text: '', success: false })
    try {
      const result = await adminRequest(`/api/admin/users/${encodeURIComponent(selectedUser.id)}/role`, { method: 'PUT', body: JSON.stringify({ accountType: selectedRole }) })
      setRoleDrafts((current) => ({ ...current, [selectedUser.id]: selectedRole }))
      if (result.unchanged) {
        setRoleAssignmentNotice({ text: `${selectedUser.name || selectedUser.email} already has the ${nextLabel} role.`, success: true })
        setRoleAssignmentBusy(false)
        return
      }
      setRoleAssignmentNotice({ text: `${selectedUser.name || selectedUser.email} is now assigned as ${nextLabel}. They need to sign in again to open their workspace.`, success: true })
    } catch (error) {
      setRoleAssignmentNotice({ text: error.message || "Could not update this user's workspace role.", success: false })
      setRoleAssignmentBusy(false)
      return
    }
    try { await Promise.all([refreshRoleUsers(), refreshStaff(), refreshInterns(), refreshAdmins()]) }
    catch { setRoleAssignmentNotice({ text: 'Role saved, but the directory did not refresh. Use Refresh data to reload the latest accounts.', success: true }) }
    finally { setRoleAssignmentBusy(false) }
  }

  const downloadResume = async (application) => {
    setApplicantNotice('')
    try {
      const response = await fetch(`/api/admin/internship-applications/${application.id}/resume`, { credentials: 'include' })
      if (!response.ok) throw new Error('Could not download applicant CV.')
      const url = URL.createObjectURL(await response.blob())
      const anchor = document.createElement('a'); anchor.href = url; anchor.download = application.resume.name; anchor.click(); URL.revokeObjectURL(url)
    } catch (error) { setApplicantNotice(error.message || 'Could not download applicant CV.') }
  }

  const selectGroup = (type) => setSelectedRecipients(type === 'none' ? [] : workspace.recipients.filter((person) => type === 'all' || person.accountType === type).map((person) => person.id))
  const toggleRecipient = (id) => setSelectedRecipients((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id])

  const sendMessage = async (event) => {
    event.preventDefault()
    if (!selectedRecipients.length) { setMessageNotice('Select at least one recipient.'); return }
    setMessageBusy(true)
    const form = event.currentTarget
    try {
      const result = await adminRequest('/api/admin/workspace/messages', { method: 'POST', body: JSON.stringify({ ...Object.fromEntries(new FormData(form)), recipientIds: selectedRecipients }) })
      setMessageNotice(`Sent to ${result.recipientCount} recipients.`); form.reset(); setSelectedRecipients([]); await refreshWorkspace()
    } catch (error) { setMessageNotice(error.message || 'Could not send the message.') }
    finally { setMessageBusy(false) }
  }

  const loadWeeklyReport = async () => {
    try {
      const report = await adminRequest('/api/admin/workspace/report-preview')
      const form = document.getElementById('workspaceMessageForm')
      form.elements.type.value = 'weekly_report'; form.elements.subject.value = report.subject; form.elements.body.value = report.body
      setMessageNotice(report.alreadySent ? 'The scheduled report was already sent; this manual send will create another copy.' : 'Weekly report loaded.')
    } catch (error) { setMessageNotice(error.message) }
  }

  const addInternshipTrack = async (event) => {
    event.preventDefault()
    const form = event.currentTarget
    setTrackBusy('new')
    setTrackNotice({ text: '', success: false })
    try {
      const { track } = await adminRequest('/api/admin/internship-tracks', {
        method: 'POST',
        body: JSON.stringify({ name: form.elements.name.value.trim(), isSelectable: form.elements.isSelectable.checked }),
      })
      setInternshipTracks((items) => [...items, track])
      form.reset()
      setTrackNotice({ text: `${track.name} added.`, success: true })
    } catch (error) {
      setTrackNotice({ text: error.message || 'Could not add this track.', success: false })
    } finally {
      setTrackBusy('')
    }
  }

  const setInternshipTrackAvailability = async (track, isSelectable) => {
    setTrackBusy(String(track.id))
    setTrackNotice({ text: '', success: false })
    try {
      const { track: updated } = await adminRequest(`/api/admin/internship-tracks/${track.id}`, {
        method: 'PATCH', body: JSON.stringify({ isSelectable }),
      })
      setInternshipTracks((items) => items.map((item) => item.id === updated.id ? updated : item))
      setTrackNotice({ text: `${updated.name} ${isSelectable ? 'opened for' : 'closed to'} applications.`, success: true })
    } catch (error) {
      setTrackNotice({ text: error.message || 'Could not update this track.', success: false })
    } finally {
      setTrackBusy('')
    }
  }

  const removeInternshipTrack = async (track) => {
    setTrackBusy(String(track.id))
    setTrackNotice({ text: '', success: false })
    try {
      await adminRequest(`/api/admin/internship-tracks/${track.id}`, { method: 'DELETE' })
      setInternshipTracks((items) => items.filter((item) => item.id !== track.id))
      setTrackNotice({ text: `${track.name} removed. Existing applications were kept.`, success: true })
    } catch (error) {
      setTrackNotice({ text: error.message || 'Could not remove this track.', success: false })
    } finally {
      setTrackBusy('')
      setTrackToRemove(null)
    }
  }

  const issueCertificate = async (event) => {
    event.preventDefault()
    setCertificateBusy(true)
    setCertificateNotice('')
    try {
      const form = event.currentTarget
      const { certificate } = await adminRequest('/api/admin/certificates', {
        method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(form))),
      })
      form.reset()
      setCertificateSignatures({ signature1Url: '', signature2Url: '' })
      setCertificateNotice(`Certificate issued. Credential ID: ${certificate.credentialId}`)
      await refreshCertificates()
    } catch (error) {
      setCertificateNotice(error.message || 'Could not issue the certificate.')
    } finally {
      setCertificateBusy(false)
    }
  }

  const uploadCertificateSignature = async (event, field) => {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!file) return
    setCertificateBusy(true)
    setCertificateNotice('')
    try {
      const image = await uploadWorkspaceFile(file)
      const form = document.querySelector('.certificate-issue-form')
      form.elements[field].value = image.url
      setCertificateSignatures((current) => ({ ...current, [field]: image.url }))
      setCertificateNotice('PNG signature uploaded and attached to the certificate form.')
    } catch (error) {
      setCertificateNotice(error.message || 'Could not upload this signature.')
    } finally {
      setCertificateBusy(false)
    }
  }

  const copyCertificateUrl = async (certificate) => {
    const url = new URL(certificate.imageUrl, location.origin).href
    try {
      await navigator.clipboard.writeText(url)
      setCertificateNotice(`Certificate image URL copied: ${url}`)
    } catch {
      setCertificateNotice(`Copy failed. Certificate image URL: ${url}`)
    }
  }

  if (!loginReady && !account) return <PageLoadingSkeleton label="Loading master administration" />

  const assignableUsers = users.filter((user) => user.accountType !== 'master_admin')
  const visibleRoleUsers = users.filter((user) => {
    const matchesSearch = `${user.name || ''} ${user.email || ''} ${user.role || ''} ${workspaceRoleLabels[user.accountType] || user.accountType}`.toLowerCase().includes(userSearch.trim().toLowerCase())
    const matchesRole = userRoleFilter === 'all' || user.accountType === userRoleFilter
    const matchesStatus = userStatusFilter === 'all' || (userStatusFilter === 'active' ? user.active : !user.active)
    return matchesSearch && matchesRole && matchesStatus
  })
  const selectedRoleUser = assignableUsers.find((user) => user.id === selectedRoleUserId)
  const mobileNavItems = [
    { id: 'overview', label: 'Overview', icon: <DashboardNavIcon name="overview" />, onSelect: () => showPage('overview') },
    { id: 'people', label: 'Staff & access', shortLabel: 'People', icon: <DashboardNavIcon name="people" />, onSelect: () => showPage('people') },
    { id: 'applicants', label: 'Applicants', icon: <DashboardNavIcon name="applicants" />, onSelect: () => showPage('applicants') },
    { id: 'enquiries', label: 'Project enquiries', icon: <DashboardNavIcon name="overview" />, onSelect: () => showPage('enquiries') },
    { id: 'history', label: 'Activity & reports', shortLabel: 'Activity', icon: <DashboardNavIcon name="history" />, onSelect: () => showPage('history') },
    { id: 'interns', label: 'Interns', icon: <DashboardNavIcon name="tracks" />, onSelect: () => showPage('interns') },
    { id: 'admins', label: 'Users', icon: <DashboardNavIcon name="settings" />, onSelect: () => showPage('admins') },
    { id: 'tracks', label: 'Internship tracks', shortLabel: 'Tracks', icon: <DashboardNavIcon name="tracks" />, onSelect: () => showPage('tracks') },
    { id: 'certificates', label: 'Certificates', icon: <DashboardNavIcon name="certificates" />, onSelect: () => showPage('certificates') },
    { id: 'settings', label: 'Settings', icon: <DashboardNavIcon name="settings" />, onSelect: () => showPage('settings') },
    { id: 'marketing', label: 'Marketing workspace', icon: <DashboardNavIcon name="analytics" />, onSelect: () => location.assign('/marketing') },
  ]

  return <main className={`master-shell${sidebarCollapsed ? ' is-collapsed' : ''}`}>
    <header className="master-head"><button className="workspace-sidebar-toggle workspace-rail-toggle" type="button" onClick={() => setSidebarCollapsed((value) => !value)} aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'} title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}><span aria-hidden="true">{sidebarCollapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}</span></button><div className="master-brand"><div><h1 className="master-title">{page === 'overview' ? 'Overview' : page === 'people' ? 'People & access' : page === 'interns' ? 'Interns' : page === 'admins' ? 'Users' : page === 'applicants' ? 'Applicants' : page === 'enquiries' ? 'Project enquiries' : page === 'tracks' ? 'Internship tracks' : page === 'history' ? 'Activity & reports' : page === 'certificates' ? 'Certificates' : 'Settings'}</h1></div></div>{account && <div className="master-actions"><WorkspaceNotificationButton unreadCount={marketingNotifications.filter((item) => !item.read_at).length} onClick={() => location.assign('/marketing?tab=Notifications')} /><button className="workspace-refresh-button master-refresh-button" type="button" onClick={loadAll} aria-label="Refresh workspace data" title={syncHasErrors ? 'Some data could not refresh. Try again.' : `Refresh workspace data${lastSyncedAt ? ` · Updated ${lastSyncedAt.toLocaleTimeString()}` : ''}`}><RefreshCw size={17} aria-hidden="true" /></button><WorkspaceAccountMenu account={account} roleLabel="Master administrator" onOpenProfileSettings={() => showPage('settings')} onSignOut={signOut} /></div>}</header>
    {!account ? <section className="master-card"><h2>Opening workspace sign in…</h2></section> : <div id="masterConsole" className={sidebarCollapsed ? 'is-collapsed' : ''}>
      <aside className={`master-card master-sidebar${sidebarOpen ? ' is-open' : ''}`}>
        <div className="master-sidebar-brand"><ThemeAwareLogo alt="" small /><span className="workspace-sidebar-copy"><b>webloxel</b><small>ADMINISTRATION</small></span></div>
        <div className="dashboard-sidebar-content" id="masterAdminSidebarContent">
          <span className="eyebrow">ADMIN PROFILE</span><h2>{account.name || 'Administrator'}</h2><p>{account.email}</p>
          <nav aria-label="Master admin navigation">
            <span className="master-nav-section-label">GENERAL</span>
            <button type="button" title="Overview" aria-label="Overview" className={page === 'overview' ? 'active' : ''} aria-current={page === 'overview' ? 'page' : undefined} onClick={(event) => handleSidebarItem(event, 'overview')}><DashboardNavIcon name="overview" /><span className="dashboard-nav-label">Overview</span></button>
            <span className="master-nav-section-label">PEOPLE</span>
            { [['people', 'Staff & access'], ['interns', 'Interns'], ['admins', 'Users'], ['applicants', 'Applicants']].map(([key, label]) => <button key={key} type="button" title={label} aria-label={label} className={page === key ? 'active' : ''} aria-current={page === key ? 'page' : undefined} onClick={(event) => handleSidebarItem(event, key)}><DashboardNavIcon name={key} /><span className="dashboard-nav-label">{label}</span></button>) }
            <span className="master-nav-section-label">OPERATIONS</span>
            { [['enquiries', 'Project enquiries'], ['tracks', 'Internship tracks'], ['history', 'Activity & reports'], ['certificates', 'Certificates']].map(([key, label]) => <button key={key} type="button" title={label} aria-label={label} className={page === key ? 'active' : ''} aria-current={page === key ? 'page' : undefined} onClick={(event) => handleSidebarItem(event, key)}><DashboardNavIcon name={key} /><span className="dashboard-nav-label">{label}</span></button>) }
            <span className="master-nav-section-label">ADMINISTRATION</span>
            <button type="button" title="Settings" aria-label="Settings" className={page === 'settings' ? 'active' : ''} aria-current={page === 'settings' ? 'page' : undefined} onClick={(event) => handleSidebarItem(event, 'settings')}><DashboardNavIcon name="settings" /><span className="dashboard-nav-label">Settings</span></button>
          </nav>
          <div className="master-sidebar-workspace">
            <span className="master-nav-section-label">WORKSPACES</span>
            <a className="master-marketing-link" href="/marketing" title="Open the separate marketing workspace" aria-label="Open the separate marketing workspace"><DashboardNavIcon name="analytics" /><span className="dashboard-nav-label">Marketing workspace</span></a>
          </div>
        </div>
      </aside>
      <div className="master-pages">
        {page === 'overview' && <section className="master-card"><span className="eyebrow">OVERVIEW</span><h2>Master admin overview</h2><p>Review internship applicants, manage people, check sent reports, and update workspace settings.</p><div className="master-summary-grid"><article><b>{staff.filter((person) => person.activated && person.active).length}</b><span>Active staff</span></article><article><b>{onlineStaff === null ? '—' : onlineStaff.length}</b><span>Online / clocked in</span></article><article><b>{interns.filter((person) => person.active).length}</b><span>Active interns</span></article><article><b>{applications.length}</b><span>Applications</span></article><article><b>{admins.length}</b><span>Administrators</span></article></div><div className="master-online-list" aria-live="polite"><span>Team online / clocked in now</span>{onlineStaff === null ? <p>{onlineStaffError || 'Loading team status…'}</p> : onlineStaff.length ? <ul>{onlineStaff.map((person) => <li key={person.id}><button type="button" className="master-online-person" onClick={() => openAttendanceHistory(person)} aria-label={`View attendance for ${person.name}`}><i className="master-online-dot" aria-hidden="true"/><span className="master-online-person-name">{person.name}</span><span className="master-online-role">{workspaceRoleLabels[person.accountType] || person.accountType}</span></button></li>)}</ul> : <p>No staff are online and no marketers are clocked in right now.</p>}</div>{selectedAttendancePerson && <section className="master-attendance-detail" aria-label={`Attendance history for ${selectedAttendancePerson.name}`}><div className="master-attendance-heading"><div><span className="eyebrow">ATTENDANCE HISTORY</span><h3>{selectedAttendancePerson.name}</h3><p>{workspaceRoleLabels[selectedAttendancePerson.accountType] || selectedAttendancePerson.accountType}{selectedAttendancePerson.role ? ` · ${selectedAttendancePerson.role}` : ''}</p></div><button type="button" className="button secondary" onClick={() => setSelectedAttendancePerson(null)}>Close</button></div>{attendanceHistoryLoading ? <p>Loading attendance history…</p> : attendanceHistoryError ? <Notice>{attendanceHistoryError}</Notice> : selectedAttendanceHistory.length ? <div className="master-attendance-table-wrap"><table className="master-attendance-table"><thead><tr><th>Workday</th><th>Clock in</th><th>Clock out</th><th>Hours</th></tr></thead><tbody>{selectedAttendanceHistory.map((day) => { const elapsed = day.clockInAt && day.clockOutAt ? Math.max(0, new Date(day.clockOutAt).getTime() - new Date(day.clockInAt).getTime()) : null; return <tr key={day.date}><td>{date(day.date)}</td><td>{fmt(day.clockInAt)}</td><td>{day.clockOutAt ? fmt(day.clockOutAt) : day.clockInAt ? 'Still clocked in' : '—'}</td><td>{elapsed === null ? '—' : `${Math.floor(elapsed / 3600000)}h ${Math.floor(elapsed % 3600000 / 60000)}m`}</td></tr> })}</tbody></table></div> : <p>No clock-in records are available yet.</p>}</section>}{notice.text && <Notice success={notice.success}>{notice.text}</Notice>}</section>}

        {page === 'people' && <>
          <section className="master-card"><span className="eyebrow">TEAM ONBOARDING</span><h2>Invite a staff member or marketer</h2><p>Send a secure 48-hour setup invitation by email. The invitee follows the link, confirms their email, and sets a password for their workspace.</p><form className="master-form" onSubmit={inviteStaff}><label>Full name<input name="name" maxLength="120" autoComplete="name" required /></label><label>Email address<input name="email" type="email" maxLength="254" autoComplete="email" required /></label><label>Workspace role<select name="accountType" value={staffInviteRole} onChange={(event) => setStaffInviteRole(event.target.value)} required><option value="" disabled>Select a workspace role</option><option value="staff">Staff</option><option value="marketer">Digital Marketer</option><option value="marketing_lead">Marketing Team Lead</option></select><small className="master-field-help">This sets which workspace the new account can access.</small></label><label>Job title<input name="role" maxLength="80" placeholder={!staffInviteRole ? 'Choose a workspace role first' : staffInviteRole === 'staff' ? 'e.g. Operations Coordinator' : staffInviteRole === 'marketer' ? 'e.g. Digital Marketer' : 'e.g. Marketing Team Lead'} disabled={!staffInviteRole} required /></label><label>Job type<select name="jobType" required defaultValue=""><option value="" disabled>Select a job type</option><option>Full-time</option><option>Part-time</option><option>Contract</option><option>Internship</option></select></label><label>Gender (optional)<select name="gender" defaultValue=""><option value="">Select gender (optional)</option><option>Male</option><option>Female</option></select></label><button className="button" type="submit" disabled={staffInviteBusy}>{staffInviteBusy ? 'Sending invitation…' : 'Send invitation'}</button></form>{staffInviteNotice && <Notice success={staffInviteEmailSent} warning={Boolean(staffInvite) && !staffInviteEmailSent}>{staffInviteNotice}</Notice>}{staffInvite && <div className="master-staff-invite-link"><label htmlFor="staffInviteUrl">Fallback setup link</label><input id="staffInviteUrl" readOnly value={staffInvite} onFocus={(event) => event.currentTarget.select()} /><button className="button secondary" type="button" onClick={copyStaffInvite}>Copy link</button></div>}</section>
          <section className="master-card"><span className="eyebrow">ALL STAFF</span><h2>Staff accounts</h2><p>Review onboarded team members and update their directory details. Assign workspace access from Users.</p><div className="master-list">{staff.length ? staff.map((person) => <article className="master-row" key={person.id || person.email}><div><b>{person.name || person.email}</b><small>{[person.email, person.role, person.jobType || '—', person.gender || 'Gender undisclosed', `Added ${date(person.createdAt)} by ${person.createdByName || 'Unknown'}${person.createdByEmail ? ` (${person.createdByEmail})` : ''}`, person.activated ? person.active ? 'ACTIVE' : 'DISABLED' : 'INVITATION PENDING'].join(' · ')}</small></div>{person.activated && <span className="master-state">{person.active ? 'ACTIVE' : 'DISABLED'}</span>}<button className="button secondary" type="button" onClick={() => editPerson(person, 'staff')}>Edit</button>{person.activated ? <button className={`button secondary${person.active ? ' master-danger' : ''}`} type="button" onClick={() => updatePerson(person, 'staff', person.active ? 'remove' : 'restore')}>{person.active ? 'Disable' : 'Restore access'}</button> : <button className="button secondary master-danger" type="button" onClick={() => updatePerson(person, 'staff', 'remove')}>Remove invitation</button>}</article>) : <p>No staff have been onboarded yet.</p>}</div></section>
          
          
        </>}

        {page === 'interns' && <>
          <section className="master-card"><span className="eyebrow">INTERNSHIP PROGRAM</span><h2>Onboard an intern</h2><p>Create an intern workspace account for a future program participant. Share the temporary password privately. Intern check-ins are submitted at <a href="/intern-portal.html">the intern portal</a>.</p><form className="master-form" onSubmit={(event) => submitForm(event, '/api/admin/interns', async () => { await refreshInterns() }, 'Intern onboarded. Share the temporary password securely.')}><label>Full name<input name="name" maxLength="120" required /></label><label>Email address<input name="email" type="email" maxLength="254" required /></label><label>Program or track<input name="role" maxLength="80" defaultValue="Intern" required /></label><label>Gender<select name="gender"><option value="">Select gender</option><option>Male</option><option>Female</option></select></label><label>Job type<select name="jobType" required><option>Internship</option><option>Part-time</option><option>Full-time</option><option>Contract</option></select></label><label className="wide">Temporary password<input name="password" type="password" minLength="8" autoComplete="new-password" required /></label><button className="button" type="submit">Onboard intern</button></form>{notice.text && <Notice success={notice.success}>{notice.text}</Notice>}<div className="master-list">{interns.length ? interns.map((person) => <article className="master-row" key={person.id}><div><b>{person.name}</b><small>{[person.email, person.role, person.jobType, person.gender || 'Gender undisclosed', `Added ${date(person.createdAt)} by ${person.createdByName || 'Unknown'}`].join(' · ')}</small></div><span className="master-state">{person.active ? 'ACTIVE' : 'DISABLED'}</span><button className="button secondary" type="button" onClick={() => editPerson(person, 'intern')}>Edit</button><button className="button secondary" type="button" onClick={() => updatePerson(person, 'intern', person.active ? 'remove' : 'restore')}>{person.active ? 'Disable' : 'Restore access'}</button></article>) : <p>No interns onboarded yet.</p>}</div></section>
        </>}

        {page === 'admins' && <section className="master-card master-user-directory">
          <div className="master-directory-heading">
            <div><span className="eyebrow">USER DIRECTORY</span><h2>Users</h2><p>All registered accounts across the project. Assign workspace access from each user’s row.</p></div>
            <span className="master-user-count">{users.length} {users.length === 1 ? 'user' : 'users'}</span>
          </div>
          <div className="master-user-toolbar">
            <label className="master-user-search">Search users<input type="search" value={userSearch} onChange={(event) => setUserSearch(event.target.value)} placeholder="Name, email, or role" /></label>
            <label className="master-user-filter">Workspace role<select value={userRoleFilter} onChange={(event) => setUserRoleFilter(event.target.value)}><option value="all">All roles</option>{Object.entries(workspaceRoleLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            <label className="master-user-filter">Account status<select value={userStatusFilter} onChange={(event) => setUserStatusFilter(event.target.value)}><option value="all">All statuses</option><option value="active">Active</option><option value="disabled">Disabled</option></select></label>
            <span className="master-user-results">{visibleRoleUsers.length} shown</span>
          </div>
          {roleUsersError && users.length > 0 && <Notice success={false}>{roleUsersError}</Notice>}
          {roleConfirmOpen && selectedRoleUser && <div className="master-role-confirm" role="group" aria-label="Confirm workspace role change"><div><b>Confirm role change</b><p>{selectedRoleUser.name || selectedRoleUser.email}: <strong>{workspaceRoleLabels[selectedRoleUser.accountType] || selectedRoleUser.accountType}</strong> <span aria-hidden="true">to</span> <strong>{workspaceRoleLabels[selectedRole] || selectedRole}</strong>. Their current sessions will end, and they will sign in again to use the new workspace.</p></div><div className="master-role-confirm-actions"><button className="button secondary" type="button" disabled={roleAssignmentBusy} onClick={() => setRoleConfirmOpen(false)}>Cancel</button><button className="button" type="button" disabled={roleAssignmentBusy} onClick={assignUserRole}>{roleAssignmentBusy ? 'Saving…' : 'Confirm change'}</button></div></div>}
          {roleAssignmentNotice.text && <Notice success={roleAssignmentNotice.success}>{roleAssignmentNotice.text}</Notice>}
          <div className="master-user-list" aria-live="polite">{visibleRoleUsers.length ? visibleRoleUsers.map((user) => {
            const displayName = user.name || user.email || 'Unnamed user'
            const draftRole = roleDrafts[user.id] ?? user.accountType
            const isProtected = user.accountType === 'master_admin'
            return <article className={`master-user-row${isProtected ? ' is-protected' : ''}`} key={user.id}>
              <span className="master-role-avatar" aria-hidden="true">{user.profilePhotoUrl ? <img src={user.profilePhotoUrl} alt="" /> : displayName.trim().slice(0, 1).toUpperCase()}</span>
              <div className="master-user-identity"><b>{displayName}</b><small>{user.email || 'No email address'}{user.role ? ` · ${user.role}` : ''}</small></div>
              <span className="master-user-role">{workspaceRoleLabels[user.accountType] || user.accountType}</span>
              <span className={`master-user-status${user.active ? ' is-active' : ''}`}>{user.active ? 'Active' : 'Disabled'}</span>
              {isProtected ? <span className="master-user-protected">Protected</span> : <div className="master-user-role-action"><label className="master-user-role-select"><span>Workspace role</span><select aria-label={`Workspace role for ${displayName}`} value={draftRole} onChange={(event) => { setRoleDrafts((current) => ({ ...current, [user.id]: event.target.value })); setRoleConfirmOpen(false); setRoleAssignmentNotice({ text: '', success: false }) }}>{assignableWorkspaceRoles.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><button className="button secondary" type="button" disabled={roleAssignmentBusy} onClick={() => reviewUserRole(user.id, draftRole)} aria-label={`Review workspace role for ${displayName}`}>Review</button></div>}
            </article>
          }) : <p className="master-user-empty">{!roleUsersLoaded ? 'Loading users…' : roleUsersError ? roleUsersError : users.length ? 'No users match these filters.' : 'No user accounts are available yet.'}</p>}</div>
        </section>}

        {page === 'applicants' && <section className="master-card"><span className="eyebrow">INTERNSHIP APPLICANTS</span><h2>Applicant submissions</h2><Notice>{applicantNotice}</Notice><div className="master-list">{applications.length ? applications.map((app) => <article className="master-row" key={app.id}><div><b>{app.fullName}</b><small>{app.email} · {app.phone} · {app.track} · Received {fmt(app.createdAt)}</small>{[['Background', app.background], ['Background details', app.backgroundDetails], ['Skills', app.skills], ['Motivation', app.motivation], ['Availability', `${app.startDate || ''} · ${app.duration || ''} · ${app.availability || ''}`], ['Contribution', app.contribution]].filter(([, value]) => value).map(([label, value]) => <small key={label}>{label}: {Array.isArray(value) ? value.join(', ') : value}</small>)}<div>{[['Portfolio', app.portfolioUrl], ['GitHub', app.githubUrl], ['LinkedIn', app.linkedinUrl]].filter(([, url]) => /^https?:\/\//i.test(url || '')).map(([label, url]) => <a key={label} href={url} target="_blank" rel="noopener noreferrer">{label} </a>)}</div>{app.resume?.name && <button className="button secondary" type="button" onClick={() => downloadResume(app)}>Download CV · {app.resume.name}</button>}</div></article>) : <p>No internship applications have been received yet.</p>}</div></section>}

        {page === 'enquiries' && <section className="master-card"><span className="eyebrow">PROJECT ENQUIRIES</span><h2>Project enquiries</h2><p>Submissions from the public Start a Project form, newest first.</p>{enquiriesError && <Notice>{enquiriesError}</Notice>}<div className="master-list">{enquiries.length ? enquiries.map((enquiry) => <article className="master-row" key={enquiry.id}><div><b>{enquiry.name}{enquiry.company ? ` · ${enquiry.company}` : ''}</b><small>{enquiry.email}{enquiry.phone ? ` · ${enquiry.phone}` : ''} · Received {fmt(enquiry.createdAt)}</small><small>{enquiry.projectType} · Budget: {enquiry.budgetRange} · Timeline: {enquiry.timeline}</small><p style={{ whiteSpace: 'pre-wrap' }}>{enquiry.description}</p></div></article>) : <p>{enquiriesError ? 'Could not load project enquiries.' : 'No project enquiries have been submitted yet.'}</p>}</div></section>}

        {page === 'tracks' && <>
          <section className="master-card"><span className="eyebrow">INTERNSHIP TRACKS</span><h2>Manage application options</h2><p>Selectable tracks are open on the public application form. Turn a track off to keep it visible but greyed out. Removing a track deletes it from the form; submitted applications remain unchanged.</p><form className="master-form master-track-form" onSubmit={addInternshipTrack}><label>New track name<input name="name" maxLength="100" placeholder="e.g. Data Science / AI" required /></label><label className="master-track-add-toggle"><input name="isSelectable" type="checkbox" /> Open for applications immediately</label><button className="button" type="submit" disabled={trackBusy === 'new'}>{trackBusy === 'new' ? 'Adding…' : 'Add track'}</button></form><Notice success={trackNotice.success}>{trackNotice.text}</Notice><div className="master-list">{internshipTracks.length ? internshipTracks.map((track) => <article className="master-row master-track-row" key={track.id}><div><b>{track.name}</b><small>{track.isSelectable ? 'Applicants can select this track.' : 'Shown in the application list but currently unavailable.'}</small></div><label className="master-track-toggle"><input type="checkbox" checked={track.isSelectable} disabled={trackBusy === String(track.id)} onChange={(event) => setInternshipTrackAvailability(track, event.target.checked)} /><span>{track.isSelectable ? 'Selectable' : 'Disabled'}</span></label><button className="button secondary master-danger" type="button" disabled={trackBusy === String(track.id)} onClick={() => setTrackToRemove(track)}>Remove</button></article>) : <p>No internship tracks are configured.</p>}</div></section>
        </>}

        {page === 'history' && <>
          <section className="master-card"><span className="eyebrow">MESSAGE HISTORY</span><h2>Sent announcements and reports</h2><div className="master-list">{workspace.sentMessages?.length ? workspace.sentMessages.map((item) => <article className="master-row" key={item.id}><div><b>{item.type === 'announcement' ? 'ANNOUNCEMENT' : 'WEEKLY REPORT'} · {item.subject}</b><small>Sent by {item.senderName}{item.senderEmail ? ` (${item.senderEmail})` : ''} · {fmt(item.createdAt)} · {item.recipientCount} recipients</small></div></article>) : <p>No messages have been sent.</p>}</div></section>
          <section className="master-card"><span className="eyebrow">ANNOUNCEMENTS & REPORTS</span><h2>Compose a message</h2><p>Choose everyone, a whole group, or any combination of individual staff and interns.</p><form id="workspaceMessageForm" className="master-form" onSubmit={sendMessage}><label>Message type<select name="type"><option value="announcement">Announcement</option><option value="weekly_report">Weekly report</option></select></label><label>Subject<input name="subject" maxLength="180" required /></label><label className="wide">Message<textarea name="body" rows="6" maxLength="20000" required /></label><button className="button secondary" type="button" onClick={loadWeeklyReport}>Load weekly summary</button><button className="button" type="submit" disabled={messageBusy}>{messageBusy ? 'Sending…' : 'Send to selected'}</button><fieldset className="wide master-recipient-fieldset"><legend>Recipients</legend><div className="master-recipient-actions">{[['all', 'Everyone'], ['staff', 'All staff'], ['intern', 'All interns'], ['none', 'Clear']].map(([key, label]) => <button className="button secondary" key={key} type="button" onClick={() => selectGroup(key)}>{label}</button>)}</div><div className="master-recipient-groups">{[['staff', 'Staff'], ['intern', 'Interns']].map(([type, label]) => { const people = workspace.recipients.filter((person) => person.accountType === type); return <section className="master-recipient-group" key={type}><h3>{label} ({people.length})</h3>{people.length ? people.map((person) => <label className="master-recipient-option" key={person.id}><input type="checkbox" checked={selectedRecipients.includes(person.id)} onChange={() => toggleRecipient(person.id)} /><span>{[person.name, person.role, person.email].filter(Boolean).join(' · ')}</span></label>) : <p>No active {label.toLowerCase()} accounts.</p>}</section> })}</div></fieldset></form><Notice>{messageNotice}</Notice></section>
          <section className="master-card"><span className="eyebrow">STAFF SIGN-INS & ATTENDANCE</span><h2>Clock-in and activity history</h2><div className="master-list">{activity.staffActivity.length ? activity.staffActivity.map((item, index) => <article className="master-row" key={`${item.email}-${item.occurredAt}-${index}`}><div><b>{item.name}</b><small>{item.email} · {item.eventType === 'login' ? `Signed in · ${fmt(item.occurredAt)}` : `${item.eventType === 'clock_in' ? 'Clocked in' : 'Clocked out'} · ${fmt(item.occurredAt)}`}</small></div></article>) : <p>No staff login or clock records yet.</p>}</div></section>
          <section className="master-card"><span className="eyebrow">INTERN CHECK-INS</span><h2>Morning and evening updates</h2><div className="master-list">{activity.internCheckins.length ? activity.internCheckins.map((item, index) => <article className="master-row" key={`${item.email}-${item.date}-${index}`}><div><b>{item.name}</b><small>{item.email} · {item.date || 'No check-ins yet'} · Morning: {item.morning || '—'} · Evening: {item.evening || '—'}</small></div></article>) : <p>No onboarded interns or check-ins yet.</p>}</div></section>
          <section className="master-card"><span className="eyebrow">ADMIN CHANGE HISTORY</span><h2>People changes by administrator</h2><div className="master-list">{activity.audit.length ? activity.audit.map((event, index) => <article className="master-row" key={`${event.id || event.createdAt}-${index}`}><div><b>{event.action.toUpperCase()} · {event.personName} ({event.personType})</b><small>{event.personEmail} · {event.role} · {event.jobType || '—'} · {fmt(event.createdAt)} · By {event.performedByName} ({event.performedByEmail || 'no email'}){event.details?.before && event.details?.after ? ` · Change: ${JSON.stringify(event.details.before)} → ${JSON.stringify(event.details.after)}` : ''}</small></div></article>) : <p>No onboarding changes have been recorded yet.</p>}</div></section>
        </>}

        {page === 'certificates' && <>
          <section className="master-card"><span className="eyebrow">INTERNSHIP CREDENTIALS</span><h2>Issue a certificate</h2><p>Select an onboarded intern and enter the details to create a branded certificate PDF and shareable certificate image.</p>
            <form className="master-form certificate-issue-form" onSubmit={issueCertificate}>
              <label className="wide">Intern<select name="internAccountId" required defaultValue="" onChange={(event) => { const selected = interns.find((person) => person.id === event.target.value); const form = event.currentTarget.form; if (selected && form) { form.elements.name.value = selected.name || ''; form.elements.track.value = selected.role || 'Internship' } }}><option value="" disabled>Select an intern</option>{interns.map((person) => <option key={person.id} value={person.id}>{person.name} · {person.email}{person.active ? '' : ' · disabled account'}</option>)}</select></label>
              <label>Certificate name<input name="name" maxLength="120" placeholder="Intern's name as it should appear" required /></label>
              <label>Program or track<input name="track" maxLength="120" placeholder="Software Engineering" required /></label>
              <label>Internship start date<input name="startDate" type="date" /></label>
              <label>Completion date<input name="completionDate" type="date" /></label>
              <fieldset className="wide certificate-signatory"><legend>First signatory</legend><label>Name<input name="signatory1Name" maxLength="120" defaultValue="Chukwuemeka Nkama" /></label><label>Title<input name="signatory1Title" maxLength="120" defaultValue="Founder & Team Lead" /></label><label className="wide">PNG signature<input type="file" accept="image/png" disabled={certificateBusy} onChange={(event) => uploadCertificateSignature(event, 'signature1Url')} /></label><input type="hidden" name="signature1Url" />{certificateSignatures.signature1Url && <img className="certificate-signature-preview" src={new URL(certificateSignatures.signature1Url, location.origin).href} alt="First signatory signature preview" />}</fieldset>
              <fieldset className="wide certificate-signatory"><legend>Second signatory</legend><label>Name<input name="signatory2Name" maxLength="120" placeholder="Signatory name" /></label><label>Title<input name="signatory2Title" maxLength="120" placeholder="Signatory title" /></label><label className="wide">PNG signature<input type="file" accept="image/png" disabled={certificateBusy} onChange={(event) => uploadCertificateSignature(event, 'signature2Url')} /></label><input type="hidden" name="signature2Url" />{certificateSignatures.signature2Url && <img className="certificate-signature-preview" src={new URL(certificateSignatures.signature2Url, location.origin).href} alt="Second signatory signature preview" />}</fieldset>
              <label className="wide">Certificate statement<textarea name="description" rows="3" maxLength="500" defaultValue="For outstanding dedication, practical contribution, and successful completion of the webloxel Internship Program." /></label>
              <button className="button" type="submit" disabled={certificateBusy || !interns.length}>{certificateBusy ? 'Issuing certificate…' : 'Issue certificate'}</button>
            </form><Notice success={certificateNotice.startsWith('Certificate issued')}>{certificateNotice}</Notice>
          </section>
          <section className="master-card"><span className="eyebrow">CERTIFICATE LIBRARY</span><h2>Issued certificates</h2><div className="master-certificate-grid">{certificates.length ? certificates.map((certificate) => <article className="master-certificate-card" key={certificate.id}><img src={certificate.imageUrl} alt={`Certificate issued to ${certificate.certificateData.name}`} /><div><b>{certificate.certificateData.name}</b><small>{certificate.internEmail} · {certificate.certificateData.track}</small><code>{certificate.credentialId}</code><label>Certificate image URL<input readOnly value={new URL(certificate.imageUrl, location.origin).href} onFocus={(event) => event.currentTarget.select()} /></label><div className="master-certificate-actions"><button className="button secondary" type="button" onClick={() => copyCertificateUrl(certificate)}>Copy image URL</button><a className="button" href={certificate.pdfUrl}>Download PDF</a></div></div></article>) : <p>No certificates have been issued yet.</p>}</div></section>
        </>}
        {page === 'settings' && account && <WorkspaceProfileSettings account={account} roleLabel="Master administrator" theme={theme} onThemeChange={setTheme} onAccountChange={(updates) => setAccount((current) => current ? { ...current, ...updates } : current)} />}
      </div>
    </div>}
    {account && <WorkspaceMobileNav items={mobileNavItems} activeId={page} />}
    {trackToRemove && <div className="master-track-confirm-overlay" onClick={(event) => { if (event.target === event.currentTarget && !trackBusy) setTrackToRemove(null) }}>
      <section className="master-track-confirm" role="alertdialog" aria-modal="true" aria-labelledby="master-track-confirm-title" aria-describedby="master-track-confirm-description">
        <span className="eyebrow">REMOVE INTERNSHIP TRACK</span>
        <h2 id="master-track-confirm-title">Remove {trackToRemove.name}?</h2>
        <p id="master-track-confirm-description">This removes the track from the public application form. Existing applications will be kept.</p>
        <div className="master-track-confirm-actions"><button className="button secondary" type="button" autoFocus disabled={Boolean(trackBusy)} onClick={() => setTrackToRemove(null)}>Cancel</button><button className="button secondary master-danger" type="button" disabled={Boolean(trackBusy)} onClick={() => removeInternshipTrack(trackToRemove)}>{trackBusy === String(trackToRemove.id) ? 'Removing…' : 'Remove track'}</button></div>
      </section>
    </div>}
  </main>
}
