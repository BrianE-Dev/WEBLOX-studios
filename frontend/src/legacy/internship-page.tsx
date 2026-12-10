// @ts-nocheck
import { useEffect, useState } from 'react'
import { SiteFooter, SiteHeader } from './components/home/HomePage.tsx'

const benefits = [
  ['01', 'Real Work', 'Contribute to practical tasks on real webloxel projects and initiatives.'],
  ['02', 'Structured Growth', 'Work against clear expectations, deadlines, and documented performance feedback.'],
  ['03', 'Studio Environment', 'See how product, engineering, growth, and operations work together.'],
  ['04', 'Portfolio & Experience', 'Leave with documented evidence of professional contribution.'],
]
const trackDescriptions = {
  'Software Engineering': 'Build, test, and improve reliable software for practical product and venture needs.',
  'UI/UX / Product Design': 'Shape useful product experiences through research, clear flows, and thoughtful interface design.',
  'Digital Marketing': 'Plan content, support campaigns, track results, and review engagement metrics.',
  'Business / Operations': 'Improve the systems, research, and operations that help studio ventures move forward.',
}
const steps = [
  ['Apply', 'Choose an open track and share your background, skills, and availability.'],
  ['Review', 'The team reviews your application and considers where you can contribute.'],
  ['Get started', 'If selected, you receive onboarding and a clear view of your work and expectations.'],
  ['Contribute', 'Work on practical studio tasks, share progress, and use feedback to improve.'],
]

function CertificateSample() {
  return <section className="internship-section internship-certificate-section" id="certificate">
    <div className="internship-section-heading centered"><span className="eyebrow">6 STEP COMPLETION JOURNEY · ACHIEVEMENT CREDENTIAL</span><h2>Proof of Mastery: Certificate of Internship</h2><p>Every graduate leaves with verifiable proof of their contributions: an official webloxel certificate of internship detailing track proficiency, shipped venture code, and formal leadership endorsements.</p></div>
    <div className="internship-certificate-layout">
      <div className="internship-certificate-frame"><article className="internship-certificate-art">
        <span className="certificate-corner top-left" /><span className="certificate-corner top-right" /><span className="certificate-corner bottom-left" /><span className="certificate-corner bottom-right" />
        <img className="certificate-watermark" src="/assets/weblox-logo-light.png" alt="" />
        <div className="certificate-wordmark"><img src="/assets/weblox-logo-light.png" alt="webloxel" /><span>webloxel <small>VENTURE FOUNDRY</small></span></div>
        <span className="certificate-overline">A PRACTICAL VENTURE CONTRIBUTION</span><h3>CERTIFICATE OF INTERNSHIP</h3><span className="certificate-presented">THIS IS PROUDLY PRESENTED TO</span>
        <strong className="certificate-sample-name">Clarissa Adamu</strong>
        <p>For outstanding dedication and successful completion of the webloxel Internship Program, contributing practical work to webloxel Studio ventures.</p>
        <div className="certificate-sample-details"><span>PROGRAM TRACK<b>Software Engineering</b></span><span>CONTRIBUTION<b>Signarol AI Pipeline</b></span><span>ISSUED<b>Sample preview</b></span><span>CREDENTIAL ID<b>webloxel-INT-SAMPLE</b></span></div>
        <div className="certificate-signatures"><span><i />Chukwuemeka Nkama<small>Founder &amp; Team Lead</small></span><span className="certificate-seal">webloxel<br />VERIFIED</span><span><i />Marcaulay Abraham<small>Internship Program Coordinator</small></span></div>
      </article></div>
      <aside className="certificate-details"><span className="eyebrow">DIGITAL CREDENTIAL</span><h3>Credential ready for verification</h3><p>Each issued certificate includes a unique credential ID, a shareable certificate image, and a downloadable PDF.</p><div><small>CREDENTIAL ID</small><code>webloxel-INT-SAMPLE</code></div><div><small>ISSUED BY</small><b>webloxel</b></div><span className="certificate-sample-label">SAMPLE PREVIEW</span><p className="certificate-detail-note">Official certificates are issued by webloxel after reviewing an intern’s contribution and completion of the program.</p></aside>
    </div>
  </section>
}

