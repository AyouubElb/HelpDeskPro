import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { queryClient } from './lib/queryClient';
import { AppBoundary } from './components/ErrorBoundaries';
import App from './App';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AppBoundary>
          <App />
        </AppBoundary>
      </BrowserRouter>
      <Toaster
        position="bottom-right"
        offset={{ bottom: 'calc(var(--menu-bar) + 24px)' }}
        mobileOffset={{ bottom: 'calc(var(--menu-bar) + 16px)' }}
        duration={5000}
        toastOptions={{ unstyled: true, classNames: { toast: 'toast', error: 'toast-error' } }}
        icons={{
          success: <span className="stamp text-green">Fait</span>,
          error: <span className="stamp text-red">Erreur</span>,
        }}
      />
    </QueryClientProvider>
  </StrictMode>,
);
