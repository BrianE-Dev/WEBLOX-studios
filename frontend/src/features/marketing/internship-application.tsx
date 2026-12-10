'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import SiteHeader from '../../components/site-header';
import SiteFooter from '../../components/site-footer';

type Track = { id: number | string; name: string; isSelectable: boolean };
const fieldClass = 'mt-2 w-full rounded-xl border border-white/15 bg-black/30 px-4 py-3 text-white outline-none focus:border-violet-400 disabled:opacity-50';
const labelClass = 'block text-sm text-zinc-200';

async function fileToBase64(file: File) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }
  return btoa(binary);
}

export default function InternshipApplicationPage() {
  const [tracks, setTracks] = useState<Track[]>([]);
  const [tracksStatus, setTracksStatus] = useState<'loading' | 'ready' | 'empty' | 'error'>('loading');
  const [trackRequest, setTrackRequest] = useState(0);
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');

  useEffect(() => {
    let active = true;
    setTracksStatus('loading');
    fetch('/api/internship-tracks', { cache: 'no-store' })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Could not load internship tracks.');
        return (data.tracks || []) as Track[];
      })
      .then((items) => {
        if (!active) return;
        setTracks(items);
        setTracksStatus(items.some((track) => track.isSelectable) ? 'ready' : 'empty');
      })
      .catch(() => { if (active) setTracksStatus('error'); });
    return () => { active = false; };
  }, [trackRequest]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus('loading');
    setMessage('');
    const form = event.currentTarget;
    const values = new FormData(form);
    const resume = values.get('resume');
    if (!(resume instanceof File) || !resume.size) {
      setStatus('error');
      setMessage('Please attach your CV or résumé.');
      return;
    }
    if (resume.size > 5 * 1024 * 1024) {
      setStatus('error');
      setMessage('Upload a PDF, DOC, or DOCX file no larger than 5 MB.');
      return;
    }
    const application: Record<string, unknown> = Object.fromEntries(values.entries());
    delete application.resume;
    application.consent = values.get('consent') === 'on';
    try {
      const response = await fetch('/api/internship-applications', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          ...application,
          resume: { name: resume.name, type: resume.type, data: await fileToBase64(resume) },
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'We could not submit your application. Please try again.');
      form.reset();
      setStatus('success');
    } catch (error) {
      setStatus('error');
      setMessage(error instanceof Error ? error.message : 'We could not submit your application. Please try again.');
    }
  }

  return <div className="public-site min-h-screen bg-white text-slate-950"><SiteHeader /><main className="mx-auto max-w-5xl px-5 py-12 sm:px-8 sm:py-20">
    <div className="mb-9"><Link href="/internship" className="text-sm text-violet-300 hover:text-violet-200">← Back to internship</Link><p className="mt-8 text-xs font-semibold uppercase tracking-[0.2em] text-violet-300">Internship application · three months</p><h1 className="mt-3 text-4xl font-bold tracking-tight sm:text-5xl">Apply for an internship</h1><p className="mt-4 max-w-3xl leading-7 text-zinc-300">Choose a track and tell us how you can contribute to practical webloxel studio work. The program runs for three months.</p></div>
    {status === 'success' ? <section role="status" className="rounded-2xl border border-emerald-300/30 bg-emerald-400/10 p-7"><h2 className="text-2xl font-bold">Application received</h2><p className="mt-3 text-zinc-200">Thank you for applying to the webloxel internship. The team will review your application.</p></section> : <form onSubmit={submit} className="grid gap-5 rounded-3xl border border-white/10 bg-white/[0.03] p-6 sm:grid-cols-2 sm:p-9">
      <label className={labelClass}>Full name<input className={fieldClass} name="fullName" autoComplete="name" required /></label>
      <label className={labelClass}>Email address<input className={fieldClass} name="email" type="email" autoComplete="email" required /></label>
      <label className={labelClass}>Phone number<input className={fieldClass} name="phone" type="tel" autoComplete="tel" required /></label>
      <label className={labelClass}>Preferred internship track<select className={fieldClass} name="track" required disabled={tracksStatus !== 'ready'} defaultValue=""><option value="" disabled>{tracksStatus === 'loading' ? 'Loading tracks…' : 'Select a track'}</option>{tracks.filter((track) => track.isSelectable).map((track) => <option key={track.id} value={track.name}>{track.name}</option>)}</select>{tracksStatus === 'error' && <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1"><small role="alert" className="text-rose-300">The track service is unavailable. Check the API and database connection, then retry.</small><button type="button" className="text-xs font-semibold text-violet-700 underline underline-offset-2 transition hover:text-violet-500" onClick={() => setTrackRequest((request) => request + 1)}>Retry</button></span>}{tracksStatus === 'empty' && <small className="mt-2 block text-zinc-400">Applications are currently closed for all tracks.</small>}</label>
      <label className={labelClass}>Program duration<input className={fieldClass} value="3 months" readOnly /><input type="hidden" name="duration" value="3 months" /></label>
      <label className={labelClass}>Current background<input className={fieldClass} name="background" required placeholder="Student, recent graduate, career starter" /></label>
      <label className={`${labelClass} sm:col-span-2`}>Relevant skills<textarea className={fieldClass} name="skills" rows={4} required /></label>
      <label className={`${labelClass} sm:col-span-2`}>Why would you like to join webloxel?<textarea className={fieldClass} name="motivation" rows={5} required /></label>
      <label className={labelClass}>Available start date<input className={fieldClass} name="startDate" type="date" required /></label>
      <label className={labelClass}>Weekly availability<input className={fieldClass} name="availability" required placeholder="For example: weekdays, 20 hours" /></label>
      <label className={`${labelClass} sm:col-span-2`}>CV or résumé<input className={`${fieldClass} file:mr-4 file:rounded-lg file:border-0 file:bg-violet-600 file:px-3 file:py-2 file:text-sm`} name="resume" type="file" accept=".pdf,.doc,.docx" required /><small className="mt-2 block text-zinc-400">PDF, DOC, or DOCX. Maximum file size 5 MB.</small></label>
      <label className="flex items-start gap-3 text-sm text-zinc-300 sm:col-span-2"><input className="mt-1 accent-violet-500" type="checkbox" name="consent" required /><span>I confirm that the information provided is accurate.</span></label>
      {message && <p className="rounded-xl border border-rose-300/20 bg-rose-400/10 p-4 text-sm text-rose-200 sm:col-span-2" role="alert">{message}</p>}
      <button className="rounded-xl bg-violet-600 px-6 py-3 font-semibold text-white transition hover:bg-violet-500 disabled:opacity-60 sm:col-span-2 sm:justify-self-start" type="submit" disabled={status === 'loading' || tracksStatus !== 'ready'}>{status === 'loading' ? 'Submitting…' : 'Submit application'}</button>
    </form>}
  </main><SiteFooter /></div>;
}
