// Minimal type declarations for pdf-parse. We import the internal lib file
// directly (pdf-parse/lib/pdf-parse.js) to avoid the package's index.js
// debug-mode behavior, which tries to read a bundled test PDF and throws in
// serverless bundles.

declare module "pdf-parse/lib/pdf-parse.js" {
  interface PdfParseResult {
    numpages: number;
    numrender: number;
    info: Record<string, unknown>;
    metadata: unknown;
    version: string;
    text: string;
  }
  function pdfParse(
    dataBuffer: Buffer | Uint8Array,
    options?: Record<string, unknown>,
  ): Promise<PdfParseResult>;
  export default pdfParse;
}
