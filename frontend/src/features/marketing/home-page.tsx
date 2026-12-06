'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, ArrowUpRight, Braces, Code2, Cpu, Layers, Search, Workflow, Rocket, Palette, Database, MessageSquareQuote, Blocks, ChartNoAxesCombined } from 'lucide-react';
import SiteFooter from '../../components/site-footer';
import SiteHeader from '../../components/site-header';
import { Compass, PenTool, TrendingUp } from 'lucide-react';
import { projectScreens } from './project-previews';

const words=['digital products','web platforms','mobile apps','new ventures'];
const stages=[['01','Discover','Find the opportunity'],['02','Design','Shape the right experience'],['03','Build','Ship reliable technology'],['04','Grow','Learn and improve']];
const stageIcons=[Compass,PenTool,Code2,TrendingUp];
const reveal={hidden:{opacity:0,y:24},visible:{opacity:1,y:0}};
const revealTransition={duration:.65,ease:[.22,1,.36,1] as const};

export default function HomePage(){
 const reduceMotion=useReducedMotion();
 const [wordIndex,setWordIndex]=useState(0);
 const [wordIsChanging,setWordIsChanging]=useState(false);
 useEffect(()=>{const fade=window.setTimeout(()=>setWordIsChanging(true),6500);const change=window.setTimeout(()=>{setWordIndex(value=>(value+1)%words.length);setWordIsChanging(false);},7200);return()=>{window.clearTimeout(fade);window.clearTimeout(change);};},[wordIndex]);
 return <div className="public-site min-h-screen bg-white text-slate-950"><SiteHeader/><main>
  <section className="relative isolate overflow-hidden bg-white">
   <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_50%_42%,rgba(237,233,254,.78),transparent_48%)]" />
   <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
    <Code2 className="hero-float absolute left-[10%] top-[26%] hidden text-slate-950/[.14] sm:block" size={44} strokeWidth={1.25}/>
    <Cpu className="hero-float-delay absolute left-[18%] top-[68%] hidden text-slate-950/[.14] md:block" size={38} strokeWidth={1.25}/>
    <Braces className="hero-float-delay absolute right-[13%] top-[22%] hidden text-slate-950/[.14] sm:block" size={46} strokeWidth={1.2}/>
    <Layers className="hero-float absolute right-[19%] top-[69%] hidden text-slate-950/[.14] md:block" size={38} strokeWidth={1.2}/>
    <Workflow className="hero-float absolute right-[5%] top-[47%] hidden text-slate-950/[.14] lg:block" size={32} strokeWidth={1.2}/>
    <div aria-hidden="true" className="hero-crossing absolute left-[25%] top-[14%] hidden text-slate-950/[.14] md:block"><Palette size={23}/></div>
    <div aria-hidden="true" className="hero-crossing hero-crossing-2 absolute right-[24%] top-[57%] hidden text-slate-950/[.14] md:block"><Database size={22}/></div>
    <div aria-hidden="true" className="hero-crossing hero-crossing-3 absolute left-[48%] top-[83%] hidden text-slate-950/[.14] lg:block"><Rocket size={21}/></div>
    <Blocks className="hero-float-delay absolute left-[6%] top-[43%] hidden text-slate-950/[.14] sm:block" size={25} strokeWidth={1.35}/>
    <ChartNoAxesCombined className="hero-float absolute right-[34%] top-[16%] hidden text-slate-950/[.14] lg:block" size={24} strokeWidth={1.35}/>
   </div>
   <motion.div className="relative mx-auto flex min-h-[650px] max-w-6xl flex-col items-center justify-center px-5 py-24 text-center sm:min-h-[720px] sm:px-8 sm:py-32" initial="hidden" animate="visible" variants={{hidden:{},visible:{transition:{staggerChildren:reduceMotion?0:.12,delayChildren:reduceMotion?0:.08}}}}>
    <motion.p variants={reveal} transition={reduceMotion?{duration:0}:revealTransition} className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold tracking-wide text-slate-600 shadow-sm"><span className="h-2 w-2 rounded-full bg-violet-600"/>WEBLOX Studios &#183; Product & venture studio</motion.p>
    <motion.h1 variants={reveal} transition={reduceMotion?{duration:0}:revealTransition} className="mt-9 max-w-5xl overflow-visible pb-[.08em] text-5xl font-semibold leading-[1.16] tracking-[-.055em] text-slate-950 sm:text-6xl md:text-7xl lg:text-[5.5rem]">We make ideas into<br className="hidden sm:block"/> <span className="hero-word-stack" aria-live="polite"><span key={wordIndex} className={`hero-word ${wordIsChanging?'is-changing':'hero-word-enter'}`}>{words[wordIndex]}</span></span></motion.h1>
    <motion.p variants={reveal} transition={reduceMotion?{duration:0}:revealTransition} className="mt-7 max-w-2xl text-lg leading-8 text-slate-500 sm:text-xl">We help ambitious teams design, build, and launch digital products that make a difference.</motion.p>
    <motion.div variants={reveal} transition={reduceMotion?{duration:0}:revealTransition} className="mt-9 flex flex-wrap justify-center gap-3"><Link href="/start-a-project" className="rounded-full bg-slate-950 px-7 py-3.5 text-sm font-semibold text-white transition hover:bg-violet-800">Start a project <span aria-hidden="true">&#8594;</span></Link><Link href="/studio" className="rounded-full bg-slate-100 px-7 py-3.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-200">Explore our work</Link></motion.div>
    <motion.div variants={reveal} transition={reduceMotion?{duration:0}:revealTransition} className="mt-16 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-xs font-semibold uppercase tracking-[.14em] text-slate-400"><span>Product strategy</span><span className="hidden h-1 w-1 rounded-full bg-violet-300 sm:block"/><span>Design & engineering</span><span className="hidden h-1 w-1 rounded-full bg-violet-300 sm:block"/><span>Launch & growth</span></motion.div>
   </motion.div>
  </section>
  <ProjectShowcase />

  <Testimonials />
  <ClosingCTA />
 </main><SiteFooter/></div>;
}

