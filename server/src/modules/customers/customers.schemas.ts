import { z } from 'zod';

export const customerIdParams = z.object({
  id: z.uuid({ error: 'Identifiant de client invalide.' }),
});

const name = z
  .string()
  .trim()
  .min(2, { error: 'Le nom doit contenir au moins 2 caractères.' })
  .max(100, { error: 'Le nom ne doit pas dépasser 100 caractères.' });

// An empty or missing field is stored as no value.
const email = z
  .string()
  .trim()
  .toLowerCase()
  .transform((value) => value || null)
  .pipe(
    z
      .email({ error: 'Adresse email invalide.' })
      .max(254, { error: "L'email ne doit pas dépasser 254 caractères." })
      .nullable(),
  )
  .default(null);

const phone = z
  .string()
  .trim()
  .transform((value) => value || null)
  .pipe(
    z
      .string()
      // One check, so a bad value gets one message: 6 to 20 characters, an optional leading +.
      .regex(/^(?=.{6,20}$)\+?[\d .-]+$/, {
        error: 'Le téléphone doit faire 6 à 20 caractères : chiffres, espaces, points, tirets et un + au début.',
      })
      .nullable(),
  )
  .default(null);

const company = z
  .string()
  .trim()
  .transform((value) => value || null)
  .pipe(
    z
      .string()
      .min(2, { error: 'Le nom de l’entreprise doit contenir au moins 2 caractères.' })
      .max(100, { error: 'Le nom de l’entreprise ne doit pas dépasser 100 caractères.' })
      .nullable(),
  )
  .default(null);

export const customerSchema = z
  .object({ name, email, phone, company })
  .refine((customer) => customer.email !== null || customer.phone !== null, {
    error: 'Indiquez au moins un email ou un téléphone.',
    path: ['email'],
  });

const search = z
  .string()
  .trim()
  .max(100)
  .optional()
  .transform((value) => value || undefined);

export const listCustomersQuery = z.object({
  search,
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
});

export const listCompaniesQuery = z.object({ search });

export type CustomerInput = z.infer<typeof customerSchema>;
export type ListCustomersQuery = z.infer<typeof listCustomersQuery>;
export type ListCompaniesQuery = z.infer<typeof listCompaniesQuery>;
