import type { ClientType, Role } from "./domain/types";

export const ROLES: Record<Role, { label: string; home: string; nav: { href: string; label: string }[]; /** Acción principal: un botón siempre a la vista, no una pestaña. */ action?: { href: string; label: string } }> = {
  cliente: {
    label: "Cliente",
    home: "/cliente",
    nav: [
      { href: "/cliente", label: "Cotizar" },
      { href: "/cliente/solicitudes", label: "Mis solicitudes" },
    ],
  },
  concesionaria: {
    label: "Concesionaria",
    home: "/concesionaria",
    action: { href: "/concesionaria/nueva", label: "Nuevo pedido" },
    nav: [
      { href: "/concesionaria", label: "Operaciones" },
      { href: "/concesionaria/cobros", label: "Cobros" },
      { href: "/concesionaria/pedidos", label: "Mis pedidos" },
      { href: "/concesionaria/prendas", label: "Prendas" },
      { href: "/concesionaria/vista-nueva", label: "Vista nueva" },
    ],
  },
  asesor: {
    label: "Asesor",
    home: "/asesor",
    nav: [
      { href: "/asesor", label: "Cola de solicitudes" },
      { href: "/asesor/operaciones", label: "Mis operaciones" },
    ],
  },
  admin: {
    label: "Admin",
    home: "/admin",
    nav: [
      { href: "/admin", label: "Indicadores" },
      { href: "/admin/operaciones", label: "Operaciones" },
      { href: "/admin/usuarios", label: "Usuarios" },
      { href: "/admin/concesionarias", label: "Concesionarias" },
      { href: "/admin/parametros", label: "Parámetros" },
    ],
  },
};

export const ROLE_LIST = Object.keys(ROLES) as Role[];

export const CLIENT_TYPES: Record<ClientType, string> = {
  particular: "Particular",
  monotributista: "Monotributista",
  empresa: "Empresa",
};

export function roleFromPath(path: string): Role | null {
  const first = path.split("/")[1] as Role;
  return first in ROLES ? first : null;
}
