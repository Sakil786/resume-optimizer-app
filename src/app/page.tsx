"use client";

import { useRef, useState } from "react";
import InputPanel from "@/components/InputPanel";
import ResultsPanel from "@/components/ResultsPanel";
import type { OptimizeResponse } from "@/lib/types";

export default function Home() {
  const [resume, setResume] = useState("");
  const [jd, setJd] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<OptimizeResponse | null>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  const canSubmit = resume.trim().length >= 30 && jd.trim().length >= 30;

  async function optimize() {
    if (!canSubmit || loading) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch("/api/optimize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resume, jd }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Optimization failed.");
      setResult(data as OptimizeResponse);
      setTimeout(
        () => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
        80,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
      {/* Header */}
      <header className="mb-10 text-center">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-brand-200 bg-white px-3 py-1 text-xs font-medium text-brand-700 shadow-sm">
          <span className="h-2 w-2 rounded-full bg-brand-500" />
          Powered by Groq · gpt-oss-120b
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
          Resume<span className="text-brand-600">Tailor</span>
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-slate-500">
          Upload or paste your resume and a job description. Get an ATS-optimized
          rewrite with a real match score, keyword gap analysis, and PDF/DOCX
          export — tailored truthfully to the role.
        </p>
      </header>

      {/* Inputs */}
      <div className="grid gap-6 md:grid-cols-2">
        <InputPanel
          label="Your Resume"
          value={resume}
          onChange={setResume}
          placeholder="Paste your current resume here, or switch to the Upload tab to import a PDF/DOCX…"
        />
        <InputPanel
          label="Job Description"
          value={jd}
          onChange={setJd}
          placeholder="Paste the job description you're targeting, or upload it as a file…"
        />
      </div>

      {/* Action */}
      <div className="mt-6 flex flex-col items-center">
        <button
          onClick={optimize}
          disabled={!canSubmit || loading}
          className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-7 py-3 text-base font-semibold text-white shadow-lg shadow-brand-600/20 transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? (
            <>
              <svg className="h-5 w-5 animate-spin" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.4 0 0 5.4 0 12h4z" />
              </svg>
              Optimizing…
            </>
          ) : (
            <>
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
              Optimize Resume
            </>
          )}
        </button>
        {!canSubmit && (
          <p className="mt-2 text-xs text-slate-400">
            Add both your resume and the job description to continue.
          </p>
        )}
        {error && (
          <p className="mt-3 rounded-lg bg-red-50 px-4 py-2 text-sm font-medium text-red-600">
            {error}
          </p>
        )}
      </div>

      {/* Results */}
      <div ref={resultsRef} className="mt-12">
        {result && <ResultsPanel result={result} />}
      </div>

      <footer className="mt-16 border-t border-slate-200 pt-6 text-center text-xs text-slate-400">
        ResumeTailor rewrites and reorganizes your real experience to match the
        job — it does not invent employers, titles, or credentials. Always review
        the output before sending.
      </footer>
    </main>
  );
}
