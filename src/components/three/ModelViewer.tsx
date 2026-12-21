"use client";

import React, { useEffect, useImperativeHandle, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { OBJLoader } from "three/examples/jsm/loaders/OBJLoader.js";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";

const FOV = 30;
const INTRO_SECONDS = 1.3;
const DRAG_SPEED = 0.0065;
const PITCH_LIMIT = (65 * Math.PI) / 180;

const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

export interface ModelViewerHandle {
  capture: (type?: string) => string | null;
}

export interface ModelViewerProps {
  url?: string;
  object?: THREE.Object3D;
  buildObject?: () => THREE.Object3D;
  width?: number | string;
  height?: number | string;
  environment?: "studio" | "none" | string;
  environmentIntensity?: number;
  exposure?: number;
  autoRotate?: boolean;
  autoRotateSpeed?: number;
  autoRotateDelay?: number;
  dragRotate?: boolean;
  turntable?: boolean;
  zoom?: boolean;
  minZoom?: number;
  maxZoom?: number;
  hoverTilt?: number;
  float?: number;
  shadow?: boolean;
  shadowOpacity?: number;
  intro?: "rise" | "spin" | "none";
  startAngle?: number;
  tilt?: number;
  offsetX?: number;
  offsetY?: number;
  fit?: number;
  resetOnDoubleClick?: boolean;
  className?: string;
  style?: React.CSSProperties;
  onModelLoaded?: () => void;
  ref?: React.Ref<ModelViewerHandle>;
}

interface BoundsInfo {
  scale: number;
  center: THREE.Vector3;
  radius: number;
  floor: number;
}

interface MotionState {
  yaw: number;
  pitch: number;
  yawVelocity: number;
  pitchVelocity: number;
  zoom: number;
  zoomGoal: number;
  tiltX: number;
  tiltY: number;
  tiltGoalX: number;
  tiltGoalY: number;
  spinSpeed: number;
  idle: number;
  dragging: boolean;
  intro: number;
  clock: number;
  reset: { yaw: number; pitch: number } | null;
}

function measure(object: THREE.Object3D): BoundsInfo {
  const box = new THREE.Box3().setFromObject(object);
  const extent = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const scale = 2 / Math.max(extent.x, extent.y, extent.z, 0.0001);
  return {
    scale,
    center,
    radius: (extent.length() / 2) * scale,
    floor: (extent.y / 2) * scale,
  };
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 124);
    grad.addColorStop(0, "rgba(0, 0, 0, 0.95)");
    grad.addColorStop(0.45, "rgba(0, 0, 0, 0.45)");
    grad.addColorStop(0.8, "rgba(0, 0, 0, 0.1)");
    grad.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function disposeObjectTree(root: THREE.Object3D) {
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    const materials = Array.isArray(mesh.material)
      ? mesh.material
      : mesh.material
        ? [mesh.material]
        : [];
    for (const mat of materials) {
      const m = mat as unknown as Record<string, unknown>;
      for (const key of ["map", "bumpMap", "normalMap", "roughnessMap", "metalnessMap", "alphaMap"]) {
        const tex = m[key];
        if (tex && typeof (tex as THREE.Texture).dispose === "function") {
          (tex as THREE.Texture).dispose();
        }
      }
      mat.dispose();
    }
  });
}

function loadModelByUrl(url: string): Promise<THREE.Object3D> {
  const extension = url.split("?")[0].split(".").pop()?.toLowerCase() ?? "";
  if (extension === "fbx") {
    return new Promise((resolve, reject) => {
      new FBXLoader().load(url, resolve, undefined, reject);
    });
  }
  if (extension === "obj") {
    return new Promise((resolve, reject) => {
      new OBJLoader().load(url, resolve, undefined, reject);
    });
  }
  return new Promise((resolve, reject) => {
    new GLTFLoader().load(
      url,
      (gltf) => resolve(gltf.scene),
      undefined,
      reject
    );
  });
}

/**
 * Interactive 3D ModelViewer matching studio NeutralToneMapping, RoomEnvironment
 * reflections, soft contact shadow, rise/spin intro, floating bob, hover tilt,
 * and inertial drag rotation.
 */
