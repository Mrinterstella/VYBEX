import type { Metadata } from "next";
import { prisma } from "@/lib/db";

export const metadata: Metadata = { title: "Refund & Replacement Policy" };

export default async function RefundPolicyPage() {
  const business = await prisma.businessSetting.findUnique({ where: { id: "default" } });
  const email = business?.supportEmail ?? "[support email pending configuration]";
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-8">
      <div>
        <div className="font-mono text-xs uppercase tracking-[0.2em] text-ash mb-2">Policy</div>
        <h1 className="font-display text-4xl font-bold text-obsidian">Refund & Replacement Policy</h1>
      </div>
      <div className="space-y-6 text-sm text-ash leading-relaxed">
        <p><strong>Custom printed garments are non-refundable</strong> once artwork has been approved and production has started, as each piece is made to order.</p>
        <h2 className="font-display text-xl font-bold text-obsidian">When We Offer Replacement</h2>
        <ul className="list-disc list-inside space-y-2">
          <li><strong>Print defects:</strong> Significant colour banding, blurring clearly not present in the approved artwork, or adhesion failures within 15 days of delivery.</li>
          <li><strong>Wrong garment:</strong> Incorrect size, fit, or colour delivered compared to the confirmed order.</li>
          <li><strong>Damaged in transit:</strong> Garments arriving with physical damage caused during shipping (evidence required).</li>
        </ul>
        <h2 className="font-display text-xl font-bold text-obsidian">What Is Not Covered</h2>
        <ul className="list-disc list-inside space-y-2">
          <li>Low-resolution print results arising from customer-supplied artwork below the minimum acceptable DPI that was warned at upload and acknowledged.</li>
          <li>Background colours printed due to customer-uploaded artwork without transparency that was flagged and not corrected.</li>
          <li>Change of mind after artwork approval and production commencement.</li>
          <li>Sizing disputes where measurements were within the stated garment tolerance (±2 cm).</li>
        </ul>
        <h2 className="font-display text-xl font-bold text-obsidian">Process</h2>
        <p>Contact us at <strong>{email}</strong> or via WhatsApp within <strong>15 days</strong> of delivery with your order reference, photos of the defect, and a brief description. We will assess and respond within 3 business days.</p>
      </div>
    </div>
  );
}
