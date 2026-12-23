import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import { createBrowserRouter, RouterProvider } from 'react-router';
import '@fontsource-variable/inter';
import '@fontsource-variable/space-grotesk';
import './app.css';
import { createQueryClient } from './api/queryClient';
import { installChunkReload } from './chunkReload';
import { Splash } from './components/Splash';
import { loadDictionary } from './i18n';
import { savedLanguage } from './i18n/LanguageProvider';
import { isPanelHost } from './panel/host';
import { registerServiceWorker } from './pwa/register';
import { appRoutes, panelRoutes } from './routes';

const queryClient = createQueryClient();
const panel = isPanelHost();

function App() {
  const [router] = useState(() => createBrowserRouter(panel ? panelRoutes : appRoutes));
  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
      {!panel && <Splash />}
    </QueryClientProvider>
  );
}

function start() {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

installChunkReload(window);
registerServiceWorker(import.meta.env.PROD);
loadDictionary(savedLanguage()).then(start, start);
