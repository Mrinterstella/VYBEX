import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { formatMoney } from "@/lib/pricing";

export const metadata: Metadata = { title: "Shipping Policy" };

export default async function ShippingPolicyPage() {
  const business = await prisma.businessSetting.findUnique({ where: { id: "default" } });
  const symbol = business?.currencySymbol ?? "₹";
  const code = business?.currencyCode ?? "INR";
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-8">
      <div>
        <div className="font-mono text-xs uppercase tracking-[0.2em] text-ash mb-2">Policy</div>
        <h1 className="font-display text-4xl font-bold text-obsidian">Shipping Policy</h1>
      </div>
      {business?.shippingIsPlaceholder && (
        <div className="bg-acid-lime/20 border border-obsidian/20 p-4 text-sm text-obsidian">
          <strong>Placeholder Notice:</strong> Shipping rates and estimated timelines below are configurable placeholders. Final confirmed rates will be communicated via WhatsApp before payment.
        </div>
      )}
      <div className="space-y-6 text-sm text-ash leading-relaxed">
        <h2 className="font-display text-xl font-bold text-obsidian">Shipping Rates</h2>
        <div className="border border-border-light overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-obsidian text-off-white">
              <tr>
                <th className="p-3 text-left font-mono text-xs uppercase">Order Value</th>
                <th className="p-3 text-right font-mono text-xs uppercase">Shipping Charge</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-border-light bg-white">
                <td className="p-3">Below {formatMoney(business?.freeShippingThresholdMinor ?? 249900, symbol, code)}</td>
                <td className="p-3 text-right font-semibold">{formatMoney(business?.shippingFlatMinor ?? 9900, symbol, code)}</td>
              </tr>
              <tr className="bg-bone">
                <td className="p-3">{formatMoney(business?.freeShippingThresholdMinor ?? 249900, symbol, code)} and above</td>
                <td className="p-3 text-right font-semibold text-emerald-700">FREE</td>
              </tr>
            </tbody>
          </table>
        </div>
        <h2 className="font-display text-xl font-bold text-obsidian">Estimated Delivery Timeline</h2>
        <p>Custom printed garments require production time before dispatch:</p>
        <ul className="list-disc list-inside space-y-2">
          <li><strong>Production time:</strong> Typically 3–7 business days after artwork approval (varies by order volume and production queue — configurable)</li>
          <li><strong>Domestic shipping:</strong> 2–5 business days after dispatch (carrier-dependent)</li>
        </ul>
        <p>You will receive a WhatsApp message when your order is dispatched with tracking information.</p>
        <h2 className="font-display text-xl font-bold text-obsidian">Delivery Coverage</h2>
        <p>We currently ship within India. International shipping is not currently offered — enquire via the contact form for custom arrangements.</p>
      </div>
    </div>
  );
}
