import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { AppError } from '../../../shared/errors/app-error.js';
import { extractTextFromPdfBuffer, PDF_MAX_BYTES } from './pdf-extractor.js';

/**
 * Build a minimal, valid PDF 1.4 in memory (correct xref byte offsets) so tests need
 * no binary fixtures. Each entry of `pages` is the raw content stream of one page.
 */
function buildPdf(pages: string[]): Buffer {
  const objects: string[] = [];
  const pageObjectIds: number[] = [];
  // 1: catalog, 2: pages tree, 3: font, then (page, content) pairs.
  let nextId = 4;
  const pageObjects: string[] = [];
  for (const stream of pages) {
    const pageId = nextId;
    const contentId = nextId + 1;
    nextId += 2;
    pageObjectIds.push(pageId);
    pageObjects.push(
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`,
      `${contentId} 0 obj\n<< /Length ${Buffer.byteLength(stream, 'latin1')} >>\nstream\n${stream}\nendstream\nendobj\n`,
    );
  }
  objects.push(
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    `2 0 obj\n<< /Type /Pages /Kids [${pageObjectIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageObjectIds.length} >>\nendobj\n`,
    '3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    ...pageObjects,
  );

  let body = '%PDF-1.4\n';
  const offsets: number[] = [];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(body, 'latin1'));
    body += obj;
  }
  const xrefOffset = Buffer.byteLength(body, 'latin1');
  const xref = [
    'xref',
    `0 ${objects.length + 1}`,
    '0000000000 65535 f ',
    ...offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n `),
    'trailer',
    `<< /Size ${objects.length + 1} /Root 1 0 R >>`,
    'startxref',
    String(xrefOffset),
    '%%EOF',
  ].join('\n');
  return Buffer.from(`${body}${xref}\n`, 'latin1');
}

function textPage(lines: string[]): string {
  const ops = lines.map((line, index) => `1 0 0 1 72 ${760 - index * 18} Tm (${line}) Tj`);
  return `BT /F1 12 Tf ${ops.join(' ')} ET`;
}

function assertAppError(err: unknown, statusCode: number, code: string): true {
  assert.ok(err instanceof AppError, `expected AppError, got ${String(err)}`);
  assert.equal(err.statusCode, statusCode);
  assert.equal(err.code, code);
  return true;
}

describe('pdf-extractor fixtures', () => {
  it('extracts text from a 1-page text PDF', async () => {
    const pdf = buildPdf([
      textPage([
        'Backend Developer - Node.js and PostgreSQL',
        'Requirements: Express, REST APIs, SQL indexing.',
      ]),
    ]);
    const result = await extractTextFromPdfBuffer(pdf);
    assert.equal(result.pageCount, 1);
    assert.ok(result.rawText.includes('Backend Developer'));
    assert.ok(result.rawText.includes('SQL indexing'));
  });

  it('extracts every page of a multi-page PDF', async () => {
    const pdf = buildPdf([
      textPage(['Page one: Responsibilities include building APIs.']),
      textPage(['Page two: Requirements include TypeScript and Docker.']),
    ]);
    const result = await extractTextFromPdfBuffer(pdf);
    assert.equal(result.pageCount, 2);
    assert.ok(result.rawText.includes('Responsibilities'));
    assert.ok(result.rawText.includes('TypeScript and Docker'));
  });

  it('returns PDF_NO_TEXT_LAYER for image-only (scanned) PDFs', async () => {
    // Vector drawing only, no text operators: same outcome as a scanned image page.
    const pdf = buildPdf(['0.5 g 72 72 451 698 re f']);
    await assert.rejects(extractTextFromPdfBuffer(pdf), (err) =>
      assertAppError(err, 400, 'PDF_NO_TEXT_LAYER'),
    );
  });

  it('returns 415 INVALID_PDF_SIGNATURE for files with forged extensions', async () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
    await assert.rejects(extractTextFromPdfBuffer(png), (err) =>
      assertAppError(err, 415, 'INVALID_PDF_SIGNATURE'),
    );
    await assert.rejects(extractTextFromPdfBuffer(Buffer.from('<html>not a pdf</html>')), (err) =>
      assertAppError(err, 415, 'INVALID_PDF_SIGNATURE'),
    );
  });

  it('returns 422 PDF_EXTRACTION_FAILED for corrupted PDFs with a valid header', async () => {
    const corrupted = Buffer.concat([Buffer.from('%PDF-1.7\n'), Buffer.alloc(2048, 0xff)]);
    await assert.rejects(extractTextFromPdfBuffer(corrupted), (err) =>
      assertAppError(err, 422, 'PDF_EXTRACTION_FAILED'),
    );
  });

  it('returns 413 PAYLOAD_TOO_LARGE above 5MB before parsing', async () => {
    const oversized = Buffer.alloc(PDF_MAX_BYTES + 1, 0x20);
    oversized.write('%PDF-1.4', 0, 'latin1');
    await assert.rejects(extractTextFromPdfBuffer(oversized), (err) =>
      assertAppError(err, 413, 'PAYLOAD_TOO_LARGE'),
    );
  });
});
