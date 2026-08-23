import type { OptimizedResume } from "./types";

/**
 * Render a structured resume as clean ASCII plain text.
 * Used as a fallback for "after" ATS scoring and for the copy-to-clipboard
 * feature. Kept ATS-safe: standard headings, simple "-" bullets, no tables.
 */
export function resumeToPlainText(r: OptimizedResume): string {
  const out: string[] = [];

  if (r.name) out.push(r.name);
  if (r.title) out.push(r.title);

  const contactBits = [
    r.contact?.email,
    r.contact?.phone,
    r.contact?.location,
    ...(r.contact?.links ?? []),
  ].filter((s): s is string => !!s && s.trim().length > 0);
  if (contactBits.length) out.push(contactBits.join(" | "));

  if (r.summary?.trim()) {
    out.push("", "SUMMARY", r.summary.trim());
  }

  if (r.skills?.length) {
    out.push("", "SKILLS", r.skills.join(", "));
  }

  if (r.experience?.length) {
    out.push("", "EXPERIENCE");
    for (const e of r.experience) {
      const title = [e.role, e.company].filter(Boolean).join(" - ");
      const dates = [e.startDate, e.endDate].filter(Boolean).join(" - ");
      const meta = [e.location, dates].filter(Boolean).join(" | ");
      out.push("", meta ? `${title} (${meta})` : title);
      for (const b of e.bullets ?? []) out.push(`- ${b}`);
    }
  }

  if (r.projects?.length) {
    out.push("", "PROJECTS");
    for (const p of r.projects) {
      const head = [p.name, (p.tech ?? []).join(", ")]
        .filter(Boolean)
        .join(" | ");
      out.push("", head);
      if (p.description?.trim()) out.push(p.description.trim());
      for (const b of p.bullets ?? []) out.push(`- ${b}`);
    }
  }

  if (r.education?.length) {
    out.push("", "EDUCATION");
    for (const ed of r.education) {
      const deg = [ed.degree, ed.field].filter(Boolean).join(", ");
      const dates = [ed.startDate, ed.endDate].filter(Boolean).join(" - ");
      const line = [deg, ed.institution].filter(Boolean).join(" - ");
      out.push("", dates ? `${line} (${dates})` : line);
      if (ed.details?.trim()) out.push(ed.details.trim());
    }
  }

  if (r.certifications?.length) {
    out.push("", "CERTIFICATIONS");
    for (const c of r.certifications) out.push(`- ${c}`);
  }

  return out.join("\n").trim();
}
