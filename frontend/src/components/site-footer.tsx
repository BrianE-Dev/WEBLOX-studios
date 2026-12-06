'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ArrowUp, ArrowUpRight, Mail } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import type { CSSProperties } from 'react';

const footerGroups = [
  { title: 'Explore', links: [['Ventures', '/ventures'], ['Services', '/services'], ['Studio', '/studio']] },
  { title: 'Resources', links: [['Insights', '/insights'], ['Careers', '/careers'], ['Internship', '/internship']] },
  { title: 'Get in touch', links: [['Start a project', '/start-a-project'], ['Sign in', '/sign-in']] },
] as const;

const socials = [
  { name: 'LinkedIn', href: 'https://www.linkedin.com/company/weblox-studios/' },
  { name: 'Instagram', href: 'https://www.instagram.com/webloxstudios/' },
  { name: 'YouTube', href: 'https://www.youtube.com/@webloxstudios' },
] as const;

const wordmark = 'WEBLOX'.split('');

export default function SiteFooter() {
  const reduceMotion = useReducedMotion();
  const footerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const wordmark = footerRef.current?.querySelector<HTMLElement>('.footer-wordmark');
    if (!wordmark) return;
    if (!('IntersectionObserver' in window)) {
      wordmark.classList.add('footer-visible');
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      wordmark.classList.toggle('footer-visible', entry.isIntersecting);
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    observer.observe(wordmark);
    return () => observer.disconnect();
  }, []);

  return (
    <>
    <motion.footer ref={footerRef} initial={reduceMotion ? false : { opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: .08 }} transition={{ duration: reduceMotion ? 0 : .6, ease: [.22, 1, .36, 1] }} className="relative isolate overflow-hidden bg-[#111114] text-white">
      <div className="mx-auto max-w-7xl px-5 pb-0 pt-14 sm:px-8 sm:pt-20">
        <div className="grid gap-12 lg:grid-cols-[1.2fr_1.8fr] lg:gap-20">
          <div className="max-w-sm">
            <Link href="/" aria-label="WEBLOX Studios home" className="inline-flex items-center gap-3 text-lg font-bold tracking-[.08em] text-white">
              <img src="/assets/weblox-mark.png" alt="" className="h-7 w-auto object-contain" />
              <span>WEBLOX</span>
            </Link>
            <p className="mt-5 text-sm leading-6 text-zinc-400">Thoughtful engineering and digital products, built to move good ideas forward.</p>
            <Link href="/start-a-project" className="footer-text-link mt-6 inline-flex items-center gap-2 text-sm font-semibold text-white transition-colors hover:text-violet-300">
              Have a project in mind? <ArrowUpRight size={16} />
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-x-8 gap-y-10 sm:grid-cols-3">
            {footerGroups.map((group) => (
              <div key={group.title} className="grid content-start justify-items-start gap-3.5">
                <h2 className="mb-1 text-[11px] font-semibold uppercase tracking-[.16em] text-zinc-500">{group.title}</h2>
                {group.links.map(([label, href]) => (
                  <Link key={href} href={href} className="footer-text-link text-sm font-medium text-zinc-200">{label}</Link>
                ))}
              </div>
            ))}
          </div>
        </div>

        <div className="mt-14 flex flex-col gap-5 py-6 sm:mt-16 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-zinc-500">© {new Date().getFullYear()} WEBLOX Studios. Built with intent.</p>
          <div className="flex items-center justify-between gap-5 sm:justify-end sm:gap-7">
            <Link href="/contact" className="footer-text-link inline-flex items-center gap-2 text-xs font-medium text-zinc-400 transition-colors hover:text-white"><Mail size={14} /> Say hello</Link>
            <div className="flex items-center gap-2" aria-label="Social media">
              {socials.map(({ name, href }) => (
                <a key={name} href={href} target="_blank" rel="noreferrer" aria-label={`WEBLOX Studios on ${name}`} className="grid h-9 w-9 place-items-center rounded-full text-zinc-400 transition-colors hover:bg-white/10 hover:text-white"><SocialIcon name={name}/></a>
              ))}
              <a href="https://x.com/webloxstudios" target="_blank" rel="noreferrer" aria-label="WEBLOX Studios on X" className="grid h-9 w-9 place-items-center rounded-full text-sm font-semibold text-zinc-400 transition-colors hover:bg-white/10 hover:text-white">𝕏</a>
            </div>
          </div>
        </div>
      </div>

      <div aria-label="WEBLOX" className="footer-wordmark relative flex h-[clamp(72px,12vw,170px)] select-none items-end justify-center overflow-hidden px-5 sm:px-8" role="img">
        <div aria-hidden="true" className="relative flex w-full justify-between whitespace-nowrap bg-gradient-to-b from-[#4c1d95]/85 via-[#3b0764]/80 to-[#312e81]/75 bg-clip-text font-bold leading-[.78] tracking-[-.075em] text-transparent [font-size:clamp(4.5rem,14.8vw,14rem)]">
          {wordmark.map((letter, index) => <span key={letter} className="footer-letter" style={{ '--letter-index': index } as CSSProperties}>{letter}</span>)}
        </div>
      </div>
    </motion.footer>
    <ScrollToTopControl />
    </>
  );
}

