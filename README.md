# BuscandoHogar

BuscandoHogar es un prototipo para buscar departamentos, habitaciones y roomies cerca de universidades. La primera maqueta está en `prueba_3.html`; la aplicación actual está hecha con React y tiene una API propia.

## Para probarla

Necesitas Node.js y npm. Desde la carpeta del proyecto ejecuta:

```bash
npm install
npm run dev
```

Abre [http://localhost:5173](http://localhost:5173). `npm run dev` inicia tanto la interfaz como la API: Vite corre en el puerto 5173 y Express en el 3001. Las peticiones `/api` se envían a Express automáticamente.

No hace falta configurar una base de datos para empezar. Si `DATABASE_URL` está vacío, el servidor usa PGlite local, crea el esquema y carga los datos de ejemplo. Para usar PostgreSQL, copia `.env.example` a `.env` y añade la cadena en `DATABASE_URL`. No subas ese archivo ni pongas credenciales en el código.

En Windows PowerShell, puedes crear el archivo de entorno así:

```powershell
Copy-Item .env.example .env
```

## Cómo está organizado

- `src/main.jsx` monta React, el router y el estado compartido de la app.
- `src/App.jsx` define las rutas. Por ahora solo está implementada la portada (`/`); las demás rutas vuelven a ella.
- `src/pages/HomePage.jsx` compone la portada: búsqueda, categorías, alojamientos, información y modales.
- `src/components/` contiene las piezas de interfaz, agrupadas por uso: inicio, listados, navegación, modales y cajones laterales.
- `src/context/AppContext.jsx` reúne el estado de usuario, filtros, favoritos, apartados y métodos de pago. Al iniciar, intenta cargar datos desde la API; si no está disponible, utiliza los datos de ejemplo y almacenamiento del navegador.
- `src/data/` contiene esos datos iniciales. `src/lib/api.js` centraliza las llamadas a la API y `src/lib/storage.js` se encarga del almacenamiento local.
- `server/index.js` define los endpoints para cargar datos, publicar alojamientos, manejar favoritos y apartados, perfil, pagos, consultas y newsletter.
- `server/db.js` conecta el servidor a PostgreSQL o, si no se configura `DATABASE_URL`, a PGlite.
- `supabase/migrations/` y `supabase/seed.sql` contienen el esquema y los datos de ejemplo que usa la base de datos.

La búsqueda filtra por tipo de alojamiento, campus, presupuesto y preferencias. Los detalles, favoritos, apartados, perfil y publicación se muestran en modales o cajones desde la portada; todavía no son páginas independientes.

El checkout y las referencias SPEI son parte de la demostración: no hay una pasarela bancaria conectada. No uses datos reales de tarjetas o cuentas.

## Otros comandos

```bash
npm run dev:web  # Solo la interfaz
npm run dev:api  # Solo la API
npm run db:init  # Inicializa la base de datos y muestra registros por tabla
npm run build    # Genera la versión de producción en dist/
npm run preview  # Sirve localmente esa compilación
```
