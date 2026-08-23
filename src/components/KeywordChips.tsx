function Chip({
  label,
  tone,
}: {
  label: string;
  tone: "matched" | "missing";
}) {
  const styles =
    tone === "matched"
      ? "bg-green-50 text-green-700 border-green-200"
      : "bg-amber-50 text-amber-700 border-amber-200";
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium ${styles}`}
    >
      {label}
    </span>
  );
}

export default function KeywordChips({
  matched,
  missing,
}: {
  matched: string[];
  missing: string[];
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <h3 className="mb-1 text-lg font-semibold text-slate-800">
        Keyword Analysis
      </h3>
      <p className="mb-4 text-sm text-slate-500">
        Keywords pulled from the job description and whether the optimized
        resume now covers them.
      </p>

      <div className="mb-4">
        <div className="mb-2 flex items-center gap-2 text-sm font-medium text-slate-700">
          <span className="h-2 w-2 rounded-full bg-green-500" />
          Covered ({matched.length})
        </div>
        {matched.length ? (
          <div className="flex flex-wrap gap-2">
            {matched.map((k) => (
              <Chip key={k} label={k} tone="matched" />
            ))}
          </div>
        ) : (
          <p className="text-sm text-slate-400">None yet.</p>
        )}
      </div>

      <div>
        <div className="mb-2 flex items-center gap-2 text-sm font-medium text-slate-700">
          <span className="h-2 w-2 rounded-full bg-amber-500" />
          Still missing ({missing.length})
        </div>
        {missing.length ? (
          <div className="flex flex-wrap gap-2">
            {missing.map((k) => (
              <Chip key={k} label={k} tone="missing" />
            ))}
          </div>
        ) : (
          <p className="text-sm text-green-600">
            Great — every key term is covered.
          </p>
        )}
      </div>
    </div>
  );
}
