import { ReactNode } from 'react';
import Link from 'next/link';
import BrandMark from '../../components/brand-mark';

export function AuthShell({title,eyebrow,description,children}:{title:string;eyebrow:string;description:string;children:ReactNode}){
 return <main className="min-h-svh bg-[#111112] text-white lg:grid lg:grid-cols-[.92fr_1.08fr]">
  <section className="relative flex min-h-svh flex-col px-6 pb-8 pt-7 sm:px-12 lg:justify-center lg:px-16 lg:py-10 xl:px-24"><div className="mx-auto flex w-full max-w-md flex-1 flex-col lg:block">
   <Link href="/" aria-label="webloxel home" className="mx-auto inline-flex items-center lg:mx-0"><BrandMark alt="webloxel" className="h-9 w-[72px] object-contain" /></Link>
   <div className="flex flex-1 flex-col justify-center pb-4 lg:block lg:pb-0">
    <p className="mt-8 text-center text-xs font-semibold uppercase tracking-[.2em] text-violet-300 lg:mt-12 lg:text-left">{eyebrow}</p><h1 className="mt-3 text-center text-3xl font-semibold tracking-tight sm:text-4xl lg:text-left">{title}</h1><p className="mx-auto mt-3 max-w-sm text-center text-sm leading-6 text-zinc-400 lg:mx-0 lg:text-left">{description}</p>
    {children}
   </div>
   <p className="mt-6 text-center text-xs text-zinc-600 lg:mt-10 lg:text-left">Secure access to webloxel</p>
  </div></section>
  <aside aria-hidden="true" className="auth-art relative hidden min-h-screen overflow-hidden lg:block">
   <div className="auth-art__wash absolute inset-0"/>
   <div className="auth-art__glow auth-art__glow--one"/><div className="auth-art__glow auth-art__glow--two"/>
   <div className="auth-art__orbit auth-art__orbit--outer"><i/><i/><i/></div>
   <div className="auth-art__orbit auth-art__orbit--inner"><i/><i/></div>
   <div className="auth-art__core"><span className="auth-art__core-mark">W</span><span className="auth-art__core-ring"/></div>
   <div className="auth-art__tile auth-art__tile--violet"><i/><i/><i/></div>
   <div className="auth-art__tile auth-art__tile--mint"><i/><i/><i/></div>
   <div className="auth-art__tile auth-art__tile--gold"><i/><i/></div>
   <div className="absolute bottom-8 left-10 right-10 h-px bg-gradient-to-r from-transparent via-violet-300/35 to-transparent"/>
  </aside>
 </main>;
}
