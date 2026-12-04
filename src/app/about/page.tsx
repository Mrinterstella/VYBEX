import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "About VYBEX — Premium Custom Streetwear Studio",
  description: "VYBEX is a custom streetwear and roll-based DTF T-shirt printing studio. Learn about our brand, production process, and values.",
};

export default function AboutPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-14">
      <div className="border-b border-border-light pb-8">
        <div className="font-mono text-xs uppercase tracking-[0.2em] text-ash mb-2">The Brand</div>
        <h1 className="font-display text-6xl font-bold text-obsidian tracking-tighter">
          VYBEX
        </h1>
        <p className="mt-4 text-xl text-ash max-w-xl leading-relaxed">
          Premium custom streetwear and roll-based DTF T-shirt printing.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
        <div className="space-y-5">
          <h2 className="font-display text-2xl font-bold text-obsidian">What We Do</h2>
          <p className="text-ash leading-relaxed">
            VYBEX is a custom garment printing studio specialising in roll-based DTF (Direct to Film) printing on premium cotton streetwear blanks. We offer Regular and Oversized silhouettes in Obsidian Black and Off-White Bone, with full front and back artwork customisation.
          </p>
          <p className="text-ash leading-relaxed">
            Every job is quality-checked at the studio level — DPI resolution, background transparency, and roll placement — before the first metre of film is printed. We confirm every order over WhatsApp before production begins.
          </p>
        </div>
        <div className="space-y-5">
          <h2 className="font-display text-2xl font-bold text-obsidian">Studio Values</h2>
          {[
            ["Honest Quality", "No promises on specifications we cannot verify. Fabric GSM, composition, and production settings are displayed as placeholders until confirmed."],
            ["Transparent Production", "Every production job has a full audit trail from customer artwork upload through DTF roll export to dispatch."],
            ["WhatsApp-First Service", "We believe in personal confirmation. No artwork goes to print without direct studio review and customer approval."],
          ].map(([title, body]) => (
            <div key={title} className="flex gap-3">
              <span className="mt-1.5 w-2 h-2 bg-acid-lime shrink-0" />
              <div>
                <div className="font-semibold text-obsidian text-sm">{title}</div>
                <div className="text-xs text-ash mt-0.5">{body}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-obsidian text-off-white p-10 space-y-4">
        <div className="font-mono text-xs uppercase tracking-[0.2em] text-acid-lime">Studio Specification (Configurable)</div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
          {[
            ["DTF Roll", "Roll-Based Print", "Width configured in Admin"],
            ["DPI Target", "300 DPI", "Configurable in Admin"],
            ["Fits", "2 Silhouettes", "Regular & Oversized"],
            ["Colours", "2 Colourways", "Black & White"],
          ].map(([label, value, sub]) => (
            <div key={label} className="border border-zinc-800 p-4 space-y-1">
              <div className="font-mono text-xs text-zinc-500 uppercase">{label}</div>
              <div className="font-display text-xl font-bold text-acid-lime">{value}</div>
              <div className="font-mono text-[10px] text-zinc-500">{sub}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
