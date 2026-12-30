import { useEffect, useRef } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import Field from './Field';
import { getErrorMessage, getFieldErrors } from '../lib/api/client';
import { useCompanySuggestions, useCreateCustomer, useUpdateCustomer } from '../lib/hooks/useCustomers';
import { useDebounce } from '../lib/hooks/useDebounce';
import { customerSchema, type CustomerInput } from '../lib/schemas/customer.schema';
import type { Customer } from '../types';

interface CustomerFormProps {
  customer?: Customer;
  initialName?: string;
  onClose: () => void;
  onSaved?: (customer: Customer) => void;
}

export default function CustomerForm({ customer, initialName = '', onClose, onSaved }: CustomerFormProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const create = useCreateCustomer();
  const update = useUpdateCustomer(customer?.id ?? '');
  const mutation = customer ? update : create;
  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors },
  } = useForm<CustomerInput>({
    resolver: zodResolver(customerSchema),
    defaultValues: {
      name: customer?.name ?? initialName,
      company: customer?.company?.name ?? '',
      email: customer?.email ?? '',
      phone: customer?.phone ?? '',
    },
  });
  const company = useWatch({ control, name: 'company' });
  const suggestions = useCompanySuggestions(useDebounce(company.trim()));

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const close = () => dialogRef.current?.close();

  const onSubmit = (values: CustomerInput) => {
    mutation.mutate(values, {
      onSuccess: (saved) => {
        onSaved?.(saved);
        close();
      },
      onError: (error) => {
        for (const [field, message] of Object.entries(getFieldErrors(error))) {
          setError(field as keyof CustomerInput, { message });
        }
      },
    });
  };

  const describedBy = (field: keyof CustomerInput) => (errors[field] ? `customer-${field}-error` : undefined);
  const formError =
    mutation.isError && Object.keys(getFieldErrors(mutation.error)).length === 0
      ? getErrorMessage(mutation.error)
      : null;
  const saving = mutation.isPending;

  return (
    <dialog ref={dialogRef} onClose={onClose} aria-labelledby="customer-form-title" className="dialog">
      <form noValidate onSubmit={(event) => void handleSubmit(onSubmit)(event)}>
        <h2
          id="customer-form-title"
          className="border-b-[1.5px] border-main px-5 py-4 font-mono text-base font-semibold"
        >
          {customer ? 'Modifier le client' : 'Nouveau client'}
        </h2>

        <div className="flex flex-col gap-4 px-5 pt-4">
          <Field id="customer-name" label="Nom" error={errors.name?.message}>
            <input
              id="customer-name"
              className="input"
              autoComplete="off"
              aria-invalid={!!errors.name}
              aria-describedby={describedBy('name')}
              {...register('name')}
            />
          </Field>

          <Field
            id="customer-company"
            label="Entreprise (facultatif)"
            error={errors.company?.message}
            help="Une nouvelle entreprise est créée si le nom n’existe pas."
          >
            <input
              id="customer-company"
              className="input"
              list="customer-company-list"
              autoComplete="off"
              maxLength={100}
              aria-invalid={!!errors.company}
              aria-describedby={describedBy('company')}
              {...register('company')}
            />
            <datalist id="customer-company-list">
              {suggestions.data?.map((suggestion) => (
                <option key={suggestion.id} value={suggestion.name} />
              ))}
            </datalist>
          </Field>

          <Field
            id="customer-email"
            label="Email"
            error={errors.email?.message}
            help="Un email ou un téléphone suffit."
          >
            <input
              id="customer-email"
              type="email"
              className="input"
              autoComplete="off"
              aria-invalid={!!errors.email}
              aria-describedby={describedBy('email')}
              {...register('email')}
            />
          </Field>

          <Field id="customer-phone" label="Téléphone" error={errors.phone?.message}>
            <input
              id="customer-phone"
              type="tel"
              className="input"
              autoComplete="off"
              aria-invalid={!!errors.phone}
              aria-describedby={describedBy('phone')}
              {...register('phone', { deps: ['email'] })}
            />
          </Field>

          {formError && (
            <p role="alert" className="inline-err">
              {formError}
            </p>
          )}
        </div>

        <div className="flex flex-wrap justify-end gap-2 px-5 pt-[18px] pb-5">
          <button type="button" className="btn" onClick={close}>
            Annuler
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving && <span aria-hidden="true" className="spin" />}
            {customer
              ? saving
                ? 'Enregistrement en cours'
                : 'Enregistrer'
              : saving
                ? 'Création en cours'
                : 'Créer le client'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
