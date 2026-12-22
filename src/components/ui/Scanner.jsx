'use client';

import React, { useEffect, useRef, useState } from 'react';
import './Scanner.css';

const VERTEX_SHADER = `#version 300 es
in vec2 a_pos;
out vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 fragColor;

uniform vec2 u_res;
uniform float u_time;
uniform float u_sweep;
uniform float u_intro;
uniform vec3 u_c1;
uniform vec3 u_c2;
uniform vec3 u_c3;
uniform float u_scale;
uniform float u_bandDensity;
uniform float u_lineWidth;
uniform float u_glow;
uniform float u_vignette;
uniform float u_scanline;
uniform float u_grain;
uniform float u_opacity;
uniform vec2 u_mouse;
uniform float u_mouseActive;
uniform float u_mouseMode;
uniform vec2 u_pingPos;
uniform float u_pingTime;
uniform float u_pingActive;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float amp = 0.55;
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 2; i++) {
    v += amp * noise(p);
    p = rot * p * 2.02 + vec2(11.3, 7.1);
    amp *= 0.45;
  }
  return v;
}

void main() {
  vec2 uv = v_uv;
  float aspect = u_res.x / max(u_res.y, 1.0);
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0) * u_scale;

  // Interactive cursor warp
  if (u_mouseActive > 0.01) {
    vec2 m = (u_mouse - 0.5) * vec2(aspect, 1.0) * u_scale;
    vec2 delta = p - m;
    float d = length(delta);
    float falloff = exp(-d * d * 2.2) * u_mouseActive;
    p += normalize(delta + vec2(1e-5)) * falloff * 0.22 * u_mouseMode;
  }

  // Smooth animated contour field
  float t = u_time;
  float n1 = fbm(p * 1.1 + vec2(t * 0.14, -t * 0.09));
  float n2 = fbm(p * 1.35 + vec2(-t * 0.10, t * 0.13) + n1 * 0.65);
  float field = n2 * u_bandDensity;

  // Sharp anti-aliased contour lines
  float fw = max(fwidth(field), 0.02);
  float wave = abs(fract(field - 0.5) - 0.5) / fw;
  float line = 1.0 - smoothstep(0.0, max(0.65, u_lineWidth * 1.25), wave);

  // Soft bloom around contour bands
  float softGlow = exp(-wave * 0.28) * u_glow;

  // Sweeping scanner beam
  float sweepPos = fract(u_sweep) * 1.6 - 0.3;
  float diag = (uv.x * 0.72 + (1.0 - uv.y) * 0.28);
  float sweepBand = exp(-pow((diag - sweepPos) * 5.2, 2.0));

  // Intro reveal wave (runs once on initial load)
  float introMask = smoothstep(-0.15, 0.35, u_intro - length(uv - 0.5) * 0.9);

  // Click ping ring
  float pingRing = 0.0;
  if (u_pingActive > 0.01) {
    vec2 pm = (u_pingPos - 0.5) * vec2(aspect, 1.0);
    vec2 pp = (uv - 0.5) * vec2(aspect, 1.0);
    float pd = length(pp - pm);
    float radius = u_pingTime * 1.25;
    float fade = exp(-u_pingTime * 2.2) * u_pingActive;
    pingRing = exp(-pow((pd - radius) * 28.0, 2.0)) * fade;
  }

  // Blend palette colors across field height
  float mixFactor = clamp(n2 * 1.25, 0.0, 1.0);
  vec3 baseGrad = mix(u_c1, u_c2, mixFactor);
  vec3 lineCol = mix(baseGrad, u_c3, clamp(sweepBand * 0.55 + pingRing * 0.85, 0.0, 1.0));

  vec3 col = baseGrad * softGlow * 0.32;
  col += lineCol * line * (0.42 + sweepBand * 0.65 + pingRing * 0.75);
  col += mix(u_c1, u_c2, uv.x) * sweepBand * 0.08;
  col += u_c3 * pingRing * 0.28;

  // Subtle ambient wash so deep dark background has depth
  float ambient = smoothstep(1.3, 0.0, length((uv - 0.5) * vec2(aspect * 0.75, 1.0)));
  col += mix(u_c1, u_c2, n1) * ambient * 0.08;

  if (u_scanline > 0.5) {
    float sl = 0.94 + 0.06 * sin(uv.y * u_res.y * 1.25);
    col *= sl;
  }

  if (u_grain > 0.5) {
    col += (hash(uv * u_res + fract(u_time)) - 0.5) * 0.03;
  }

  float vig = 1.0 - smoothstep(0.45, 1.38, length((uv - 0.5) * vec2(1.15, 1.1)));
  col *= mix(1.0, vig, u_vignette);

  col *= introMask;

  float alpha = clamp(length(col) * 1.35 * u_opacity, 0.0, u_opacity);
  fragColor = vec4(col * u_opacity, alpha);
}
`;

