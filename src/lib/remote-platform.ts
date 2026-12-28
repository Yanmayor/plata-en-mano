import { createClient } from "@supabase/supabase-js";
import { callPlatform, prepareUpload } from "@/app/(plataforma)/actions";
import type { Upload } from "./data/source";
import type { DocumentKind, Operation } from "./domain/types";
import type { Snapshot } from "./selectors";
import { RuleError, type NewOperation, type Platform } from "./services/platform";
import { BUCKET, publishableKey, supabaseUrl } from "./supabase/env";

/** Los mismos casos de uso, pero corren en el servidor. Los archivos se suben antes. */
export type RemotePlatform = Omit<Platform, "createOperation" | "uploadDocument"> & {
  createOperation(actorId: string, input: Omit<NewOperation, "files"> & { files?: Partial<Record<DocumentKind, File>> }): Promise<Operation>;
  uploadDocument(actorId: string, documentId: string, file: File): Promise<void>;
};

async function upload(file: File): Promise<Upload> {
  const permit = await prepareUpload({ type: file.type, size: file.size });
  if (!permit.ok) throw new RuleError(permit.message);
  const { path, token } = permit.value;
  const storage = createClient(supabaseUrl(), publishableKey(), { auth: { persistSession: false } }).storage;
  const { error } = await storage.from(BUCKET).uploadToSignedUrl(path, token, file, { contentType: file.type });
  if (error) throw new RuleError("No pudimos subir el archivo. Probá de nuevo.");
  return { name: file.name, size: file.size, type: file.type, path };
}

export function createRemotePlatform(onSnapshot: (snapshot: Snapshot) => void): RemotePlatform {
  const call = async (method: string, args: unknown[]) => {
    const result = await callPlatform(method, args);
    if (!result.ok) throw new RuleError(result.message);
    onSnapshot(result.value.snapshot);
    return result.value.value;
  };
  const special = {
    createOperation: async (actorId: string, { files = {}, ...input }: { files?: Partial<Record<DocumentKind, File>> }) => {
      const chosen = Object.entries(files).filter((entry): entry is [DocumentKind, File] => !!entry[1]);
      const uploaded = await Promise.all(chosen.map(async ([kind, file]) => [kind, await upload(file)] as const));
      return call("createOperation", [actorId, { ...input, files: Object.fromEntries(uploaded) }]);
    },
    uploadDocument: async (actorId: string, documentId: string, file: File) =>
      call("uploadDocument", [actorId, documentId, await upload(file)]),
  };
  return new Proxy(special, {
    get: (target, method: string) =>
      method in target ? target[method as keyof typeof target] : (...args: unknown[]) => call(method, args),
  }) as unknown as RemotePlatform;
}
