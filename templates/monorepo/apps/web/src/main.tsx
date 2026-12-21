import { StrictMode } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router/dom';
import { queryClient } from './app/queryClient';
import { router } from './app/router';
import { ToastProvider } from './components/Toast';
// rawasi:feature cms
import { startBrand } from './features/cms/brand';
// rawasi:end cms
import { startTheme } from './lib/theme';
import './i18n';
import './styles/index.css';

// rawasi:feature cms
startBrand();
// rawasi:end cms
startTheme();
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <RouterProvider router={router} />
      </ToastProvider>
    </QueryClientProvider>
  </StrictMode>,
);
