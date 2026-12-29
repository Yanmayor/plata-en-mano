/**
 * Entrar sin contraseña con los usuarios de ejemplo. Existe en `npm run dev` y en la versión
 * de la rama development en Vercel (ver next.config.ts). La página principal pide contraseña siempre.
 */
export const TEST_ACCESS = process.env.NODE_ENV === "development" || process.env.DEMO_ACCESS === "si";
