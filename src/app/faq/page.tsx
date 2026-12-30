import type { Metadata } from "next";
import { CUSTOM_BULK_MIN_SHIRTS } from "@/lib/constants";

export const metadata: Metadata = {
  title: "FAQ — Custom DTF Printing Questions",
  description: "Common questions about VYBEX DTF roll printing, artwork requirements, sizing, ordering, and delivery.",
};

const FAQS = [
  { q: "What printing method does VYBEX use?", a: "We use DTF (Direct to Film) roll-based printing. Your artwork is printed onto a PET film at high resolution, then heat-pressed onto the garment. This delivers vibrant, durable prints on both Black and White fabrics with excellent wash durability and fine detail reproduction." },
  { q: "What is the minimum order quantity?", a: `Standard ready-design tees can be ordered individually online. Custom bulk orders have a minimum of ${CUSTOM_BULK_MIN_SHIRTS} shirts total across the entire order (mixed colours, fits, and sizes are allowed where stock permits).` },
  { q: "What file formats can I upload for my artwork?", a: "PNG (recommended — with transparent background), JPEG/JPG, WebP, and SVG. For best results, upload PNG files with a transparent background at 300 DPI or higher at the intended print size. The customizer will display a resolution warning if your file is under the minimum acceptable DPI." },
  { q: "What DPI resolution do I need?", a: "We recommend 300 DPI at the final physical print size. The minimum acceptable is 150 DPI. If your image is too low-resolution, the customizer will show a warning and ask you to either upload a higher-resolution file or reduce the print size. SVG vector files always print at full quality." },
  { q: "Does my artwork need a transparent background?", a: "For uploads intended for coloured garments (especially Black tees), a transparent background PNG is strongly recommended — otherwise the background colour will be printed on the fabric. If your file has an opaque background, the system will warn you during the quality check so you can review it before proceeding." },
  { q: "Can I print on both the front and back?", a: "Yes. The VYBEX customizer has independent Front and Back canvases. You can place different artwork, text, dimensions, and positions on each side. A dual-side printing fee applies when both sides have print content, and this is calculated automatically." },
  { q: "What garment fits and sizes are available?", a: "Regular Fit (structured everyday silhouette) and Oversized Fit (dropped-shoulder boxy streetwear drape), both available in sizes S, M, L, XL, and XXL. Black and White colourways are available for all fits and sizes." },
  { q: "What fabric are the garments made from?", a: "Cotton-based blanks — exact GSM and composition percentage are configurable and will be confirmed here once supplier batch testing is complete. All fabric specs are managed in the admin dashboard and displayed on each product page." },
  { q: "What are the maximum print dimensions?", a: "Print zones are configurable. By default: Front zone ~28 × 36 cm, Back zone ~30 × 40 cm, within the usable DTF roll width. The customizer displays print area guides and warns if your artwork placement exceeds the usable area." },
  { q: "Do I confirm the artwork before printing?", a: "Yes. After submitting your order, a WhatsApp message is opened to our studio with your full order summary. We review your artwork file, confirm final pricing and any adjustments, and you approve before the job goes to print. No payment is taken until this confirmation step is complete." },
  { q: "How do I track my order?", a: "Use the Order Tracking page at /track-order with your VYBEX order reference (format: VYBEX-YYYYMMDD-XXXX). You can see your current status (Received → Confirmed → Printing → Ready → Shipped → Delivered) and status history." },
  { q: "Can I do bulk or team orders?", a: `Yes. Use the Bulk Orders enquiry form to share your size mix, colour breakdown, fit preferences, and estimated quantity (minimum ${CUSTOM_BULK_MIN_SHIRTS} shirts total across mixed colours and sizes). Our team will respond via WhatsApp with a quote and production timeline.` },
];

export default function FaqPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-10">
      <div>
        <div className="font-mono text-xs uppercase tracking-[0.2em] text-ash mb-2">Help & Support</div>
        <h1 className="font-display text-5xl font-bold text-obsidian">Frequently Asked Questions</h1>
      </div>

      <div className="space-y-6">
        {FAQS.map((item, i) => (
          <details key={i} className="group border border-border-light bg-white open:border-obsidian">
            <summary className="flex items-center justify-between p-5 cursor-pointer list-none font-display font-bold text-obsidian text-base select-none gap-4">
              <span>{item.q}</span>
              <span className="shrink-0 text-ash group-open:rotate-45 transition-transform text-2xl font-light leading-none">+</span>
            </summary>
            <div className="px-5 pb-5 text-sm text-ash leading-relaxed border-t border-border-light pt-4">
              {item.a}
            </div>
          </details>
        ))}
      </div>

      <div className="border border-obsidian p-6 bg-obsidian text-off-white space-y-3">
        <h2 className="font-display text-xl font-bold">Still have questions?</h2>
        <p className="text-sm text-zinc-400">Use the contact form or send us a direct WhatsApp message — our team responds during studio hours.</p>
        <a href="/contact" className="inline-flex items-center gap-2 border border-zinc-600 px-4 py-2 font-mono text-xs uppercase tracking-wider hover:border-acid-lime hover:text-acid-lime transition-colors">
          Contact the Studio →
        </a>
      </div>
    </div>
  );
}
