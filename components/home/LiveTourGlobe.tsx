"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { MapPin, ArrowRight } from "lucide-react";
import GigCard from "@/components/gigs/GigCard";

interface GlobeTour {
  id: string;
  title: string;
  location: string;
  country: string;
  priceUSD: number;
  category: string;
  durationHours: number;
  maxGroupSize: number;
  featured_until?: string | Date | null;
  images: string[];
  image: string;
  guide: { name: string; avatar: string | null; country: string | null };
  avgRating?: number;
  reviewCount?: number;
  lat: number;
  lng: number;
}

// Compact 72x36 world landmask (5 deg/cell, lon -180..175, lat 90..-85)
const LAND_MASK: string[] = [
  "........................................................................",
  ".............######.........####........................................",
  "..........###########.....########......#############...................",
  "........###############..#########..###########################.........",
  ".......################...########################################......",
  "......#################....##########################################...",
  "......################....############################################..",
  ".......##############.....###########################################...",
  "........############......#########################################.....",
  ".........##########.......#######################################.......",
  "..........########........#####################################.........",
  "...........######..........#########..########################..........",
  "............####............#######....######################...........",
  ".............###.............#####......####################............",
  "..............###...........########.....###################............",
  "...............##..........##########.....#######..########.............",
  "................##........############.....#####....######..............",
  ".................#........############......###......####...............",
  ".................###.......##########.................###...............",
  "................######......########..................##................",
  "...............########......######....................##...............",
  "...............#########......#####.....................###.............",
  "...............########.......####......................#####...........",
  "................#######........###.......................######.........",
  "................######.........###........................#####.........",
  ".................####..........##..........................###..........",
  ".................###....................................................",
  "..................##....................................................",
  "..................#.....................................................",
  "........................................................................",
  "........................................................................",
  "........................................................................",
  "........................................................................",
  "........................................................................",
  "........................................................................",
  "........................................................................",
];

function isLand(latDeg: number, lonDeg: number): boolean {
  const row = Math.min(35, Math.max(0, Math.floor(((90 - latDeg) / 180) * 36)));
  const col = Math.min(71, Math.max(0, Math.floor(((lonDeg + 180) / 360) * 72)));
  return LAND_MASK[row]?.[col] === "#";
}

function latLngToVec3(latDeg: number, lonDeg: number): [number, number, number] {
  const phi = (90 - latDeg) * (Math.PI / 180);
  const theta = (lonDeg + 180) * (Math.PI / 180);
  const x = -Math.sin(phi) * Math.cos(theta);
  const y = Math.cos(phi);
  const z = Math.sin(phi) * Math.sin(theta);
  return [x, y, z];
}

function rotatePoint(
  p: [number, number, number],
  rotY: number,
  rotX: number
): [number, number, number] {
  const cosY = Math.cos(rotY);
  const sinY = Math.sin(rotY);
  const x1 = p[0] * cosY + p[2] * sinY;
  const z1 = -p[0] * sinY + p[2] * cosY;
  const y1 = p[1];

  const cosX = Math.cos(rotX);
  const sinX = Math.sin(rotX);
  const y2 = y1 * cosX - z1 * sinX;
  const z2 = y1 * sinX + z1 * cosX;
  return [x1, y2, z2];
}

interface OrbitDef {
  radius: number;
  tiltX: number;
  tiltZ: number;
  speed: number;
  phase: number;
}

const SATELLITE_ORBITS: OrbitDef[] = [
  { radius: 1.07, tiltX: 0.48, tiltZ: 0.32, speed: 0.55, phase: 0.0 },
  { radius: 1.11, tiltX: -0.58, tiltZ: -0.25, speed: -0.42, phase: 2.1 },
  { radius: 1.05, tiltX: 0.18, tiltZ: -0.68, speed: 0.68, phase: 4.2 },
];

