import { z } from 'zod';

export const customerSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Le nom doit contenir au moins 2 caractères.')
      .max(100, 'Le nom ne doit pas dépasser 100 caractères.'),
    email: z
      .string()
      .trim()
      .max(254, "L'email ne doit pas dépasser 254 caractères.")
      .refine((value) => value === '' || z.email().safeParse(value).success, 'Adresse email invalide.'),
    phone: z
      .string()
      .trim()
      .refine(
        (value) => value === '' || /^(?=.{6,20}$)\+?[\d .-]+$/.test(value),
        'Le téléphone doit faire 6 à 20 caractères : chiffres, espaces, points, tirets et un + au début.',
      ),
    company: z
      .string()
      .trim()
      .max(100, 'Le nom de l’entreprise ne doit pas dépasser 100 caractères.')
      .refine(
        (value) => value === '' || value.length >= 2,
        'Le nom de l’entreprise doit contenir au moins 2 caractères.',
      ),
  })
  .refine((customer) => customer.email !== '' || customer.phone !== '', {
    error: 'Indiquez au moins un email ou un téléphone.',
    path: ['email'],
  });

export type CustomerInput = z.infer<typeof customerSchema>;
