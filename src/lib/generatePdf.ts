import type { OptimizedResume } from "./types";

/**
 * Generate an ATS-friendly PDF Blob from a structured resume.
 * Uses @react-pdf/renderer, dynamically imported so it only ever runs in the
 * browser (inside a click handler) and never during SSR. Built with
 * React.createElement to avoid JSX in a non-tsx module. Bullets are drawn as
 * small Views (not glyphs) so there's no font-encoding risk.
 */
export async function generatePdfBlob(
  resume: OptimizedResume,
): Promise<Blob> {
  const ReactPDF = await import("@react-pdf/renderer");
  const ReactMod = await import("react");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const React: any = (ReactMod as any).default ?? ReactMod;
  const { Document, Page, Text, View, pdf } = ReactPDF;
  // Treat StyleSheet as untyped so the style object isn't checked against the
  // strict Style type (avoids friction with props like fontStyle/textTransform).
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const StyleSheet: any = ReactPDF.StyleSheet;
  const h = React.createElement;

  const ACCENT = "#1f47f5";

  const styles = StyleSheet.create({
    page: {
      paddingVertical: 36,
      paddingHorizontal: 40,
      fontSize: 10.5,
      fontFamily: "Helvetica",
      color: "#1f2937",
      lineHeight: 1.4,
    },
    name: {
      fontSize: 22,
      fontFamily: "Helvetica-Bold",
      textAlign: "center",
      color: "#111827",
    },
    title: {
      fontSize: 12,
      textAlign: "center",
      color: "#374151",
      marginTop: 2,
    },
    contact: {
      fontSize: 9,
      textAlign: "center",
      color: "#4b5563",
      marginTop: 5,
      marginBottom: 4,
    },
    sectionTitle: {
      fontSize: 11.5,
      fontFamily: "Helvetica-Bold",
      color: ACCENT,
      textTransform: "uppercase",
      borderBottomWidth: 1,
      borderBottomColor: "#c7d2e5",
      paddingBottom: 2,
      marginTop: 13,
      marginBottom: 5,
    },
    para: { marginBottom: 3 },
    skills: { marginBottom: 2 },
    entryHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      marginTop: 6,
    },
    entryLeft: { fontFamily: "Helvetica-Bold", fontSize: 10.5, flex: 1, paddingRight: 8 },
    entryRight: { fontSize: 9, color: "#6b7280" },
    entrySub: { fontSize: 9, color: "#6b7280", marginBottom: 2, fontStyle: "italic" },
    bulletRow: { flexDirection: "row", marginBottom: 2, paddingLeft: 4 },
    bulletDot: {
      width: 3,
      height: 3,
      borderRadius: 1.5,
      backgroundColor: "#374151",
      marginTop: 4.5,
      marginRight: 6,
    },
    bulletText: { flex: 1 },
  });

  const bullet = (text: string, key: string) =>
    h(
      View,
      { style: styles.bulletRow, key },
      h(View, { style: styles.bulletDot }),
      h(Text, { style: styles.bulletText }, text),
    );

  const sectionTitle = (t: string) => h(Text, { style: styles.sectionTitle }, t);

  const children: unknown[] = [];

  // Header
  if (resume.name) children.push(h(Text, { style: styles.name, key: "name" }, resume.name));
  if (resume.title) children.push(h(Text, { style: styles.title, key: "title" }, resume.title));
  const contactBits = [
    resume.contact?.email,
    resume.contact?.phone,
    resume.contact?.location,
    ...(resume.contact?.links ?? []),
  ].filter((s): s is string => !!s && s.trim().length > 0);
  if (contactBits.length) {
    children.push(h(Text, { style: styles.contact, key: "contact" }, contactBits.join("   |   ")));
  }

  // Summary
  if (resume.summary?.trim()) {
    children.push(sectionTitle("Summary"));
    children.push(h(Text, { style: styles.para, key: "summary" }, resume.summary.trim()));
  }

  // Skills
  if (resume.skills?.length) {
    children.push(sectionTitle("Skills"));
    children.push(h(Text, { style: styles.skills, key: "skills" }, resume.skills.join("   •   ")));
  }

  // Experience
  if (resume.experience?.length) {
    children.push(sectionTitle("Experience"));
    resume.experience.forEach((e, i) => {
      const left = [e.role, e.company].filter(Boolean).join(", ");
      const right = [e.startDate, e.endDate].filter(Boolean).join(" - ");
      children.push(
        h(
          View,
          { style: styles.entryHeader, key: `exp-h-${i}` },
          h(Text, { style: styles.entryLeft }, left),
          right ? h(Text, { style: styles.entryRight }, right) : null,
        ),
      );
      if (e.location?.trim()) {
        children.push(h(Text, { style: styles.entrySub, key: `exp-loc-${i}` }, e.location));
      }
      (e.bullets ?? []).forEach((b, j) => children.push(bullet(b, `exp-${i}-b-${j}`)));
    });
  }

  // Projects
  if (resume.projects?.length) {
    children.push(sectionTitle("Projects"));
    resume.projects.forEach((p, i) => {
      const head = [p.name, (p.tech ?? []).join(", ")].filter(Boolean).join("  |  ");
      children.push(
        h(View, { style: styles.entryHeader, key: `proj-h-${i}` }, h(Text, { style: styles.entryLeft }, head)),
      );
      if (p.description?.trim()) {
        children.push(h(Text, { style: styles.para, key: `proj-d-${i}` }, p.description.trim()));
      }
      (p.bullets ?? []).forEach((b, j) => children.push(bullet(b, `proj-${i}-b-${j}`)));
    });
  }

  // Education
  if (resume.education?.length) {
    children.push(sectionTitle("Education"));
    resume.education.forEach((ed, i) => {
      const left = [ed.degree, ed.field].filter(Boolean).join(", ") || ed.institution;
      const right = [ed.startDate, ed.endDate].filter(Boolean).join(" - ");
      children.push(
        h(
          View,
          { style: styles.entryHeader, key: `edu-h-${i}` },
          h(Text, { style: styles.entryLeft }, left),
          right ? h(Text, { style: styles.entryRight }, right) : null,
        ),
      );
      if (left !== ed.institution && ed.institution) {
        children.push(h(Text, { style: styles.entrySub, key: `edu-i-${i}` }, ed.institution));
      }
      if (ed.details?.trim()) {
        children.push(h(Text, { style: styles.para, key: `edu-d-${i}` }, ed.details.trim()));
      }
    });
  }

  // Certifications
  if (resume.certifications?.length) {
    children.push(sectionTitle("Certifications"));
    resume.certifications.forEach((c, i) => children.push(bullet(c, `cert-${i}`)));
  }

  const doc = h(Document, null, h(Page, { size: "A4", style: styles.page }, ...children));
  return pdf(doc).toBlob();
}
