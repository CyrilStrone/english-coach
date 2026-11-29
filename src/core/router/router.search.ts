import { TEST_TYPES } from '@local/features/tests/test-types';

import { z } from 'zod';

export type ILayoutRouteRootSearch = Record<never, never>;

export const validateILayoutRouteRootSearch = (search: Record<string, unknown>): ILayoutRouteRootSearch => {
  return search as ILayoutRouteRootSearch;
};

export const testsSearchSchema = z.object({
  topic: z.string().optional(),
  type: z.enum(TEST_TYPES).optional().catch(undefined),
  session: z.string().optional(),
  replay: z.string().optional(),
  start: z.string().optional(),
});

export const practiceSearchSchema = z.object({
  topic: z.string().optional(),
});

export const cardsSearchSchema = z.object({
  topic: z.string().optional(),
});
