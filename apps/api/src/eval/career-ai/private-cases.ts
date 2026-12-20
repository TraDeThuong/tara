import { readFileSync } from 'node:fs';
import path from 'node:path';
import { RequirementMatchStatusSchema } from '@tara/contracts';
import { z } from 'zod';
import type { ProfileSnapshot } from '../../modules/career-ai/analysis/profile-snapshot.port.js';
import type { BenchmarkJd } from './benchmark-jds.js';

const PrivateJdsSchema = z.array(
  z.object({
    id: z.string(),
    text: z.string().min(1),
    scoreRange: z.tuple([z.number(), z.number()]),
    /** `match` is a case-insensitive pattern; see `BenchmarkJd.expect.requirements`. */
    requirements: z
      .array(z.object({ match: z.string(), allowed: z.array(RequirementMatchStatusSchema) }))
      .default([]),
  }),
);

/**
 * Real profile and JDs, kept out of Git (`apps/api/eval-private/`): `profile.json` holds a
 * `profileSnapshotJson` value and `jds.json` the postings with the owner's expected results.
 */
export function loadPrivateCases(dir: string): { profile: ProfileSnapshot; jds: BenchmarkJd[] } {
  const read = (file: string): unknown => JSON.parse(readFileSync(path.join(dir, file), 'utf8'));
  return {
    profile: read('profile.json') as ProfileSnapshot,
    jds: PrivateJdsSchema.parse(read('jds.json')).map(({ id, text, scoreRange, requirements }) => ({
      id,
      domain: 'private',
      level: 'private',
      edgeCase: 'Real profile',
      text,
      expect: {
        scoreRange,
        requirements: requirements.map(({ match, allowed }) => ({
          match: new RegExp(match, 'i'),
          allowed,
        })),
      },
    })),
  };
}
