import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import SiteFooter from '../../components/site-footer';
import SiteHeader from '../../components/site-header';
import EnquiryForm from './enquiry-form';
import ServicesStory from './services-story';
import { marketingPages } from './data';

type MarketingPath = keyof typeof marketingPages;

export function MarketingPage({ path }: { path: MarketingPath }) {
  const [title, description] = marketingPages[path];
  const isServices = path === '/services';
  const isVentures = path === '/ventures';

  return (
    <div className="public-site min-h-screen bg-white text-slate-950">
      <SiteHeader />
      <main className={isServices ? 'py-0' : 'mx-auto max-w-7xl px-5 py-14 sm:px-8 sm:py-20'}>
        <div className={isServices?'services-page-hero relative isolate grid min-h-[calc(100svh-5rem)] content-center gap-0 bg-[#050507] py-14 md:py-16':'max-w-3xl'} style={isServices ? { backgroundImage: "linear-gradient(100deg,rgba(3,3,5,.84) 0%,rgba(3,3,5,.78) 54%,rgba(3,3,5,.86) 100%),url('/images/project-previews/servicehero.jpg')", backgroundSize: 'cover', backgroundPosition: 'center 48%' } : undefined}>
          <div className={isServices ? 'relative z-10 max-w-5xl' : ''}>
            <p className={`text-xs font-bold uppercase tracking-[0.18em] ${isServices?'text-violet-50':'text-violet-700'}`}>WEBLOX Studios <span className={`px-2 ${isServices?'text-white/40':'text-slate-300'}`}>/</span>{title}</p>
            <h1 className={`mt-5 text-4xl font-semibold leading-[1.02] tracking-tight sm:text-6xl lg:text-7xl ${isServices?'max-w-[15ch] text-slate-50':'text-slate-950'}`}>{isServices?'Digital products, built around your business.':title}</h1>
            {isServices && <p className="mt-6 max-w-2xl text-base leading-7 text-slate-200 sm:text-lg">From product strategy through launch and ongoing support, bring the right expertise together in one team.</p>}
            {isServices && <Link href="/start-a-project" className="mt-8 inline-flex min-h-11 items-center gap-2 rounded-full bg-violet-700 px-5 py-3 text-sm font-semibold text-white transition hover:bg-violet-600">Discuss a project <ArrowUpRight size={16}/></Link>}
          </div>
          {!isServices && <p className="max-w-2xl text-base leading-7 text-slate-600 sm:text-lg">{description}</p>}
          {isServices && <nav aria-label="Services overview" className="relative z-10 mt-14 flex flex-wrap items-center gap-x-5 gap-y-3 text-sm font-medium text-slate-200 sm:mt-16"><span className="mr-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/50">The process</span><a href="#phase-discover" className="transition hover:text-white">Plan & design</a><span aria-hidden="true" className="text-white/35">/</span><a href="#phase-build" className="transition hover:text-white">Build & launch</a><span aria-hidden="true" className="text-white/35">/</span><a href="#phase-grow" className="transition hover:text-white">Improve & support</a></nav>}
        </div>

        {isServices && <div className="mx-auto max-w-7xl px-5 pb-20 sm:px-8 sm:pb-24"><ServicesStory /></div>}

        {isVentures && <section className="mt-12 grid gap-8 rounded-3xl border border-white/10 bg-white/[0.03] p-7 lg:grid-cols-2 lg:p-10">
          <div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-300">Featured venture · AI MVP</p><h2 className="mt-4 text-3xl font-bold">Signarol</h2><p className="mt-4 leading-7 text-zinc-300">An AI-powered coding interview intelligence platform. Technical interview intelligence and live coding evaluation built to help teams make better hiring decisions.</p><Link href="/ventures/signarol" className="mt-7 inline-flex rounded-xl bg-violet-600 px-5 py-3 font-semibold hover:bg-violet-500">View Signarol <span className="ml-2">→</span></Link></div>
          <pre className="overflow-auto rounded-2xl border border-white/10 bg-black/40 p-6 font-mono text-sm leading-7 text-zinc-300"><small className="text-zinc-500">signarol_eval_worker.py</small><br /><br /><span className="text-violet-300">import</span> signarol_kernel<br /><br /><span className="text-violet-300">def</span> evaluate(candidate):<br />  telemetry = engine.run(candidate)<br />  <span className="text-violet-300">return</span> telemetry.score()</pre>
        </section>}

        {!isServices && !isVentures && <section className="mt-12 rounded-3xl border border-white/10 bg-white/[0.03] p-8 sm:p-12"><span className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-300">Coming soon</span><h2 className="mt-4 text-2xl font-bold">More to share soon.</h2><p className="mt-3 max-w-2xl leading-7 text-zinc-400">This page is still being prepared. Until then, contact WEBLOX to discuss a project or venture.</p><Link href="/contact" className="mt-6 inline-flex rounded-xl border border-white/15 px-5 py-3 font-semibold hover:border-violet-400">Start a conversation</Link></section>}
      </main>
      <SiteFooter />
    </div>
  );
}

export function ContactPage() {
  return <div className="public-site min-h-screen bg-white text-slate-950"><SiteHeader /><main className="mx-auto max-w-7xl px-5 py-14 sm:px-8 sm:py-20"><EnquiryForm /></main><SiteFooter /></div>;
}

export function SignarolPage() {
  return <div className="public-site min-h-screen bg-white text-slate-950"><SiteHeader /><main className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-24"><span className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-300">WEBLOX venture</span><h1 className="mt-4 max-w-4xl text-4xl font-bold leading-tight tracking-tight sm:text-6xl">Signarol makes technical interviews more intelligent.</h1><p className="mt-5 max-w-3xl text-lg leading-8 text-zinc-300">An AI-powered coding interview intelligence platform for better signals, clearer evaluation, and more thoughtful hiring decisions.</p><div className="mt-12 rounded-3xl border border-white/10 bg-white/[0.03] p-7 sm:p-10"><p className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-300">Co-building and ventures</p><h2 className="mt-3 text-2xl font-bold">Have an idea worth building?</h2><p className="mt-3 max-w-2xl text-zinc-400">Tell us what you’re working on. We’ll help identify a sensible next step.</p><Link href="/start-a-project" className="mt-6 inline-flex rounded-xl bg-violet-600 px-5 py-3 font-semibold hover:bg-violet-500">Let’s build <span className="ml-2">→</span></Link></div></main><SiteFooter /></div>;
}
