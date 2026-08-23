import type { AtsResult } from "@/lib/types";

function scoreColor(score: number): string {
  if (score >= 75) return "#16a34a"; // green
  if (score >= 50) return "#d97706"; // amber
  return "#dc2626"; // red
}

function Ring({
  value,
  caption,
}: {
  value: number;
  caption: string;
}) {
  const radius = 40;
  const stroke = 9;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, value));
  const offset = circumference * (1 - clamped / 100);
  const color = scoreColor(clamped);
  const size = (radius + stroke) * 2;
  const center = size / 2;

  return (
    <div className="flex flex-col items-center">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke="#e5e7eb"
            strokeWidth={stroke}
          />
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            style={{ transition: "stroke-dashoffset 0.8s ease" }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-bold" style={{ color }}>
            {clamped}
          </span>
          <span className="text-[10px] font-medium text-slate-400">/ 100</span>
        </div>
      </div>
      <span className="mt-1 text-sm font-medium text-slate-600">{caption}</span>
    </div>
  );
}

export default function ScoreCard({
  before,
  after,
}: {
  before: AtsResult;
  after: AtsResult;
}) {
  const delta = after.score - before.score;
  const deltaPositive = delta >= 0;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <h3 className="mb-1 text-lg font-semibold text-slate-800">
        ATS Match Score
      </h3>
      <p className="mb-5 text-sm text-slate-500">
        Deterministic keyword-coverage + formatting score against this job
        description.
      </p>

      <div className="flex items-center justify-center gap-6">
        <Ring value={before.score} caption="Before" />
        <div className="flex flex-col items-center">
          <svg width="40" height="24" viewBox="0 0 40 24" fill="none">
            <path
              d="M2 12h30m0 0l-7-7m7 7l-7 7"
              stroke="#94a3b8"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span
            className={`mt-2 rounded-full px-2.5 py-1 text-xs font-semibold ${
              deltaPositive
                ? "bg-green-100 text-green-700"
                : "bg-red-100 text-red-700"
            }`}
          >
            {deltaPositive ? "+" : ""}
            {delta} pts
          </span>
        </div>
        <Ring value={after.score} caption="After" />
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 text-center text-xs text-slate-500">
        <div className="rounded-lg bg-slate-50 p-2">
          <div className="font-semibold text-slate-700">
            {before.keywordScore}% → {after.keywordScore}%
          </div>
          Keyword coverage
        </div>
        <div className="rounded-lg bg-slate-50 p-2">
          <div className="font-semibold text-slate-700">
            {before.structureScore}% → {after.structureScore}%
          </div>
          Formatting readiness
        </div>
      </div>
    </div>
  );
}
