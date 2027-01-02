import type { Metadata } from "next";
import { prisma } from "@/lib/db";

export const metadata: Metadata = { title: "Terms & Conditions" };

export default async function TermsPage() {
  const business = await prisma.businessSetting.findUnique({ where: { id: "default" } });
  const brand = business?.brandName ?? "VYBEX";
  const email = business?.supportEmail ?? "[support email pending configuration]";
  const entity = business?.legalEntityName ?? "[Legal Entity Name Pending Configuration]";
  const disclaimer = business?.enquiryDisclaimer ?? "All prices and specifications are confirmed via WhatsApp before payment.";

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-8 text-vx-ink">
      <div>
        <div className="font-mono text-xs uppercase tracking-[0.2em] text-vx-muted mb-2">Legal</div>
        <h1 className="font-display text-4xl font-bold text-vx-heading">Terms &amp; Conditions</h1>
        <p className="text-sm text-vx-muted mt-2">Last updated: {new Date().toLocaleDateString("en-IN", { year: "numeric", month: "long", day: "numeric" })}</p>
      </div>
      <div className="bg-vx-surface-2 border border-vx-border-strong rounded-[var(--vx-radius)] p-4 text-sm text-vx-ink">
        <strong className="text-vx-heading">Important Notice:</strong> {disclaimer}
      </div>
      <div className="space-y-6 text-sm text-vx-muted leading-relaxed">
        <p>By accessing and using the {brand} website and ordering services, you agree to these Terms &amp; Conditions. These terms are binding on {entity} (&quot;{brand}&quot;) and the customer.</p>
        <h2 className="font-display text-xl font-bold text-vx-heading">1. Order Process &amp; Confirmation</h2>
        <p>All orders submitted via the website are <strong className="text-vx-heading">order enquiries</strong>, not confirmed orders. Final pricing, artwork approval, and payment are confirmed manually via WhatsApp before production begins. {brand} reserves the right to decline any order at this stage.</p>
        <h2 className="font-display text-xl font-bold text-vx-heading">2. Custom Orders — No Cancellation After Artwork Approval</h2>
        <p>Once artwork has been approved and production has commenced, custom print orders cannot be cancelled. This is because the garment and DTF film used in production are non-recoverable once printing begins.</p>
        <h2 className="font-display text-xl font-bold text-vx-heading">3. Customer Artwork Rights Warranty</h2>
        <p>By uploading artwork or requesting a custom design, you warrant that you own or have all necessary commercial rights, licences, and permissions for the artwork. You indemnify {brand} against all claims arising from copyright, trademark, or intellectual property infringement related to artwork you supply.</p>
        <h2 className="font-display text-xl font-bold text-vx-heading">4. Pricing</h2>
        <p>All prices displayed on the website are indicative estimates until confirmed in writing via WhatsApp. Final prices may differ based on print dimensions, fabric availability, and applicable taxes.</p>
        <h2 className="font-display text-xl font-bold text-vx-heading">5. Product Specifications</h2>
        <p>Fabric weight (GSM), cotton composition, garment measurements, and production specifications displayed on the website are subject to change and may carry placeholder labels until confirmed from physical garment samples.</p>
        <h2 className="font-display text-xl font-bold text-vx-heading">6. Governing Law</h2>
        <p>These terms are governed by the laws of India. Disputes shall be subject to the jurisdiction of courts in the city of the registered business address.</p>
        <h2 className="font-display text-xl font-bold text-vx-heading">7. Contact</h2>
        <p>Legal queries: <strong className="text-vx-heading">{email}</strong></p>
      </div>
    </div>
  );
}
