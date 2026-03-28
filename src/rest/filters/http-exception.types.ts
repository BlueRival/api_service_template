import { z } from 'zod';

// Define the Zod schema for the REST error response
export const RestErrorResponseSchema = z.object({
  statusCode: z.number().min(100), // The HTTP status code
  message: z.string().min(1), // The error message
  timestamp: z.string().datetime(), // Timestamp in ISO format
});

// Infer the TypeScript type from the schema
export type RestErrorResponse = z.infer<typeof RestErrorResponseSchema>;
