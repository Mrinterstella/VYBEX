import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { PlaceholderNotice } from "@/components/PlaceholderNotice";

export const metadata: Metadata = {
  title: "How It Works — DTF Roll Printing Process",
  description: "Understand how VYBEX roll-based DTF printing works, from artwork upload to quality check and WhatsApp confirmation.",
};

export default async function HowItWorksPage() {
  const [prodSettings, business] = await Promise.all([
    prisma.productionSetting.findUnique({ where: { id: "default" } }),
    prisma.businessSetting.findUnique({ where: { id: "default" } }),
  ]);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-14">
      <div>
        <div className="font-mono text-xs uppercase tracking-[0.2em] text-ash mb-2">Studio Process</div>
        <h1 className="font-display text-5xl font-bold text-obsidian">How It Works</h1>
        <p className="mt-3 text-ash max-w-xl">Our roll-based DTF printing process from customizer to your door.</p>
      </div>

      {prodSettings?.settingsArePlaceholder && (
        <PlaceholderNotice description="DTF roll width, target DPI, and production specifications are configurable. Settings below reflect current admin configuration and may update once verified with the production supplier." />
      )}

      {[
        {
          n: "01", title: "Design in the Customizer",
          body: "Select your garment (Regular or Oversized fit, Black or White colour, size S–XXL). Use the Front / Back switching canvas to place artwork from our library or upload your own. Add custom text layers. Drag, resize, and rotate each element freely.",
        },
        {
          n: "02", title: "Artwork Quality Inspection",
          body: `The system automatically evaluates your uploaded artwork for effective print DPI (minimum acceptable: ${prodSettings?.minAcceptableDpi ?? 150} DPI, recommended: ${prodSettings?.recommendedDpi ?? 300} DPI). It checks for transparent backgrounds, low-contrast areas, and validates that your print dimensions fit within the usable DTF roll width (${((prodSettings?.dtfRollWidthCm ?? 58) - (prodSettings?.rollSafeMarginCm ?? 1.5) * 2).toFixed(1)} cm usable). You are warned instantly if any issue is detected.`,
        },
        {
          n: "03", title: "Add to Cart & Checkout",
          body: "Add your customized tee(s) to the cart. At checkout, provide your name, WhatsApp number, and delivery address. The system generates a unique order reference (VYBEX-YYYYMMDD-XXXX) and calculates an estimated total.",
        },
        {
          n: "04", title: "WhatsApp Studio Confirmation",
          body: `A tap opens a pre-filled WhatsApp message to our studio${business?.whatsappNumber ? ` (${business.whatsappNumber})` : " (number configured in Admin)"}. The message includes your full order summary: garment choices, artwork placement details, dimensions, and estimated pricing. We review your artwork and confirm final pricing before you pay.`,
        },
        {
          n: "05", title: "DTF Roll Production",
          body: `Our team runs QC on your artwork file — checking resolution, transparency, and roll placement. We generate a production-ready transparent PNG at ${prodSettings?.targetPrintDpi ?? 300} DPI and gang-sheet multiple jobs on the ${prodSettings?.dtfRollWidthCm ?? 58} cm roll for efficiency. The DTF transfer is printed and heat-pressed onto your garment.`,
        },
        {
          n: "06", title: "Dispatch & Tracking",
          body: "Once your garment passes final QC inspection and is packed, we update your order status and ship. Track your order anytime using your VYBEX order reference at /track-order.",
        },
      ].map((step) => (
        <div key={step.n} className="flex gap-8 items-start">
          <div className="font-mono text-5xl font-bold text-acid-lime shrink-0 leading-none w-14">{step.n}</div>
          <div className="border-t border-border-light pt-6 flex-1 space-y-2">
            <h2 className="font-display text-2xl font-bold text-obsidian">{step.title}</h2>
            <p className="text-ash leading-relaxed">{step.body}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