export function ModelViewer({
  url,
  object: externalObject,
  buildObject,
  width = 400,
  height = 400,
  environment = "studio",
  environmentIntensity = 1,
  exposure = 1,
  autoRotate = true,
  autoRotateSpeed = 0.4,
  autoRotateDelay = 2,
  dragRotate = true,
  turntable = false,
  zoom = true,
  minZoom = 0.7,
  maxZoom = 2,
  hoverTilt = 0.15,
  float = 0.3,
  shadow = true,
  shadowOpacity = 0.45,
  intro = "rise",
  startAngle = -30,
  tilt = 10,
  offsetX = 0,
  offsetY = 0,
  fit = 0.8,
  resetOnDoubleClick = true,
  className = "",
  style,
  onModelLoaded,
  ref,
}: ModelViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const invalidateRef = useRef<() => void>(() => {});
  const visibleRef = useRef(true);
  const buildObjectRef = useRef(buildObject);
  const onModelLoadedRef = useRef(onModelLoaded);
  const [ready, setReady] = useState(false);

  buildObjectRef.current = buildObject;
  onModelLoadedRef.current = onModelLoaded;

  const settings = {
    environment,
    environmentIntensity,
    exposure,
    autoRotate,
    autoRotateSpeed,
    autoRotateDelay: Math.max(0, autoRotateDelay),
    dragRotate,
    turntable,
    zoom,
    minZoom: Math.min(minZoom, maxZoom),
    maxZoom: Math.max(minZoom, maxZoom),
    hoverTilt: Math.max(0, hoverTilt),
    float: Math.max(0, float),
    shadow,
    shadowOpacity,
    intro,
    startAngle,
    tilt,
    offsetX,
    offsetY,
    fit,
    resetOnDoubleClick,
    reducedMotion:
      typeof window !== "undefined" &&
      Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches),
  };

  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  useImperativeHandle(
    ref,
    () => ({
      capture: (type = "image/png") =>
        rendererRef.current?.domElement.toDataURL(type) ?? null,
    }),
    []
  );

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;
    const observer = new IntersectionObserver((entries) => {
      visibleRef.current = entries.some((entry) => entry.isIntersecting);
      if (visibleRef.current) invalidateRef.current();
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: true,
        powerPreference: "high-performance",
      });
    } catch {
      return undefined;
    }

    rendererRef.current = renderer;
    const initialW = Math.max(120, container.clientWidth);
    const initialH = Math.max(120, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(initialW, initialH, false);
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = settingsRef.current.exposure;
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.touchAction = "pan-y";
    renderer.domElement.style.cursor = settingsRef.current.dragRotate ? "grab" : "default";

    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(FOV, initialW / initialH, 0.01, 100);
    camera.position.set(0, 0, 6);

    const dirLight = new THREE.DirectionalLight(0xffffff, 0.6);
    dirLight.position.set(3, 5, 4);
    const hemiFallback = new THREE.HemisphereLight(0xffffff, 0xd8d8df, 0.9);
    scene.add(dirLight, hemiFallback);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    if ("dispose" in roomEnv && typeof (roomEnv as { dispose?: () => void }).dispose === "function") {
      (roomEnv as { dispose: () => void }).dispose();
    }
    pmrem.dispose();

    const applyEnvironment = () => {
      const s = settingsRef.current;
      renderer.toneMappingExposure = s.exposure;
      if (s.environment === "none") {
        scene.environment = null;
        hemiFallback.intensity = 1.15;
      } else {
        scene.environment = envTarget.texture;
        scene.environmentIntensity = s.environmentIntensity;
        hemiFallback.intensity = 0.25;
      }
    };
    applyEnvironment();

    const placeGroup = new THREE.Group();
    const floatGroup = new THREE.Group();
    const tiltGroup = new THREE.Group();
    const spinGroup = new THREE.Group();
    const fitGroup = new THREE.Group();
    spinGroup.add(fitGroup);
    tiltGroup.add(spinGroup);
    floatGroup.add(tiltGroup);
    placeGroup.add(floatGroup);
    scene.add(placeGroup);

    const shadowTex = createContactShadowTexture();
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: settingsRef.current.shadowOpacity,
    });
    const shadowGeo = new THREE.PlaneGeometry(1, 1);
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.visible = false;
    placeGroup.add(shadowMesh);

    const sizeState = { width: initialW, height: initialH };
    let bounds: BoundsInfo | null = null;
    let ownedModel: THREE.Object3D | null = null;
    let activeModel: THREE.Object3D | null = null;
    let disposed = false;

    const initSettings = settingsRef.current;
    const motion: MotionState = {
      yaw: toRadians(initSettings.startAngle),
      pitch: toRadians(initSettings.tilt),
      yawVelocity: 0,
      pitchVelocity: 0,
      zoom: 1,
      zoomGoal: 1,
      tiltX: 0,
      tiltY: 0,
      tiltGoalX: 0,
      tiltGoalY: 0,
      spinSpeed: 0,
      idle: 0,
      dragging: false,
      intro: initSettings.intro === "none" ? 1 : 0,
      clock: 0,
      reset: null,
    };

    let rafId = 0;
    let lastTime = performance.now();

    const renderFrame = (now: number) => {
      rafId = 0;
      if (disposed) return;

      const s = settingsRef.current;
      applyEnvironment();

      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

      if (!bounds) {
        renderer.render(scene, camera);
        return;
      }

      const m = motion;
      m.clock += dt;
      m.idle += dt;
      const reduce = s.reducedMotion;

      if (m.intro < 1) {
        m.intro = reduce ? 1 : Math.min(1, m.intro + dt / INTRO_SECONDS);
      }
      const eased = 1 - Math.pow(1 - m.intro, 3);

      if (m.reset) {
        m.yaw += (m.reset.yaw - m.yaw) * (1 - Math.exp(-dt * 7));
        m.pitch += (m.reset.pitch - m.pitch) * (1 - Math.exp(-dt * 7));
        if (Math.abs(m.reset.yaw - m.yaw) < 0.001 && Math.abs(m.reset.pitch - m.pitch) < 0.001) {
          m.reset = null;
        }
      } else if (!m.dragging) {
        const decay = Math.exp(-dt * 4.5);
        m.yaw += m.yawVelocity * dt;
        m.pitch = THREE.MathUtils.clamp(m.pitch + m.pitchVelocity * dt, -PITCH_LIMIT, PITCH_LIMIT);
        m.yawVelocity *= decay;
        m.pitchVelocity *= decay;
        if (s.turntable) {
          m.pitch += (toRadians(s.tilt) - m.pitch) * (1 - Math.exp(-dt * 4));
        }
      }

      const spinning = s.autoRotate && !reduce && !m.dragging && m.idle > s.autoRotateDelay;
      m.spinSpeed += ((spinning ? s.autoRotateSpeed : 0) - m.spinSpeed) * (1 - Math.exp(-dt * 2));
      m.yaw += m.spinSpeed * dt;

      m.zoom += (m.zoomGoal - m.zoom) * (1 - Math.exp(-dt * 8));
      m.tiltX += (m.tiltGoalX - m.tiltX) * (1 - Math.exp(-dt * 6));
      m.tiltY += (m.tiltGoalY - m.tiltY) * (1 - Math.exp(-dt * 6));

      const aspect = sizeState.width / Math.max(sizeState.height, 1);
      const halfView = Math.tan(toRadians(FOV) / 2);
      const fitDistance =
        bounds.radius / (Math.max(s.fit, 0.05) * halfView * Math.min(1, aspect));
      const distance = fitDistance / m.zoom;

      camera.aspect = aspect;
      camera.position.set(0, 0, distance);
      camera.near = distance / 50;
      camera.far = distance * 50;
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();

      const halfHeight = fitDistance * halfView;
      placeGroup.position.set(s.offsetX * halfHeight * aspect, s.offsetY * halfHeight, 0);

      const introMode = s.intro;
      const rise = introMode === "rise" ? (1 - eased) * -0.45 : 0;
      const grow = introMode === "rise" ? 0.9 + 0.1 * eased : 1;
      const twist =
        introMode === "spin"
          ? (1 - eased) * -Math.PI * 1.2
          : introMode === "rise"
            ? (1 - eased) * -0.5
            : 0;
      const bob = reduce ? 0 : Math.sin(m.clock * 1.3) * s.float * 0.06;

      floatGroup.position.y = rise + bob;
      floatGroup.scale.setScalar(grow);
      tiltGroup.rotation.set(m.tiltX, m.tiltY, 0);
      spinGroup.rotation.set(m.pitch, m.yaw + twist, 0, "YXZ");

      shadowMesh.visible = s.shadow;
      if (s.shadow) {
        shadowMat.opacity = s.shadowOpacity * (introMode === "none" ? 1 : eased);
        shadowMesh.position.set(0, -bounds.floor - 0.08, 0);
        const shadowSize = bounds.radius * 3.1;
        shadowMesh.scale.set(shadowSize, shadowSize, 1);
      }

      renderer.render(scene, camera);

      const settling =
        m.intro < 1 ||
        m.dragging ||
        Boolean(m.reset) ||
        Math.abs(m.yawVelocity) + Math.abs(m.pitchVelocity) > 0.0005 ||
        Math.abs(m.zoomGoal - m.zoom) > 0.0005 ||
        Math.abs(m.tiltGoalX - m.tiltX) + Math.abs(m.tiltGoalY - m.tiltY) > 0.0005 ||
        m.spinSpeed > 0.0005 ||
        (s.autoRotate && !reduce) ||
        (s.float > 0 && !reduce);

      if (settling && visibleRef.current) {
        wake();
      }
    };

    const wake = () => {
      if (disposed || rafId) return;
      lastTime = performance.now();
      rafId = requestAnimationFrame(renderFrame);
    };
    invalidateRef.current = wake;

    const mountModel = (obj: THREE.Object3D, owned: boolean) => {
      if (disposed) {
        if (owned) disposeObjectTree(obj);
        return;
      }
      if (activeModel) fitGroup.remove(activeModel);
      if (ownedModel) disposeObjectTree(ownedModel);
      ownedModel = owned ? obj : null;
      activeModel = obj;

      bounds = measure(obj);
      fitGroup.scale.setScalar(bounds.scale);
      fitGroup.position.set(
        -bounds.center.x * bounds.scale,
        -bounds.center.y * bounds.scale,
        -bounds.center.z * bounds.scale
      );
      fitGroup.add(obj);

      setReady(true);
      onModelLoadedRef.current?.();
      wake();
    };

    setReady(false);
    if (externalObject) {
      mountModel(externalObject, false);
    } else if (buildObjectRef.current) {
      mountModel(buildObjectRef.current(), true);
    } else if (url) {
      loadModelByUrl(url)
        .then((loaded) => mountModel(loaded, true))
        .catch(() => {
          // Leave canvas hidden if external model fails to load
        });
    }

    const element = renderer.domElement;
    const pointers = new Map<number, { x: number; y: number; t: number }>();
    let pinchStart = 0;
    let zoomStart = 1;

    const onDown = (event: PointerEvent) => {
      const s = settingsRef.current;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, t: event.timeStamp });
      if (pointers.size === 2 && s.zoom) {
        const [a, b] = [...pointers.values()];
        pinchStart = Math.hypot(a.x - b.x, a.y - b.y);
        zoomStart = motion.zoomGoal;
        motion.dragging = false;
      } else if (
        pointers.size === 1 &&
        s.dragRotate &&
        (event.pointerType !== "mouse" || event.button === 0)
      ) {
        motion.dragging = true;
        motion.yawVelocity = 0;
        motion.pitchVelocity = 0;
        element.setPointerCapture?.(event.pointerId);
        element.style.cursor = "grabbing";
      }
      motion.idle = 0;
      wake();
    };

    const onMove = (event: PointerEvent) => {
      const s = settingsRef.current;
      const rect = element.getBoundingClientRect();
      if ((event.pointerType === "mouse" || event.pointerType === "pen") && rect.width > 0 && rect.height > 0) {
        const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        const ny = ((event.clientY - rect.top) / rect.height) * 2 - 1;
        motion.tiltGoalX = ny * s.hoverTilt * 0.6;
        motion.tiltGoalY = nx * s.hoverTilt;
      }
      const last = pointers.get(event.pointerId);
      if (last) {
        const dx = event.clientX - last.x;
        const dy = event.clientY - last.y;
        const elapsed = Math.max((event.timeStamp - last.t) / 1000, 1 / 240);
        last.x = event.clientX;
        last.y = event.clientY;
        last.t = event.timeStamp;
        if (pointers.size === 2 && s.zoom && pinchStart > 0) {
          const [a, b] = [...pointers.values()];
          const distance = Math.hypot(a.x - b.x, a.y - b.y);
          motion.zoomGoal = THREE.MathUtils.clamp(
            (zoomStart * distance) / pinchStart,
            s.minZoom,
            s.maxZoom
          );
        } else if (motion.dragging) {
          motion.yaw += dx * DRAG_SPEED;
          motion.yawVelocity = motion.yawVelocity * 0.4 + ((dx * DRAG_SPEED) / elapsed) * 0.6;
          if (!s.turntable) {
            motion.pitch = THREE.MathUtils.clamp(
              motion.pitch + dy * DRAG_SPEED,
              -PITCH_LIMIT,
              PITCH_LIMIT
            );
            motion.pitchVelocity =
              motion.pitchVelocity * 0.4 + ((dy * DRAG_SPEED) / elapsed) * 0.6;
          }
          motion.idle = 0;
        }
      }
      wake();
    };

    const onUp = (event: PointerEvent) => {
      const last = pointers.get(event.pointerId);
      if (last && event.timeStamp - last.t > 80) {
        motion.yawVelocity = 0;
        motion.pitchVelocity = 0;
      }
      pointers.delete(event.pointerId);
      if (pointers.size < 2) pinchStart = 0;
      if (pointers.size === 0) {
        motion.dragging = false;
        element.style.cursor = settingsRef.current.dragRotate ? "grab" : "default";
      }
      wake();
    };

    const onLeave = () => {
      motion.tiltGoalX = 0;
      motion.tiltGoalY = 0;
      wake();
    };

    const onWheel = (event: WheelEvent) => {
      const s = settingsRef.current;
      if (!s.zoom || !(event.ctrlKey || event.metaKey)) return;
      event.preventDefault();
      motion.zoomGoal = THREE.MathUtils.clamp(
        motion.zoomGoal * Math.exp(-event.deltaY * 0.01),
        s.minZoom,
        s.maxZoom
      );
      motion.idle = 0;
      wake();
    };

    const onDoubleClick = () => {
      const s = settingsRef.current;
      if (!s.resetOnDoubleClick) return;
      const turns = Math.round((motion.yaw - toRadians(s.startAngle)) / (Math.PI * 2));
      motion.reset = {
        yaw: toRadians(s.startAngle) + turns * Math.PI * 2,
        pitch: toRadians(s.tilt),
      };
      motion.zoomGoal = 1;
      motion.yawVelocity = 0;
      motion.pitchVelocity = 0;
      motion.idle = 0;
      wake();
    };

    const ro = new ResizeObserver((entries) => {
      const e = entries[0];
      if (!e) return;
      const nw = Math.max(120, Math.round(e.contentRect.width));
      const nh = Math.max(120, Math.round(e.contentRect.height));
      sizeState.width = nw;
      sizeState.height = nh;
      renderer.setSize(nw, nh, false);
      wake();
    });
    ro.observe(container);

    element.addEventListener("pointerdown", onDown);
    element.addEventListener("pointermove", onMove);
    element.addEventListener("pointerup", onUp);
    element.addEventListener("pointercancel", onUp);
    element.addEventListener("pointerleave", onLeave);
    element.addEventListener("wheel", onWheel, { passive: false });
    element.addEventListener("dblclick", onDoubleClick);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      ro.disconnect();
      element.removeEventListener("pointerdown", onDown);
      element.removeEventListener("pointermove", onMove);
      element.removeEventListener("pointerup", onUp);
      element.removeEventListener("pointercancel", onUp);
      element.removeEventListener("pointerleave", onLeave);
      element.removeEventListener("wheel", onWheel);
      element.removeEventListener("dblclick", onDoubleClick);
      if (ownedModel) disposeObjectTree(ownedModel);
      shadowGeo.dispose();
      shadowMat.dispose();
      shadowTex.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (element.parentNode === container) {
        container.removeChild(element);
      }
      rendererRef.current = null;
    };
  }, [url, externalObject]);

  return (
    <div
      ref={containerRef}
      className={className}
      style={{
        position: "relative",
        width,
        height,
        opacity: ready || intro === "none" ? 1 : 0,
        transition: intro === "none" ? "none" : "opacity 0.6s ease",
        ...style,
      }}
    />
  );
}

export default ModelViewer;
