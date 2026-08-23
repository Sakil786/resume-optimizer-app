import { NextRequest, NextResponse } from "next/server";

// pdf-parse and mammoth are Node-only libraries.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const MAX_BYTES = 8 * 1024 * 1024; // 8 MB

function cleanText(raw: string): string {
  return raw
    .replace(/\r\n/g, "\n")
    // Collapse runs of horizontal whitespace (spaces, tabs, non-breaking
    // spaces, etc.) to a single space. [^\S\n] = whitespace but NOT newline,
    // so line breaks are preserved. This is pure-ASCII and avoids embedding
    // literal non-breaking-space characters in source.
    .replace(/[^\S\n]+/g, " ")
    .replace(/ *\n/g, "\n") // trim trailing spaces before each newline
    .replace(/\n{3,}/g, "\n\n") // collapse excessive blank lines
    .trim();
}

export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();
    const file = form.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "No file was uploaded." },
        { status: 400 },
      );
    }
    if (file.size === 0) {
      return NextResponse.json({ error: "The file is empty." }, { status: 400 });
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "File too large. Maximum size is 8 MB." },
        { status: 413 },
      );
    }

    const name = file.name.toLowerCase();
    const type = file.type || "";
    const buffer = Buffer.from(await file.arrayBuffer());

    let text = "";

    if (name.endsWith(".pdf") || type === "application/pdf") {
      // Import the internal lib file directly to avoid pdf-parse index.js
      // debug behavior that reads a bundled test PDF (breaks in serverless).
      const pdfParse = (await import("pdf-parse/lib/pdf-parse.js")).default;
      const result = await pdfParse(buffer);
      text = result.text ?? "";
    } else if (
      name.endsWith(".docx") ||
      type ===
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    ) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const mod: any = await import("mammoth");
      const mammoth = mod.default ?? mod;
      const result = await mammoth.extractRawText({ buffer });
      text = result?.value ?? "";
    } else if (name.endsWith(".txt") || type.startsWith("text/")) {
      text = buffer.toString("utf-8");
    } else if (name.endsWith(".doc")) {
      return NextResponse.json(
        {
          error:
            "Legacy .doc files aren't supported. Please save as PDF or DOCX, or paste the text.",
        },
        { status: 415 },
      );
    } else {
      return NextResponse.json(
        {
          error:
            "Unsupported file type. Please upload a PDF, DOCX, or TXT file — or paste the text instead.",
        },
        { status: 415 },
      );
    }

    text = cleanText(text);

    if (!text) {
      return NextResponse.json(
        {
          error:
            "Couldn't extract any text. If this is a scanned/image-only PDF, please paste the text instead.",
        },
        { status: 422 },
      );
    }

    return NextResponse.json({ text, filename: file.name });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to parse the uploaded file.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
