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

// Build smooth curved 3D network arcs between major hubs & tour coordinates
function buildNetworkArcVertices(tourCoords: Array<[number, number]>): Float32Array {
  const hubs: Array<[number, number]> = [
    [-6.2, 106.8],  // Jakarta
    [-8.4, 115.19], // Bali
    [21.03, 105.85], // Hanoi / Ha Long
    [13.76, 100.5], // Bangkok
    [1.35, 103.82], // Singapore
    [35.68, 139.69], // Tokyo
    [48.86, 2.35],  // Paris
    [40.71, -74.01], // New York
    ...tourCoords.slice(0, 8),
  ];

  const verts: number[] = [];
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
        if (prev) {
          verts.push(prev[0], prev[1], prev[2], cur[0], cur[1], cur[2]);
        }
        prev = cur;
      }
    }
  }

  return new Float32Array(verts);
}

export default function LiveTourGlobe() {
  const sectionRef = useRef<HTMLElement | null>(null);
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

    // 1) Program for Light-Theme Blue Continent Dots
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
        gl_Position = vec4(x1 * 0.86, y2 * 0.86, z2 * 0.5, 1.0);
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

    // 2) Program for Glowing Sky-Blue Network Arcs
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
        gl_Position = vec4(x1 * 0.86, y2 * 0.86, z2 * 0.5, 1.0);
      }
    `;

    const fsLines = `
      precision mediump float;
      varying float vDepth;
      void main() {
        if (vDepth < 0.0) discard;
        float alpha = smoothstep(0.0, 0.45, vDepth) * 0.48;
        gl_FragColor = vec4(0.06, 0.55, 0.96, alpha);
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

    const arcData = buildNetworkArcVertices(
      toursRef.current.map((t) => [t.lat, t.lng])
    );
    const bufLines = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, bufLines);
    gl.bufferData(gl.ARRAY_BUFFER, arcData, gl.STATIC_DRAW);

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
        if (!dragRef.current.active && now > dragRef.current.pausedUntil) {
          rotRef.current.y += 0.0018;
        }

        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);

        // Draw blue continent dots
        gl.useProgram(progPoints);
        gl.bindBuffer(gl.ARRAY_BUFFER, bufPoints);
        const aPosP = gl.getAttribLocation(progPoints, "aPos");
        gl.enableVertexAttribArray(aPosP);
        gl.vertexAttribPointer(aPosP, 3, gl.FLOAT, false, 0, 0);
        gl.uniform1f(gl.getUniformLocation(progPoints, "uRotY"), rotRef.current.y);
        gl.uniform1f(gl.getUniformLocation(progPoints, "uRotX"), rotRef.current.x);
        gl.uniform1f(gl.getUniformLocation(progPoints, "uPointSize"), 4.2 * dpr);
        gl.drawArrays(gl.POINTS, 0, pts.length / 3);

        // Draw blue network arcs
        gl.useProgram(progLines);
        gl.bindBuffer(gl.ARRAY_BUFFER, bufLines);
        const aPosL = gl.getAttribLocation(progLines, "aPos");
        gl.enableVertexAttribArray(aPosL);
        gl.vertexAttribPointer(aPosL, 3, gl.FLOAT, false, 0, 0);
        gl.uniform1f(gl.getUniformLocation(progLines, "uRotY"), rotRef.current.y);
        gl.uniform1f(gl.getUniformLocation(progLines, "uRotX"), rotRef.current.x);
        gl.drawArrays(gl.LINES, 0, arcData.length / 3);

        frameCount++;
        if (frameCount % 2 === 0 && toursRef.current.length > 0) {
          const r = size * 0.43;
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
      gl.deleteProgram(progPoints);
      gl.deleteProgram(progLines);
    };
  }, [isDesktop, tours.length]);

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
      {/* Left: Huge Light-Theme Blue Network WebGL Globe pinned to the left edge */}
      <div
        className="absolute -left-[250px] xl:-left-[190px] top-1/2 -translate-y-1/2 w-[820px] h-[820px] select-none cursor-grab active:cursor-grabbing z-10"
        onMouseDown={(e) => {
          dragRef.current.active = true;
          dragRef.current.lastX = e.clientX;
          dragRef.current.lastY = e.clientY;
        }}
        onMouseMove={(e) => {
          if (!dragRef.current.active) return;
          const dx = e.clientX - dragRef.current.lastX;
          const dy = e.clientY - dragRef.current.lastY;
          dragRef.current.lastX = e.clientX;
          dragRef.current.lastY = e.clientY;
          rotRef.current.y += dx * 0.005;
          rotRef.current.x = Math.max(-0.75, Math.min(0.75, rotRef.current.x + dy * 0.005));
        }}
        onMouseUp={() => {
          dragRef.current.active = false;
          dragRef.current.pausedUntil = performance.now() + 2500;
        }}
        onMouseLeave={() => {
          dragRef.current.active = false;
        }}
      >
        {/* Bright Ice-Blue Sphere + Glowing Blue Atmospheric Rim */}
        <div
          aria-hidden="true"
          className="absolute inset-[57px] rounded-full bg-[radial-gradient(circle_at_38%_30%,#ffffff_0%,#f0f9ff_52%,#dbeafe_100%)] border-2 border-sky-400/70 shadow-[0_0_65px_rgba(59,130,246,0.28),inset_0_0_45px_rgba(56,189,248,0.24)]"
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

      {/* Right: Explore Cards (with Boosted / Featured effect automatically applied via GigCard) */}
      {exploreCards.length > 0 && (
        <div className="relative z-20 max-w-7xl mx-auto px-6 lg:px-8 flex justify-end">
          <div className="w-[54%] xl:w-[52%] space-y-5">
            <div className="flex items-end justify-between gap-4">
              <div>
                <h2 className="text-2xl xl:text-3xl font-black text-dark-900 font-display tracking-tight">
                  Live Tours on the Network
                </h2>
                <p className="text-sm text-dark-500 mt-1">
                  Explore local guides around the world — boosted tours appear first.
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
