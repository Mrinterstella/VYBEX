"use client";

import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import {
  addTeeStudioLights,
  buildTShirtRig,
  computeTeeFitDistance,
  createGroundShadowTexture,
  renderSideCanvasTexture,
  type BuiltTShirtRig,
} from "@/components/three/TShirtModel";
import type { PrintSide, PrintSideConfig } from "@/lib/types";

export interface ThreeTShirtViewerProps {
  isDark: boolean;
  fitCode: "regular" | "oversized";
  activeSide?: PrintSide;
  frontConfig?: PrintSideConfig;
  backConfig?: PrintSideConfig;
  showPrintGuide?: boolean;
  autoRotate?: boolean;
  zoneWidthCm?: number;
  zoneHeightCm?: number;
  className?: string;
}

function Fallback2DTee({
  isDark,
  fitCode,
  activeSide = "front",
}: {
  isDark: boolean;
  fitCode: "regular" | "oversized";
  activeSide?: PrintSide;
}) {
  return (
    <div className="w-full h-full flex flex-col items-center justify-center p-6">
      <svg viewBox="0 0 260 280" className="w-56 h-64 drop-shadow-md">
        {fitCode === "oversized" ? (
          <path
            d="M68 28 L104 20 Q130 42 156 20 L192 28 L244 74 L218 128 L190 112 L190 256 L70 256 L70 112 L42 128 L16 74 Z"
            fill={isDark ? "#131317" : "#F4F3EF"}
            stroke={isDark ? "#E1E1E6" : "#0A0A0C"}
            strokeWidth="2.5"
          />
        ) : (
          <path
            d="M78 28 L104 20 Q130 40 156 20 L182 28 L228 62 L208 110 L182 96 L182 254 L78 254 L78 96 L52 110 L32 62 Z"
            fill={isDark ? "#131317" : "#F4F3EF"}
            stroke={isDark ? "#E1E1E6" : "#0A0A0C"}
            strokeWidth="2.5"
          />
        )}
        <rect
          x="92"
          y="76"
          width="76"
          height="96"
          fill="none"
          stroke={isDark ? "#C8FF00" : "#0A0A0C"}
          strokeDasharray="5 3"
          strokeWidth="1.5"
        />
        <text
          x="130"
          y="128"
          textAnchor="middle"
          fill={isDark ? "#C8FF00" : "#0A0A0C"}
          fontSize="10"
          fontFamily="monospace"
        >
          {activeSide.toUpperCase()} VIEW
        </text>
      </svg>
    </div>
  );
}

