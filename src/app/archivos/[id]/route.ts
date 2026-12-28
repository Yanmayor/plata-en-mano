import { BUCKET } from "@/lib/supabase/env";
import { adminClient, sessionClient } from "@/lib/supabase/server";

/** Abre un documento. La consulta va con la sesión: si no lo puede ver, no existe. */
export async function GET(_request: Request, { params }: RouteContext<"/archivos/[id]">) {
  const { id } = await params;
  const { data } = await (await sessionClient()).from("documents").select("file_url").eq("id", id).maybeSingle();
  if (!data?.file_url) return new Response("No encontramos ese archivo.", { status: 404 });
  const { data: link } = await adminClient().storage.from(BUCKET).createSignedUrl(data.file_url, 60);
  if (!link) return new Response("No encontramos ese archivo.", { status: 404 });
  return Response.redirect(link.signedUrl, 302);
}
