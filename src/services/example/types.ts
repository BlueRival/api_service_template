import { z } from 'zod';

export const SearchRequestSchema = z.object({
  id: z.string().optional(),
  name: z.string().optional(),
});
export type SearchRequest = z.infer<typeof SearchRequestSchema>;

export const SearchResultSchema = z.object({
  id: z.string(),
  name: z.string(),
});
export type SearchResult = z.infer<typeof SearchResultSchema>;

export const SearchResultsSchema = z.object({
  choices: z.array(SearchResultSchema),
});
export type SearchResults = z.infer<typeof SearchResultsSchema>;