function hexToRgb(hex) {
  const clean = String(hex || '#000000').replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  return [((num >> 16) & 255) / 255, ((num >> 8) & 255) / 255, (num & 255) / 255];
}

function compileShader(gl, type, src) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, src);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

export default function Scanner({
  color1 = '#5227FF',
  color2 = '#FF9FFC',
  color3 = '#FFFFFF',
  speed = 0.5,
  sweepSpeed = 0.25,
  scale = 1.5,
  bandDensity = 11,
  lineWidth = 1.2,
  glow = 0.6,
  vignette = 0.35,
  scanline = false,
  grain = false,
  opacity = 0.75,
  mouseInteraction = true,
  mouseMode = 'repel',
  clickEffect = 'ping',
  intro = true,
  className = '',
  style,
}) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const [fallback, setFallback] = useState(false);

  const propsRef = useRef({
    color1,
    color2,
    color3,
    speed,
    sweepSpeed,
    scale,
    bandDensity,
    lineWidth,
    glow,
    vignette,
    scanline,
    grain,
    opacity,
    mouseInteraction,
    mouseMode,
    clickEffect,
    intro,
  });

  useEffect(() => {
    propsRef.current = {
      color1,
      color2,
      color3,
      speed,
      sweepSpeed,
      scale,
      bandDensity,
      lineWidth,
      glow,
      vignette,
      scanline,
      grain,
      opacity,
      mouseInteraction,
      mouseMode,
      clickEffect,
      intro,
    };
  }, [
    color1,
    color2,
    color3,
    speed,
    sweepSpeed,
    scale,
    bandDensity,
    lineWidth,
    glow,
    vignette,
    scanline,
    grain,
    opacity,
    mouseInteraction,
    mouseMode,
    clickEffect,
    intro,
  ]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container || typeof window === 'undefined') return undefined;

    const gl = canvas.getContext('webgl2', {
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
      premultipliedAlpha: true,
    });

    if (!gl) {
      setFallback(true);
      return undefined;
    }

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) {
      if (vs) gl.deleteShader(vs);
      if (fs) gl.deleteShader(fs);
      setFallback(true);
      return undefined;
    }

    const program = gl.createProgram();
    if (!program) {
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      setFallback(true);
      return undefined;
    }
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      setFallback(true);
      return undefined;
    }

    gl.useProgram(program);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const posLoc = gl.getAttribLocation(program, 'a_pos');
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    const uniforms = {
      res: gl.getUniformLocation(program, 'u_res'),
      time: gl.getUniformLocation(program, 'u_time'),
      sweep: gl.getUniformLocation(program, 'u_sweep'),
      intro: gl.getUniformLocation(program, 'u_intro'),
      c1: gl.getUniformLocation(program, 'u_c1'),
      c2: gl.getUniformLocation(program, 'u_c2'),
      c3: gl.getUniformLocation(program, 'u_c3'),
      scale: gl.getUniformLocation(program, 'u_scale'),
      bandDensity: gl.getUniformLocation(program, 'u_bandDensity'),
      lineWidth: gl.getUniformLocation(program, 'u_lineWidth'),
      glow: gl.getUniformLocation(program, 'u_glow'),
      vignette: gl.getUniformLocation(program, 'u_vignette'),
      scanline: gl.getUniformLocation(program, 'u_scanline'),
      grain: gl.getUniformLocation(program, 'u_grain'),
      opacity: gl.getUniformLocation(program, 'u_opacity'),
      mouse: gl.getUniformLocation(program, 'u_mouse'),
      mouseActive: gl.getUniformLocation(program, 'u_mouseActive'),
      mouseMode: gl.getUniformLocation(program, 'u_mouseMode'),
      pingPos: gl.getUniformLocation(program, 'u_pingPos'),
      pingTime: gl.getUniformLocation(program, 'u_pingTime'),
      pingActive: gl.getUniformLocation(program, 'u_pingActive'),
    };

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    const isMobile =
      window.matchMedia?.('(max-width: 768px), (pointer: coarse)')?.matches ?? false;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const scale = isMobile ? 0.5 : 0.7;
      const w = Math.max(1, Math.min(1280, Math.round(rect.width * scale)));
      const h = Math.max(1, Math.min(720, Math.round(rect.height * scale)));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, w, h);
    };

    resize();

    const mouseTarget = { x: 0.5, y: 0.5, active: 0 };
    const mouseCur = { x: 0.5, y: 0.5, active: 0 };
    const ping = { x: 0.5, y: 0.5, start: -10, active: 0 };

    const onPointerMove = (e) => {
      if (!propsRef.current.mouseInteraction) {
        mouseTarget.active = 0;
        return;
      }
      mouseTarget.x = e.clientX / Math.max(1, window.innerWidth);
      mouseTarget.y = 1 - e.clientY / Math.max(1, window.innerHeight);
      mouseTarget.active = 1;
    };

    const onPointerLeave = () => {
      mouseTarget.active = 0;
    };

    const onClick = (e) => {
      if (propsRef.current.clickEffect !== 'ping' || reducedMotion) return;
      ping.x = e.clientX / Math.max(1, window.innerWidth);
      ping.y = 1 - e.clientY / Math.max(1, window.innerHeight);
      ping.start = elapsed;
      ping.active = 1;
    };

    const onContextLost = (e) => {
      e.preventDefault();
      setFallback(true);
    };

    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('mouseleave', onPointerLeave);
    window.addEventListener('click', onClick, { passive: true });
    canvas.addEventListener('webglcontextlost', onContextLost);

    let rafId = 0;
    let lastTs = performance.now();
    let elapsed = 0;
    let introProgress = propsRef.current.intro && !reducedMotion ? 0 : 2;
    let disposed = false;

    const renderFrame = (dt) => {
      const p = propsRef.current;
      elapsed += dt;
      if (introProgress < 2) {
        introProgress = Math.min(2, introProgress + dt * 1.15);
      }

      const wantMouse = p.mouseInteraction && mouseTarget.active > 0.5 ? 1 : 0;
      const damp = 1 - Math.exp(-dt * 8);
      mouseCur.x += (mouseTarget.x - mouseCur.x) * damp;
      mouseCur.y += (mouseTarget.y - mouseCur.y) * damp;
      mouseCur.active += (wantMouse - mouseCur.active) * damp;

      const pingAge = elapsed - ping.start;
      const pingActive = p.clickEffect === 'ping' && ping.active && pingAge < 2.2 ? 1 : 0;

      const [r1, g1, b1] = hexToRgb(p.color1);
      const [r2, g2, b2] = hexToRgb(p.color2);
      const [r3, g3, b3] = hexToRgb(p.color3);

      gl.useProgram(program);
      gl.uniform2f(uniforms.res, canvas.width, canvas.height);
      gl.uniform1f(uniforms.time, elapsed * p.speed);
      gl.uniform1f(uniforms.sweep, elapsed * p.sweepSpeed);
      gl.uniform1f(uniforms.intro, introProgress);
      gl.uniform3f(uniforms.c1, r1, g1, b1);
      gl.uniform3f(uniforms.c2, r2, g2, b2);
      gl.uniform3f(uniforms.c3, r3, g3, b3);
      gl.uniform1f(uniforms.scale, p.scale);
      gl.uniform1f(uniforms.bandDensity, p.bandDensity);
      gl.uniform1f(uniforms.lineWidth, p.lineWidth);
      gl.uniform1f(uniforms.glow, p.glow);
      gl.uniform1f(uniforms.vignette, p.vignette);
      gl.uniform1f(uniforms.scanline, p.scanline ? 1 : 0);
      gl.uniform1f(uniforms.grain, p.grain ? 1 : 0);
      gl.uniform1f(uniforms.opacity, p.opacity);
      gl.uniform2f(uniforms.mouse, mouseCur.x, mouseCur.y);
      gl.uniform1f(uniforms.mouseActive, mouseCur.active);
      gl.uniform1f(uniforms.mouseMode, p.mouseMode === 'attract' ? -1 : 1);
      gl.uniform2f(uniforms.pingPos, ping.x, ping.y);
      gl.uniform1f(uniforms.pingTime, Math.max(0, pingAge));
      gl.uniform1f(uniforms.pingActive, pingActive);

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    };

    let isHidden = typeof document !== 'undefined' ? document.hidden : false;

    const onVisibilityChange = () => {
      isHidden = document.hidden;
      if (!isHidden && !reducedMotion && !disposed) {
        lastTs = performance.now();
        if (!rafId) rafId = requestAnimationFrame(tick);
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);

    function tick(now) {
      rafId = 0;
      if (disposed || isHidden) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      renderFrame(dt);
      rafId = requestAnimationFrame(tick);
    }

    if (reducedMotion) {
      introProgress = 2;
      renderFrame(0.016);
    } else if (!isHidden) {
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('mouseleave', onPointerLeave);
      window.removeEventListener('click', onClick);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      gl.deleteBuffer(buf);
      gl.deleteProgram(program);
    };
  }, []);

  if (fallback) {
    return (
      <div
        className={`scanner-container ${className}`.trim()}
        aria-hidden="true"
        style={{
          opacity,
          background:
            `radial-gradient(ellipse 65% 55% at 18% 22%, ${color1}44 0%, transparent 65%), ` +
            `radial-gradient(ellipse 55% 50% at 84% 78%, ${color2}33 0%, transparent 65%), ` +
            '#0a0a0f',
          ...style,
        }}
      />
    );
  }

  return (
    <div
      ref={containerRef}
      className={`scanner-container ${className}`.trim()}
      aria-hidden="true"
      style={style}
    >
      <canvas ref={canvasRef} className="scanner-canvas" />
    </div>
  );
}
