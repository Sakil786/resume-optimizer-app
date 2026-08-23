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

    // Render plain text locally from the structured resume. We no longer ask
    // the model for this (it would double the output tokens and eat the TPM
    // budget), so this is always derived.
    const optimizedText = resumeToPlainText(llm.optimizedResume);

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

    // Surface rate-limit / size problems with their own status codes so the UI
    // (and anyone reading logs) can tell them apart from real server faults.
    let status = 500;
    if (/tokens?\s*\/?\s*minute|rate limit|too large/i.test(message)) status = 429;
    else if (/api key/i.test(message)) status = 401;
    else if (/was not found/i.test(message)) status = 404;
    else if (/groq api error/i.test(message)) status = 502;

    return NextResponse.json({ error: message }, { status });
  }
}
