'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Check, Code2, Gauge, MessageCircle, Search, ShieldCheck } from 'lucide-react';
import { serviceList } from './data';

const stories = [
  {
    eyebrow: 'Plan · strategy & design',
    title: 'Decide what deserves to be built.',
    copy: 'We start with the people, problem, and business goal. Together, we turn what we learn into a clear product direction, a focused scope, and a plan your team can act on.',
    services: [0, 1, 2],
    visual: 'discover',
  },
  {
    eyebrow: 'Build · product & engineering',
    title: 'Turn a clear direction into a dependable product.',
    copy: 'Design and engineering move together from first prototype to launch. We build and test the website, app, or platform around real user needs, with performance and accessibility built in.',
    services: [3, 4, 5],
    visual: 'build',
  },
  {
    eyebrow: 'Improve · launch & support',
    title: 'Launch, learn, and keep improving.',
    copy: 'We help your team monitor reliability, listen to customers, and use product signals to choose the next improvements. Ongoing support can include security, platform work, and product updates.',
    services: [6, 7, 8],
    visual: 'grow',
  },
];

export default function ServicesStory() {
  useEffect(() => {
    const nodes = document.querySelectorAll<HTMLElement>('[data-story-reveal]');
    if (!('IntersectionObserver' in window)) {
      nodes.forEach((node) => node.classList.add('story-visible'));
      return;
    }
    const observer = new IntersectionObserver((entries) => entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('story-visible');
        observer.unobserve(entry.target);
      }
    }), { threshold: 0.14 });
    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, []);

  return <div className="mt-12 sm:mt-16">
    <div className="relative">
      {stories.map((story, index) => <section id={`phase-${story.visual}`} key={story.visual} data-story-reveal className={`story-reveal relative grid gap-10 border-t border-slate-200 py-16 sm:py-20 md:grid-cols-[minmax(0,.9fr)_minmax(380px,1.1fr)] md:items-center md:gap-16 md:pl-16 ${index % 2 ? 'md:[&>div:first-child]:order-2' : ''}`}>
        <div className="relative">
          <p className="text-xs font-bold uppercase tracking-[.16em] text-violet-700">{story.eyebrow}</p>
          <h2 className="mt-4 max-w-xl text-4xl font-semibold leading-[1.06] tracking-[-.045em] text-slate-950 sm:text-5xl">{story.title}</h2>
          <p className="mt-5 max-w-xl text-base leading-7 text-slate-600 sm:text-lg sm:leading-8">{story.copy}</p>
          <div className="mt-8">
            {story.services.map((serviceIndex) => {
              const [, title, copy] = serviceList[serviceIndex];
              return <article key={title} className="group grid gap-1 border-t border-slate-200 py-3.5 sm:grid-cols-[minmax(0,.8fr)_minmax(0,1.2fr)] sm:gap-4">
                <h3 className="text-sm font-semibold tracking-tight text-slate-900 transition-colors group-hover:text-violet-700">{title}</h3>
                <p className="text-xs leading-5 text-slate-500">{copy}</p>
              </article>;
            })}
          </div>
        </div>
        <StoryVisual kind={story.visual} />
      </section>)}
    </div>

    <div className="mt-4 flex flex-col justify-between gap-6 rounded-3xl bg-violet-50 p-8 sm:flex-row sm:items-center sm:p-10">
      <div><p className="text-xs font-bold uppercase tracking-[.16em] text-violet-700">A good place to start</p><h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">Tell us what you’re trying to make better.</h2></div>
      <Link href="/start-a-project" className="inline-flex shrink-0 items-center gap-2 rounded-full bg-slate-950 px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-violet-800">Talk to our team <ArrowUpRight size={16} /></Link>
    </div>
  </div>;
}

