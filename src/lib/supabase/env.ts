/* Los NEXT_PUBLIC_ hay que nombrarlos enteros: Next.js los reemplaza al compilar. */
export function required(value: string | undefined, name: string): string {
  if (!value) throw new Error(`Falta la variable de entorno ${name}.`);
  return value;
}

export const supabaseUrl = () => required(process.env.NEXT_PUBLIC_SUPABASE_URL, "NEXT_PUBLIC_SUPABASE_URL");
export const publishableKey = () =>
  required(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
export const BUCKET = "documentos";
