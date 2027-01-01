import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { CUSTOM_BULK_MIN_SHIRTS, PRODUCTION_STAGES } from "@/lib/constants";
import {
  DEFAULT_PRODUCTION_STAGE_CONFIGS,
  canMoveProductionStage,
  getValidTargetStages,
  inferInitialStageFromOrderStatus,
  parseStageConfigs,
  resolveNextOperatorAssignment,
  resolveRollWidthCm,
  sanitizeLegacyJobForProduction,
  shouldLogProductionMethodChange,
  toKanbanCardDTO,
} from "@/lib/production-workflow";

const ROOT = process.cwd();

function readProjectFile(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), "utf8");
}

describe("Phase 05 — Production Management Centre regression checks", () => {
  describe("Audit Fix #1: Semantic light/dark theme tokens (no hardcoded dark-only classes)", () => {
    const phase05UiFiles = [
      "src/components/admin/ProductionKanbanBoard.tsx",
      "src/components/admin/ProductionStageSettings.tsx",
      "src/app/admin/production/page.tsx",
      "src/app/admin/production/[orderId]/page.tsx",
    ];

    const forbiddenDarkClasses = [
      /\bbg-obsidian\b/,
      /\bbg-charcoal\b/,
      /\bborder-border-dark\b/,
      /\btext-zinc-\d+\b/,
      /\btext-off-white\b/,
    ];

    it.each(phase05UiFiles)("%s uses semantic vx-* theme tokens", (file) => {
      const content = readProjectFile(file);
      for (const pattern of forbiddenDarkClasses) {
        expect(content, `${file} matched forbidden ${pattern}`).not.toMatch(
          pattern
        );
      }
      expect(content).toContain("vx-");
    });
  });

  describe("Audit Fix #2: Production method change audit guard", () => {
    it("does not log when method is omitted or unchanged", () => {
      expect(shouldLogProductionMethodChange("DTF_ROLL", undefined)).toBe(false);
      expect(shouldLogProductionMethodChange("DTF_ROLL", null)).toBe(false);
      expect(shouldLogProductionMethodChange("DTF_ROLL", "DTF_ROLL")).toBe(false);
    });

    it("logs only when method genuinely changes", () => {
      expect(shouldLogProductionMethodChange("DTF_ROLL", "DTF_SHEET")).toBe(true);
      expect(shouldLogProductionMethodChange("DTF_ROLL", "EMBROIDERY")).toBe(true);
    });
  });

  describe("Audit Fix #3: Preserve inactive operator assignment on unrelated saves", () => {
    const directory = [
      { id: "op_active", name: "Maya", role: "PRODUCTION_MANAGER", active: true },
      { id: "op_inactive", name: "Ravi", role: "ADMIN", active: false },
    ];

    it("preserves inactive operator when assignedOperatorId is omitted", () => {
      const result = resolveNextOperatorAssignment(
        { id: "op_inactive", label: "Ravi (Inactive)" },
        {},
        directory
      );
      expect(result).toEqual({ id: "op_inactive", label: "Ravi (Inactive)" });
    });

    it("preserves unknown historical operator when saving unrelated fields", () => {
      const result = resolveNextOperatorAssignment(
        { id: "op_legacy", label: "Former Operator" },
        { assignedOperatorId: undefined, explicitOperatorChange: false },
        directory
      );
      expect(result).toEqual({ id: "op_legacy", label: "Former Operator" });
    });

    it("clears operator only when explicitly set to null", () => {
      const result = resolveNextOperatorAssignment(
        { id: "op_inactive", label: "Ravi (Inactive)" },
        { assignedOperatorId: null, explicitOperatorChange: true },
        directory
      );
      expect(result).toEqual({ id: null, label: null });
    });

    it("switches operator cleanly when explicitly changed", () => {
      const result = resolveNextOperatorAssignment(
        { id: "op_inactive", label: "Ravi (Inactive)" },
        { assignedOperatorId: "op_active", explicitOperatorChange: true },
        directory
      );
      expect(result).toEqual({ id: "op_active", label: "Maya" });
    });
  });

  describe("Audit Fix #4: Kanban transition validation", () => {
    it("allows valid adjacent moves and no-op same-stage moves", () => {
      expect(canMoveProductionStage("QUEUED", "QUEUED")).toBe(true);
      expect(canMoveProductionStage("QUEUED", "ARTWORK_QC")).toBe(true);
      expect(canMoveProductionStage("ARTWORK_QC", "READY_TO_PRINT")).toBe(true);
      expect(canMoveProductionStage("PRINTING", "HEAT_PRESS")).toBe(true);
      expect(canMoveProductionStage("FINAL_QC", "PACKED")).toBe(true);
    });

    it("blocks invalid stage skips", () => {
      expect(canMoveProductionStage("QUEUED", "PACKED")).toBe(false);
      expect(canMoveProductionStage("QUEUED", "PRINTING")).toBe(false);
      expect(canMoveProductionStage("ARTWORK_QC", "HEAT_PRESS")).toBe(false);
      expect(getValidTargetStages("QUEUED")).toEqual(["ARTWORK_QC"]);
    });

    it("infers sensible initial stage from order status", () => {
      expect(inferInitialStageFromOrderStatus("RECEIVED")).toBe("QUEUED");
      expect(inferInitialStageFromOrderStatus("CONFIRMED")).toBe("ARTWORK_QC");
      expect(inferInitialStageFromOrderStatus("PRINTING")).toBe("PRINTING");
      expect(inferInitialStageFromOrderStatus("READY")).toBe("PACKED");
    });
  });

  describe("Audit Fix #5: No fake 58 cm default roll width before settings load", () => {
    it("returns null when roll width is missing or invalid", () => {
      expect(resolveRollWidthCm(null)).toBeNull();
      expect(resolveRollWidthCm(undefined)).toBeNull();
      expect(resolveRollWidthCm({ dtfRollWidthCm: null })).toBeNull();
      expect(resolveRollWidthCm({ dtfRollWidthCm: 0 })).toBeNull();
      expect(resolveRollWidthCm({ dtfRollWidthCm: -10 })).toBeNull();
    });

    it("returns configured numeric roll width when present", () => {
      expect(resolveRollWidthCm({ dtfRollWidthCm: 60 })).toBe(60);
      expect(resolveRollWidthCm({ dtfRollWidthCm: 58.5 })).toBe(58.5);
    });

    it("does not hardcode 58 fallback in production APIs or page", () => {
      expect(readProjectFile("src/app/api/admin/production/route.ts")).not.toMatch(
        /\?\?\s*58\b/
      );
      expect(
        readProjectFile("src/app/api/admin/production/[jobId]/export/route.ts")
      ).not.toMatch(/\?\?\s*58\b/);
      expect(readProjectFile("src/app/admin/production/page.tsx")).not.toContain(
        "useState<number>(58)"
      );
    });
  });

  describe("Audit Fix #6: Strip customer PII from production payloads", () => {
    it("strips customerName/phone/email/address from Kanban DTO", () => {
      const dto = toKanbanCardDTO({
        order: {
          id: "ord_1",
          reference: "VYBEX-20261230-0001",
          status: "CONFIRMED",
          updatedAt: new Date("2026-12-30T00:00:00Z"),
          items: [
            {
              id: "oi_1",
              productionJobs: [
                {
                  id: "job_1",
                  qcStatus: "APPROVED",
                  transparencyWarning: null,
                  contrastWarning: "Low contrast",
                  rollBatchCode: "ROLL-007",
                },
              ],
            },
          ],
        },
        meta: {
          orderId: "ord_1",
          stage: "ARTWORK_QC",
          productionMethod: "DTF_ROLL",
          assignedOperatorId: null,
          assignedOperatorLabel: null,
          rollBatchCode: "",
          internalNotes: "",
          updatedAt: "2026-12-30T00:00:00Z",
        },
      });

      expect(dto).not.toHaveProperty("customerName");
      expect(dto).not.toHaveProperty("customerPhone");
      expect(dto).not.toHaveProperty("customerEmail");
      expect(dto).not.toHaveProperty("shippingAddress");
      expect(dto.hasWarning).toBe(true);
      expect(dto.rollBatchCode).toBe("ROLL-007");
    });

    it("strips customerName from legacy production job records", () => {
      const sanitized = sanitizeLegacyJobForProduction({
        id: "job_1",
        orderItem: {
          id: "oi_1",
          order: {
            id: "ord_1",
            reference: "VYBEX-20261230-0002",
            status: "PRINTING",
            customerName: "Private Customer",
            customerPhone: "9999999999",
          },
        },
      });

      expect(sanitized.orderItem.order).toEqual({
        id: "ord_1",
        reference: "VYBEX-20261230-0002",
        status: "PRINTING",
      });
    });

    it("does not select or render customerName in production routes/pages", () => {
      const files = [
        "src/app/api/admin/production/route.ts",
        "src/app/api/admin/production/kanban/route.ts",
        "src/app/api/admin/production/stages/route.ts",
        "src/app/api/admin/production/orders/[orderId]/route.ts",
        "src/app/admin/production/page.tsx",
        "src/app/admin/production/[orderId]/page.tsx",
        "src/components/admin/ProductionKanbanBoard.tsx",
      ];
      for (const file of files) {
        expect(readProjectFile(file), `${file} leaked customerName`).not.toContain(
          "customerName"
        );
      }
    });
  });

  describe("Stage config parsing & resilience", () => {
    it("falls back to defaults on invalid JSON", () => {
      expect(parseStageConfigs("{bad-json")).toEqual(
        DEFAULT_PRODUCTION_STAGE_CONFIGS
      );
    });

    it("keeps all 7 ordered stages when partially overridden", () => {
      const parsed = parseStageConfigs(
        JSON.stringify([{ stage: "PRINTING", label: "Active Press", wipLimit: 8 }])
      );
      expect(parsed.map((s) => s.stage)).toEqual([...PRODUCTION_STAGES]);
      const printing = parsed.find((s) => s.stage === "PRINTING");
      expect(printing?.label).toBe("Active Press");
      expect(printing?.wipLimit).toBe(8);
    });
  });

  describe("Business rules & theme invariants", () => {
    it("enforces custom bulk minimum of 10 shirts total", () => {
      expect(CUSTOM_BULK_MIN_SHIRTS).toBe(10);
      for (const file of [
        "src/app/bulk-orders/page.tsx",
        "src/app/shop/page.tsx",
        "src/app/faq/page.tsx",
      ]) {
        const text = readProjectFile(file);
        expect(text).toContain("CUSTOM_BULK_MIN_SHIRTS");
        expect(text).not.toMatch(/25\+?\s*pieces?/i);
      }
    });

    it("preserves Editorial Atelier (Light), Cinematic Digital Atelier (Dark), and garment stage colors", () => {
      const css = readProjectFile("src/app/globals.css");
      expect(css).not.toContain("#DDEBB0");
      for (const token of [
        "#FAF8F4",
        "#F0ECE4",
        "#FFFFFF",
        "#D9D2C5",
        "#A89E8E",
        "#181512",
        "#24201C",
        "#645C53",
        "#1F1B18",
        "#0C0C10",
        "#15151C",
        "#1E1E28",
        "#2C2C3A",
        "#EFE3C8",
        "#F0EDF2",
        "#D4B475",
        "#FFFFED",
        "#E4E4C7",
        "#0F1E3D",
        "#1E3A6D",
      ]) {
        expect(css).toContain(token);
      }
    });

    it("restricts #FF9FFC strictly to StarBorder files", () => {
      const allowed = new Set([
        "src/components/ui/StarBorder.jsx",
        "src/components/ui/StarBorder.css",
        "src/components/ui/GlobalStarBorderEffect.tsx",
        "src/components/preset/PresetDesignsClient.tsx",
      ]);

      const checkDir = (dir: string) => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          const full = path.join(dir, entry.name);
          if (entry.isDirectory()) {
            checkDir(full);
          } else if (/\.(ts|tsx|js|jsx|css)$/.test(entry.name)) {
            const rel = path.relative(ROOT, full).replace(/\\/g, "/");
            const content = fs.readFileSync(full, "utf8");
            if (/ff9ffc/i.test(content)) {
              expect(allowed.has(rel), `Unexpected #FF9FFC in ${rel}`).toBe(true);
              if (rel === "src/components/preset/PresetDesignsClient.tsx") {
                const lines = content
                  .split(/\r?\n/)
                  .filter((line) => /ff9ffc/i.test(line));
                for (const line of lines) {
                  expect(line).toMatch(/(color|trailColor)=["']#FF9FFC["']/);
                }
              }
            }
          }
        }
      };

      checkDir(path.join(ROOT, "src"));
    });
  });
});
