# Asistente de barco — Hito 1 (PWA)

App web instalable (PWA) para llevar los sistemas, componentes y ubicaciones de **un barco**. Funciona sin conexión y guarda los datos en el propio dispositivo (IndexedDB).

**Sirve para cualquier barco:** el código no contiene ningún dato de un barco concreto. La primera vez que se abre en un dispositivo pide el nombre del barco (o permite restaurar una copia de seguridad) y a partir de ahí todo lo que se escribe queda solo en ese dispositivo. Cada persona que use la app tiene su propia base de datos y no ve la de nadie más. Por ahora la interfaz está solo en español.

**Alcance del Hito 1:** arrancar, guardar sistemas, ubicaciones y componentes, editarlos, buscarlos y conservar los datos al cerrar. Incluye copia de seguridad (exportar/importar JSON).
**Fuera de alcance (a propósito):** IA, importación del historial de ChatGPT, inventario detallado, incidencias, mantenimiento, mapa eléctrico, fotos/documentos.

## Usar
```bash
npm install
npm run dev        # desarrollo (con datos de ejemplo opcionales en «Copia de seguridad»)
npm test           # 34 pruebas unitarias (reglas de negocio, persistencia, copias)
npm run build      # compila a dist/ (incluye service worker y manifiesto)
npm run e2e        # prueba en Chromium real: crear, editar, buscar, reabrir, borrar, copia, sin conexión
```

## Publicar en GitHub Pages (jmqueirel/boat-assistant)
Dirección final: `https://jmqueirel.github.io/boat-assistant/`

1. Crea en GitHub un repositorio **público** vacío llamado `boat-assistant` (sin README ni .gitignore).
2. En la carpeta del proyecto:
   ```bash
   git init -b main
   git add .
   git commit -m "Hito 1: PWA"
   git remote add origin https://github.com/jmqueirel/boat-assistant.git
   git push -u origin main
   ```
3. En GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
4. La pestaña **Actions** muestra «Publicar en GitHub Pages». Si el primer lanzamiento falló por haber subido antes de activar Pages, pulsa *Re-run*. Tarda 1–2 minutos.
5. Abre la dirección en el móvil y usa *Añadir a pantalla de inicio* / *Instalar app*.

Cada `git push` a `main` vuelve a publicar (tras pasar tipos y pruebas). Las rutas son relativas y la navegación usa `#`, así que no hay que configurar nada más. Para otro alojamiento con HTTPS basta con subir `dist/`.

## Importante: los datos viven en el dispositivo
- No hay servidor ni cuenta: lo que guardas está solo en el navegador de ese dispositivo.
- Si se borran los «datos del sitio», o se pierde el móvil, se pierden. **Exporta copias** (pantalla *Copia de seguridad*); la app avisa si pasan 30 días.
- La app pide al navegador almacenamiento persistente; instalarla en la pantalla de inicio ayuda a que no lo borre.
- Para pasar los datos a otro dispositivo: exporta una copia y, en el dispositivo nuevo, usa **«Restaurar copia»** en la pantalla de bienvenida (así el barco conserva su identificador). La importación **nunca sobrescribe en silencio**: muestra nuevos / idénticos / en conflicto y solo reemplaza si lo pides expresamente, y no mezcla copias de barcos distintos.
- **No subas nunca una copia exportada a un repositorio público.** Los archivos `copia-barco-*.json` ya están en `.gitignore`.

## Reglas de datos (contrato v0.1)
- `verificationStatus` (confirmado / referido / propuesto / sin verificar) es independiente del estado operativo. Una **propuesta nunca se trata como instalada**.
- Componentes: borrado lógico (`deletedAt`). Sistemas y ubicaciones: solo se eliminan si no tienen hijos ni componentes activos. No se admiten ciclos en la jerarquía.
- El barco se crea en el primer arranque solo con el nombre que escribe la persona, con un identificador aleatorio propio; no se inventa ningún otro dato.
- Cambios futuros de esquema: nueva `version(N+1)` en `src/data/db.ts` con migración y prueba; nunca borrar y recrear la base.

## Estructura
`src/domain` reglas puras · `src/data` Dexie + repositorio + copias · `src/ui` y `src/pages` interfaz · `tests` unitarias · `e2e` prueba en navegador · `scripts/make-icons.py` iconos (velero genérico; cámbialo si quieres otro).

## Limitaciones conocidas
- No probada en un iPhone/Android reales ni en Safari (sí en Chromium headless). En iOS el almacenamiento puede ser más restrictivo y no hay avisos push fiables.
- Cada dispositivo tiene su propia base de datos; no hay sincronización (se hace con copias).
- Una sola ficha de barco por dispositivo.
- Solo en español.