function ClosingCTA(){
 const reduceMotion=useReducedMotion();
 return <motion.section initial="hidden" whileInView="visible" viewport={{once:true,amount:.25}} variants={reveal} transition={reduceMotion?{duration:0}:revealTransition} className="bg-white px-5 py-20 text-center sm:px-8 sm:py-24" aria-labelledby="closing-cta-heading">
  <motion.div variants={{hidden:{},visible:{transition:{staggerChildren:reduceMotion?0:.12}}}} className="mx-auto flex max-w-3xl flex-col items-center">
   <h2 id="closing-cta-heading" className="text-4xl font-semibold leading-[1.04] tracking-[-.055em] text-slate-950 sm:text-6xl">Build what matters.<br/>Make what’s next.</h2>
   <p className="mt-5 max-w-xl text-sm leading-6 text-slate-600 sm:text-base">From the first idea to launch and beyond, we help turn good opportunities into thoughtful digital products.</p>
   <div className="mt-7 flex flex-wrap items-center justify-center gap-2"><Link href="/start-a-project" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-slate-950 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-slate-800">Start a project <ArrowUpRight size={15}/></Link><Link href="/studio" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-slate-100 px-5 py-3 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-200">Explore our work <ArrowRight size={15}/></Link></div>
  </motion.div>
 </motion.section>;
}
function ProcessJourney(){
 const [active,setActive]=useState(0);
 const [reduced,setReduced]=useState(false);
 useEffect(()=>{
  const query=window.matchMedia('(prefers-reduced-motion: reduce)');
  const update=()=>setReduced(query.matches);
  update();
  query.addEventListener('change',update);
  return()=>query.removeEventListener('change',update);
 },[]);
 useEffect(()=>{
  if(reduced)return;
  const timer=window.setInterval(()=>setActive(value=>(value+1)%stages.length),4200);
  return()=>window.clearInterval(timer);
 },[reduced]);
 const progress=active/(stages.length-1)*100;
 return <section className="border-y border-slate-200/80 bg-[#f8f8fb]" aria-label="How we work">
  <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24">
   <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
    <div className="max-w-2xl">
     <p className="text-xs font-bold uppercase tracking-[.18em] text-violet-700">How we work</p>
     <h2 className="mt-3 text-3xl font-semibold tracking-[-.035em] text-slate-950 sm:text-4xl">A clear path from idea to impact.</h2>
    </div>
    <p className="max-w-sm text-sm leading-6 text-slate-600">One experienced team to find the opportunity, build the right thing, and help it grow.</p>
   </div>
   <div className="mt-12">
    <div className="relative mx-[12.5%] mb-7 hidden h-8 lg:block" aria-hidden="true">
     <div className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-slate-200">
      <span className="block h-full bg-violet-500 transition-[width] duration-700 ease-out" style={{width:`${progress}%`}} />
     </div>
     <div className="absolute inset-0 grid grid-cols-4">
      {stages.map(([number],index)=><span key={number} className="flex items-center justify-center"><i className={`h-3 w-3 rounded-full border-[3px] transition-all duration-500 ${index<=active?'border-violet-600 bg-white':'border-slate-300 bg-[#f8f8fb]'}`} /></span>)}
     </div>
    </div>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
     {stages.map(([number,title,copy],index)=>{
      const Icon=stageIcons[index];
      const selected=active===index;
      return <button type="button" key={number} onClick={()=>setActive(index)} aria-pressed={selected} className={`group relative flex min-h-[218px] flex-col rounded-2xl border p-5 text-left transition-all duration-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2 ${selected?'border-violet-200 bg-white shadow-lg shadow-slate-900/[.045]':'border-slate-200 bg-white/55 hover:border-slate-300 hover:bg-white'}`}>
       <div className="flex w-full items-center justify-between">
        <span className={`grid h-11 w-11 place-items-center rounded-xl transition-colors duration-500 ${selected?'bg-violet-700 text-white':'bg-slate-100 text-slate-500 group-hover:text-violet-700'}`}><Icon size={20} strokeWidth={1.7}/></span>
        <span className={`font-mono text-[11px] font-semibold tracking-wide ${selected?'text-violet-700':'text-slate-400'}`}>{number}<span className="px-1 text-slate-300">/</span>04</span>
       </div>
       <h3 className="mt-7 text-lg font-semibold tracking-tight text-slate-950">{title}</h3>
       <p className="mt-1.5 text-sm leading-6 text-slate-500">{copy}</p>
       <span className={`absolute inset-x-5 bottom-0 h-[2px] origin-left rounded-full bg-violet-600 transition-transform duration-500 ${selected&&!reduced?'scale-x-100':'scale-x-0'}`} />
      </button>;
     })}
    </div>
    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
     <p className="text-xs text-slate-500"><span className="font-semibold text-slate-800">{stages[active][1]}</span><span className="px-2 text-slate-300">/</span>Our process, step by step</p>
    </div>
   </div>
  </div>
 </section>;
}
const productHeadlines=['Joyful onboarding','AI chat & search','Clean dashboards','Editable profiles'];

