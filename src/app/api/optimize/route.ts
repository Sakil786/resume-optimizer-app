import { NextRequest, NextResponse } from "next/server";
import { computeAtsScore, keywordTerms } from "@/lib/ats";
import { optimizeWithGroq } from "@/lib/groq";
import { resumeToPlainText } from "@/lib/resumeText";
import type { OptimizeResponse } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MIN_CHARS = 30;

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => null)) as {
      resume?: string;
      jd?: string;
    } | null;

    const resume = (body?.resume ?? "").trim();
    const jd = (body?.jd ?? "").trim();

    if (resume.length < MIN_CHARS) {
      return NextResponse.json(
        { error: "Please provide a resume (at least a few lines of text)." },
        { status: 400 },
      );
    }
    if (jd.length < MIN_CHARS) {
      return NextResponse.json(
        { error: "Please provide a job description (at least a few lines)." },
        { status: 400 },
      );
    }

    // Extract JD keywords ONCE so before/after are scored identically.
    const keywords = keywordTerms(jd);
    const atsBefore = computeAtsScore(resume, jd, keywords);

    // Ask the model to rewrite/tailor the resume.
    const llm = await optimizeWithGroq(resume, jd);

    // Prefer the model's plain text; fall back to rendering the structured
    // resume so scoring/export never break.
    const optimizedText =
      llm.optimizedResumePlainText.trim().length > 20
        ? llm.optimizedResumePlainText
        : resumeToPlainText(llm.optimizedResume);

    const atsAfter = computeAtsScore(optimizedText, jd, keywords);

    const payload: OptimizeResponse = {
      ...llm,
      optimizedResumePlainText: optimizedText,
      atsBefore,
      atsAfter,
      keywordGaps: atsBefore.missing,
    };

    return NextResponse.json(payload);
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Something went wrong while optimizing the resume.";
    // 502 for upstream (Groq) failures, 500 otherwise — but keep it simple.
    const status = /groq api error/i.test(message) ? 502 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
