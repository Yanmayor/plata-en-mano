/**
 * Entrar sin contraseña con los usuarios de ejemplo. Solo existe con `npm run dev`:
 * al compilar para publicar queda en false y el ingreso pide contraseña siempre.
 */
export const TEST_ACCESS = process.env.NODE_ENV === "development";
