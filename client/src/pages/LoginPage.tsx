import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Navigate } from 'react-router';
import Field from '../components/Field';
import LoginRegister from '../components/LoginRegister';
import { getErrorMessage } from '../lib/api/client';
import { useLogin, useMe } from '../lib/hooks/useAuth';
import { loginSchema, type LoginInput } from '../lib/schemas/auth.schema';

const DEMO_ACCOUNTS = [
  { label: 'Comme Admin', credentials: { email: 'admin@helpdeskpro.ma', password: 'Admin123!' } },
  { label: 'Comme Agent', credentials: { email: 'youssef@helpdeskpro.ma', password: 'Agent123!' } },
];

export default function LoginPage() {
  const { data: user } = useMe();
  const login = useLogin();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginInput>({ resolver: zodResolver(loginSchema), defaultValues: { email: '', password: '' } });

  const showDemo = import.meta.env.VITE_DEMO_LOGIN === 'true';
  const pendingDemo = login.isPending && DEMO_ACCOUNTS.find(({ credentials }) => credentials === login.variables);
  const formPending = login.isPending && !pendingDemo;

  if (user) return <Navigate to="/" replace />;

  return (
    <main className="desk">
      <div className="notebook">
        <LoginRegister />
        <form
          noValidate
          onSubmit={handleSubmit((values) => login.mutate(values))}
          className="mx-auto grid w-full max-w-[398px] content-center gap-3.5 px-6 py-8"
        >
          <span className="logo">HelpDeskPro</span>
          <h1 className="h-title">Connexion</h1>
          <p className="-mt-2 text-pencil">
            {'Le registre du support\u202f: chaque demande, son agent, son échéance.'}
          </p>

          {login.isError && (
            <p role="alert" className="inline-err">
              {getErrorMessage(login.error)}
            </p>
          )}

          <Field id="email" label="E-mail" error={errors.email?.message}>
            <input
              id="email"
              type="email"
              autoComplete="email"
              autoFocus={matchMedia('(hover: hover) and (pointer: fine)').matches}
              className="input"
              aria-invalid={!!errors.email}
              aria-describedby={errors.email ? 'email-error' : undefined}
              {...register('email')}
            />
          </Field>

          <Field id="password" label="Mot de passe" error={errors.password?.message}>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              className="input"
              aria-invalid={!!errors.password}
              aria-describedby={errors.password ? 'password-error' : undefined}
              {...register('password')}
            />
          </Field>

          <button type="submit" className="btn btn-primary w-full" disabled={login.isPending}>
            {formPending && <span aria-hidden="true" className="spin" />}
            {formPending ? 'Connexion en cours' : 'Se connecter'}
          </button>

          {showDemo && (
            <>
              <p className="flex items-center gap-2.5 text-xs text-pencil before:flex-1 before:border-t before:border-dashed before:border-field after:flex-1 after:border-t after:border-dashed after:border-field">
                ou essayer la démo
              </p>
              <div className="grid grid-cols-2 gap-2">
                {DEMO_ACCOUNTS.map((account) => (
                  <button
                    key={account.label}
                    type="button"
                    className="btn"
                    disabled={login.isPending}
                    onClick={() => login.mutate(account.credentials)}
                  >
                    {account === pendingDemo && <span aria-hidden="true" className="spin" />}
                    {account.label}
                  </button>
                ))}
              </div>
            </>
          )}
        </form>
      </div>
    </main>
  );
}
