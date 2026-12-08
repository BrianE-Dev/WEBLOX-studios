'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { apiRequest } from '../../lib/api-client';

type LeadDetails = {
  lead: {
    id: number; lead_code: string; business_name: string; contact_name?: string; email?: string;
    phone?: string; website?: string; social_url?: string; country?: string; location?: string; service?: string; opportunity?: string;
    estimated_value?: string | number; source?: string; notes?: string; status: string;
    ownerName?: string; created_at?: string; review_note?: string; attribution_expires_at?: string;
  };
  history: { id: number; action: string; from_status?: string; to_status?: string; note?: string; actorName: string; created_at: string }[];
  followups: { id: number; due_at: string; method: string; note: string; completed_at?: string }[];
  evidence: { id: number; fileName: string; byteSize: number; createdAt: string }[];
  disputes: { id: number; description: string; state: string; openedByName: string; created_at: string }[];
  ownershipHistory: { id: number; previousOwnerName: string | null; newOwnerName: string; changedByName: string; reason: string; created_at: string }[];
};

const dateTime = (value?: string) => value ? new Date(value).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' }) : '-';

export default function LeadDetailPage({ id, embedded = false }: { id: string; embedded?: boolean }) {
  const [data, setData] = useState<LeadDetails | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest<LeadDetails>(`/api/marketing/leads/${encodeURIComponent(id)}`)
      .then(setData)
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'Could not load this lead.'));
  }, [id]);

  const Wrapper = embedded ? 'div' : 'main';
  return <Wrapper className={embedded ? 'text-zinc-100' : 'min-h-screen bg-[#0c0c11] px-4 py-8 text-zinc-100 sm:px-8'}>
    <div className={embedded ? 'max-w-5xl' : 'mx-auto max-w-5xl'}>
      <a href="/marketing?tab=My%20Leads" className="text-sm text-violet-300 hover:text-violet-200">&lt;- Back to leads</a>
      {!data && !error && <p className="mt-8 text-sm text-zinc-400">Loading lead record...</p>}
      {error && <div role="alert" className="mt-6 rounded-xl border border-rose-400/20 bg-rose-400/10 p-4 text-sm text-rose-200">{error}</div>}
      {data && <>
        <header className="mt-6 rounded-2xl border border-white/10 bg-white/[.035] p-5 sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div><p className="text-xs font-semibold uppercase tracking-[.16em] text-violet-300">Lead record · {data.lead.lead_code}</p><h1 className="mt-2 text-3xl font-bold">{data.lead.business_name}</h1><p className="mt-2 text-sm text-zinc-400">{data.lead.service || 'Service not specified'}{data.lead.ownerName ? ` · Owned by ${data.lead.ownerName}` : ''}</p></div>
            <span className="rounded-full bg-violet-400/10 px-3 py-1.5 text-sm text-violet-200">{data.lead.status}</span>
          </div>
          {data.lead.review_note && <p className="mt-5 rounded-xl bg-white/[.03] p-3 text-sm text-zinc-300">Review note: {data.lead.review_note}</p>}
        </header>

        <div className="marketing-detail-grid mt-5 grid items-start gap-5 md:grid-cols-2">
          <DetailSection title="Contact and opportunity">
            <Detail label="Contact" value={data.lead.contact_name}/><Detail label="Email" value={data.lead.email}/><Detail label="Phone" value={data.lead.phone}/>
            <Detail label="Website" value={data.lead.website}/><Detail label="Social profile" value={data.lead.social_url}/><Detail label="Location" value={[data.lead.location, data.lead.country].filter(Boolean).join(', ')}/><Detail label="Opportunity" value={data.lead.opportunity}/>
            <Detail label="Estimated value" value={data.lead.estimated_value}/><Detail label="Source" value={data.lead.source}/><Detail label="Created" value={dateTime(data.lead.created_at)}/>
            {data.lead.notes && <p className="marketing-detail-notes mt-4 max-h-64 overflow-y-auto whitespace-pre-wrap break-words text-sm text-zinc-300">{data.lead.notes}</p>}
          </DetailSection>
          <DetailSection title="Evidence">
            {data.evidence.length ? <div className="marketing-detail-list max-h-72 overflow-y-auto overscroll-contain pr-2">{data.evidence.map(file => <a key={file.id} href={`/api/marketing/leads/${data.lead.id}/evidence/${file.id}`} className="flex items-center justify-between gap-3 border-b border-white/10 py-3 text-sm text-violet-200 last:border-0 hover:text-violet-100"><span className="break-all">{file.fileName}</span><span className="shrink-0 text-xs text-zinc-500">{(file.byteSize / 1024).toFixed(0)} KB</span></a>)}</div> : <Empty>No evidence attached.</Empty>}
          </DetailSection>
          <DetailSection title="Attribution flags">
            {data.disputes.length ? <div className="marketing-detail-list max-h-72 overflow-y-auto overscroll-contain pr-2">{data.disputes.map(item => <div key={item.id} className="break-words border-b border-white/10 py-3 last:border-0"><p className="text-xs text-zinc-500">{item.state} - {item.openedByName} - {dateTime(item.created_at)}</p><p className="mt-1 text-sm text-zinc-300">{item.description}</p></div>)}</div> : <Empty>No disputes recorded.</Empty>}
          </DetailSection>
          <DetailSection title="Ownership history">
            {data.ownershipHistory.length ? <div className="marketing-detail-list max-h-72 overflow-y-auto overscroll-contain pr-2">{data.ownershipHistory.map(item => <div key={item.id} className="break-words border-b border-white/10 py-3 last:border-0"><p className="text-sm text-zinc-300">{item.previousOwnerName || 'Unassigned'} -&gt; {item.newOwnerName}</p><p className="mt-1 text-xs text-zinc-500">Changed by {item.changedByName} - {dateTime(item.created_at)}</p>{item.reason && <p className="mt-1 text-sm text-zinc-400">{item.reason}</p>}</div>)}</div> : <Empty>No ownership changes.</Empty>}
          </DetailSection>
          <DetailSection title="Follow-up history">
            {data.followups.length ? <div className="marketing-detail-list max-h-72 overflow-y-auto overscroll-contain pr-2">{data.followups.map(item => <div key={item.id} className="break-words border-b border-white/10 py-3 last:border-0"><p className="text-sm text-zinc-300">{item.method} - {item.completed_at ? 'Completed' : 'Scheduled'}</p><p className="mt-1 text-xs text-zinc-500">{dateTime(item.due_at)}</p><p className="mt-1 text-sm text-zinc-400">{item.note}</p></div>)}</div> : <Empty>No follow-ups recorded.</Empty>}
          </DetailSection>
          <DetailSection title="Record history">
            {data.history.length ? <div className="marketing-detail-list max-h-72 overflow-y-auto overscroll-contain pr-2">{data.history.map(item => <div key={item.id} className="break-words border-b border-white/10 py-3 last:border-0"><p className="text-sm capitalize text-zinc-300">{item.action.replaceAll('_', ' ')}{item.to_status ? ` - ${item.to_status}` : ''}</p><p className="mt-1 text-xs text-zinc-500">{item.actorName} - {dateTime(item.created_at)}</p>{item.note && <p className="mt-1 text-sm text-zinc-400">{item.note}</p>}</div>)}</div> : <Empty>No history recorded.</Empty>}
          </DetailSection>
        </div>
      </>}
    </div>
  </Wrapper>;
}

function DetailSection({ title, children }: { title: string; children: ReactNode }) {
  return <section className="rounded-2xl border border-white/10 bg-white/[.035] p-5"><h2 className="mb-3 text-lg font-semibold">{title}</h2>{children}</section>;
}

function Detail({ label, value }: { label: string; value?: string | number }) {
  return <div className="flex justify-between gap-4 border-b border-white/[.07] py-2 last:border-0"><span className="text-sm text-zinc-500">{label}</span><span className="break-all text-right text-sm text-zinc-200">{value || '-'}</span></div>;
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-xl border border-dashed border-white/10 px-4 py-5 text-sm text-zinc-500">{children}</p>;
}
