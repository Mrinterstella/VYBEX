import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { PlaceholderNotice } from "@/components/PlaceholderNotice";

export const metadata: Metadata = {
  title: "Size Guide — Regular & Oversized Fit",
  description: "VYBEX garment measurements for Regular and Oversized cotton tees across sizes S to XXL.",
};

export default async function SizeGuidePage() {
  const [measurements, fits, sizes] = await Promise.all([
    prisma.sizeMeasurement.findMany({
      include: { fit: true, size: true },
      orderBy: [{ fit: { sortOrder: "asc" } }, { size: { sortOrder: "asc" } }],
    }),
    prisma.fitType.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    prisma.sizeOption.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
  ]);

  const hasPlaceholders = measurements.some((m) => m.isPlaceholder);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-12 text-vx-ink">
      <div>
        <div className="font-mono text-xs uppercase tracking-[0.2em] text-vx-muted mb-2">Garment Architecture</div>
        <h1 className="font-display text-5xl font-bold text-vx-heading">Size Guide</h1>
        <p className="mt-3 text-vx-muted max-w-xl">
          All measurements in centimetres (cm). Chest = pit-to-pit doubled. Length = highest back collar point to hem.
        </p>
      </div>

      {hasPlaceholders && (
        <PlaceholderNotice
          description="These measurements are illustrative placeholders based on standard garment block proportions. Exact specs will be updated after physical garment samples are verified. Final measurements can be edited in Admin."
        />
      )}

      {fits.map((fit) => {
        const fitMeasurements = measurements.filter((m) => m.fitId === fit.id);
        return (
          <div key={fit.id} className="space-y-4">
            <h2 className="font-display text-2xl font-bold text-vx-heading flex items-center gap-3">
              {fit.name}
              {fit.code === "oversized" && (
                <span className="font-mono text-[10px] font-bold bg-vx-accent text-vx-accent-ink px-2 py-0.5 uppercase tracking-wider">BOXY STREETWEAR DROP</span>
              )}
            </h2>
            <p className="text-sm text-vx-muted">{fit.description}</p>

            <div className="overflow-x-auto border border-vx-border rounded-[var(--vx-radius)]">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="bg-vx-heading text-vx-bg">
                    <th className="p-3 text-left font-mono text-xs uppercase tracking-widest">Size</th>
                    <th className="p-3 text-center font-mono text-xs uppercase tracking-widest">Chest (cm)</th>
                    <th className="p-3 text-center font-mono text-xs uppercase tracking-widest">Length (cm)</th>
                    <th className="p-3 text-center font-mono text-xs uppercase tracking-widest">Shoulder (cm)</th>
                    <th className="p-3 text-center font-mono text-xs uppercase tracking-widest">Sleeve (cm)</th>
                  </tr>
                </thead>
                <tbody>
                  {sizes.map((size, idx) => {
                    const m = fitMeasurements.find((ms) => ms.sizeId === size.id);
                    return (
                      <tr key={size.id} className={idx % 2 === 0 ? "bg-vx-surface" : "bg-vx-surface-2"}>
                        <td className="p-3 font-mono font-bold text-vx-heading">{size.code}</td>
                        <td className="p-3 text-center tabular-nums">{m?.chestCm ?? "—"}</td>
                        <td className="p-3 text-center tabular-nums">{m?.lengthCm ?? "—"}</td>
                        <td className="p-3 text-center tabular-nums">{m?.shoulderCm ?? "—"}</td>
                        <td className="p-3 text-center tabular-nums">{m?.sleeveCm ?? "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        );
      })}

      <div className="border border-vx-border rounded-[var(--vx-radius)] p-6 bg-vx-surface space-y-3 text-sm text-vx-muted shadow-editorial">
        <h3 className="font-display font-bold text-vx-heading text-lg">How to Measure</h3>
        <ul className="space-y-1 list-disc list-inside">
          <li><strong className="text-vx-heading">Chest:</strong> Measure across the widest point (pit to pit), double the figure.</li>
          <li><strong className="text-vx-heading">Length:</strong> From the highest collar point at back neck to the hemline.</li>
          <li><strong className="text-vx-heading">Shoulder:</strong> Seam to seam across the back.</li>
          <li><strong className="text-vx-heading">Sleeve:</strong> From shoulder seam to end of cuff.</li>
        </ul>
        <p className="text-xs text-vx-muted pt-2">
          Allow ±1–2 cm fabric tolerance. Oversized garments are intentionally larger by design — if unsure between sizes, size down for a relaxed-regular look or stay true-to-size for the full streetwear drop.
        </p>
      </div>
    </div>
  );
}
