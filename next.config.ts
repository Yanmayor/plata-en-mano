import type { NextConfig } from "next";

// Se decide al compilar. Solo la versión de prueba de la rama development entra sin contraseña.
const demoAccess = process.env.VERCEL_ENV === "preview" && process.env.VERCEL_GIT_COMMIT_REF === "development";

const nextConfig: NextConfig = {
  env: { DEMO_ACCESS: demoAccess ? "si" : "no" },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
