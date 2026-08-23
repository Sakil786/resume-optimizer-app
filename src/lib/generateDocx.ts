import type { Paragraph as ParagraphType } from "docx";
import type { OptimizedResume } from "./types";

/**
 * Generate an ATS-friendly .docx Blob from a structured resume.
 * Runs entirely in the browser (dynamic import keeps `docx` out of the
 * initial bundle). Single-column, standard fonts, real bullet lists — no
 * tables or text boxes, so ATS parsers read it cleanly.
 */
export async function generateDocxBlob(
  resume: OptimizedResume,
): Promise<Blob> {
  const docx = await import("docx");
  const {
    Document,
    Packer,
    Paragraph,
    TextRun,
    AlignmentType,
    BorderStyle,
  } = docx;

  const ACCENT = "1F47F5";
  const RULE = "C7D2E5";

  const sectionHeading = (text: string) =>
    new Paragraph({
      spacing: { before: 220, after: 90 },
      border: {
        bottom: { color: RULE, size: 6, space: 2, style: BorderStyle.SINGLE },
      },
      children: [
        new TextRun({
          text: text.toUpperCase(),
          bold: true,
          size: 24,
          color: ACCENT,
        }),
      ],
    });

  const bullet = (text: string) =>
    new Paragraph({
      bullet: { level: 0 },
      spacing: { after: 40 },
      children: [new TextRun({ text })],
    });

  const children: ParagraphType[] = [];

  // Header: name + title + contact
  if (resume.name) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 20 },
        children: [new TextRun({ text: resume.name, bold: true, size: 40 })],
      }),
    );
  }
  if (resume.title) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 40 },
        children: [
          new TextRun({ text: resume.title, size: 24, color: "444444" }),
        ],
      }),
    );
  }
  const contactBits = [
    resume.contact?.email,
    resume.contact?.phone,
    resume.contact?.location,
    ...(resume.contact?.links ?? []),
  ].filter((s): s is string => !!s && s.trim().length > 0);
  if (contactBits.length) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 60 },
        children: [
          new TextRun({
            text: contactBits.join("  |  "),
            size: 18,
            color: "555555",
          }),
        ],
      }),
    );
  }

  // Summary
  if (resume.summary?.trim()) {
    children.push(sectionHeading("Summary"));
    children.push(
      new Paragraph({
        spacing: { after: 60 },
        children: [new TextRun({ text: resume.summary.trim() })],
      }),
    );
  }

  // Skills
  if (resume.skills?.length) {
    children.push(sectionHeading("Skills"));
    children.push(
      new Paragraph({
        spacing: { after: 60 },
        children: [new TextRun({ text: resume.skills.join("  •  ") })],
      }),
    );
  }

  // Experience
  if (resume.experience?.length) {
    children.push(sectionHeading("Experience"));
    for (const e of resume.experience) {
      const left = [e.role, e.company].filter(Boolean).join(", ");
      const right = [e.startDate, e.endDate].filter(Boolean).join(" – ");
      children.push(
        new Paragraph({
          spacing: { before: 80, after: 10 },
          children: [
            new TextRun({ text: left, bold: true, size: 22 }),
            ...(right
              ? [new TextRun({ text: `   ${right}`, italics: true, color: "666666" })]
              : []),
          ],
        }),
      );
      if (e.location?.trim()) {
        children.push(
          new Paragraph({
            spacing: { after: 30 },
            children: [
              new TextRun({ text: e.location, italics: true, color: "777777", size: 18 }),
            ],
          }),
        );
      }
      for (const b of e.bullets ?? []) children.push(bullet(b));
    }
  }

  // Projects
  if (resume.projects?.length) {
    children.push(sectionHeading("Projects"));
    for (const p of resume.projects) {
      const head = [p.name, (p.tech ?? []).join(", ")]
        .filter(Boolean)
        .join(" | ");
      children.push(
        new Paragraph({
          spacing: { before: 70, after: 10 },
          children: [new TextRun({ text: head, bold: true })],
        }),
      );
      if (p.description?.trim()) {
        children.push(
          new Paragraph({
            spacing: { after: 20 },
            children: [new TextRun({ text: p.description.trim() })],
          }),
        );
      }
      for (const b of p.bullets ?? []) children.push(bullet(b));
    }
  }

  // Education
  if (resume.education?.length) {
    children.push(sectionHeading("Education"));
    for (const ed of resume.education) {
      const left = [ed.degree, ed.field].filter(Boolean).join(", ");
      const right = [ed.startDate, ed.endDate].filter(Boolean).join(" – ");
      children.push(
        new Paragraph({
          spacing: { before: 60, after: 10 },
          children: [
            new TextRun({
              text: left || ed.institution,
              bold: true,
            }),
            ...(right
              ? [new TextRun({ text: `   ${right}`, italics: true, color: "666666" })]
              : []),
          ],
        }),
      );
      if (left && ed.institution) {
        children.push(
          new Paragraph({
            spacing: { after: 20 },
            children: [new TextRun({ text: ed.institution, color: "555555" })],
          }),
        );
      }
      if (ed.details?.trim()) {
        children.push(
          new Paragraph({
            spacing: { after: 20 },
            children: [new TextRun({ text: ed.details.trim(), size: 20 })],
          }),
        );
      }
    }
  }

  // Certifications
  if (resume.certifications?.length) {
    children.push(sectionHeading("Certifications"));
    for (const c of resume.certifications) children.push(bullet(c));
  }

  const doc = new Document({
    styles: {
      default: {
        document: { run: { font: "Calibri", size: 22 } },
      },
    },
    sections: [
      {
        properties: {
          page: {
            margin: { top: 720, bottom: 720, left: 720, right: 720 },
          },
        },
        children,
      },
    ],
  });

  return Packer.toBlob(doc);
}