export default function InternshipPage() {
  const [tracks, setTracks] = useState([])
  useEffect(() => {
    let active = true
    fetch('/api/internship-tracks')
      .then((response) => response.ok ? response.json() : Promise.reject())
      .then((data) => { if (active) setTracks((data.tracks || []).filter((track) => track.isSelectable)) })
      .catch(() => {})
    return () => { active = false }
  }, [])

  return <main className="internship-page">
    <SiteHeader ctaHref="/internship/apply" activeHref="/internship" />
    <section className="internship-hero"><div><span className="eyebrow">webloxel INTERNSHIP PROGRAM</span><h1>Build. Learn. <em>Ship.</em></h1><p>A three-month program for emerging professionals contributing to practical studio work across product, technology, design, growth, and operations.</p><div className="internship-actions"><a className="button" href="/internship/apply">Apply for Internship <span>↗</span></a><a className="button secondary" href="#work">See how it works <span>↓</span></a></div></div><div className="internship-hero-console"><div><i /><i /><i /><span>webloxel CORE INTERNSHIP · LIVE</span><b>CONNECTED</b></div><small>STUDIO WORKFLOW</small><strong>System online</strong><code>Practical work · reviewed growth<br />Internship contribution active</code><small>PROGRAM TRACKS</small><strong>{tracks.length ? `${tracks.length} open ${tracks.length === 1 ? 'track' : 'tracks'}` : 'Track options'}</strong><code>◈ Practical contribution <b>ACTIVE</b><br />◈ Venture Studio <b>IN PROGRESS</b></code></div></section>
    <section className="internship-section" id="work"><div className="internship-section-heading"><div><span className="eyebrow">WHY webloxel</span><h2>Learn inside the work.</h2></div><p>The program is designed around practical contribution — not simulated classroom exercises.</p></div><div className="internship-card-grid">{benefits.map(([number, title, copy]) => <article key={number}><small>{number}</small><h3>{title}</h3><p>{copy}</p></article>)}</div></section>
    <section className="internship-section internship-shade"><div className="internship-section-heading"><div><span className="eyebrow">CURRENTLY OPEN · THREE MONTHS</span><h2>Internship tracks</h2></div></div><div className="internship-tracks-layout"><div className="internship-card-grid"><article className="internship-tracks-intro-card"><small>webloxel INTERNSHIP</small><h3>Find your track. Build real experience.</h3><p>Explore the tracks currently accepting applications. The program runs for three months.</p><p>Contribute to practical studio work, strengthen your skills, and learn through feedback from the team.</p><a className="button" href="/internship/apply">Explore open tracks <span>→</span></a></article></div><a className="internship-track-ad-link" href="/internship/apply" aria-label="Apply for the webloxel internship"><img className="internship-track-ad" src="/assets/internship-marketing-ad.png" alt="Digital Marketing Internship at webloxel. Click to apply." loading="lazy" decoding="async" /></a></div></section>
    <section className="internship-section internship-process-section" id="process">
      <div className="internship-section-heading"><div><span className="eyebrow">WORKING WITH US</span><h2>How the internship works.</h2></div><p>A straightforward path from application to practical, reviewed work.</p></div>
      <div className="internship-process-grid">{steps.map(([title, copy]) => <article key={title}><span className="internship-process-node" aria-hidden="true"/><h3>{title}</h3><p>{copy}</p></article>)}</div>
      <div className="internship-cadence"><h3>During the program</h3><p><span>DAILY</span>Set a focus in the morning and share an end-of-day update.</p><p><span>WEEKLY</span>Review progress and receive performance feedback.</p></div>
    </section>
    <CertificateSample />
    <section className="internship-apply" id="internship-apply"><div><span className="eyebrow">APPLICATIONS</span><h2>Apply for the webloxel<br /> Internship Program</h2><p>Ready to contribute to real work and build practical experience? Complete the application form and tell us where you can add value at webloxel.</p><a className="button" href="/internship/apply">Apply for Internship <span>↗</span></a><small>Applications are reviewed by the webloxel team.</small></div></section>
    <SiteFooter />
  </main>
}