function StoryVisual({ kind }: { kind: string }) {
  if (kind === 'discover') return <div className="story-visual relative grid min-h-[390px] place-items-center overflow-hidden rounded-[2rem] bg-[#f2eff9] p-5 sm:p-8">
    <div aria-hidden="true" className="story-orbit absolute h-72 w-72 rounded-full border border-violet-200/70" />
    <div aria-hidden="true" className="story-orbit story-orbit-2 absolute h-56 w-56 rounded-full border border-violet-200/50" />
    <div className="relative w-full max-w-md rounded-[1.4rem] border border-white bg-white p-5 shadow-[0_24px_64px_-30px_rgba(50,30,85,.28)] sm:p-6">
      <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-violet-50 text-violet-700"><Search size={19} strokeWidth={1.8} /></span><div><p className="text-sm font-semibold text-slate-900">Discovery brief</p><p className="mt-0.5 text-[10px] text-slate-500">Strategy &amp; customer needs</p></div></div>
        <span className="flex shrink-0 items-center gap-1.5 text-[10px] font-semibold text-emerald-700"><Check size={13} /> Direction clear</span>
      </div>
      <div className="mt-5 rounded-xl bg-slate-50 p-4 sm:p-5">
        <p className="text-[10px] font-bold uppercase tracking-[.15em] text-violet-700">The opportunity</p>
        <p className="mt-2 text-sm font-semibold leading-6 text-slate-900 sm:text-base">Help people find the right option, faster.</p>
        <div className="mt-4 space-y-2.5" aria-hidden="true"><div className="story-write h-2 w-full rounded-full bg-slate-200" /><div className="story-write story-write-2 h-2 w-4/5 rounded-full bg-slate-200" /><div className="story-write story-write-3 h-2 w-3/5 rounded-full bg-slate-200" /></div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2"><span className="story-chip story-chip-1 rounded-full bg-violet-50 px-3 py-1.5 text-[11px] font-medium text-violet-800">Customer need</span><span className="story-chip story-chip-2 rounded-full bg-slate-100 px-3 py-1.5 text-[11px] font-medium text-slate-700">Product direction</span></div>
      <div className="story-update mt-4 flex items-center gap-2 border-t border-slate-100 pt-4 text-xs text-slate-600"><span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-violet-600" /><span><b className="font-semibold text-slate-900">Next decision:</b> make the next step easier to find.</span></div>
    </div>
  </div>;

  if (kind === 'build') return <div className="story-visual relative grid min-h-[390px] place-items-center overflow-hidden rounded-[2rem] bg-[#f2eff9] p-5 sm:p-8">
    <div aria-hidden="true" className="story-build-glow absolute h-64 w-64 rounded-full bg-violet-300/25 blur-3xl" />
    <div className="relative w-full max-w-md rounded-[1.4rem] border border-white bg-white p-5 shadow-[0_24px_64px_-30px_rgba(50,30,85,.28)] sm:p-6">
      <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div><p className="text-sm font-semibold text-slate-900">Prototype review</p><p className="mt-1 flex items-center gap-1.5 text-[10px] text-slate-500"><i className="h-1.5 w-1.5 rounded-full bg-violet-600" />Product, design &amp; engineering</p></div>
        <span className="text-slate-800"><Code2 size={21} strokeWidth={1.7} /></span>
      </div>
      <div className="mt-5 flex items-start gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-slate-100 text-slate-700"><MessageCircle size={16} /></span>
        <div className="rounded-2xl rounded-tl-sm bg-slate-100 px-4 py-3"><p className="text-[9px] font-semibold uppercase tracking-wide text-slate-500">Product team</p><p className="mt-1 text-xs leading-5 text-slate-700">The next step still feels unclear. Can we simplify the choice?</p></div>
      </div>
      <div className="story-chat-response mt-3 flex justify-end"><div className="max-w-[86%] rounded-2xl rounded-tr-sm bg-violet-700 px-4 py-3 text-white"><p className="text-[9px] font-semibold uppercase tracking-wide text-violet-100">Design &amp; engineering</p><p className="mt-1 text-xs leading-5">Yes. We’ll reduce the options and make the next action clear.</p></div></div>
      <div className="story-chat-status mt-5 flex items-center gap-2 border-t border-slate-100 pt-4 text-[10px] font-medium text-slate-600"><span className="grid h-6 w-6 place-items-center rounded-full bg-emerald-50 text-emerald-700"><Check size={13} /></span>Ready for the next review <span className="ml-auto text-slate-400">Prototype</span></div>
    </div>
  </div>;

  return <div className="story-visual relative grid min-h-[390px] place-items-center overflow-hidden rounded-[2rem] bg-[#f2eff9] p-5 sm:p-8">
    <div className="relative w-full max-w-lg rounded-[1.4rem] border border-white bg-white p-5 shadow-[0_24px_64px_-30px_rgba(50,30,85,.22)] sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div><p className="text-sm font-semibold text-slate-900">Product health</p><p className="mt-1 text-[10px] text-slate-500">Signals to guide what happens next</p></div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-50 px-2.5 py-1 text-[10px] font-semibold text-violet-800"><i className="story-live-dot h-1.5 w-1.5 rounded-full bg-violet-600" />Ongoing</span>
      </div>
      <div className="mt-5 flex flex-wrap gap-2"><span className="rounded-full bg-violet-700 px-3 py-1.5 text-[10px] font-semibold text-white">Usage</span><span className="rounded-full bg-slate-100 px-3 py-1.5 text-[10px] font-medium text-slate-600">Reliability</span><span className="rounded-full bg-slate-100 px-3 py-1.5 text-[10px] font-medium text-slate-600">Customer feedback</span></div>
      <div className="mt-4 rounded-xl bg-slate-50 px-3 py-3">
        <div className="relative h-32 overflow-hidden">
          <div aria-hidden="true" className="absolute inset-0 flex flex-col justify-between py-3"><span className="border-t border-slate-200/80" /><span className="border-t border-slate-200/80" /><span className="border-t border-slate-200/80" /></div>
          <div aria-hidden="true" className="absolute inset-x-2 bottom-3 top-3 flex items-end justify-between gap-2">{[30, 44, 39, 64, 56, 81, 70, 93].map((height, index) => <span key={index} className="story-chart-bar w-full rounded-t-sm bg-violet-300/75" style={{ height: `${height}%`, animationDelay: `${index * 110}ms` }} />)}</div>
          <svg aria-hidden="true" className="absolute inset-2 h-[calc(100%-1rem)] w-[calc(100%-1rem)] overflow-visible" viewBox="0 0 480 100" preserveAspectRatio="none"><path className="story-chart-line" pathLength="1" d="M0 78 C42 70 46 56 88 59 S143 70 176 46 S225 57 260 38 S306 50 347 28 S403 41 480 12" fill="none" stroke="#7c3aed" strokeWidth="2.5" strokeLinecap="round" /><circle className="story-chart-point" cx="480" cy="12" r="4" fill="#7c3aed" /></svg>
        </div>
        <div className="mt-2 flex items-center justify-between px-1 text-[9px] font-medium text-slate-400"><span>Launch</span><span>Learn</span><span>Improve</span></div>
      </div>
      <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-4 text-[10px] text-slate-600"><span className="grid h-7 w-7 place-items-center rounded-lg bg-violet-50 text-violet-700"><Gauge size={15} /></span><span>Use customer signals to prioritise the next improvement.</span><ShieldCheck size={15} className="ml-auto shrink-0 text-emerald-700" /></div>
    </div>
  </div>;
}
