"use client";

import { useRef, useState } from "react";

interface InputPanelProps {
  label: string;
  value: string;
  onChange: (text: string) => void;
  placeholder: string;
}

type Mode = "upload" | "paste";

export default function InputPanel({
  label,
  value,
  onChange,
  placeholder,
}: InputPanelProps) {
  const [mode, setMode] = useState<Mode>("upload");
  const [parsing, setParsing] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  async function handleFile(file: File) {
    setParsing(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/parse", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Failed to read the file.");
      onChange(data.text as string);
      setFileName(file.name);
      setMode("paste");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to read the file.");
    } finally {
      setParsing(false);
    }
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void handleFile(file);
  }

  const charCount = value.trim().length;

  return (
    <div className="flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-base font-semibold text-slate-800">{label}</h2>
        <div className="flex rounded-lg bg-slate-100 p-0.5 text-xs font-medium">
          <button
            type="button"
            onClick={() => setMode("upload")}
            className={`rounded-md px-3 py-1 transition ${
              mode === "upload"
                ? "bg-white text-brand-700 shadow-sm"
                : "text-slate-500 hover:text-slate-700"
            }`}
          >
            Upload
          </button>
          <button
            type="button"
            onClick={() => setMode("paste")}
            className={`rounded-md px-3 py-1 transition ${
              mode === "paste"
                ? "bg-white text-brand-700 shadow-sm"
                : "text-slate-500 hover:text-slate-700"
            }`}
          >
            Paste
          </button>
        </div>
      </div>

      {mode === "upload" ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          onClick={() => inputRef.current?.click()}
          className={`flex min-h-[220px] flex-1 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center transition ${
            dragging
              ? "border-brand-500 bg-brand-50"
              : "border-slate-300 bg-slate-50 hover:border-brand-400 hover:bg-brand-50/40"
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".pdf,.docx,.txt,application/pdf,text/plain"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleFile(file);
              e.target.value = "";
            }}
          />
          {parsing ? (
            <>
              <Spinner />
              <p className="mt-3 text-sm text-slate-500">Reading file…</p>
            </>
          ) : (
            <>
              <svg
                className="mb-3 h-10 w-10 text-brand-400"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={1.6}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 16V4m0 0L8 8m4-4l4 4M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2"
                />
              </svg>
              <p className="text-sm font-medium text-slate-700">
                Drop a file here or click to browse
              </p>
              <p className="mt-1 text-xs text-slate-400">PDF, DOCX, or TXT (max 8MB)</p>
              {fileName && (
                <p className="mt-3 rounded-full bg-green-50 px-3 py-1 text-xs font-medium text-green-700">
                  ✓ {fileName}
                </p>
              )}
            </>
          )}
        </div>
      ) : (
        <div className="flex flex-1 flex-col">
          {fileName && (
            <p className="mb-2 text-xs text-slate-400">
              Extracted from <span className="font-medium">{fileName}</span> —
              edit below if needed.
            </p>
          )}
          <textarea
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            className="min-h-[220px] flex-1 resize-y rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700 outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100"
          />
        </div>
      )}

      <div className="mt-2 flex items-center justify-between">
        <span className="text-xs text-slate-400">
          {charCount.toLocaleString()} characters
        </span>
        {error && <span className="text-xs font-medium text-red-500">{error}</span>}
      </div>
    </div>
  );
}

function Spinner() {
  return (
    <svg className="h-8 w-8 animate-spin text-brand-500" viewBox="0 0 24 24" fill="none">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.4 0 0 5.4 0 12h4z"
      />
    </svg>
  );
}
