import { z } from 'zod';

export type ILayoutRouteRootSearch = Record<never, never>;

export const validateILayoutRouteRootSearch = (search: Record<string, unknown>): ILayoutRouteRootSearch => {
  return search as ILayoutRouteRootSearch;
};

export const practiceSearchSchema = z.object({
  topic: z.string().optional(),
});

export const cardsSearchSchema = z.object({
  topic: z.string().optional(),
});
