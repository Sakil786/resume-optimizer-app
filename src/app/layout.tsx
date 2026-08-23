import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ResumeTailor — ATS Resume Optimizer",
  description:
    "Upload or paste your resume and a job description, and get a tailored, ATS-friendly rewrite with a real match score, keyword gap analysis, and PDF/DOCX export.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="font-sans text-slate-800 antialiased">{children}</body>
    </html>
  );
}
