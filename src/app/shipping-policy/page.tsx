import type { Metadata } from "next";
import { prisma } from "@/lib/db";

export const metadata: Metadata = { title: "Shipping Policy" };

export default async function ShippingPolicyPage() {
  const business = await prisma.businessSetting.findUnique({ where: { id: "default" } });
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-8 text-vx-ink">
      <div>
        <div className="font-mono text-xs uppercase tracking-[0.2em] text-vx-muted mb-2">Policy</div>
        <h1 className="font-display text-4xl font-bold text-vx-heading">Shipping Policy</h1>
      </div>
      {business?.shippingIsPlaceholder && (
        <div className="bg-vx-surface-2 border border-vx-border-strong rounded-[var(--vx-radius)] p-4 text-sm text-vx-ink">
          <strong className="text-vx-heading">Placeholder Notice:</strong> Shipping rates and estimated timelines below are configurable placeholders. Final confirmed rates will be communicated via WhatsApp before payment.
        </div>
      )}
      <div className="space-y-6 text-sm text-vx-muted leading-relaxed">
        <h2 className="font-display text-xl font-bold text-vx-heading">Shipping Rates</h2>
        <div className="border border-vx-border rounded-[var(--vx-radius)] overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-vx-heading text-vx-bg">
              <tr>
                <th className="p-3 text-left font-mono text-xs uppercase">Order Value</th>
                <th className="p-3 text-right font-mono text-xs uppercase">Shipping Charge</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-vx-border bg-vx-surface text-vx-ink">
                <td className="p-3">Standard Orders</td>
                <td className="p-3 text-right font-semibold">Confirmed via WhatsApp</td>
              </tr>
              <tr className="bg-vx-surface-2 text-vx-ink">
                <td className="p-3">Bulk Orders</td>
                <td className="p-3 text-right font-semibold">Quoted per order</td>
              </tr>
            </tbody>
          </table>
        </div>
        <h2 className="font-display text-xl font-bold text-vx-heading">Estimated Delivery Timeline</h2>
        <p>Custom printed garments require production time before dispatch:</p>
        <ul className="list-disc list-inside space-y-2">
          <li><strong className="text-vx-heading">Production time:</strong> Typically 3–7 business days after artwork approval (varies by order volume and production queue — configurable)</li>
          <li><strong className="text-vx-heading">Domestic shipping:</strong> 2–5 business days after dispatch (carrier-dependent)</li>
        </ul>
        <p>You will receive a WhatsApp message when your order is dispatched with tracking information.</p>
        <h2 className="font-display text-xl font-bold text-vx-heading">Delivery Coverage</h2>
        <p>We currently ship within India. International shipping is not currently offered — enquire via the contact form for custom arrangements.</p>
      </div>
    </div>
  );
}
