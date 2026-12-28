# Plata en Mano

Demo de una plataforma de créditos prendarios: el cliente cotiza y pide el crédito, la concesionaria carga ventas, el asesor evalúa y el admin controla todo. Las funciones hechas y pendientes están en [BACKLOG.md](BACKLOG.md).

Usa Next.js 16, React 19, Tailwind 4 y Supabase (base de datos, ingreso y archivos).

## Traerla a su repositorio sin tocar la rama principal

Desde la carpeta de su repositorio:

```bash
git fetch https://github.com/Yanmayor/plata-en-mano.git demo-plata-en-mano:demo-plata-en-mano
git push origin demo-plata-en-mano
```

La demo queda en la rama `demo-plata-en-mano`, con su propio historial. No modifica `main` ni sus commits. Para abrirla en una carpeta aparte, sin cambiar de rama en la que están trabajando:

```bash
git worktree add ../demo-plata-en-mano demo-plata-en-mano
```

No la unan a `main` directamente: es un proyecto completo, con otro historial. Si después quieren usarla, conviene decidir antes en qué carpeta va.

Si solo la quieren probar, alcanza con clonarla:

```bash
git clone -b demo-plata-en-mano https://github.com/Yanmayor/plata-en-mano.git
```

## Instalarla

Hace falta Node.js 22 y un proyecto de Supabase **nuevo y vacío**. No usen uno que ya tenga datos: las tablas se llaman `profiles`, `operations`, `documents`, `events`, `dealers` y `settings`, y pueden chocar con las suyas.

1. **Instalar las dependencias**

   ```bash
   npm ci
   ```

2. **Crear las tablas.** En Supabase, abrir **SQL Editor**, pegar todo el contenido de [`supabase/migrations/20261228000000_inicial.sql`](supabase/migrations/20261228000000_inicial.sql) y tocar **Run**. Se corre una sola vez. Crea las tablas, los permisos, los parámetros iniciales y el espacio privado para los archivos.

3. **Cargar las claves.** Copiar `.env.example` como `.env.local` y completar las tres variables. Están en Supabase, en **Project Settings → API Keys**; la URL del proyecto está en **Data API**.

4. **Cargar los datos de ejemplo**

   ```bash
   npm run db:seed
   ```

   Crea personas y operaciones inventadas, y un usuario por rol. Las contraseñas se generan en el momento y quedan en `usuarios-de-prueba.local.md`, que git ignora. Si la base ya tiene operaciones, el comando no carga nada.

5. **Encenderla**

   ```bash
   npm run dev
   ```

   Abrir http://localhost:3000 e ingresar con uno de esos usuarios.

## Publicarla

- Cargar las mismas tres variables en el servidor. En Vercel: **Settings → Environment Variables**.
- [`vercel.json`](vercel.json) ubica las funciones en `pdx1` (oeste de Estados Unidos). Cambiarlo por la región más cercana a su base: influye mucho en la velocidad.
- En Supabase, **Authentication → URL Configuration**, agregar `https://SU-DOMINIO/auth/callback` en **Redirect URLs**. Para probar el registro en local, agregar también `http://localhost:3000/auth/callback`.
- Dejar activada la confirmación de email: el registro vincula a cada persona con sus datos por su email confirmado.

## Cómo está armada

- **Lectura:** cada persona ve solo lo que le corresponde. Lo controla la base, con políticas RLS.
- **Escritura:** nadie escribe directo en la base. Los cambios pasan por el servidor, que valida las reglas en [`src/lib/services/platform.ts`](src/lib/services/platform.ts) y escribe con la clave secreta.
- **Archivos:** están en un espacio privado y se abren con enlaces que vencen al minuto.
- **Acceso a los datos:** está reunido en [`src/lib/data/supabase-source.ts`](src/lib/data/supabase-source.ts). Para usar otra base hay que reemplazar esa parte y también el ingreso, los permisos y los archivos, que dependen de Supabase.

Comprobaciones: `npm test`, `npm run lint`, `npm run typecheck` y `npm run build`.

## Qué falta para usarla de verdad

- **La consulta al BCRA es simulada.** Los informes son inventados: hay que conectar el servicio real en [`src/lib/data/bureau.ts`](src/lib/data/bureau.ts).
- **No se probó el registro de punta a punta** con el mail de confirmación. El servicio de mail incluido en Supabase es limitado; para uso real hay que configurar un SMTP propio.
- **No hay "Olvidé mi contraseña".** Por ahora, el admin asigna una nueva.
- **Los usuarios y datos de ejemplo** hay que borrarlos antes de cargar datos reales.
- **Tasas, plazos y límites** son valores de ejemplo. Se cambian como admin, en **Parámetros**.
