import { required } from "./env";

/** Se saltea todos los permisos. Solo la usan el servidor y los scripts. */
export const secretKey = () => required(process.env.SUPABASE_SECRET_KEY, "SUPABASE_SECRET_KEY");
