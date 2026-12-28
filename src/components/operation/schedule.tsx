"use client";

import { usePlatform } from "@/components/platform-provider";
import { Badge, Card } from "@/components/ui/display";
import { loanPosition } from "@/lib/domain/credit";
import { longDate, money, ratePercent } from "@/lib/format";
import type { OperationView } from "@/lib/selectors";

export function Schedule({ op }: { op: OperationView }) {
  const { data } = usePlatform();
  const { schedule, confirmed, overdue, next } = loanPosition(op, data.now);
  const hasCharges = schedule[0].charges > 0.005;
  const total = schedule.reduce((sum, row) => sum + row.payment, 0);
  return (
    <Card title="Cuotas y vencimientos">
      <dl className="mb-6 grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4">
        {[
          ["Préstamo", money(op.amount, op.currency)],
          ["Cuota fija", money(schedule[0].payment, op.currency)],
          ["Tasa mensual", ratePercent(op.monthlyRate)],
          ["Total a devolver", money(total, op.currency)],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="text-sm text-body">{label}</dt>
            <dd className="mt-1 text-lg font-medium">{value}</dd>
          </div>
        ))}
      </dl>
      {!confirmed && <p className="mb-4 text-[15px] text-body">Los vencimientos son estimados. Se confirman el día que se libera el dinero.</p>}
      <table className="w-full text-left text-[15px]">
        <thead className="border-b border-line text-sm text-body">
          <tr className="[&>th]:pb-2.5 [&>th]:font-medium">
            <th scope="col">Cuota</th>
            <th scope="col">Vence</th>
            <th scope="col" className="hidden text-right sm:table-cell">Capital</th>
            <th scope="col" className="hidden text-right sm:table-cell">Interés</th>
            {hasCharges && <th scope="col" className="hidden text-right sm:table-cell">Gastos</th>}
            <th scope="col" className="text-right">{confirmed ? "Estado" : "Importe"}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {schedule.map((row) => (
            <tr key={row.number} className="[&>td]:py-2.5">
              <td className="tnum">{row.number}</td>
              <td className="tnum">{longDate(row.dueDate)}</td>
              <td className="tnum hidden text-right text-body sm:table-cell">{money(row.capital, op.currency)}</td>
              <td className="tnum hidden text-right text-body sm:table-cell">{money(row.interest, op.currency)}</td>
              {hasCharges && <td className="tnum hidden text-right text-body sm:table-cell">{money(row.charges, op.currency)}</td>}
              <td className="tnum text-right">
                {!confirmed ? (
                  money(row.payment, op.currency)
                ) : row.number <= op.paidInstallments ? (
                  <Badge tone="ok">Pagada</Badge>
                ) : overdue.includes(row) ? (
                  <Badge tone="bad">Vencida</Badge>
                ) : row === next ? (
                  <Badge tone="warn">Próxima</Badge>
                ) : (
                  <Badge tone="idle">A pagar</Badge>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