function orbitPoint(orbit: OrbitDef, angle: number): [number, number, number] {
  const x0 = Math.cos(angle) * orbit.radius;
  const z0 = Math.sin(angle) * orbit.radius;
  const y0 = 0;

  // Tilt around X
  const cx = Math.cos(orbit.tiltX);
  const sx = Math.sin(orbit.tiltX);
  const y1 = y0 * cx - z0 * sx;
  const z1 = y0 * sx + z0 * cx;

  // Tilt around Z
  const cz = Math.cos(orbit.tiltZ);
  const sz = Math.sin(orbit.tiltZ);
  const x2 = x0 * cz - y1 * sz;
  const y2 = x0 * sz + y1 * cz;

  return [x2, y2, z1];
}

function buildOrbitRingVertices(): Float32Array {
  const verts: number[] = [];
  const segs = 96;
  for (const orbit of SATELLITE_ORBITS) {
    for (let i = 0; i < segs; i++) {
      const a1 = (i / segs) * Math.PI * 2;
      const a2 = ((i + 1) / segs) * Math.PI * 2;
      const p1 = orbitPoint(orbit, a1);
      const p2 = orbitPoint(orbit, a2);
      verts.push(p1[0], p1[1], p1[2], p2[0], p2[1], p2[2]);
    }
  }
  return new Float32Array(verts);
}

// Build smooth curved 3D network arcs between major hubs & tour coordinates
function buildNetworkArcs(tourCoords: Array<[number, number]>) {
  const hubs: Array<[number, number]> = [
    [-6.2, 106.8],
    [-8.4, 115.19],
    [21.03, 105.85],
    [13.76, 100.5],
    [1.35, 103.82],
    [35.68, 139.69],
    [48.86, 2.35],
    [40.71, -74.01],
    ...tourCoords.slice(0, 8),
  ];

  const verts: number[] = [];
  const arcCurves: Array<Array<[number, number, number]>> = [];
  const segments = 28;

  for (let i = 0; i < hubs.length; i++) {
    const [latA, lngA] = hubs[i];
    const [latB, lngB] = hubs[(i + 1) % hubs.length];
    const [latC, lngC] = hubs[(i + 3) % hubs.length];

    const pairs: Array<[[number, number], [number, number]]> = [
      [[latA, lngA], [latB, lngB]],
      [[latA, lngA], [latC, lngC]],
    ];

    for (const [start, end] of pairs) {
      const p1 = latLngToVec3(start[0], start[1]);
      const p2 = latLngToVec3(end[0], end[1]);
      const dist = Math.hypot(p1[0] - p2[0], p1[1] - p2[1], p1[2] - p2[2]);
      const arcHeight = 1 + Math.min(0.22, dist * 0.12);
      const curvePts: Array<[number, number, number]> = [];

      let prev: [number, number, number] | null = null;
      for (let s = 0; s <= segments; s++) {
        const t = s / segments;
        const bx = p1[0] * (1 - t) + p2[0] * t;
        const by = p1[1] * (1 - t) + p2[1] * t;
        const bz = p1[2] * (1 - t) + p2[2] * t;
        const len = Math.hypot(bx, by, bz) || 1;
        const elev = 1 + Math.sin(Math.PI * t) * (arcHeight - 1);
        const cur: [number, number, number] = [
          (bx / len) * elev,
          (by / len) * elev,
          (bz / len) * elev,
        ];
        curvePts.push(cur);
        if (prev) {
          verts.push(prev[0], prev[1], prev[2], cur[0], cur[1], cur[2]);
        }
        prev = cur;
      }
      arcCurves.push(curvePts);
    }
  }

  return { vertices: new Float32Array(verts), arcCurves };
}

