import { PDFParse } from 'pdf-parse';
import { AppError } from '../../../shared/errors/app-error.js';
import { logger } from '../../../shared/logging/logger.js';

export const PDF_MAX_BYTES = 5 * 1024 * 1024;
const MIN_TEXT_LAYER_CHARS = 20;

export interface PdfExtractionResult {
  rawText: string;
  pageCount: number;
}

function hasPdfMagicBytes(buffer: Buffer): boolean {
  return buffer.length >= 5 && buffer.subarray(0, 5).toString('ascii') === '%PDF-';
}

/**
 * Validate PDF signature and size cap, then extract plain text via pdf-parse v2.
 * Throws deterministic structured errors for oversized, forged, scanned, or corrupted PDFs.
 */
export async function extractTextFromPdfBuffer(
  buffer: Buffer,
): Promise<PdfExtractionResult> {
  if (buffer.length > PDF_MAX_BYTES) {
    throw new AppError(
      413,
      'PAYLOAD_TOO_LARGE',
      'PDF file exceeds the 5MB limit.',
    );
  }

  if (!hasPdfMagicBytes(buffer)) {
    throw new AppError(
      415,
      'INVALID_PDF_SIGNATURE',
      'Uploaded file is not a valid PDF document.',
    );
  }

  const parser = new PDFParse({ data: buffer });
  try {
    const result = await parser.getText();
    const rawText = result.text ?? '';
    const pageCount = result.total ?? 0;

    if (rawText.trim().length < MIN_TEXT_LAYER_CHARS) {
      throw AppError.badRequest(
        'PDF_NO_TEXT_LAYER',
        'No readable text layer found in PDF (likely a scanned image). Please copy and paste the JD text manually.',
      );
    }

    return { rawText, pageCount };
  } catch (err) {
    if (err instanceof AppError) {
      throw err;
    }
    logger.warn({ err }, 'PDF text extraction failed');
    throw AppError.unprocessable(
      'PDF_EXTRACTION_FAILED',
      'Unable to extract text from the uploaded PDF. Please paste the JD text manually.',
    );
  } finally {
    await parser.destroy().catch(() => {});
  }
}
