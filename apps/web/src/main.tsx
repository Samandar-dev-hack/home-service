import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createBrowserRouter, RouterProvider } from 'react-router';
import '@fontsource-variable/inter';
import '@fontsource-variable/space-grotesk';
import './app.css';
import { isFullWidthPath, PhoneFrameGate, shouldReframe } from './components/PhoneShell';
import { Splash } from './components/Splash';
import { loadDictionary } from './i18n';
import { savedLanguage } from './i18n/LanguageProvider';
import { registerServiceWorker } from './pwa/register';
import { appRoutes } from './routes';

const queryClient = new QueryClient();

function App() {
  const [router] = useState(() => createBrowserRouter(appRoutes));
  useEffect(() => {
    if (!isFullWidthPath(window.location.pathname)) {
      return;
    }
    return router.subscribe((state) => {
      if (shouldReframe(state.location.pathname)) {
        window.location.reload();
      }
    });
  }, [router]);
  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
      <Splash />
    </QueryClientProvider>
  );
}

function start() {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <PhoneFrameGate>
        <App />
      </PhoneFrameGate>
    </StrictMode>,
  );
}

registerServiceWorker(import.meta.env.PROD);
loadDictionary(savedLanguage()).then(start, start);
