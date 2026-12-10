// @ts-nocheck
import { useEffect } from 'react'
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom'
import HomePage from './components/home/HomePage.tsx'
import MarketingPage from './components/marketing/MarketingPage.tsx'
import InternPortal from './intern-portal.tsx'
import InternshipPage from './internship-page.tsx'
import InternshipApply from './internship-apply.tsx'
import { WebloxLoaderHost } from './components/WebloxLoader.tsx'
import MasterAdmin from './master-admin.tsx'
import PortfolioPage from './portfolio.tsx'
import SignIn from './sign-in.tsx'
import StaffAdmin from './staff-admin.tsx'
import StaffDashboard from './staff-dashboard.tsx'
import StaffPortfolioBuilder from './staff-portfolio.tsx'
import StaffSignIn from './staff-sign-in.tsx'
import { setPageSeo } from './lib/seo.ts'















function RouteMetadata() {
  const { pathname } = useLocation()

  useEffect(() => {
    const pathKey = pathname.replace(/\/+$/, '') || '/'
    const labels = {
      '/internship': 'webloxel Internship Program | webloxel',
      '/': 'webloxel — Technology venture studio',
      '/index.html': 'webloxel — Technology venture studio',
      '/sign-in': 'Sign in | webloxel',
      '/sign-in.html': 'Sign in | webloxel',
      '/staff-sign-in': 'Staff and intern sign in | webloxel',
      '/staff-sign-in.html': 'Staff and intern sign in | webloxel',
      '/staff-admin': 'Staff admin | webloxel',
      '/staff-admin.html': 'Staff admin | webloxel',
      '/master-admin': 'Master admin | webloxel',
      '/master-admin.html': 'Master admin | webloxel',
      '/staff-dashboard': 'Staff dashboard | webloxel',
      '/staff-dashboard.html': 'Staff dashboard | webloxel',
      '/staff-portfolio': 'Portfolio builder | webloxel',
      '/staff-portfolio.html': 'Portfolio builder | webloxel',
      '/intern-portal': 'Intern portal | webloxel',
      '/intern-portal.html': 'Intern portal | webloxel',
      '/portfolio': 'Portfolio | webloxel',
      '/portfolio.html': 'Portfolio | webloxel',
    }
    const descriptions = {
      '/': 'webloxel builds, launches, and scales digital products for global markets. Thoughtful systems, decisive execution, and engineering for lasting value.',
      '/index.html': 'webloxel builds, launches, and scales digital products for global markets. Thoughtful systems, decisive execution, and engineering for lasting value.',
      '/internship': 'Build practical experience through real studio work, structured mentorship, and hands-on contribution in the webloxel Internship Program.',
    }
    if (labels[pathKey]) {
      if (descriptions[pathKey]) setPageSeo({ title: pathKey === '/' || pathKey === '/index.html' ? 'webloxel | Technology Venture Studio' : labels[pathKey], description: descriptions[pathKey], path: pathKey === '/index.html' ? '/' : pathKey })
      else document.title = labels[pathKey]
    }

    let referrer = document.querySelector('meta[name="referrer"]')
    if (!referrer) {
      referrer = document.createElement('meta')
      referrer.name = 'referrer'
      document.head.append(referrer)
    }
    referrer.content = ['/portfolio', '/portfolio.html', '/staff-sign-in', '/staff-sign-in.html'].includes(pathname)
      ? 'no-referrer'
      : 'strict-origin-when-cross-origin'
  }, [pathname])

  return null
}

function AppRoutes() {
  return <>
    <WebloxLoaderHost />
    <RouteMetadata />
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/index.html" element={<HomePage />} />
      <Route path="/ventures" element={<MarketingPage path="/ventures" />} />
      <Route path="/ventures/signarol" element={<MarketingPage path="/ventures/signarol" />} />
      <Route path="/services" element={<MarketingPage path="/services" />} />
      <Route path="/studio" element={<MarketingPage path="/studio" />} />
      <Route path="/careers" element={<MarketingPage path="/careers" />} />
      <Route path="/insights" element={<MarketingPage path="/insights" />} />
      <Route path="/contact" element={<MarketingPage path="/contact" />} />
      <Route path="/internship" element={<InternshipPage />} />
      <Route path="/internship/" element={<InternshipPage />} />
      <Route path="/internship/apply" element={<InternshipApply />} />
      <Route path="/sign-in" element={<SignIn />} />
      <Route path="/sign-in.html" element={<SignIn />} />
      <Route path="/staff-sign-in" element={<StaffSignIn />} />
      <Route path="/staff-sign-in.html" element={<StaffSignIn />} />
      <Route path="/staff-admin" element={<StaffAdmin />} />
      <Route path="/staff-admin.html" element={<StaffAdmin />} />
      <Route path="/master-admin" element={<MasterAdmin />} />
      <Route path="/master-admin.html" element={<MasterAdmin />} />
      <Route path="/staff-dashboard" element={<StaffDashboard />} />
      <Route path="/staff-dashboard.html" element={<StaffDashboard />} />
      <Route path="/staff-portfolio" element={<StaffPortfolioBuilder />} />
      <Route path="/staff-portfolio.html" element={<StaffPortfolioBuilder />} />
      <Route path="/intern-portal" element={<InternPortal />} />
      <Route path="/intern-portal.html" element={<InternPortal />} />
      <Route path="/portfolio" element={<PortfolioPage />} />
      <Route path="/portfolio.html" element={<PortfolioPage />} />
    </Routes>
  </>
}

export default function App() {
  return <BrowserRouter><AppRoutes /></BrowserRouter>
}
