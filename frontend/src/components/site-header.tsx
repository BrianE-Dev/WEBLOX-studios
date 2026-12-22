'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { Menu, X } from 'lucide-react';

const links = [['Services','/services'],['Studio','/studio'],['Internship','/internship']] as const;

export default function SiteHeader({ logoVariant = 'mark' }: { logoVariant?: 'mark' | 'wordmark' }) {
  const reduceMotion = useReducedMotion();
  const [menuOpen,setMenuOpen]=useState(false);
  const [menuMounted,setMenuMounted]=useState(false);
  const [isScrolled,setIsScrolled]=useState(false);
  const logoSrc = logoVariant === 'wordmark' ? '/assets/brand-wordmark.jpeg' : '/assets/brand-mark.jpeg';
  const logoClass = logoVariant === 'wordmark' ? 'h-12 w-[116px] object-contain' : 'h-9 w-[72px] object-contain';

  useEffect(()=>{
    function updateScroll(){setIsScrolled(window.scrollY>8);}
    function escape(event:KeyboardEvent){if(event.key==='Escape'){setMenuOpen(false);}}
    updateScroll();window.addEventListener('scroll',updateScroll,{passive:true});
    document.addEventListener('keydown',escape);
    return()=>{window.removeEventListener('scroll',updateScroll);document.removeEventListener('keydown',escape);};
  },[]);

  useEffect(()=>{
    if(menuOpen){setMenuMounted(true);return;}
    if(!menuMounted)return;
    const delay=window.matchMedia('(prefers-reduced-motion: reduce)').matches?0:360;
    const timer=window.setTimeout(()=>setMenuMounted(false),delay);
    return()=>window.clearTimeout(timer);
  },[menuOpen,menuMounted]);

  return <motion.header initial={reduceMotion ? false : { opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduceMotion ? 0 : .45, ease: [.22, 1, .36, 1] }} className={`sticky top-0 z-50 border-b bg-white/95 text-slate-950 backdrop-blur-xl transition-colors duration-300 ${isScrolled?'border-slate-200/80':'border-transparent'}`}>
    <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-6 px-5 sm:px-8">
      <div className="flex min-w-0 items-center gap-9 sm:gap-12">
        <Link href="/" className="flex shrink-0 items-center" aria-label="webloxel home"><img src={logoSrc} alt={logoVariant === 'wordmark' ? 'webloxel studios' : 'webloxel'} className={logoClass}/></Link>
        <nav className="hidden items-center gap-8 text-[15px] font-semibold tracking-[-.01em] text-slate-950 lg:flex" aria-label="Primary navigation">{links.map(([label,href])=><Link key={href} href={href} className="transition-colors hover:text-violet-800">{label}</Link>)}</nav>
      </div>
      <div className="hidden items-center gap-3 sm:flex">
        <Link href="/sign-in" className="rounded-lg px-3 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-slate-100">Sign in</Link>
        <Link href="/start-a-project" className="rounded-lg bg-violet-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-800">Start a project</Link>
      </div>
      <button type="button" className="rounded-lg border border-slate-200 p-2.5 text-slate-700 sm:hidden" aria-label={menuOpen?'Close navigation':'Open navigation'} aria-expanded={menuOpen} onClick={()=>{if(menuOpen)setMenuOpen(false);else{setMenuMounted(true);setMenuOpen(true);}}}>{menuOpen?<X size={19}/>:<Menu size={19}/>}</button>
    </div>
    {menuMounted&&typeof document!=='undefined'&&createPortal(<div className={`mobile-nav-overlay fixed inset-0 z-[100] bg-slate-950/40 backdrop-blur-[3px] sm:hidden ${menuOpen?'menu-open':'menu-closing'}`} onClick={()=>setMenuOpen(false)}>
      <aside role="dialog" aria-modal="true" aria-label="Mobile navigation" className="mobile-nav-drawer absolute bottom-0 right-0 top-0 flex w-[min(88vw,390px)] flex-col border-l border-slate-200/80 bg-white/95 px-6 pb-7 shadow-2xl shadow-slate-950/15 backdrop-blur-xl" onClick={event=>event.stopPropagation()}>
        <div className="-mx-6 flex h-[72px] shrink-0 items-center justify-between border-b border-slate-100 px-6">
          <Link href="/" onClick={()=>setMenuOpen(false)} aria-label="webloxel home" className="flex items-center"><img src={logoSrc} alt={logoVariant === 'wordmark' ? 'webloxel studios' : 'webloxel'} className={logoClass}/></Link>
          <button type="button" onClick={()=>setMenuOpen(false)} aria-label="Close navigation" className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-50 hover:text-slate-950"><X size={18}/></button>
        </div>
        <nav className="mt-6 grid gap-1" aria-label="Mobile navigation">{links.map(([label,href],index)=><Link key={href} href={href} onClick={()=>setMenuOpen(false)} className="mobile-nav-link flex items-center border-b border-slate-100 py-4 text-lg font-semibold tracking-tight text-slate-900 transition-colors hover:text-violet-700" style={{animationDelay:`${index*70}ms`}}>{label}</Link>)}</nav>
        <p className="mt-8 text-[10px] font-bold uppercase tracking-[.18em] text-slate-400">Workspace</p>
        <nav className="mt-2 grid" aria-label="Sign in"><Link href="/sign-in" onClick={()=>setMenuOpen(false)} className="mobile-nav-link py-3 text-sm font-medium text-slate-600 hover:text-violet-700">Sign in to your account</Link></nav>
        <Link href="/start-a-project" onClick={()=>setMenuOpen(false)} className="mt-auto inline-flex min-h-12 items-center justify-center rounded-xl bg-slate-950 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800">Start a project</Link>
      </aside>
    </div>, document.body)}
  </motion.header>;
}

