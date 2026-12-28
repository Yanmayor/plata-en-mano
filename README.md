# Plata en Mano

Demo de una plataforma de créditos prendarios: el cliente cotiza y pide el crédito, la concesionaria carga ventas, el asesor evalúa y el admin controla todo. Las funciones hechas y pendientes están en [BACKLOG.md](BACKLOG.md).

Usa Next.js 16, React 19, Tailwind 4 y Supabase (base de datos, ingreso y archivos).

## Plan para la primera prueba

1. Traer la demo a una rama aparte, sin tocar `main`.
2. Instalarla con un proyecto de Supabase nuevo y los datos de ejemplo.
3. Publicarla en un link fijo, que se actualiza con cada push, para seguir el avance.
4. Si sirve, cargar después una copia anonimizada de sus datos.

**No la conecten a su base actual.** Una rama separa el código, no los datos: con las claves de esa base, lo que se cambie o borre probando se cambia de verdad.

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

No la unan a `main` directamente: es un proyecto completo, con otro historial. Si más adelante quieren integrarla a su sistema, háganlo en una rama nueva creada desde `main`, con `git merge demo-plata-en-mano --allow-unrelated-histories`. Va a haber conflictos en archivos como `package.json` y `README.md`.

Si solo la quieren probar, alcanza con clonarla:

```bash
git clone -b demo-plata-en-mano https://github.com/Yanmayor/plata-en-mano.git
```

## Actualizar una copia que ya tienen

Si ya trajeron esta rama antes, desde ella:

```bash
git switch demo-plata-en-mano
git fetch https://github.com/Yanmayor/plata-en-mano.git demo-plata-en-mano
git merge FETCH_HEAD
```

El merge conserva los commits que hayan hecho ahí. Si hay archivos nuevos en [`supabase/migrations`](supabase/migrations), correrlos en Supabase **antes** de publicar el código, en orden y solo los que falten.

| Archivo | Qué agrega |
|---|---|
| `20261228000000_inicial.sql` | Tablas, permisos y archivos |
| `20261228180000_tasas_por_concesionaria.sql` | Tasas de cada concesionaria. No borra ni cambia datos |

## Instalarla

Hace falta Node.js 22 y un proyecto de Supabase **nuevo y vacío**. No usen uno que ya tenga datos: las tablas se llaman `profiles`, `operations`, `documents`, `events`, `dealers`, `dealer_rates` y `settings`, y pueden chocar con las suyas.

1. **Instalar las dependencias**

   ```bash
   npm ci
   ```

2. **Crear las tablas.** En Supabase, abrir **SQL Editor**, pegar todo el contenido de [`20261228000000_inicial.sql`](supabase/migrations/20261228000000_inicial.sql) y tocar **Run**. Después, lo mismo con [`20261228180000_tasas_por_concesionaria.sql`](supabase/migrations/20261228180000_tasas_por_concesionaria.sql). Cada uno se corre una sola vez y en ese orden. Crean las tablas, los permisos, los parámetros iniciales y el espacio privado para los archivos.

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

## Tasas de cada concesionaria

Se cargan como admin en **Concesionarias → Tasas**: rangos por monto, gasto total, cargo por cuota y redondeo. La cuota sigue esta fórmula de planilla:

```
=MULTIPLO.SUPERIOR(-PAGO(tasa; cuotas; monto) + cargo por cuota + gasto total / cuotas; redondeo)
```

- Valen para las solicitudes que manda la concesionaria. Quien no tiene tasas propias usa la general de **Parámetros**, sin gastos.
- Quedan fijas en cada solicitud: cambiarlas después no afecta a las que ya existen.
- Si el asesor cambia el monto, se vuelve a buscar el rango y se avisa si cambia la tasa.
- Cada concesionaria ve solo las suyas. Están en `dealer_rates`, aparte de `dealers`, porque esa tabla la lee cualquiera con sesión.
- El cálculo está en [`src/lib/domain/credit.ts`](src/lib/domain/credit.ts).

Las tasas reales se cargan desde la pantalla. No hay que escribirlas en el código ni en el repositorio.

## Publicarla para seguir el avance

Con Vercel queda un link fijo que se actualiza solo con cada push a la rama:

1. Crear un proyecto de Vercel **nuevo** e importar el repositorio. No usar el proyecto de su sistema actual.
2. Cargar las tres variables de `.env.local` en **Settings → Environment Variables**.
3. En la configuración del entorno **Production**, elegir `demo-plata-en-mano` como rama. Si no, Vercel publica `main`.
4. Hacer un push a `demo-plata-en-mano` y comprobar que el link muestre la pantalla de ingreso.
5. Compartir el link con quien siga el avance. Los datos de un usuario de prueba, por privado.

Si su repositorio ya está conectado a otro proyecto de Vercel, ese proyecto también puede intentar publicar esta rama, con sus propias variables. Conviene desactivarle los deployments de `demo-plata-en-mano`.

### Antes de compartir el link

- [`vercel.json`](vercel.json) ubica las funciones en `pdx1` (oeste de Estados Unidos). Cambiarlo por la región más cercana a su base: influye mucho en la velocidad.
- En Supabase, **Authentication → URL Configuration**, agregar `https://SU-DOMINIO/auth/callback` en **Redirect URLs**. Para probar el registro en local, agregar también `http://localhost:3000/auth/callback`.
- Dejar activada la confirmación de email: el registro vincula a cada persona con sus datos por su email confirmado.

## Cargar una copia de sus datos

Es el paso siguiente, si la primera prueba sirve. Para preparar el pasaje hace falta saber, **sin enviar datos reales**:

- Qué base usan.
- Qué tablas y columnas tienen de clientes, autos, créditos y concesionarias.
- Dos o tres filas inventadas, para ver el formato.

La copia tiene que llevar nombres, documentos y contactos cambiados, y cargarse en el Supabase de la demo.

## Cómo está armada

- **Lectura:** cada persona ve solo lo que le corresponde. Lo controla la base, con políticas RLS.
- **Escritura:** nadie escribe directo en la base. Los cambios pasan por el servidor, que valida las reglas en [`src/lib/services/platform.ts`](src/lib/services/platform.ts) y escribe con la clave secreta.
- **Archivos:** están en un espacio privado y se abren con enlaces que vencen al minuto.
- **Acceso a los datos:** está reunido en [`src/lib/data/supabase-source.ts`](src/lib/data/supabase-source.ts). Para usar otra base hay que reemplazar esa parte y también el ingreso, los permisos y los archivos, que dependen de Supabase.

Comprobaciones: `npm test`, `npm run lint`, `npm run typecheck` y `npm run build`.

## Qué falta para usarla de verdad

- **La pestaña Prendas es una maqueta.** Muestra datos inventados de [`src/lib/data/pledges-example.ts`](src/lib/data/pledges-example.ts) y las fechas de entrega no se guardan.
- **La consulta al BCRA es simulada.** Los informes son inventados: hay que conectar el servicio real en [`src/lib/data/bureau.ts`](src/lib/data/bureau.ts).
- **No se probó el registro de punta a punta** con el mail de confirmación. El servicio de mail incluido en Supabase es limitado; para uso real hay que configurar un SMTP propio.
- **No hay "Olvidé mi contraseña".** Por ahora, el admin asigna una nueva.
- **Los usuarios y datos de ejemplo** hay que borrarlos antes de cargar datos reales.
- **La tasa general, los plazos y los límites** son valores de ejemplo. Se cambian como admin, en **Parámetros**. Los plazos son los mismos para todas las concesionarias.
