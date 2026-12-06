"use client";

import React, { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useTheme } from "next-themes";
import { IObservatoryPointDevice } from "@/store/api/monitoring";
import { MapPin } from "lucide-react";

interface FleetGeoMapProps {
  devices: IObservatoryPointDevice[];
  bucketLabel?: string;
  isLoading?: boolean;
  onInspectDevice: (device: IObservatoryPointDevice) => void;
}

export const FleetGeoMap: React.FC<FleetGeoMapProps> = ({
  devices,
  bucketLabel,
  isLoading,
  onInspectDevice,
}) => {
  const { resolvedTheme } = useTheme();
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);

  const [mapFilter, setMapFilter] = useState<"all" | "offline" | "incidents">("all");

  const offlineCount = devices.filter((d) => d.status === "OFFLINE").length;
  const incidentCount = devices.filter((d) => d.incident_count > 0).length;

  // Initialize Leaflet map + OpenStreetMap tile layer once (zero API key, fast 122ms, instant CSS dark mode)
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [-2.5, 118.0],
      zoom: 5,
      minZoom: 4,
      maxZoom: 18,
      zoomControl: true,
      attributionControl: false,
      preferCanvas: true,
    });

    tileLayerRef.current = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
      keepBuffer: 4,
    }).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;

    // Ensure Leaflet tiles fill the full container immediately on mount/resize
    const ro = new ResizeObserver(() => {
      map.invalidateSize();
    });
    ro.observe(mapContainerRef.current);
    const t = setTimeout(() => map.invalidateSize(), 200);

    return () => {
      clearTimeout(t);
      ro.disconnect();
      map.remove();
      mapInstanceRef.current = null;
      tileLayerRef.current = null;
      markersLayerRef.current = null;
    };
  }, []);

  // Render device markers
  useEffect(() => {
    const layer = markersLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    const filtered = devices
      .filter((d) => {
        if (mapFilter === "offline") return d.status === "OFFLINE";
        if (mapFilter === "incidents") return d.incident_count > 0;
        return true;
      })
      // Draw Online Healthy first -> Online Incidents second -> Offline (red) LAST so red markers are ALWAYS on top!
      .sort((a, b) => {
        const rank = (d: IObservatoryPointDevice) =>
          d.status === "OFFLINE" ? 2 : d.incident_count > 0 ? 1 : 0;
        return rank(a) - rank(b);
      });

    filtered.forEach((dev) => {
      const lat = typeof dev.lat === "number" ? dev.lat : -6.2088;
      const lng = typeof dev.lng === "number" ? dev.lng : 106.8456;

      const isOffline = dev.status === "OFFLINE";
      const hasInc = dev.incident_count > 0;
      const fillColor = isOffline ? "#ef4444" : hasInc ? "#f59e0b" : "#10b981";
      const borderColor = isOffline ? "#fecaca" : hasInc ? "#fde68a" : "#a7f3d0";

      const marker = L.circleMarker([lat, lng], {
        radius: isOffline ? 7.5 : 5.5,
        fillColor,
        color: borderColor,
        weight: isOffline ? 2 : 1.5,
        opacity: 0.95,
        fillOpacity: isOffline ? 0.92 : 0.78,
      });

      // Build popup DOM lazily only when the user actually clicks this marker
      marker.bindPopup(
        () => {
          const isDark = resolvedTheme === "dark";
          const textMain = isDark ? "#f1f5f9" : "#0f172a";
          const textMuted = isDark ? "#94a3b8" : "#64748b";
          const borderCol = isDark ? "#1e293b" : "#e2e8f0";
          const statusColor = isOffline ? "#ef4444" : "#10b981";
          const statusBg = isOffline ? "rgba(239,68,68,0.14)" : "rgba(16,185,129,0.14)";

          const popupEl = document.createElement("div");
          popupEl.style.cssText = `min-width:250px;max-width:280px;font-family:inherit;color:${textMain};padding:2px 0;`;
          popupEl.innerHTML = `
            <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;padding-right:18px;margin-bottom:4px;">
              <div style="min-width:0;">
                <div style="font-size:12px;font-weight:700;color:${textMain};line-height:1.3;">${dev.location || dev.name}</div>
                <div style="font-size:11px;font-family:ui-monospace,SFMono-Regular,monospace;color:${textMuted};margin-top:2px;">${dev.name}</div>
              </div>
              <span style="flex-shrink:0;display:inline-flex;align-items:center;gap:4px;font-size:10px;font-weight:700;padding:2px 8px;border-radius:999px;background:${statusBg};color:${statusColor};">
                <span style="width:6px;height:6px;border-radius:999px;background:${statusColor};display:inline-block;"></span>
                ${dev.status}
              </span>
            </div>

            <div style="border-top:1px solid ${borderCol};border-bottom:1px solid ${borderCol};padding:8px 0;margin:8px 0;display:grid;grid-template-columns:1fr 1fr;gap:6px 12px;font-size:11px;">
              <div>
                <div style="font-size:10px;color:${textMuted};">Client</div>
                <div style="font-weight:600;color:${textMain};">${dev.client_name}</div>
              </div>
              <div>
                <div style="font-size:10px;color:${textMuted};">Provider</div>
                <div style="font-weight:600;color:${textMain};">${dev.provider}</div>
              </div>
              <div>
                <div style="font-size:10px;color:${textMuted};">Device Type</div>
                <div style="font-weight:600;color:${textMain};">${dev.box_type === "putih" ? "SmartBox White" : "SmartBox Black"}</div>
              </div>
              <div>
                <div style="font-size:10px;color:${textMuted};">Incidents (7d)</div>
                <div style="font-weight:700;font-family:ui-monospace,SFMono-Regular,monospace;color:${dev.incident_count > 0 ? "#f59e0b" : textMain};">${dev.incident_count}x <span style="font-weight:500;color:${textMuted};font-size:10px;">(C:${dev.cellular_incidents} D:${dev.nvr_incidents})</span></div>
              </div>
            </div>

            <div style="margin-bottom:10px;">
              <div style="font-size:10px;color:${textMuted};margin-bottom:2px;">Diagnosis</div>
              <div style="font-size:11px;font-weight:600;color:${isOffline ? "#ef4444" : textMain};line-height:1.35;">${dev.evidence?.badge || dev.offline_reason}</div>
            </div>
          `;

          const btn = document.createElement("button");
          btn.type = "button";
          btn.textContent = "View History & Logs";
          btn.style.cssText =
            "width:100%;padding:7px 12px;border-radius:10px;background:#0073ea;color:#fff;font-size:11px;font-weight:600;border:none;cursor:pointer;transition:opacity .15s;";
          btn.onmouseenter = () => { btn.style.opacity = "0.9"; };
          btn.onmouseleave = () => { btn.style.opacity = "1"; };
          btn.onclick = () => onInspectDevice(dev);
          popupEl.appendChild(btn);
          return popupEl;
        },
        {
          className: resolvedTheme === "dark" ? "fleet-map-popup fleet-map-popup-dark" : "fleet-map-popup",
          maxWidth: 300,
        }
      );
      marker.addTo(layer);
    });
  }, [devices, mapFilter, onInspectDevice, resolvedTheme]);

  return (
    <div className="bg-white dark:bg-[#0a1224] border border-slate-200 dark:border-slate-800/90 rounded-2xl p-5 shadow-xs space-y-4">
      <style>{`
        .fleet-map-popup .leaflet-popup-content-wrapper {
          border-radius: 14px;
          padding: 4px;
          box-shadow: 0 12px 28px rgba(15, 23, 42, 0.16);
          border: 1px solid #e2e8f0;
        }
        .fleet-map-popup .leaflet-popup-content {
          margin: 10px 12px;
        }
        .fleet-map-popup .leaflet-popup-close-button {
          top: 8px !important;
          right: 8px !important;
          color: #94a3b8 !important;
          font-size: 16px !important;
        }
        .fleet-map-popup-dark .leaflet-popup-content-wrapper,
        .fleet-map-popup-dark .leaflet-popup-tip {
          background: #0a1224 !important;
          color: #f1f5f9 !important;
          border-color: #1e293b !important;
        }
        .fleet-map-dark .leaflet-tile-pane {
          filter: invert(1) hue-rotate(180deg) brightness(0.92) contrast(0.9) saturate(0.85);
        }
        .fleet-map-dark .leaflet-container {
          background: #0a1224;
        }
      `}</style>
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-slate-100 dark:border-slate-800/70">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="size-9 rounded-xl bg-blue-500/10 text-[#0073ea] dark:text-[#3894ff] flex items-center justify-center shrink-0">
            <MapPin className="size-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
              Device Location Map
            </h3>
            <p className="text-[11px] text-slate-400 truncate">
              Click any marker to inspect status, root cause, and logs
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          {/* Legend inline in header */}
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-emerald-500 inline-block" />
              Online Healthy
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-amber-500 inline-block" />
              Online (7d Incidents)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-rose-500 inline-block" />
              Offline
            </span>
          </div>

          <div className="inline-flex items-center gap-1 bg-slate-100 dark:bg-slate-900/90 p-1 rounded-xl border border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setMapFilter("all")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                mapFilter === "all"
                  ? "bg-[#0073ea] text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              All ({devices.length})
            </button>
            <button
              type="button"
              onClick={() => setMapFilter("offline")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                mapFilter === "offline"
                  ? "bg-rose-600 text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              Offline ({offlineCount})
            </button>
            <button
              type="button"
              onClick={() => setMapFilter("incidents")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                mapFilter === "incidents"
                  ? "bg-amber-600 text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              Incidents ({incidentCount})
            </button>
          </div>
        </div>
      </div>

      {/* Map Container */}
      <div className="relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 h-[400px] z-0">
        {isLoading && (
          <div className="absolute inset-0 z-10 bg-white/60 dark:bg-slate-950/60 backdrop-blur-[1px] flex items-center justify-center">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 shadow">
              <div className="size-3.5 border-2 border-[#0073ea] border-t-transparent rounded-full animate-spin" />
              <span>Loading device locations...</span>
            </div>
          </div>
        )}
        <div ref={mapContainerRef} className={`w-full h-full ${resolvedTheme === "dark" ? "fleet-map-dark" : ""}`} />
      </div>
    </div>
  );
};
