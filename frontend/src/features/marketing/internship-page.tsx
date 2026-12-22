'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowUpRight } from 'lucide-react';
import SiteFooter from '../../components/site-footer';
import SiteHeader from '../../components/site-header';

type Track = { id: number | string; name: string; isSelectable: boolean };
type TrackStatus = 'loading' | 'ready' | 'empty' | 'error';

const journey = [
  {
    title: 'Apply',
    copy: 'Choose an available track and tell us about your experience, skills, and availability.',
  },
  {
    title: 'Review',
    copy: 'The team reviews your application and considers where you can contribute.',
  },
  {
    title: 'Get started',
    copy: 'Selected interns receive onboarding and a clear view of their work and expectations.',
  },
  {
    title: 'Contribute',
    copy: 'Work on practical studio tasks, share progress, and use feedback to improve.',
  },
];

export default function InternshipPage() {
  const [tracks, setTracks] = useState<Track[]>([]);
  const [tracksStatus, setTracksStatus] = useState<TrackStatus>('loading');
  const [activeJourney, setActiveJourney] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [journeyVisible, setJourneyVisible] = useState(false);
  const journeySection = useRef<HTMLElement>(null);

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    const node = journeySection.current;
    if (!node || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(([entry]) => setJourneyVisible(entry.isIntersecting), { threshold: 0.25 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (reducedMotion || !journeyVisible) return;
    const timer = window.setTimeout(() => setActiveJourney((current) => (current + 1) % journey.length), 4200);
    return () => window.clearTimeout(timer);
  }, [activeJourney, reducedMotion, journeyVisible]);

  useEffect(() => {
    let active = true;
    fetch('/api/internship-tracks')
      .then(async (response) => {
        if (!response.ok) throw new Error('Could not load tracks');
        return response.json();
      })
      .then((data) => {
        if (!active) return;
        const openTracks = ((data.tracks || []) as Track[]).filter((track) => track.isSelectable);
        setTracks(openTracks);
        setTracksStatus(openTracks.length ? 'ready' : 'empty');
      })
      .catch(() => {
        if (active) setTracksStatus('error');
      });
    return () => { active = false; };
  }, []);

  return <div className="public-site min-h-screen bg-white text-slate-950">
    <SiteHeader />
    <main>
      <section className="relative overflow-hidden bg-[#faf9fc]">
        <div aria-hidden="true" className="pointer-events-none absolute -right-28 -top-40 h-[30rem] w-[30rem] rounded-full bg-violet-200/40 blur-3xl" />
        <div className="relative mx-auto grid max-w-7xl gap-12 px-5 py-16 sm:px-8 sm:py-24 lg:grid-cols-[1.1fr_0.7fr] lg:items-center lg:gap-20">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-700">webloxel internship program</p>
            <h1 className="mt-5 max-w-3xl text-5xl font-semibold leading-[1.04] tracking-[-0.055em] text-slate-950 sm:text-6xl lg:text-7xl">
              Learn by doing <span className="text-violet-700">real work.</span>
            </h1>
            <p className="mt-6 max-w-2xl text-base leading-7 text-slate-600 sm:text-lg sm:leading-8">
              A three-month internship for emerging professionals who want to contribute to practical webloxel studio work and grow through regular feedback.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/internship/apply" className="inline-flex min-h-12 items-center justify-center gap-3 rounded-full bg-violet-700 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-violet-800">
                View open tracks <span aria-hidden="true">↗</span>
              </Link>
              <a href="#how-it-works" className="inline-flex min-h-12 items-center justify-center rounded-full px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-white">
                How it works
              </a>
            </div>
          </div>

          <aside aria-label="Program details" className="relative rounded-[1.75rem] border border-slate-200/80 bg-white p-6 shadow-[0_24px_70px_-42px_rgba(36,22,66,.28)] sm:p-8">
            <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-5">
              <p className="text-sm font-semibold text-slate-950">The program, at a glance</p>
              <span className="h-2 w-2 rounded-full bg-violet-600" aria-hidden="true" />
            </div>
            <dl className="divide-y divide-slate-100">
              <div className="flex items-start justify-between gap-6 py-5">
                <dt className="text-sm text-slate-500">Duration</dt>
                <dd className="text-right text-sm font-semibold text-slate-900">Three months</dd>
              </div>
              <div className="flex items-start justify-between gap-6 py-5">
                <dt className="text-sm text-slate-500">The work</dt>
                <dd className="max-w-44 text-right text-sm font-semibold leading-6 text-slate-900">Practical studio projects</dd>
              </div>
              <div className="flex items-start justify-between gap-6 py-5">
                <dt className="text-sm text-slate-500">The rhythm</dt>
                <dd className="max-w-48 text-right text-sm font-semibold leading-6 text-slate-900">Daily check-ins, weekly feedback</dd>
              </div>
            </dl>
            <p className="mt-1 rounded-2xl bg-[#f7f5fb] px-4 py-3 text-sm leading-6 text-slate-600">
              Clear expectations, practical contribution, and a regular chance to learn from the work.
            </p>
          </aside>
        </div>
      </section>

      <section id="tracks" className="scroll-mt-24 mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20">
        <div>
          <div className="mb-9 max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-700">Find your starting point</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-[-0.04em] text-slate-950 sm:text-4xl">Choose a track that fits your strengths.</h2>
            <p className="mt-4 max-w-2xl text-base leading-7 text-slate-600">Open tracks are managed by the webloxel team. The application form shows the options currently accepting applications.</p>
          </div>

          <div className="grid gap-8 lg:grid-cols-[1fr_1.1fr] lg:items-stretch">
          <div aria-live="polite" className="flex">
            {tracksStatus === 'loading' && <p className="rounded-2xl border border-slate-200 bg-slate-50 p-6 text-sm text-slate-500">Loading available tracks…</p>}
            {tracksStatus === 'ready' && <div className="grid gap-3 sm:grid-cols-2">{tracks.map((track) => <article key={track.id} className="group flex min-h-24 items-center justify-between gap-5 rounded-2xl border border-slate-200 bg-white p-5 transition duration-300 hover:-translate-y-1 hover:border-violet-200 hover:shadow-[0_18px_36px_-26px_rgba(91,33,182,.35)]"><h3 className="text-base font-semibold text-slate-900">{track.name}</h3><span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#f5f2fa] text-violet-700 transition group-hover:bg-violet-700 group-hover:text-white">↗</span></article>)}</div>}
            {tracksStatus === 'empty' && <div className="flex w-full flex-col justify-center rounded-2xl border border-slate-200 bg-slate-50 p-6 sm:p-7"><h3 className="text-lg font-semibold text-slate-900">No tracks are accepting applications right now.</h3><p className="mt-2 max-w-xl text-sm leading-6 text-slate-600">Track availability changes over time. Check the application page for the latest options.</p><Link href="/internship/apply" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-violet-700 hover:text-violet-900">Check application options <span aria-hidden="true">↗</span></Link></div>}
            {tracksStatus === 'error' && <div className="flex w-full flex-col justify-center rounded-2xl border border-slate-200 bg-slate-50 p-6 sm:p-7"><h3 className="text-lg font-semibold text-slate-900">Track availability could not load.</h3><p className="mt-2 text-sm leading-6 text-slate-600">You can still open the application page to check the current options.</p><Link href="/internship/apply" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-violet-700 hover:text-violet-900">Open application page <span aria-hidden="true">↗</span></Link></div>}
          </div>
          <Link href="/internship/apply" aria-label="Apply for the webloxel internship" className="group block overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-[0_24px_70px_-42px_rgba(36,22,66,.28)] transition duration-300 hover:-translate-y-1 hover:border-violet-200 hover:shadow-[0_28px_75px_-38px_rgba(76,29,149,.3)]">
            <div className="relative aspect-[1.75] overflow-hidden bg-[#210354]">
              <Image src="/assets/internship-marketing-ad.png" alt="webloxel Digital Marketing Internship program" fill sizes="(max-width: 1024px) 92vw, 34vw" className="object-cover transition-transform duration-700 group-hover:scale-[1.035]" />
            </div>
            <div className="flex items-center justify-between gap-3 px-4 py-3.5">
              <span className="text-sm font-semibold text-slate-900">Explore the internship</span>
              <ArrowUpRight size={17} className="shrink-0 text-violet-700 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
            </div>
          </Link>
          </div>
        </div>
      </section>

      <section ref={journeySection} id="how-it-works" className="scroll-mt-24 border-y border-slate-200 bg-[#faf9fc]">
        <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20">
          <div className="grid gap-6 md:grid-cols-[0.8fr_1.2fr] md:items-end">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-700">From application to contribution</p>
              <h2 className="mt-3 max-w-xl text-3xl font-semibold tracking-[-0.04em] text-slate-950 sm:text-4xl">A clear process, with feedback along the way.</h2>
            </div>
            <p className="max-w-2xl text-base leading-7 text-slate-600 md:justify-self-end">Know what happens next, what the team expects, and where you can ask questions as you work.</p>
          </div>

          <div className="relative mt-12">
            <div aria-hidden="true" className="absolute left-[12.5%] right-[12.5%] top-[6px] hidden h-px bg-slate-200 lg:block">
              <span className="block h-full bg-violet-600 transition-[width] duration-700 ease-out" style={{ width: `${activeJourney / (journey.length - 1) * 100}%` }} />
              {activeJourney < journey.length - 1 && <span key={activeJourney} className={`internship-journey-segment ${journeyVisible && !reducedMotion ? 'is-running' : ''}`} style={{ left: `${activeJourney / (journey.length - 1) * 100}%`, width: `${100 / (journey.length - 1)}%` }}><i /></span>}
            </div>
            <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
              {journey.map((step, index) => {
                const selected = activeJourney === index;
                return <button type="button" key={step.title} onClick={() => setActiveJourney(index)} aria-pressed={selected} className="group relative flex flex-col items-center px-2 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-4 sm:px-5">
                  <span aria-hidden="true" className={`relative z-10 grid h-[13px] w-[13px] place-items-center rounded-full border-[3px] border-white transition-all duration-500 ${index <= activeJourney ? 'bg-violet-700 shadow-[0_0_0_1px_#c4b5fd]' : 'bg-slate-300 shadow-[0_0_0_1px_#e2e8f0]'} ${selected && !reducedMotion ? 'scale-125 ring-4 ring-violet-200/70' : ''}`} />
                  <span className={`mt-5 flex h-4 items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.16em] transition-all duration-500 ${selected ? 'translate-y-0 text-violet-700 opacity-100' : 'translate-y-1 text-transparent opacity-0'}`} aria-hidden="true"><i className="h-1.5 w-1.5 rounded-full bg-violet-600" />Current step</span>
                  <h3 className={`mt-1 text-base font-semibold tracking-tight transition-colors duration-500 ${selected ? 'text-slate-950' : 'text-slate-700 group-hover:text-violet-800'}`}>{step.title}</h3>
                  <p className={`mt-2 max-w-xs text-sm leading-6 transition-colors duration-500 ${selected ? 'text-slate-600' : 'text-slate-500'}`}>{step.copy}</p>
                  <span aria-hidden="true" className={`mt-3 h-px origin-center rounded-full bg-violet-600 transition-all duration-500 ${selected && !reducedMotion ? 'w-10 opacity-100' : 'w-0 opacity-0'}`} />
                </button>;
              })}
            </div>
            <div className="mt-8 grid gap-5 border-t border-slate-200 pt-5 md:grid-cols-[.65fr_1fr_1fr] md:items-start md:gap-8">
              <div><p className="text-[10px] font-bold uppercase tracking-[0.16em] text-violet-700">Ongoing support</p><p className="mt-1 text-sm font-semibold text-slate-900">Guidance from day one</p></div>
              <p className="text-sm leading-6 text-slate-600"><span className="mr-2 text-[10px] font-bold uppercase tracking-[0.14em] text-violet-700">Daily</span>Set a focus in the morning and share an end-of-day update.</p>
              <p className="text-sm leading-6 text-slate-600"><span className="mr-2 text-[10px] font-bold uppercase tracking-[0.14em] text-violet-700">Weekly</span>Review progress and receive performance feedback.</p>
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="internship-certificate-heading" className="border-b border-slate-200 bg-white">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-[.75fr_1.25fr] lg:gap-14">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-700">Recognising your contribution</p>
            <h2 id="internship-certificate-heading" className="mt-3 max-w-lg text-3xl font-semibold tracking-[-0.04em] text-slate-950 sm:text-4xl">A credential earned through the work.</h2>
            <p className="mt-4 max-w-lg text-base leading-7 text-slate-600">After successful completion and review, webloxel issues a personalised certificate of internship that reflects your track and contribution.</p>
            <ul className="mt-6 space-y-3 text-sm text-slate-700">
              <li className="flex items-center gap-3"><span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-violet-600" />A unique credential ID for verification</li>
              <li className="flex items-center gap-3"><span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-violet-600" />A shareable certificate image and downloadable PDF</li>
            </ul>
          </div>

          <article aria-label="webloxel certificate of internship design" className="relative isolate mx-auto flex min-h-[320px] w-full max-w-3xl flex-col items-center justify-center overflow-hidden rounded-[1.4rem] border border-violet-200 bg-[linear-gradient(140deg,#fff_0%,#fcfbff_58%,#f5f0ff_100%)] px-6 py-10 text-center shadow-[0_28px_80px_-48px_rgba(76,29,149,.32)] sm:aspect-[1.48] sm:min-h-[390px] sm:px-12">
            <div aria-hidden="true" className="absolute inset-3 rounded-[1rem] border border-violet-200/80 sm:inset-4" />
            <div aria-hidden="true" className="absolute inset-[1.15rem] rounded-[.8rem] border border-slate-100 sm:inset-[1.35rem]" />
            <div aria-hidden="true" className="absolute -right-16 -top-20 -z-10 h-64 w-64 rounded-full border border-violet-200/50" />
            <img src="/assets/brand-mark.jpeg" alt="" className="relative h-10 w-[80px] object-contain sm:h-12 sm:w-24" />
            <p className="relative mt-3 text-[9px] font-bold uppercase tracking-[0.24em] text-violet-800 sm:text-[10px]">webloxel <span className="px-1.5 text-violet-300">/</span> Internship Program</p>
            <span aria-hidden="true" className="relative mt-5 h-px w-16 bg-violet-300" />
            <p className="relative mt-5 text-[9px] font-semibold uppercase tracking-[0.2em] text-slate-500">Awarded for successful completion</p>
            <h3 className="relative mt-2 font-serif text-2xl font-medium tracking-[-0.02em] text-slate-950 sm:text-4xl">Certificate of Internship</h3>
            <p className="relative mt-3 max-w-lg text-xs leading-5 text-slate-600 sm:text-sm sm:leading-6">In recognition of practical contribution, consistent growth, and completion of the webloxel internship program.</p>
            <div className="relative mt-6 flex w-full max-w-lg items-center justify-between gap-4 border-t border-violet-100 pt-4 text-left">
              <div><p className="text-[8px] font-semibold uppercase tracking-[0.15em] text-slate-400">Issued by</p><p className="mt-1 text-[10px] font-semibold text-slate-800 sm:text-xs">webloxel</p></div>
              <span aria-hidden="true" className="grid h-11 w-11 shrink-0 rotate-[-8deg] place-items-center rounded-full border border-amber-500/60 text-center text-[7px] font-bold leading-tight tracking-[0.08em] text-amber-700 sm:h-14 sm:w-14 sm:text-[8px]">webloxel<br />VERIFIED</span>
              <div className="text-right"><p className="text-[8px] font-semibold uppercase tracking-[0.15em] text-slate-400">Credential</p><p className="mt-1 text-[10px] font-semibold text-slate-800 sm:text-xs">Individually verified</p></div>
            </div>
          </article>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20">
        <div className="flex flex-col gap-7 rounded-[1.75rem] bg-[#f5f2fa] p-7 sm:p-10 md:flex-row md:items-center md:justify-between md:p-12">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-700">Take the next step</p>
            <h2 className="mt-3 text-2xl font-semibold tracking-[-0.04em] text-slate-950 sm:text-3xl">Ready to put your skills to work?</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">See which tracks are open and tell us what you could bring to the team.</p>
          </div>
          <Link href="/internship/apply" className="inline-flex min-h-12 shrink-0 items-center justify-center gap-3 rounded-full bg-slate-950 px-6 py-3 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-violet-800">Start an application <span aria-hidden="true">↗</span></Link>
        </div>
      </section>
    </main>
    <SiteFooter />
  </div>;
}
