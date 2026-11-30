"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { MapPin, Search, Plus, Minus, Navigation, ExternalLink, Loader2, CheckCircle2 } from "lucide-react";
import toast from "react-hot-toast";

interface InteractivePinMapProps {
  lat?: string;
  lng?: string;
  defaultQuery?: string;
  onPinSelect: (lat: string, lng: string, label?: string) => void;
}

const TILE_SIZE = 256;

function latLngToWorld(lat: number, lng: number, zoom: number) {
  const scale = TILE_SIZE * Math.pow(2, zoom);
  const clampedLat = Math.max(-85.0511, Math.min(85.0511, lat));
  const sinLat = Math.sin((clampedLat * Math.PI) / 180);
  const x = ((lng + 180) / 360) * scale;
  const y = (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * scale;
  return { x, y };
}

function worldToLatLng(x: number, y: number, zoom: number) {
  const scale = TILE_SIZE * Math.pow(2, zoom);
  const lng = (x / scale) * 360 - 180;
  const latRad = Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / scale)));
  const lat = (latRad * 180) / Math.PI;
  return { lat, lng };
}

export default function InteractivePinMap({
  lat,
  lng,
  defaultQuery,
  onPinSelect,
}: InteractivePinMapProps) {
  const parsedLat = lat ? parseFloat(lat) : NaN;
  const parsedLng = lng ? parseFloat(lng) : NaN;
  const hasPin = !Number.isNaN(parsedLat) && !Number.isNaN(parsedLng);

  const [center, setCenter] = useState<{ lat: number; lng: number }>(() =>
    hasPin ? { lat: parsedLat, lng: parsedLng } : { lat: -6.2088, lng: 106.8456 }
  );
  const [zoom, setZoom] = useState<number>(hasPin ? 16 : 12);
  const [size, setSize] = useState<{ width: number; height: number }>({ width: 640, height: 320 });

  const [searchQuery, setSearchQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<Array<{ display_name: string; lat: string; lon: string }>>([]);
  const [locating, setLocating] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    startWorldX: number;
    startWorldY: number;
    moved: boolean;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    startWorldX: 0,
    startWorldY: 0,
    moved: false,
  });

  useEffect(() => {
    if (hasPin) {
      setCenter({ lat: parsedLat, lng: parsedLng });
    }
  }, [hasPin, parsedLat, parsedLng]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateSize = () => {
      setSize({ width: el.clientWidth || 640, height: el.clientHeight || 320 });
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const q = searchQuery.trim() || defaultQuery?.trim() || "";
    if (!q) return;

    setSearching(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(q)}&limit=5`,
        { headers: { Accept: "application/json" } }
      );
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        setSearchResults(data);
      } else {
        setSearchResults([]);
        toast.error("Location not found. Try a broader landmark or city name.");
      }
    } catch {
      toast.error("Failed to search location.");
    } finally {
      setSearching(false);
    }
  };

  const selectSearchResult = (item: { display_name: string; lat: string; lon: string }) => {
    const nextLat = parseFloat(item.lat);
    const nextLng = parseFloat(item.lon);
    setCenter({ lat: nextLat, lng: nextLng });
    setZoom(16);
    setSearchResults([]);
    onPinSelect(nextLat.toFixed(6), nextLng.toFixed(6), item.display_name.split(",")[0]);
    toast.success("Meeting point pinned!");
  };

  const handleUseGPS = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      toast.error("GPS is not supported on this browser.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextLat = pos.coords.latitude;
        const nextLng = pos.coords.longitude;
        setCenter({ lat: nextLat, lng: nextLng });
        setZoom(17);
        setLocating(false);
        onPinSelect(nextLat.toFixed(6), nextLng.toFixed(6));
        toast.success("Current GPS location pinned!");
      },
      () => {
        setLocating(false);
        toast.error("Unable to access GPS. Please click directly on the map to drop a pin.");
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const centerWorld = latLngToWorld(center.lat, center.lng, zoom);
  const topLeftWorldX = centerWorld.x - size.width / 2;
  const topLeftWorldY = centerWorld.y - size.height / 2;

  const startTileX = Math.floor(topLeftWorldX / TILE_SIZE);
  const endTileX = Math.floor((topLeftWorldX + size.width) / TILE_SIZE);
  const startTileY = Math.floor(topLeftWorldY / TILE_SIZE);
  const endTileY = Math.floor((topLeftWorldY + size.height) / TILE_SIZE);
  const maxTileIndex = Math.pow(2, zoom);

  const tiles: Array<{ key: string; left: number; top: number; src: string; fallback: string }> = [];
  for (let tx = startTileX; tx <= endTileX; tx++) {
    for (let ty = startTileY; ty <= endTileY; ty++) {
      if (ty < 0 || ty >= maxTileIndex) continue;
      const wrappedX = ((tx % maxTileIndex) + maxTileIndex) % maxTileIndex;
      const sub = Math.abs(tx + ty) % 4;
      tiles.push({
        key: `${zoom}-${tx}-${ty}`,
        left: tx * TILE_SIZE - topLeftWorldX,
        top: ty * TILE_SIZE - topLeftWorldY,
        src: `https://mt${sub}.google.com/vt/lyrs=m&x=${wrappedX}&y=${ty}&z=${zoom}`,
        fallback: `https://tile.openstreetmap.org/${zoom}/${wrappedX}/${ty}.png`,
      });
    }
  }

  const pinScreenPos = hasPin
    ? (() => {
        const w = latLngToWorld(parsedLat, parsedLng, zoom);
        return {
          x: w.x - topLeftWorldX,
          y: w.y - topLeftWorldY,
        };
      })()
    : null;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button, input, a")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const cw = latLngToWorld(center.lat, center.lng, zoom);
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      startWorldX: cw.x,
      startWorldY: cw.y,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      dragRef.current.moved = true;
    }
    const nextLatLng = worldToLatLng(
      dragRef.current.startWorldX - dx,
      dragRef.current.startWorldY - dy,
      zoom
    );
    setCenter({
      lat: Math.max(-85, Math.min(85, nextLatLng.lat)),
      lng: ((nextLatLng.lng + 540) % 360) - 180,
    });
  };

  const handlePointerUp = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!dragRef.current.active) return;
      const wasMoved = dragRef.current.moved;
      dragRef.current.active = false;

      if (!wasMoved && containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        const clickX = e.clientX - rect.left;
        const clickY = e.clientY - rect.top;
        const cw = latLngToWorld(center.lat, center.lng, zoom);
        const worldX = cw.x - size.width / 2 + clickX;
        const worldY = cw.y - size.height / 2 + clickY;
        const clicked = worldToLatLng(worldX, worldY, zoom);
        const nextLat = Math.max(-85, Math.min(85, clicked.lat)).toFixed(6);
        const nextLng = (((clicked.lng + 540) % 360) - 180).toFixed(6);
        onPinSelect(nextLat, nextLng);
        toast.success("Meeting point pinned & saved!");
      }
    },
    [center.lat, center.lng, zoom, size.width, size.height, onPinSelect]
  );

  return (
    <div className="space-y-3">
      {/* Map Search & Quick Actions Bar */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-dark-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleSearch();
              }
            }}
            placeholder="Search landmark or address on map (e.g. Monas Jakarta, Ubud)..."
            className="w-full pl-9 pr-20 py-2.5 bg-white border border-dark-200 rounded-xl text-xs font-medium text-dark-900 focus:border-primary outline-none"
          />
          <button
            type="button"
            onClick={() => handleSearch()}
            disabled={searching}
            className="absolute right-1.5 top-1/2 -translate-y-1/2 px-3 py-1 rounded-lg bg-primary text-white text-[11px] font-bold hover:bg-primary-600 transition-colors cursor-pointer disabled:opacity-60"
          >
            {searching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Search"}
          </button>

          {searchResults.length > 0 && (
            <div className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-dark-200 rounded-xl shadow-xl z-30 max-h-48 overflow-y-auto divide-y divide-dark-100">
              {searchResults.map((item, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => selectSearchResult(item)}
                  className="w-full text-left px-3 py-2 text-xs text-dark-800 hover:bg-primary/5 hover:text-primary transition-colors flex items-start gap-2 cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5 text-primary flex-shrink-0 mt-0.5" />
                  <span className="line-clamp-2">{item.display_name}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            type="button"
            onClick={handleUseGPS}
            disabled={locating}
            className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-primary/10 hover:bg-primary/20 text-xs font-bold text-primary transition-all cursor-pointer disabled:opacity-50"
          >
            {locating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Navigation className="w-3.5 h-3.5" />}
            My GPS
          </button>
          <a
            href={
              hasPin
                ? `https://www.google.com/maps/search/?api=1&query=${parsedLat},${parsedLng}`
                : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(defaultQuery || "Indonesia")}`
            }
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-white border border-dark-200 hover:border-primary/50 text-xs font-bold text-dark-700 hover:text-primary transition-all"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Google Maps
          </a>
        </div>
      </div>

      {/* Interactive Click-to-Pin Map */}
      <div
        ref={containerRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        className="relative w-full h-72 sm:h-80 rounded-2xl overflow-hidden border border-dark-200 bg-slate-200 cursor-crosshair select-none touch-none shadow-inner"
      >
        {tiles.map((t) => (
          <img
            key={t.key}
            src={t.src}
            alt=""
            draggable={false}
            onError={(e) => {
              const img = e.currentTarget;
              if (img.dataset.fallbackApplied !== "1") {
                img.dataset.fallbackApplied = "1";
                img.src = t.fallback;
              }
            }}
            style={{
              position: "absolute",
              left: `${t.left}px`,
              top: `${t.top}px`,
              width: `${TILE_SIZE}px`,
              height: `${TILE_SIZE}px`,
              pointerEvents: "none",
            }}
          />
        ))}

        {/* Dropped Pin Marker */}
        {pinScreenPos && (
          <div
            style={{
              left: `${pinScreenPos.x}px`,
              top: `${pinScreenPos.y}px`,
              transform: "translate(-50%, -100%)",
            }}
            className="absolute z-20 pointer-events-none flex flex-col items-center"
          >
            <div className="px-2 py-0.5 rounded-full bg-dark-900/90 text-white text-[10px] font-bold shadow-md mb-1 whitespace-nowrap">
              Meeting Point
            </div>
            <div className="w-8 h-8 rounded-full bg-red-600 border-2 border-white shadow-lg flex items-center justify-center text-white">
              <MapPin className="w-4 h-4" />
            </div>
          </div>
        )}

        {/* Zoom Controls */}
        <div className="absolute top-3 right-3 z-20 flex flex-col bg-white border border-dark-200 rounded-xl shadow-md overflow-hidden">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(19, z + 1))}
            className="p-2 hover:bg-dark-50 text-dark-700 border-b border-dark-100 cursor-pointer"
            title="Zoom in"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(3, z - 1))}
            className="p-2 hover:bg-dark-50 text-dark-700 cursor-pointer"
            title="Zoom out"
          >
            <Minus className="w-4 h-4" />
          </button>
        </div>

        {/* Bottom Status Badge */}
        <div className="absolute bottom-3 left-3 right-3 z-20 flex items-center justify-between pointer-events-none">
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/95 backdrop-blur-sm border border-dark-200 shadow-md text-[11px] font-bold text-dark-800">
            {hasPin ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
                <span>
                  Pinned & Saved ({parsedLat.toFixed(5)}, {parsedLng.toFixed(5)}) — Click anywhere to move pin
                </span>
              </>
            ) : (
              <>
                <MapPin className="w-3.5 h-3.5 text-primary flex-shrink-0" />
                <span>Click anywhere on the map to drop your Meeting Point pin</span>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