function ProjectShowcase(){
 const reduceMotion=useReducedMotion();
 const [headlineIndex,setHeadlineIndex]=useState(0);
 const [typedHeadline,setTypedHeadline]=useState('');
 const [deletingHeadline,setDeletingHeadline]=useState(false);
 useEffect(()=>{
  const target=productHeadlines[headlineIndex];
  const doneTyping=!deletingHeadline&&typedHeadline===target;
  const timer=window.setTimeout(()=>{
   if(doneTyping){setDeletingHeadline(true);return;}
   if(deletingHeadline&&typedHeadline===''){setHeadlineIndex(index=>(index+1)%productHeadlines.length);setDeletingHeadline(false);return;}
   setTypedHeadline(deletingHeadline?typedHeadline.slice(0,-1):target.slice(0,typedHeadline.length+1));
  },doneTyping?1100:deletingHeadline?35:76);
  return()=>window.clearTimeout(timer);
 },[deletingHeadline,headlineIndex,typedHeadline]);
 const cards=(copy:boolean)=><div className="flex shrink-0 items-center gap-5 pr-5 sm:gap-8 sm:pr-8" aria-hidden={copy||undefined}>
  {projectScreens.map((screen,index)=><motion.article key={`${copy?'copy-':''}${screen.image}`} initial={reduceMotion?false:{opacity:0,y:28}} whileInView={reduceMotion?undefined:{opacity:1,y:0}} viewport={{once:true,amount:.2}} transition={{duration:.65,delay:copy?0:index*.08,ease:[.22,1,.36,1]}} className={`${screen.width} group relative shrink-0 ${index%2===0?'self-start':'self-end'} ${index%3===1?'translate-y-5 sm:translate-y-9':''}`}>
   <div className={`relative ${screen.ratio} overflow-hidden rounded-[1.35rem] bg-[#f0f0f2] p-2.5 sm:rounded-[1.8rem] sm:p-3`}>
    <Image src={`/images/project-previews/${screen.image}`} alt={copy?'':screen.alt} fill sizes="(max-width: 640px) 80vw, 650px" className="object-cover object-top transition-transform duration-700 group-hover:scale-[1.025]" priority={!copy&&index<2}/>
   </div>
   <div className="absolute -left-2 -top-3 flex items-center gap-2 rounded-full bg-white/95 py-1.5 pl-1.5 pr-3 shadow-[0_8px_30px_rgba(15,23,42,.09)] ring-1 ring-slate-950/[.04] backdrop-blur sm:-left-3 sm:-top-4 sm:py-2 sm:pl-2 sm:pr-4"><span className="grid h-7 w-7 place-items-center rounded-full bg-slate-950 text-[9px] font-bold tracking-tight text-white sm:h-9 sm:w-9 sm:text-[10px]">{screen.product.slice(0,2).toUpperCase()}</span><span className="text-[10px] font-semibold text-slate-700 sm:text-xs">{screen.product}</span></div>
   <p className="mt-3 px-1 text-xs font-medium text-slate-600 sm:mt-4 sm:px-2 sm:text-sm">{screen.title}</p>
  </motion.article>)}
 </div>;
 return <section id="work" className="overflow-hidden bg-white py-20 sm:py-28" aria-labelledby="work-heading">
  <motion.div initial="hidden" whileInView="visible" viewport={{once:true,amount:.35}} variants={{hidden:{},visible:{transition:{staggerChildren:reduceMotion?0:.12}}}} className="mx-auto max-w-7xl px-5 sm:px-8"><div className="max-w-4xl"><motion.p variants={reveal} transition={reduceMotion?{duration:0}:revealTransition} className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[.18em] text-violet-700"><Search size={14} strokeWidth={1.8}/> Product experiences</motion.p><motion.h2 variants={reveal} transition={reduceMotion?{duration:0}:revealTransition} id="work-heading" className="mt-5 min-h-[1.08em] text-4xl font-semibold leading-[1.04] tracking-[-.05em] text-slate-950 sm:text-6xl" aria-live="polite">Made for <span className="text-violet-700">{typedHeadline}</span><span className="ml-1 inline-block h-[.78em] w-[2px] translate-y-[.04em] animate-pulse bg-violet-500" aria-hidden="true"/></motion.h2><motion.p variants={reveal} transition={reduceMotion?{duration:0}:revealTransition} className="mt-4 max-w-xl text-sm leading-6 text-slate-600 sm:text-base">A moving collection of digital product details, interfaces, and ideas.</motion.p></div></motion.div>
  <div className="mt-10 overflow-hidden py-6 sm:mt-14 sm:py-8">
   <div className="flex w-max animate-project-marquee motion-reduce:animate-none">{cards(false)}{cards(true)}</div>
  </div>
  <div className="mx-auto mt-5 flex max-w-7xl justify-center px-5 sm:px-8"><Link href="/studio" className="group inline-flex items-center gap-3 rounded-full border border-slate-200 bg-white px-6 py-3.5 text-sm font-semibold text-slate-900 shadow-sm transition duration-300 hover:-translate-y-0.5 hover:border-violet-300 hover:shadow-lg hover:shadow-violet-950/5">Explore more products <span className="grid h-7 w-7 place-items-center rounded-full bg-slate-950 text-white transition duration-300 group-hover:bg-violet-700"><ArrowUpRight size={15}/></span></Link></div>
 </section>;
}
const testimonials=[
 {quote:'The team made a complicated product feel clear from the first conversation. We always knew what was happening and what came next.',role:'Product lead',client:'Client',company:'Product team',avatar:'https://i.pravatar.cc/96?img=12'},
 {quote:'They listened closely, challenged our assumptions, and helped us focus on the work that would make the biggest difference.',role:'Founder',client:'Founder',company:'Technology company',avatar:'https://i.pravatar.cc/96?img=47'},
 {quote:'The experience felt thoughtful at every step. We went from a rough idea to a product our team could confidently put in front of people.',role:'Operations lead',client:'Operations lead',company:'Digital business',avatar:'https://i.pravatar.cc/96?img=32'},
] as const;

