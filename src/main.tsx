import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import './styles.css';

async function start() {
  // Pide al navegador que no borre los datos si falta espacio (puede rechazarlo; no es crítico).
  try {
    await navigator.storage?.persist?.();
  } catch {
    /* ignorar */
  }
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
  registerSW({ immediate: true });
}

start().catch((e) => {
  document.getElementById('root')!.innerHTML =
    `<div style="padding:24px;font-family:system-ui"><h2>No se pudo abrir la base de datos</h2><p>${String(e?.message ?? e)}</p><p>Si estás en una ventana privada, ábrela en una normal: ahí el navegador no permite guardar datos.</p></div>`;
});
