"use client";

import { OperationsList } from "@/components/operation/operations-list";
import { usePlatform } from "@/components/platform-provider";
import { PageHeader } from "@/components/ui/display";
import { operationsFor } from "@/lib/selectors";

export function AdminOperationsScreen() {
  const { data, me } = usePlatform();
  return (
    <>
      <PageHeader title="Operaciones">Todas las operaciones de la empresa.</PageHeader>
      <OperationsList operations={operationsFor(data, me)} />
    </>
  );
}