function ScrollToTopControl() {
  const [scrollProgress, setScrollProgress] = useState(0);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let frame = 0;
    const updateProgress = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => {
        const scrollable = document.documentElement.scrollHeight - window.innerHeight;
        setScrollProgress(scrollable > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 0);
        setVisible(window.scrollY > 320);
      });
    };
    updateProgress();
    window.addEventListener('scroll', updateProgress, { passive: true });
    window.addEventListener('resize', updateProgress);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', updateProgress);
      window.removeEventListener('resize', updateProgress);
    };
  }, []);

  return <div className={`group/scrolltop fixed bottom-6 right-5 z-[60] flex flex-col items-center gap-2 transition duration-300 motion-reduce:transition-none ${visible ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-2 opacity-0'}`}>
    <div aria-hidden="true" className="relative h-10 w-[2px] overflow-hidden rounded-full bg-slate-400/35">
      <span className="absolute inset-x-0 top-0 rounded-full bg-violet-500 transition-[height] duration-150" style={{ height: `${scrollProgress * 100}%` }} />
    </div>
    <span aria-hidden="true" className="pointer-events-none absolute bottom-3 right-full mr-2 translate-y-1 whitespace-nowrap rounded-full border border-white/10 bg-[#111114] px-3 py-1.5 text-[11px] font-semibold text-slate-100 opacity-0 shadow-lg transition duration-200 group-hover/scrolltop:translate-y-0 group-hover/scrolltop:opacity-100 group-focus-within/scrolltop:translate-y-0 group-focus-within/scrolltop:opacity-100">Back to top</span>
    <button type="button" aria-label="Back to top" onClick={() => window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })} className="group grid h-11 w-11 place-items-center rounded-full bg-[#111114] text-slate-50 shadow-lg shadow-slate-950/20 ring-1 ring-white/20 transition duration-300 hover:-translate-y-1 hover:bg-violet-700 hover:shadow-violet-900/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2 motion-reduce:transition-none">
      <ArrowUp size={18} strokeWidth={2.1} className="transition-transform duration-300 group-hover:-translate-y-0.5 motion-reduce:transition-none" />
    </button>
  </div>;
}

function SocialIcon({ name }: { name: string }) {
  if (name === 'LinkedIn') return <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor"><path d="M5.2 3.5a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4ZM3.4 9.6h3.7v11H3.4v-11Zm5.9 0h3.5v1.5h.1a3.9 3.9 0 0 1 3.5-1.9c3.7 0 4.4 2.4 4.4 5.5v5.9h-3.7v-5.2c0-1.2 0-2.8-1.8-2.8s-2.1 1.3-2.1 2.7v5.3H9.3v-11Z"/></svg>;
  if (name === 'YouTube') return <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor"><path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8ZM9.6 15.6V8.4l6.2 3.6-6.2 3.6Z"/></svg>;
  return <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".8" fill="currentColor" stroke="none"/></svg>;
}