export default function LiveTourGlobe() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const globeParallaxRef = useRef<HTMLDivElement | null>(null);
  const introRef = useRef<HTMLDivElement | null>(null);
  const cardsRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDesktop, setIsDesktop] = useState(false);
  const [tours, setTours] = useState<GlobeTour[]>([]);
  const [projectedPins, setProjectedPins] = useState<
    Array<{ id: string; x: number; y: number; z: number; visible: boolean }>
  >([]);

  const rotRef = useRef({ y: -1.95, x: 0.22 });
  const dragRef = useRef({ active: false, lastX: 0, lastY: 0, pausedUntil: 0 });
  const toursRef = useRef<GlobeTour[]>([]);

  useEffect(() => {
    toursRef.current = tours;
  }, [tours]);

  // PC-only gate: zero WebGL or fetch on mobile/tablet
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const sync = () => setIsDesktop(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (!isDesktop) return;
    fetch("/api/globe")
      .then((res) => (res.ok ? res.json() : { tours: [] }))
      .then((data) => {
        if (Array.isArray(data.tours)) {
          setTours(data.tours);
        }
      })
      .catch(() => {});
  }, [isDesktop]);

  useEffect(() => {
    if (!isDesktop) return;
    const canvas = canvasRef.current;
    const section = sectionRef.current;
    if (!canvas || !section) return;

    const gl = canvas.getContext("webgl", {
      alpha: true,
      antialias: true,
      powerPreference: "low-power",
    });
    if (!gl) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const size = 820;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    gl.viewport(0, 0, canvas.width, canvas.height);

    // 1) Program for Blue Continent Dots
    const vsPoints = `
      attribute vec3 aPos;
      uniform float uRotY;
      uniform float uRotX;
      uniform float uPointSize;
      varying float vDepth;
      void main() {
        float cy = cos(uRotY);
        float sy = sin(uRotY);
        float x1 = aPos.x * cy + aPos.z * sy;
        float z1 = -aPos.x * sy + aPos.z * cy;
        float cx = cos(uRotX);
        float sx = sin(uRotX);
        float y2 = aPos.y * cx - z1 * sx;
        float z2 = aPos.y * sx + z1 * cx;
        vDepth = z2;
        gl_Position = vec4(x1 * 0.80, y2 * 0.80, z2 * 0.5, 1.0);
        gl_PointSize = uPointSize * (0.75 + 0.35 * max(z2, 0.0));
      }
    `;

    const fsPoints = `
      precision mediump float;
      varying float vDepth;
      void main() {
        if (vDepth < -0.05) discard;
        vec2 cxy = 2.0 * gl_PointCoord - 1.0;
        float r = dot(cxy, cxy);
        if (r > 1.0) discard;
        float alpha = smoothstep(1.0, 0.25, r) * smoothstep(-0.05, 0.35, vDepth) * 0.85;
        gl_FragColor = vec4(0.11, 0.39, 0.88, alpha);
      }
    `;

    // 2) Program for Glowing Sky-Blue Network Arcs & Satellite Orbit Rings
    const vsLines = `
      attribute vec3 aPos;
      uniform float uRotY;
      uniform float uRotX;
      varying float vDepth;
      void main() {
        float cy = cos(uRotY);
        float sy = sin(uRotY);
        float x1 = aPos.x * cy + aPos.z * sy;
        float z1 = -aPos.x * sy + aPos.z * cy;
        float cx = cos(uRotX);
        float sx = sin(uRotX);
        float y2 = aPos.y * cx - z1 * sx;
        float z2 = aPos.y * sx + z1 * cos(uRotX);
        vDepth = z2;
        gl_Position = vec4(x1 * 0.80, y2 * 0.80, z2 * 0.5, 1.0);
      }
    `;

    const fsLines = `
      precision mediump float;
      varying float vDepth;
      uniform float uOpacity;
      void main() {
        if (vDepth < -0.1) discard;
        float alpha = smoothstep(-0.1, 0.45, vDepth) * uOpacity;
        gl_FragColor = vec4(0.06, 0.55, 0.96, alpha);
      }
    `;

    // 3) Program for Glowing Satellites & Signal Pulses
    const fsSatellites = `
      precision mediump float;
      varying float vDepth;
      void main() {
        if (vDepth < -0.15) discard;
        vec2 cxy = 2.0 * gl_PointCoord - 1.0;
        float r = dot(cxy, cxy);
        if (r > 1.0) discard;
        float core = smoothstep(0.35, 0.0, r);
        float halo = smoothstep(1.0, 0.15, r) * 0.75;
        vec3 col = mix(vec3(0.05, 0.65, 0.98), vec3(1.0, 1.0, 1.0), core);
        float alpha = (core + halo) * smoothstep(-0.15, 0.25, vDepth);
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
      }
    `;

    const compile = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };

    const progPoints = gl.createProgram()!;
    gl.attachShader(progPoints, compile(gl.VERTEX_SHADER, vsPoints));
    gl.attachShader(progPoints, compile(gl.FRAGMENT_SHADER, fsPoints));
    gl.linkProgram(progPoints);

    const progLines = gl.createProgram()!;
    gl.attachShader(progLines, compile(gl.VERTEX_SHADER, vsLines));
    gl.attachShader(progLines, compile(gl.FRAGMENT_SHADER, fsLines));
    gl.linkProgram(progLines);

    const progSatellites = gl.createProgram()!;
    gl.attachShader(progSatellites, compile(gl.VERTEX_SHADER, vsPoints));
    gl.attachShader(progSatellites, compile(gl.FRAGMENT_SHADER, fsSatellites));
    gl.linkProgram(progSatellites);

    // Land dots buffer
    const pts: number[] = [];
    const N = 5000;
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < N; i++) {
      const y = 1 - (i / (N - 1)) * 2;
      const radiusAtY = Math.sqrt(1 - y * y);
      const theta = goldenAngle * i;
      const x = Math.cos(theta) * radiusAtY;
      const z = Math.sin(theta) * radiusAtY;
      const lat = Math.asin(y) * (180 / Math.PI);
      const lon = Math.atan2(z, -x) * (180 / Math.PI) - 180;
      const normLon = ((lon + 540) % 360) - 180;
      if (isLand(lat, normLon)) {
        pts.push(x, y, z);
      }
    }

    const bufPoints = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, bufPoints);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pts), gl.STATIC_DRAW);

    const { vertices: arcData, arcCurves } = buildNetworkArcs(
      toursRef.current.map((t) => [t.lat, t.lng])
    );
    const bufLines = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, bufLines);
    gl.bufferData(gl.ARRAY_BUFFER, arcData, gl.STATIC_DRAW);

    const orbitRingData = buildOrbitRingVertices();
    const bufOrbitRings = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, bufOrbitRings);
    gl.bufferData(gl.ARRAY_BUFFER, orbitRingData, gl.STATIC_DRAW);

    const bufSatellites = gl.createBuffer();
    const satCount = SATELLITE_ORBITS.length * 2 + Math.min(arcCurves.length, 10);
    const satArray = new Float32Array(satCount * 3);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    let rafId = 0;
    let isVisible = true;
    let frameCount = 0;

    const observer = new IntersectionObserver(
      ([entry]) => {
        isVisible = entry.isIntersecting;
      },
      { threshold: 0.05 }
    );
    observer.observe(section);

    const render = () => {
      if (isVisible) {
        const now = performance.now();
        const tSec = now * 0.001;
        if (!dragRef.current.active && now > dragRef.current.pausedUntil) {
          rotRef.current.y += 0.0018;
        }

        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);

        // 1. Draw blue continent dots
        gl.useProgram(progPoints);
        gl.bindBuffer(gl.ARRAY_BUFFER, bufPoints);
        const aPosP = gl.getAttribLocation(progPoints, "aPos");
        gl.enableVertexAttribArray(aPosP);
        gl.vertexAttribPointer(aPosP, 3, gl.FLOAT, false, 0, 0);
        gl.uniform1f(gl.getUniformLocation(progPoints, "uRotY"), rotRef.current.y);
        gl.uniform1f(gl.getUniformLocation(progPoints, "uRotX"), rotRef.current.x);
        gl.uniform1f(gl.getUniformLocation(progPoints, "uPointSize"), 4.0 * dpr);
        gl.drawArrays(gl.POINTS, 0, pts.length / 3);

        // 2. Draw blue network arcs
        gl.useProgram(progLines);
        gl.bindBuffer(gl.ARRAY_BUFFER, bufLines);
        const aPosL = gl.getAttribLocation(progLines, "aPos");
        gl.enableVertexAttribArray(aPosL);
        gl.vertexAttribPointer(aPosL, 3, gl.FLOAT, false, 0, 0);
        gl.uniform1f(gl.getUniformLocation(progLines, "uRotY"), rotRef.current.y);
        gl.uniform1f(gl.getUniformLocation(progLines, "uRotX"), rotRef.current.x);
        gl.uniform1f(gl.getUniformLocation(progLines, "uOpacity"), 0.45);
        gl.drawArrays(gl.LINES, 0, arcData.length / 3);

        // 3. Draw tilted satellite orbit rings
        gl.bindBuffer(gl.ARRAY_BUFFER, bufOrbitRings);
        gl.vertexAttribPointer(aPosL, 3, gl.FLOAT, false, 0, 0);
        gl.uniform1f(gl.getUniformLocation(progLines, "uOpacity"), 0.24);
        gl.drawArrays(gl.LINES, 0, orbitRingData.length / 3);

        // 4. Update & draw orbiting satellites + network signal pulses
        let idx = 0;
        for (const orbit of SATELLITE_ORBITS) {
          const a1 = tSec * orbit.speed + orbit.phase;
          const p1 = orbitPoint(orbit, a1);
          satArray[idx++] = p1[0];
          satArray[idx++] = p1[1];
          satArray[idx++] = p1[2];

          const p2 = orbitPoint(orbit, a1 + Math.PI);
          satArray[idx++] = p2[0];
          satArray[idx++] = p2[1];
          satArray[idx++] = p2[2];
        }
        const activeArcCount = Math.min(arcCurves.length, 10);
        for (let a = 0; a < activeArcCount; a++) {
          const curve = arcCurves[a];
          const progress = (tSec * 0.35 + a * 0.19) % 1;
          const ptIndex = Math.min(
            curve.length - 1,
            Math.floor(progress * (curve.length - 1))
          );
          const p = curve[ptIndex];
          satArray[idx++] = p[0];
          satArray[idx++] = p[1];
          satArray[idx++] = p[2];
        }

        gl.useProgram(progSatellites);
        gl.bindBuffer(gl.ARRAY_BUFFER, bufSatellites);
        gl.bufferData(gl.ARRAY_BUFFER, satArray, gl.DYNAMIC_DRAW);
        const aPosS = gl.getAttribLocation(progSatellites, "aPos");
        gl.enableVertexAttribArray(aPosS);
        gl.vertexAttribPointer(aPosS, 3, gl.FLOAT, false, 0, 0);
        gl.uniform1f(gl.getUniformLocation(progSatellites, "uRotY"), rotRef.current.y);
        gl.uniform1f(gl.getUniformLocation(progSatellites, "uRotX"), rotRef.current.x);
        gl.uniform1f(gl.getUniformLocation(progSatellites, "uPointSize"), 11.0 * dpr);
        gl.drawArrays(gl.POINTS, 0, satCount);

        frameCount++;
        if (frameCount % 2 === 0 && toursRef.current.length > 0) {
          const r = size * 0.40;
          const cx = size / 2;
          const cy = size / 2;
          const nextPins = toursRef.current.map((t) => {
            const v = latLngToVec3(t.lat, t.lng);
            const [rx, ry, rz] = rotatePoint(v, rotRef.current.y, rotRef.current.x);
            return {
              id: t.id,
              x: cx + rx * r,
              y: cy - ry * r,
              z: rz,
              visible: rz > 0.14,
            };
          });
          setProjectedPins(nextPins);
        }
      }
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
      gl.deleteBuffer(bufPoints);
      gl.deleteBuffer(bufLines);
      gl.deleteBuffer(bufOrbitRings);
      gl.deleteBuffer(bufSatellites);
      gl.deleteProgram(progPoints);
      gl.deleteProgram(progLines);
      gl.deleteProgram(progSatellites);
    };
  }, [isDesktop, tours.length]);

  // Scroll-driven parallax:
  // Start: globe centered horizontally + intro headline visible; cards hidden
  // Scrolled: intro fades out, globe glides to the left, Explore cards reveal on the right
  useEffect(() => {
    if (!isDesktop) return;
    let raf = 0;

    const updateParallax = () => {
      raf = 0;
      const section = sectionRef.current;
      const globeEl = globeParallaxRef.current;
      if (!section || !globeEl) return;

      const rect = section.getBoundingClientRect();
      const vh = window.innerHeight || 900;
      const vw = window.innerWidth || 1280;
      const raw = (vh * 0.78 - rect.top) / (vh * 0.58);
      const p = Math.max(0, Math.min(1, raw));
      const eased = 1 - Math.pow(1 - p, 3);

      const baseLeft = vw >= 1280 ? -190 : -250;
      const startX = Math.round(vw / 2 - (baseLeft + 410));
      const tx = Math.round((1 - eased) * startX);
      const ty = Math.round((1 - eased) * -90);
      const sc = (0.94 + eased * 0.06).toFixed(3);

      globeEl.style.transform = `translate3d(${tx}px, calc(-50% + ${ty}px), 0) scale(${sc})`;

      if (introRef.current) {
        const introOpacity = Math.max(0, 1 - eased * 1.85);
        const introY = Math.round(-eased * 36);
        introRef.current.style.opacity = introOpacity.toFixed(3);
        introRef.current.style.transform = `translate3d(0, ${introY}px, 0)`;
      }

      if (cardsRef.current) {
        const cardProgress = Math.max(0, Math.min(1, (eased - 0.3) / 0.7));
        const cardX = Math.round((1 - cardProgress) * 48);
        cardsRef.current.style.opacity = cardProgress.toFixed(3);
        cardsRef.current.style.transform = `translate3d(${cardX}px, 0, 0)`;
        cardsRef.current.style.pointerEvents = cardProgress > 0.35 ? "auto" : "none";
      }
    };

    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(updateParallax);
    };

    updateParallax();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [isDesktop]);

  if (!isDesktop) {
    return null;
  }

  // Prioritize boosted/featured tours first for the right-hand Explore cards
  const exploreCards = [...tours]
    .sort((a, b) => {
      const aBoost = a.featured_until && new Date(a.featured_until) > new Date() ? 1 : 0;
      const bBoost = b.featured_until && new Date(b.featured_until) > new Date() ? 1 : 0;
      return bBoost - aBoost;
    })
    .slice(0, 4);

  return (
    <section
      ref={sectionRef}
      className="hidden lg:block relative w-full min-h-[700px] overflow-hidden py-12"
      style={{
        WebkitMaskImage:
          "linear-gradient(to bottom, transparent 0%, black 10%, black 90%, transparent 100%)",
        maskImage:
          "linear-gradient(to bottom, transparent 0%, black 10%, black 90%, transparent 100%)",
      }}
    >
      {/* Left: Huge Light-Theme Blue Network WebGL Globe with scroll parallax (top-center -> left) */}
      <div
        ref={globeParallaxRef}
        className="absolute -left-[250px] xl:-left-[190px] top-1/2 w-[820px] h-[820px] select-none cursor-grab active:cursor-grabbing z-20 touch-none will-change-transform"
        style={{ transform: "translate3d(0px, -50%, 0)" }}
        onPointerDown={(e) => {
          // Don't hijack clicks on tour pin links
          if ((e.target as HTMLElement).closest("a")) return;
          dragRef.current.active = true;
          dragRef.current.lastX = e.clientX;
          dragRef.current.lastY = e.clientY;
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!dragRef.current.active) return;
          const dx = e.clientX - dragRef.current.lastX;
          const dy = e.clientY - dragRef.current.lastY;
          dragRef.current.lastX = e.clientX;
          dragRef.current.lastY = e.clientY;
          rotRef.current.y += dx * 0.0055;
          rotRef.current.x = Math.max(-0.75, Math.min(0.75, rotRef.current.x + dy * 0.0055));
        }}
        onPointerUp={(e) => {
          if (!dragRef.current.active) return;
          dragRef.current.active = false;
          dragRef.current.pausedUntil = performance.now() + 2500;
          try {
            e.currentTarget.releasePointerCapture(e.pointerId);
          } catch {}
        }}
        onPointerCancel={() => {
          dragRef.current.active = false;
        }}
      >
        {/* Bright Ice-Blue Sphere + Glowing Blue Atmospheric Rim */}
        <div
          aria-hidden="true"
          className="absolute inset-[82px] rounded-full bg-[radial-gradient(circle_at_38%_30%,#ffffff_0%,#f0f9ff_52%,#dbeafe_100%)] border-2 border-sky-400/70 shadow-[0_0_65px_rgba(59,130,246,0.28),inset_0_0_45px_rgba(56,189,248,0.24)] pointer-events-none"
        />
        <canvas
          ref={canvasRef}
          className="relative z-10 w-[820px] h-[820px] pointer-events-none"
        />

        {/* Floating Tour Pins on Globe (Image + Country + Tour Title) */}
        {projectedPins.map((pin) => {
          if (!pin.visible) return null;
          const tour = tours.find((t) => t.id === pin.id);
          if (!tour) return null;
          return (
            <Link
              key={pin.id}
              href={`/gigs/${tour.id}`}
              style={{
                transform: `translate3d(${pin.x}px, ${pin.y}px, 0) translate(-50%, -100%)`,
                opacity: Math.min(1, (pin.z - 0.14) * 2.4),
              }}
              className="absolute top-0 left-0 z-20 flex flex-col items-center group transition-opacity duration-150 hover:z-30"
            >
              <div className="flex items-center gap-2 bg-white/95 backdrop-blur-md text-dark-900 pl-1.5 pr-2.5 py-1.5 rounded-xl shadow-[0_8px_24px_rgba(37,99,235,0.18)] border border-blue-200/80 group-hover:scale-105 group-hover:border-primary transition-transform duration-200">
                <img
                  src={tour.image}
                  alt={tour.title}
                  loading="lazy"
                  className="w-8 h-8 rounded-lg object-cover flex-shrink-0 border border-blue-100"
                />
                <div className="min-w-0 text-left">
                  <div className="flex items-center gap-1 text-[10px] font-bold text-primary">
                    <MapPin className="w-2.5 h-2.5 flex-shrink-0" />
                    <span className="truncate max-w-[95px]">{tour.country}</span>
                  </div>
                  <p className="text-[11px] font-bold text-dark-900 truncate max-w-[130px]">
                    {tour.title}
                  </p>
                </div>
              </div>
              <span className="mt-1 w-2.5 h-2.5 rounded-full bg-primary border-2 border-white shadow-[0_0_10px_rgba(37,99,235,0.7)]" />
            </Link>
          );
        })}
      </div>

      {/* Centered Intro Copy (visible when globe starts centered, fades out on scroll) */}
      <div
        ref={introRef}
        className="relative z-30 max-w-2xl mx-auto px-6 text-center pointer-events-none mb-8"
      >
        <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white/90 border border-blue-200 text-blue-700 text-xs font-bold uppercase tracking-wider shadow-xs">
          Global Tour Network
        </span>
        <h2 className="mt-3 text-3xl xl:text-4xl font-black text-dark-900 font-display tracking-tight">
          Discover Live Tours Worldwide
        </h2>
        <p className="mt-2 text-sm xl:text-base text-dark-600 max-w-xl mx-auto leading-relaxed">
          Verified local guides and smart-escrow experiences across the globe. Scroll down to explore live listings.
        </p>
      </div>

      {/* Right: Explore Cards (fade/slide in as globe moves left) */}
      {exploreCards.length > 0 && (
        <div className="relative z-30 max-w-7xl mx-auto px-6 lg:px-8 flex justify-end pointer-events-none">
          <div
            ref={cardsRef}
            className="w-[54%] xl:w-[52%] space-y-5 will-change-transform"
            style={{ opacity: 0 }}
          >
            <div className="flex items-end justify-between gap-4">
              <div>
                <h2 className="text-2xl xl:text-3xl font-black text-dark-900 font-display tracking-tight">
                  Live Tours on the Network
                </h2>
                <p className="text-sm text-dark-500 mt-1">
                  Drag the globe to explore · Boosted tours appear first.
                </p>
              </div>
              <Link
                href="/explore"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline whitespace-nowrap shrink-0"
              >
                Explore All <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-2 gap-5">
              {exploreCards.map((tour) => (
                <GigCard key={tour.id} gig={tour} />
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
