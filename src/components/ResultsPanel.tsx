"use client";

import { useState } from "react";
import type { OptimizeResponse, OptimizedResume } from "@/lib/types";
import ScoreCard from "./ScoreCard";
import KeywordChips from "./KeywordChips";

function slugify(name: string): string {
  const s = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return s || "optimized";
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function ResumePreview({ resume }: { resume: OptimizedResume }) {
  const contactBits = [
    resume.contact?.email,
    resume.contact?.phone,
    resume.contact?.location,
    ...(resume.contact?.links ?? []),
  ].filter((s): s is string => !!s && s.trim().length > 0);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm leading-relaxed text-slate-700 shadow-inner">
      <div className="border-b border-slate-100 pb-3 text-center">
        {resume.name && (
          <h1 className="text-xl font-bold text-slate-900">{resume.name}</h1>
        )}
        {resume.title && <p className="text-slate-600">{resume.title}</p>}
        {contactBits.length > 0 && (
          <p className="mt-1 text-xs text-slate-500">{contactBits.join("  •  ")}</p>
        )}
      </div>

      {resume.summary?.trim() && (
        <Section title="Summary">
          <p>{resume.summary}</p>
        </Section>
      )}

      {resume.skills?.length > 0 && (
        <Section title="Skills">
          <p>{resume.skills.join("  •  ")}</p>
        </Section>
      )}

      {resume.experience?.length > 0 && (
        <Section title="Experience">
          {resume.experience.map((e, i) => (
            <div key={i} className="mb-3 last:mb-0">
              <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                <span className="font-semibold text-slate-800">
                  {[e.role, e.company].filter(Boolean).join(", ")}
                </span>
                <span className="text-xs text-slate-500">
                  {[e.startDate, e.endDate].filter(Boolean).join(" – ")}
                </span>
              </div>
              {e.location?.trim() && (
                <p className="text-xs italic text-slate-400">{e.location}</p>
              )}
              <ul className="mt-1 list-disc space-y-0.5 pl-5">
                {(e.bullets ?? []).map((b, j) => (
                  <li key={j}>{b}</li>
                ))}
              </ul>
            </div>
          ))}
        </Section>
      )}

      {resume.projects && resume.projects.length > 0 && (
        <Section title="Projects">
          {resume.projects.map((p, i) => (
            <div key={i} className="mb-3 last:mb-0">
              <span className="font-semibold text-slate-800">
                {[p.name, (p.tech ?? []).join(", ")].filter(Boolean).join(" | ")}
              </span>
              {p.description?.trim() && <p>{p.description}</p>}
              {(p.bullets ?? []).length > 0 && (
                <ul className="mt-1 list-disc space-y-0.5 pl-5">
                  {(p.bullets ?? []).map((b, j) => (
                    <li key={j}>{b}</li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </Section>
      )}

      {resume.education?.length > 0 && (
        <Section title="Education">
          {resume.education.map((ed, i) => (
            <div key={i} className="mb-2 last:mb-0">
              <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                <span className="font-semibold text-slate-800">
                  {[ed.degree, ed.field].filter(Boolean).join(", ") ||
                    ed.institution}
                </span>
                <span className="text-xs text-slate-500">
                  {[ed.startDate, ed.endDate].filter(Boolean).join(" – ")}
                </span>
              </div>
              {ed.institution &&
                [ed.degree, ed.field].filter(Boolean).length > 0 && (
                  <p className="text-slate-600">{ed.institution}</p>
                )}
              {ed.details?.trim() && (
                <p className="text-xs text-slate-500">{ed.details}</p>
              )}
            </div>
          ))}
        </Section>
      )}

      {resume.certifications && resume.certifications.length > 0 && (
        <Section title="Certifications">
          <ul className="list-disc space-y-0.5 pl-5">
            {resume.certifications.map((c, i) => (
              <li key={i}>{c}</li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="mt-4">
      <h2 className="mb-1.5 border-b border-slate-100 pb-1 text-xs font-bold uppercase tracking-wide text-brand-700">
        {title}
      </h2>
      {children}
    </div>
  );
}

export default function ResultsPanel({ result }: { result: OptimizeResponse }) {
  const [busy, setBusy] = useState<"pdf" | "docx" | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const base = slugify(result.optimizedResume.name);

  async function downloadPdf() {
    setBusy("pdf");
    setError(null);
    try {
      const { generatePdfBlob } = await import("@/lib/generatePdf");
      const blob = await generatePdfBlob(result.optimizedResume);
      triggerDownload(blob, `${base}-resume.pdf`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not generate the PDF.");
    } finally {
      setBusy(null);
    }
  }

  async function downloadDocx() {
    setBusy("docx");
    setError(null);
    try {
      const { generateDocxBlob } = await import("@/lib/generateDocx");
      const blob = await generateDocxBlob(result.optimizedResume);
      triggerDownload(blob, `${base}-resume.docx`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not generate the DOCX.");
    } finally {
      setBusy(null);
    }
  }

  async function copyText() {
    try {
      await navigator.clipboard.writeText(result.optimizedResumePlainText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setError("Couldn't copy to clipboard.");
    }
  }

  return (
    <div className="animate-fade-in space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        <ScoreCard before={result.atsBefore} after={result.atsAfter} />
        <KeywordChips
          matched={result.atsAfter.matched}
          missing={result.atsAfter.missing}
        />
      </div>

      {result.summaryOfChanges.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h3 className="mb-3 text-lg font-semibold text-slate-800">
            What changed
          </h3>
          <ul className="space-y-2">
            {result.summaryOfChanges.map((c, i) => (
              <li key={i} className="flex gap-2 text-sm text-slate-600">
                <span className="mt-0.5 text-green-500">✓</span>
                <span>{c}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {result.suggestions.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h3 className="mb-3 text-lg font-semibold text-slate-800">
            Suggestions
          </h3>
          <ul className="space-y-3">
            {result.suggestions.map((s, i) => (
              <li key={i} className="text-sm">
                <span className="mr-2 rounded bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-700">
                  {s.section || "General"}
                </span>
                <span className="text-slate-600">{s.suggestion}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-lg font-semibold text-slate-800">
            Optimized Resume
          </h3>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={downloadPdf}
              disabled={busy !== null}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3.5 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-brand-700 disabled:opacity-60"
            >
              {busy === "pdf" ? "Generating…" : "Download PDF"}
            </button>
            <button
              onClick={downloadDocx}
              disabled={busy !== null}
              className="inline-flex items-center gap-1.5 rounded-lg border border-brand-200 bg-white px-3.5 py-2 text-sm font-medium text-brand-700 shadow-sm transition hover:bg-brand-50 disabled:opacity-60"
            >
              {busy === "docx" ? "Generating…" : "Download DOCX"}
            </button>
            <button
              onClick={copyText}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-600 shadow-sm transition hover:bg-slate-50"
            >
              {copied ? "Copied!" : "Copy text"}
            </button>
          </div>
        </div>
        {error && (
          <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">
            {error}
          </p>
        )}
        <ResumePreview resume={result.optimizedResume} />
      </div>
    </div>
  );
}
