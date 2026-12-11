'use client';

import { useState, type CSSProperties } from 'react';
import Image from 'next/image';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { projectScreens } from './project-previews';

const pageSize = 6;

export default function StudioProductCollection() {
  const [page, setPage] = useState(1);
  const pageCount = Math.ceil(projectScreens.length / pageSize);
  const firstIndex = (page - 1) * pageSize;
  const visibleScreens = projectScreens.slice(firstIndex, firstIndex + pageSize);
  const lastIndex = Math.min(firstIndex + visibleScreens.length, projectScreens.length);

  return <section id="collection" className="scroll-mt-24 mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-24">
    <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-700">Selected projects</p>
        <h2 className="mt-3 max-w-2xl text-3xl font-semibold leading-tight tracking-[-0.04em] text-slate-950 sm:text-4xl">Digital products made for real needs.</h2>
      </div>
      <p className="max-w-md text-sm leading-6 text-slate-600">A selection of websites and digital products from the webloxel project portfolio.</p>
    </div>

    <div key={page} className="studio-product-page mt-9 grid items-start gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 lg:gap-x-7 lg:gap-y-10">
      {visibleScreens.map((screen, index) => <article key={screen.image} className="group min-w-0" style={{ '--studio-page-delay': `${index * 75}ms` } as CSSProperties}>
        <div className="relative aspect-[1.35] overflow-hidden rounded-2xl border border-slate-200 bg-[#f2f3f6] transition duration-500 group-hover:-translate-y-1 group-hover:shadow-[0_20px_50px_-32px_rgba(15,23,42,.3)] sm:rounded-3xl">
          {'href' in screen && screen.href ? <a href={screen.href} target="_blank" rel="noreferrer" aria-label={`Visit ${screen.product} website`}><Image src={`/images/new-projects/${screen.image}`} alt={screen.alt} fill sizes="(max-width: 640px) 92vw, (max-width: 1024px) 45vw, 400px" className="object-cover object-top transition-transform duration-700 group-hover:scale-[1.025]" priority={page === 1 && index < 3} /></a> : <Image src={`/images/new-projects/${screen.image}`} alt={screen.alt} fill sizes="(max-width: 640px) 92vw, (max-width: 1024px) 45vw, 400px" className="object-cover object-top transition-transform duration-700 group-hover:scale-[1.025]" priority={page === 1 && index < 3} />}
        </div>
        <div className="flex items-start justify-between gap-4 px-1 pt-4">
          <div className="min-w-0"><h3 className="text-base font-semibold tracking-tight text-slate-950 sm:text-lg">{screen.title}</h3><p className="mt-1.5 text-sm text-slate-500">{screen.product}</p></div>
          <span className="mt-1 shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-medium text-slate-600 sm:text-[11px]">{screen.kind}</span>
        </div>
      </article>)}
    </div>

    <div className="mt-12 flex flex-col gap-5 border-t border-slate-200 pt-6 sm:flex-row sm:items-center sm:justify-between">
      <p aria-live="polite" className="text-xs font-medium text-slate-500">Showing <span className="font-semibold text-slate-950">{String(firstIndex + 1).padStart(2, '0')}&ndash;{String(lastIndex).padStart(2, '0')}</span><span className="px-1.5 text-slate-300">/</span>{String(projectScreens.length).padStart(2, '0')} projects</p>
      <nav aria-label="Product collection pages" className="flex items-center gap-1.5 rounded-full border border-slate-200 bg-white p-1 shadow-[0_4px_16px_-12px_rgba(15,23,42,.35)]">
        <button type="button" aria-label="Previous products" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page === 1} className="grid h-9 w-9 place-items-center rounded-full text-slate-600 transition duration-200 hover:bg-violet-50 hover:text-violet-800 disabled:pointer-events-none disabled:text-slate-300"><ArrowLeft size={16} /></button>
        <div className="flex items-center gap-1">
          {Array.from({ length: pageCount }, (_, index) => index + 1).map((pageNumber) => <button key={pageNumber} type="button" aria-label={`Page ${pageNumber}`} aria-current={pageNumber === page ? 'page' : undefined} onClick={() => setPage(pageNumber)} className={`grid h-9 min-w-9 place-items-center rounded-full px-3 text-xs font-semibold transition duration-200 ${pageNumber === page ? 'bg-slate-950 text-white' : 'text-slate-500 hover:bg-violet-50 hover:text-violet-800'}`}><span>{String(pageNumber).padStart(2, '0')}</span></button>)}
        </div>
        <span aria-hidden="true" className="mx-1 h-4 w-px bg-slate-200" />
        <button type="button" aria-label="Next products" onClick={() => setPage((current) => Math.min(pageCount, current + 1))} disabled={page === pageCount} className="grid h-9 w-9 place-items-center rounded-full text-slate-600 transition duration-200 hover:bg-violet-50 hover:text-violet-800 disabled:pointer-events-none disabled:text-slate-300"><ArrowRight size={16} /></button>
      </nav>
    </div>
  </section>;
}
