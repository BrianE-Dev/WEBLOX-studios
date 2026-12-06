'use client';

import { FormEvent, useEffect, useState } from 'react';
import { ArrowUpRight, Check } from 'lucide-react';

const enquiryMessages = [
  'Tell us where you are and what you want to change. We’ll take it from there.',
  'Share the goal, the challenge, or the idea you want to explore.',
  'A few details are enough to start a useful conversation.',
];

export default function EnquiryForm() {
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [messageIndex, setMessageIndex] = useState(0);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => setMessageIndex((current) => (current + 1) % enquiryMessages.length), 5200);
    return () => window.clearInterval(timer);
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setStatus('');
    try {
      const response = await fetch('/api/enquiries', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(new FormData(form))),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Unable to send your inquiry.');
      form.reset();
      setStatus("Thanks for reaching out. We'll be in touch.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Unable to send your inquiry.');
    } finally {
      setBusy(false);
    }
  }

  const input = 'mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3.5 text-sm font-medium text-slate-900 outline-none transition duration-200 placeholder:text-slate-400 hover:border-slate-300 focus:border-violet-600 focus:ring-4 focus:ring-violet-600/10';
  const label = 'block text-sm font-semibold text-slate-800';

  return (
    <section id="enquiry" className="overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-[0_24px_80px_rgba(15,23,42,.08)]">
      <div className="project-enquiry-header relative isolate overflow-hidden bg-[#111114] px-6 py-8 text-white sm:px-10 sm:py-10">
        <div aria-hidden="true" className="project-enquiry-orbit project-enquiry-orbit-outer pointer-events-none absolute -right-12 -top-28 -z-10 h-72 w-72 rounded-full border border-violet-300/10"><span /></div>
        <div aria-hidden="true" className="project-enquiry-orbit project-enquiry-orbit-inner pointer-events-none absolute -right-2 -top-[4.5rem] -z-10 h-52 w-52 rounded-full border border-violet-300/10"><span /></div>
        <div className="flex items-start justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-[11px] font-bold uppercase tracking-[.18em] text-violet-300">Start a conversation</p>
            <h2 className="mt-4 text-3xl font-semibold tracking-[-.045em] text-white sm:text-4xl">What are you looking to make?</h2>
            <p key={messageIndex} className="enquiry-header-message mt-3 min-h-12 max-w-xl text-sm leading-6 text-zinc-300 sm:text-base" aria-live="polite">{enquiryMessages[messageIndex]}</p>
          </div>
        </div>
        <div className="mt-7 flex items-center gap-2" role="group" aria-label="Choose a conversation prompt">
          {enquiryMessages.map((_, index) => <button key={index} type="button" onClick={() => setMessageIndex(index)} aria-label={`Show conversation prompt ${index + 1}`} aria-pressed={messageIndex === index} className={`enquiry-prompt-dot h-1.5 rounded-full ${messageIndex === index ? 'is-active w-9' : 'w-2.5'}`} />)}
        </div>
      </div>

      <div className="p-6 sm:p-10">
        {status && <p role="status" className={`mb-6 flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-medium ${status.startsWith('Thanks') ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800'}`}>{status.startsWith('Thanks') && <Check size={16}/>}{status}</p>}
        {!status.startsWith('Thanks') && <form onSubmit={submit} className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
          <div className="sm:col-span-2"><p className="text-xs font-bold uppercase tracking-[.14em] text-slate-400">A little about you</p></div>
          <label className={label}>Your name<input required name="name" type="text" autoComplete="name" placeholder="How should we address you?" className={input}/></label>
          <label className={label}>Company<input name="company" type="text" autoComplete="organization" placeholder="Your team or company" className={input}/></label>
          <label className={label}>Work email<input required name="email" type="email" autoComplete="email" placeholder="you@company.com" className={input}/></label>
          <label className={label}>Phone <span className="font-normal text-slate-400">(optional)</span><input name="phone" type="tel" autoComplete="tel" placeholder="Your number" className={input}/></label>

          <div className="mt-3 border-t border-slate-100 pt-5 sm:col-span-2"><p className="text-xs font-bold uppercase tracking-[.14em] text-slate-400">The project</p></div>
          <label className={label}>What do you need?<select required name="projectType" defaultValue="" className={input}><option value="" disabled>Select a service</option>{['Website','Web application','E-commerce','Mobile application','AI and automation','Venture collaboration','Other'].map((item) => <option key={item}>{item}</option>)}</select></label>
          <label className={label}>Budget range<select required name="budgetRange" defaultValue="" className={input}><option value="" disabled>Select a range</option><option>To be discussed</option><option>&#8358;1m - &#8358;5m</option><option>&#8358;5m - &#8358;15m</option><option>&#8358;15m+</option></select></label>
          <label className={`${label} sm:col-span-2`}>What would you like to achieve?<textarea required rows={4} name="description" placeholder="A few lines about the opportunity, the people it is for, or what success looks like." className={`${input} resize-y leading-6`}/></label>
          <label className={label}>Preferred timeline<input required name="timeline" type="text" placeholder="e.g. This quarter" className={input}/></label>
          <div className="flex items-end sm:justify-end"><button disabled={busy} className="group inline-flex min-h-[50px] w-full items-center justify-center gap-3 rounded-xl bg-slate-950 px-6 py-3.5 text-sm font-semibold text-white transition duration-200 hover:bg-violet-800 disabled:cursor-wait disabled:opacity-60 sm:w-auto">{busy ? 'Sending...' : 'Send project inquiry'}{!busy && <span className="grid h-7 w-7 place-items-center rounded-full bg-white/10 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"><ArrowUpRight size={15}/></span>}</button></div>
        </form>}
      </div>
    </section>
  );
}
