"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeftRight, GitCompare, Link2, Lock, RotateCw, Unlock } from "lucide-react";
import { Continuous3DStudioStage } from "@/components/three/Continuous3DStudioStage";
import type { GarmentAnglePreset } from "@/components/three/Continuous3DStudioGarment";
import { extractLayersFromConfig } from "@/lib/studio-layers";
import type { TShirtCustomConfig } from "@/lib/types";

interface CompareVersion {
  id: string;
  versionNumber: number;
  label: string;
  colorCode: string;
  fitCode: string;
  sizeCode: string;
  customConfigJson: string;
}

interface CompareDesignRow {
  id: string;
  name: string;
  colorCode: string;
  fitCode: string;
  sizeCode: string;
  customConfig: TShirtCustomConfig;
  versions: CompareVersion[];
}

export function CompareDesignsClient() {
  const searchParams = useSearchParams();
  const [items, setItems] = useState<CompareDesignRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [leftId, setLeftId] = useState("");
  const [rightId, setRightId] = useState("");
  const [rightVersionId, setRightVersionId] = useState("");
  const [anglePreset, setAnglePreset] = useState<GarmentAnglePreset>("front");
  const [syncRotation, setSyncRotation] = useState(true);
  const [sharedRot, setSharedRot] = useState<{ y: number; x: number } | null>(null);
  const [resetSignal, setResetSignal] = useState(0);

  useEffect(() => {
    fetch("/api/designs/saved", { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => {
        const list: CompareDesignRow[] = j?.data?.items ?? [];
        setItems(list);
        const paramLeft = searchParams?.get("left");
        const paramRight = searchParams?.get("right");
        const paramVer = searchParams?.get("rightVersion");
        setLeftId(paramLeft || list[0]?.id || "");
        setRightId(paramRight || list[1]?.id || list[0]?.id || "");
        if (paramVer) setRightVersionId(paramVer);
      })
      .finally(() => setLoading(false));
  }, [searchParams]);

  const leftDesign = useMemo(
    () => items.find((i) => i.id === leftId) ?? items[0] ?? null,
    [items, leftId]
  );

  const rightDesign = useMemo(
    () => items.find((i) => i.id === rightId) ?? items[1] ?? items[0] ?? null,
    [items, rightId]
  );

  const rightEffective = useMemo(() => {
    if (!rightDesign) return null;
    if (rightVersionId) {
      const ver = rightDesign.versions?.find((v) => v.id === rightVersionId);
      if (ver) {
        return {
          title: `${rightDesign.name} (${ver.label} · v${ver.versionNumber})`,
          colorCode: ver.colorCode,
          fitCode: ver.fitCode,
          sizeCode: ver.sizeCode,
          config: JSON.parse(ver.customConfigJson) as TShirtCustomConfig,
        };
      }
    }
    return {
      title: rightDesign.name,
      colorCode: rightDesign.colorCode,
      fitCode: rightDesign.fitCode,
      sizeCode: rightDesign.sizeCode,
      config: rightDesign.customConfig,
    };
  }, [rightDesign, rightVersionId]);

  if (loading) {
    return (
      <div className="min-h-[60vh] vx-bg-gallery flex items-center justify-center font-mono text-xs uppercase text-steel">
        Loading 3D Side-by-Side Comparison Studio…
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="min-h-[65vh] vx-bg-gallery flex items-center justify-center px-4 py-16">
        <div className="max-w-xl w-full bg-white border border-border-light rounded-2xl p-10 text-center space-y-4 shadow-editorial">
          <GitCompare className="w-10 h-10 mx-auto text-steel" />
          <h1 className="font-display text-3xl font-bold text-obsidian">
            No Saved Designs to Compare Yet
          </h1>
          <p className="text-sm text-ash">
            Create or autosave two designs in the 3D Studio to compare versions, colourways, and artwork alignment side-by-side.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link
              href="/customizer"
              className="px-6 py-3 rounded-xl bg-obsidian text-pearl font-mono text-xs uppercase font-bold"
            >
              Open 3D Studio
            </Link>
            <Link
              href="/my-closet"
              className="px-6 py-3 rounded-xl border border-obsidian text-obsidian font-mono text-xs uppercase"
            >
              My Closet
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen vx-bg-gallery text-obsidian py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border-light pb-5">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-steel">
              VYBEX Atelier Inspection
            </div>
            <h1 className="font-display text-3xl font-bold text-obsidian">
              Side-by-Side 3D Design Comparison
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase">
            {(
              [
                ["front", "Front (0°)"],
                ["back", "Back (180°)"],
              ] as const
            ).map(([ang, lbl]) => (
              <button
                key={ang}
                type="button"
                onClick={() => {
                  setSharedRot(null);
                  setAnglePreset(ang);
                }}
                className={`px-3 py-1.5 rounded-lg border ${
                  anglePreset === ang
                    ? "bg-obsidian text-pearl border-obsidian font-bold"
                    : "bg-white text-obsidian border-border-light"
                }`}
              >
                {lbl}
              </button>
            ))}

            <button
              type="button"
              onClick={() => setSyncRotation((s) => !s)}
              className={`px-3 py-1.5 rounded-lg border inline-flex items-center gap-1.5 ${
                syncRotation
                  ? "bg-emerald-700 text-white border-emerald-700"
                  : "bg-white text-obsidian border-border-light"
              }`}
            >
              {syncRotation ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
              Sync Rotation
            </button>

            <button
              type="button"
              onClick={() => {
                setSharedRot(null);
                setResetSignal((n) => n + 1);
              }}
              className="px-3 py-1.5 rounded-lg border border-border-light bg-white inline-flex items-center gap-1"
            >
              <RotateCw className="w-3 h-3" /> Reset
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* LEFT STAGE */}
          {leftDesign && (
            <div className="bg-white border border-border-light rounded-2xl p-5 space-y-4 shadow-editorial">
              <div className="flex items-center justify-between gap-2">
                <label className="font-mono text-[10px] uppercase text-steel font-bold">
                  Candidate A
                </label>
                <select
                  value={leftDesign.id}
                  onChange={(e) => setLeftId(e.target.value)}
                  className="border border-border-light rounded-lg px-3 py-1.5 text-xs bg-[#F4F5F7] flex-1 max-w-xs"
                >
                  {items.map((it) => (
                    <option key={it.id} value={it.id}>
                      {it.name} ({it.colorCode} · {it.fitCode})
                    </option>
                  ))}
                </select>
                <Link
                  href={`/customizer?savedId=${encodeURIComponent(leftDesign.id)}`}
                  className="px-3 py-1.5 rounded-lg bg-obsidian text-pearl font-mono text-[10px] uppercase"
                >
                  Edit A
                </Link>
              </div>

              <div
                className={`h-[420px] rounded-xl border overflow-hidden ${
                  String(leftDesign.colorCode).toLowerCase().includes("b")
                    ? "vx-stage-black border-[#E4E4C7]"
                    : "vx-stage-white border-[#1E3A6D]"
                }`}
              >
                <Continuous3DStudioStage
                  isDark={String(leftDesign.colorCode).toLowerCase().includes("b")}
                  fitCode={
                    String(leftDesign.fitCode).toLowerCase().includes("over")
                      ? "oversized"
                      : "regular"
                  }
                  visualMode="realistic"
                  targetAngle={anglePreset}
                  zoomScale={1}
                  resetSignal={resetSignal}
                  layers={extractLayersFromConfig(leftDesign.customConfig)}
                  selectedLayerId={null}
                  syncedRot={syncRotation ? sharedRot : null}
                  onUserRotate={syncRotation ? (r) => setSharedRot(r) : undefined}
                />
              </div>
              <div className="flex items-center justify-between font-mono text-[11px] text-ash">
                <span>{leftDesign.name}</span>
                <span>
                  {String(leftDesign.colorCode).toLowerCase().includes("b")
                    ? "BLACK"
                    : "WHITE"}{" "}
                  · {leftDesign.fitCode} · Size {leftDesign.sizeCode}
                </span>
              </div>
            </div>
          )}

          {/* RIGHT STAGE */}
          {rightDesign && rightEffective && (
            <div className="bg-white border border-border-light rounded-2xl p-5 space-y-4 shadow-editorial">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="font-mono text-[10px] uppercase text-steel font-bold">
                  Candidate B
                </label>
                <select
                  value={rightDesign.id}
                  onChange={(e) => {
                    setRightId(e.target.value);
                    setRightVersionId("");
                  }}
                  className="border border-border-light rounded-lg px-3 py-1.5 text-xs bg-[#F4F5F7] flex-1 max-w-[200px]"
                >
                  {items.map((it) => (
                    <option key={it.id} value={it.id}>
                      {it.name} ({it.colorCode} · {it.fitCode})
                    </option>
                  ))}
                </select>
                {rightDesign.versions?.length > 1 && (
                  <select
                    value={rightVersionId}
                    onChange={(e) => setRightVersionId(e.target.value)}
                    aria-label="Compare specific snapshot version"
                    className="border border-border-light rounded-lg px-2 py-1.5 text-xs bg-[#F4F5F7]"
                  >
                    <option value="">Latest Version</option>
                    {rightDesign.versions.map((v) => (
                      <option key={v.id} value={v.id}>
                        v{v.versionNumber}: {v.label}
                      </option>
                    ))}
                  </select>
                )}
                <Link
                  href={`/customizer?savedId=${encodeURIComponent(rightDesign.id)}`}
                  className="px-3 py-1.5 rounded-lg bg-obsidian text-pearl font-mono text-[10px] uppercase"
                >
                  Edit B
                </Link>
              </div>

              <div
                className={`h-[420px] rounded-xl border overflow-hidden ${
                  String(rightEffective.colorCode).toLowerCase().includes("b")
                    ? "vx-stage-black border-[#E4E4C7]"
                    : "vx-stage-white border-[#1E3A6D]"
                }`}
              >
                <Continuous3DStudioStage
                  isDark={String(rightEffective.colorCode).toLowerCase().includes("b")}
                  fitCode={
                    String(rightEffective.fitCode).toLowerCase().includes("over")
                      ? "oversized"
                      : "regular"
                  }
                  visualMode="realistic"
                  targetAngle={anglePreset}
                  zoomScale={1}
                  resetSignal={resetSignal}
                  layers={extractLayersFromConfig(rightEffective.config)}
                  selectedLayerId={null}
                  syncedRot={syncRotation ? sharedRot : null}
                  onUserRotate={syncRotation ? (r) => setSharedRot(r) : undefined}
                />
              </div>
              <div className="flex items-center justify-between font-mono text-[11px] text-ash">
                <span>{rightEffective.title}</span>
                <span>
                  {String(rightEffective.colorCode).toLowerCase().includes("b")
                    ? "BLACK"
                    : "WHITE"}{" "}
                  · {rightEffective.fitCode} · Size {rightEffective.sizeCode}
                </span>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between pt-2">
          <button
            type="button"
            onClick={() => {
              const prevLeft = leftId;
              setLeftId(rightId);
              setRightId(prevLeft);
              setRightVersionId("");
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-obsidian bg-white font-mono text-xs uppercase"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" /> Swap A / B
          </button>

          <Link
            href="/my-closet"
            className="inline-flex items-center gap-1.5 font-mono text-xs uppercase underline text-obsidian"
          >
            <Link2 className="w-3.5 h-3.5" /> Return to My Closet
          </Link>
        </div>
      </div>
    </div>
  );
}