function Testimonials(){
 const reduceMotion=useReducedMotion();
 const [active,setActive]=useState(0);
 const [reduced,setReduced]=useState(false);
 useEffect(()=>{
  const query=window.matchMedia('(prefers-reduced-motion: reduce)');
  const update=()=>setReduced(query.matches);
  update();query.addEventListener('change',update);
  return()=>query.removeEventListener('change',update);
 },[]);
 useEffect(()=>{
  if(reduced)return;
  const timer=window.setInterval(()=>setActive(value=>(value+1)%testimonials.length),6500);
  return()=>window.clearInterval(timer);
 },[reduced]);
 const item=testimonials[active];
 return <section className="bg-[#f5f5f6]" aria-label="Client testimonials">
  <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-24">
   <div className="grid gap-7 md:grid-cols-[minmax(0,1fr)_230px] md:items-center md:gap-10">
    <motion.div key={active} initial={reduceMotion?false:{opacity:0,y:16}} animate={{opacity:1,y:0}} transition={{duration:reduceMotion?0:.45,ease:[.22,1,.36,1]}} aria-live="polite"><MessageSquareQuote size={28} strokeWidth={2.5} className="mb-5 text-slate-950"/><blockquote className="max-w-4xl text-2xl font-bold leading-[1.2] tracking-[-.04em] text-[#171717] sm:text-3xl lg:text-[2.7rem]">{item.quote}</blockquote><div className="mt-5 flex justify-end"><MessageSquareQuote size={28} strokeWidth={2.5} className="rotate-180 text-slate-950"/></div></motion.div>
    <motion.div key={`avatar-${active}`} initial={reduceMotion?false:{opacity:0,x:12}} animate={{opacity:1,x:0}} transition={{duration:reduceMotion?0:.45,delay:reduceMotion?0:.12}} className="flex items-center gap-3 md:pl-2"><img src={item.avatar} alt="" className="h-12 w-12 shrink-0 rounded-full object-cover"/><div className="min-w-0"><p className="text-sm font-bold text-slate-950">{item.client}</p><p className="mt-0.5 text-xs text-slate-500">{item.role} at {item.company}</p></div></motion.div>
   </div>
  </div>
 </section>;
}
