"use client";

import { useParams } from "next/navigation";
import { usePlatform } from "@/components/platform-provider";
import { ButtonLink } from "@/components/ui/button";
import { Empty, PageHeader } from "@/components/ui/display";
import { operationsFor } from "@/lib/selectors";
import { PledgesPanel } from "./pledges-panel";

/** El admin ve la misma cuenta que ve cada concesionaria. */
export function DealerAccountScreen() {
  const { id } = useParams<{ id: string }>();
  const { data, me } = usePlatform();
  const dealer = data.dealers.find((d) => d.id === id);
  const back = <ButtonLink variant="outline" href="/admin/concesionarias">Volver a concesionarias</ButtonLink>;
  if (!dealer) return <Empty title="No encontramos esta concesionaria" action={back}>Puede que se haya eliminado.</Empty>;
  return (
    <>
      <PageHeader title={dealer.name} action={back}>Sus prendas y lo que le debe Plata en Mano.</PageHeader>
      <PledgesPanel
        own={false}
        operations={operationsFor(data, me).filter((op) => op.dealerId === id)}
        empty={<Empty title="Todavía no tiene prendas">Cuando mande su primera solicitud, vas a verla acá.</Empty>}
      />
    </>
  );
}