export default function ThreeTShirtViewer({
  isDark,
  fitCode,
  activeSide = "front",
  frontConfig,
  backConfig,
  showPrintGuide = false,
  autoRotate = true,
  zoneWidthCm = 28,
  zoneHeightCm = 36,
  className = "",
}: ThreeTShirtViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const rigRef = useRef<BuiltTShirtRig | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);

  const [webglSupported, setWebglSupported] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);

  // Orbit rotation targets (yaw Y, pitch X)
  const targetRotRef = useRef({ y: activeSide === "back" ? Math.PI : 0, x: 0.06 });
  const currentRotRef = useRef({ y: activeSide === "back" ? Math.PI : 0, x: 0.06 });
  const isDraggingRef = useRef(false);
  const dragLastRef = useRef({ x: 0, y: 0 });
  const autoRotateRef = useRef(autoRotate);
  autoRotateRef.current = autoRotate;

  // Snap smoothly when activeSide changes
  useEffect(() => {
    targetRotRef.current.y = activeSide === "back" ? Math.PI : 0;
  }, [activeSide]);

  // Check reduced motion preference
  useEffect(() => {
    setReducedMotion(
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }, []);

  // Initialize Three.js WebGLRenderer, scene, studio lights, and animation loop
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      setWebglSupported(false);
      return;
    }

    const width = Math.max(240, container.clientWidth);
    const height = Math.max(240, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = false;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 100);
    const fitDist = computeTeeFitDistance(camera.fov, width / height);
    camera.position.set(0, -0.05, fitDist);
    camera.lookAt(0, -0.05, 0);

    addTeeStudioLights(scene);

    // Soft ground shadow plane 4.4 x 2.2 at y = -1.75
    const shadowTex = createGroundShadowTexture();
    const shadowGeo = new THREE.PlaneGeometry(4.4, 2.2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
    });
    const shadowDisc = new THREE.Mesh(shadowGeo, shadowMat);
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.set(0, -1.75, 0);
    scene.add(shadowDisc);

    // ResizeObserver for responsive container sizing
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(200, entry.contentRect.width);
      const h = Math.max(200, entry.contentRect.height);
      const aspect = w / h;
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      const nextDist = computeTeeFitDistance(camera.fov, aspect);
      camera.position.set(0, -0.05, nextDist);
      camera.lookAt(0, -0.05, 0);
    });
    ro.observe(container);

    let isVisible = true;
    const io = new IntersectionObserver((entries) => {
      isVisible = entries.some((entry) => entry.isIntersecting);
    });
    io.observe(container);

    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      if (!isVisible) return;
      if (
        autoRotateRef.current &&
        !isDraggingRef.current &&
        !window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        targetRotRef.current.y += 0.0042;
      }

      // Smooth inertial damping
      currentRotRef.current.y +=
        (targetRotRef.current.y - currentRotRef.current.y) * 0.1;
      currentRotRef.current.x +=
        (targetRotRef.current.x - currentRotRef.current.x) * 0.1;

      if (rigRef.current) {
        rigRef.current.group.rotation.y = currentRotRef.current.y;
        rigRef.current.group.rotation.x = currentRotRef.current.x;
      }
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      io.disconnect();
      ro.disconnect();
      shadowGeo.dispose();
      shadowTex.dispose();
      shadowMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneRef.current = null;
    };
  }, []);

  // Rebuild T-shirt mesh when colour or fit changes
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    if (rigRef.current) {
      scene.remove(rigRef.current.group);
      rigRef.current.dispose();
      rigRef.current = null;
    }

    const rig = buildTShirtRig({
      isDark,
      fitCode,
      showPrintGuide,
      zoneWidthCm,
      zoneHeightCm,
    });
    rig.group.rotation.y = currentRotRef.current.y;
    rig.group.rotation.x = currentRotRef.current.x;
    scene.add(rig.group);
    rigRef.current = rig;

    return () => {
      if (rigRef.current === rig) {
        scene.remove(rig.group);
        rig.dispose();
        rigRef.current = null;
      }
    };
  }, [isDark, fitCode, showPrintGuide, zoneWidthCm, zoneHeightCm]);

  // Update front & back CanvasTextures whenever artwork/text/guide props change
  useEffect(() => {
    const rig = rigRef.current;
    if (!rig) return;
    let cancelled = false;

    async function syncTextures() {
      if (!rig || cancelled) return;
      await Promise.all([
        renderSideCanvasTexture({
          canvas: rig.frontCanvas,
          sideConfig: frontConfig,
          showPrintGuide,
          isDark,
          zoneWidthCm,
          zoneHeightCm,
        }),
        renderSideCanvasTexture({
          canvas: rig.backCanvas,
          sideConfig: backConfig,
          showPrintGuide,
          isDark,
          zoneWidthCm,
          zoneHeightCm,
        }),
      ]);
      if (!cancelled) {
        rig.frontTexture.needsUpdate = true;
        rig.backTexture.needsUpdate = true;
      }
    }

    syncTextures();
    return () => {
      cancelled = true;
    };
  }, [
    isDark,
    fitCode,
    showPrintGuide,
    zoneWidthCm,
    zoneHeightCm,
    frontConfig,
    backConfig,
  ]);

  if (!webglSupported) {
    return (
      <div className={`relative ${className}`}>
        <Fallback2DTee isDark={isDark} fitCode={fitCode} activeSide={activeSide} />
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      role="img"
      aria-label={`Interactive 3D ${isDark ? "Black" : "White"} ${fitCode} T-shirt viewer. Drag to rotate.`}
      className={`relative w-full h-full touch-none select-none cursor-grab active:cursor-grabbing ${className}`}
      onPointerDown={(e) => {
        isDraggingRef.current = true;
        dragLastRef.current = { x: e.clientX, y: e.clientY };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (!isDraggingRef.current) return;
        const dx = e.clientX - dragLastRef.current.x;
        const dy = e.clientY - dragLastRef.current.y;
        dragLastRef.current = { x: e.clientX, y: e.clientY };
        targetRotRef.current.y += dx * 0.011;
        targetRotRef.current.x = Math.max(
          -0.42,
          Math.min(0.45, targetRotRef.current.x + dy * 0.006)
        );
      }}
      onPointerUp={() => {
        isDraggingRef.current = false;
      }}
      onPointerCancel={() => {
        isDraggingRef.current = false;
      }}
    >
      {reducedMotion && (
        <span className="sr-only">Reduced motion enabled: auto-rotation paused.</span>
      )}
    </div>
  );
}
