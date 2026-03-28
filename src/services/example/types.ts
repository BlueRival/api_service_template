import { z } from 'zod';

export const ClinicianSearchParamsSchema = z.object({
  id: z.string().optional(),
  name: z.string().optional(),
});
export type ClinicianSearchParams = z.infer<typeof ClinicianSearchParamsSchema>;

export const ClinicianChoiceSchema = z.object({
  id: z.string(),
  name: z.string(),
});
export type ClinicianChoice = z.infer<typeof ClinicianChoiceSchema>;

export const ClinicianChoicesSchema = z.object({
  choices: z.array(ClinicianChoiceSchema),
});
export type ClinicianChoices = z.infer<typeof ClinicianChoicesSchema>;
