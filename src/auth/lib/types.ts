import { z } from 'zod';

export const ConfigAuthSchema = z.object({
  API_TOKENS: z.string(),
});

export type ConfigAuth = z.infer<typeof ConfigAuthSchema>;
