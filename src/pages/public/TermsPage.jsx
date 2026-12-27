import React from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { TERMS, TERMS_APPROVED, TERMS_VERSION } from '../../data/terms.js';

export default function TermsPage() {
  const { role } = useParams();
  const terms = Object.hasOwn(TERMS, role || '') ? TERMS[role] : null;
  if (!terms) return <Navigate to="/lucid/terms/client" replace />;
  return <main className="min-h-screen bg-gray-50 px-4 py-10 dark:bg-[#0f1117] sm:px-6">
    <article className="mx-auto max-w-3xl rounded-2xl bg-white p-6 shadow-sm dark:bg-[#1a1f2e] sm:p-10">
      <nav aria-label="Terms by account type" className="flex flex-wrap gap-2">{Object.entries(TERMS).map(([key, item]) => <Link key={key} to={`/lucid/terms/${key}`} aria-current={key === role ? 'page' : undefined} className={`inline-flex min-h-11 items-center rounded-xl border px-4 text-sm font-semibold ${key === role ? 'border-primary bg-blue-50 text-primary dark:bg-blue-950/30' : 'border-gray-300 text-gray-700 dark:border-[#394458] dark:text-slate-300'}`}>{item.title}</Link>)}</nav>
      <h1 className="mt-8 text-3xl font-bold text-gray-950 dark:text-slate-100">{terms.title}</h1>
      <p className="mt-2 text-gray-600 dark:text-slate-400">{terms.summary} Version {TERMS_VERSION}.</p>
      {!TERMS_APPROVED && <p role="note" className="mt-5 rounded-xl bg-amber-50 p-4 text-sm text-amber-950 dark:bg-amber-950/20 dark:text-amber-100">This is a draft for legal review. It is not in force yet.</p>}
      <ol className="mt-8 space-y-8">{terms.sections.map(([title, points], index) => <li key={title}>
        <h2 className="text-lg font-semibold text-gray-950 dark:text-slate-100">{index + 1}. {title}</h2>
        <ol className="mt-3 space-y-3">{points.map((point, number) => <li key={point} className="flex gap-3 text-sm leading-relaxed text-gray-700 dark:text-slate-300"><span className="shrink-0 tabular-nums text-gray-500 dark:text-slate-400">{index + 1}.{number + 1}</span><span>{point}</span></li>)}</ol>
      </li>)}</ol>
    </article>
  </main>;
}
