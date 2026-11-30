"use client";

import React, { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useTheme } from "next-themes";
import { IObservatoryPointDevice } from "@/store/api/monitoring";
import { MapPin, AlertTriangle, WifiOff, Layers } from "lucide-react";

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

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [-2.5, 118.0],
      zoom: 5,
      minZoom: 4,
      maxZoom: 18,
      zoomControl: true,
    });

    markersLayerRef.current = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      tileLayerRef.current = null;
      markersLayerRef.current = null;
    };
  }, []);

  // Switch basemap tiles when Light/Dark theme changes
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    const isDark = resolvedTheme === "dark";
    const tileUrl = isDark
      ? "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
      : "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png";

    tileLayerRef.current = L.tileLayer(tileUrl, {
      attribution: "&copy; OpenStreetMap &copy; CARTO",
      subdomains: "abcd",
      maxZoom: 19,
    }).addTo(map);
  }, [resolvedTheme]);

  // Render device markers
  useEffect(() => {
    const layer = markersLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    const filtered = devices.filter((d) => {
      if (mapFilter === "offline") return d.status === "OFFLINE";
      if (mapFilter === "incidents") return d.incident_count > 0;
      return true;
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

      const popupEl = document.createElement("div");
      popupEl.style.minWidth = "220px";
      popupEl.style.fontFamily = "inherit";
      popupEl.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
          <strong style="font-size:12px;">${dev.name}</strong>
          <span style="font-size:10px;font-weight:700;padding:2px 7px;border-radius:999px;background:${isOffline ? "rgba(239,68,68,0.18)" : "rgba(16,185,129,0.18)"};color:${isOffline ? "#ef4444" : "#10b981"};">
            ${dev.status}
          </span>
        </div>
        <div style="font-size:11px;opacity:0.85;margin-bottom:6px;">${dev.location}</div>
        <div style="font-size:10px;opacity:0.75;line-height:1.5;margin-bottom:8px;">
          <div><b>Box:</b> ${dev.box_label}</div>
          <div><b>Provider:</b> ${dev.provider} | <b>Client:</b> ${dev.client_name}</div>
          <div><b>Insiden:</b> ${dev.incident_count}x (Cell: ${dev.cellular_incidents}, DVR: ${dev.nvr_incidents})</div>
          <div><b>Diagnosa:</b> ${dev.offline_reason}</div>
        </div>
      `;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = "Lihat Riwayat & Log Detail";
      btn.style.cssText =
        "width:100%;padding:5px 10px;border-radius:8px;background:#0073ea;color:#fff;font-size:11px;font-weight:600;border:none;cursor:pointer;";
      btn.onclick = () => onInspectDevice(dev);
      popupEl.appendChild(btn);

      marker.bindPopup(popupEl);
      marker.addTo(layer);
    });
  }, [devices, mapFilter, onInspectDevice]);

  return (
    <div className="bg-white dark:bg-[#0b1120] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xs space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <MapPin className="size-4 text-[#0073ea] dark:text-[#3894ff]" />
            <span>Peta Geografis Sebaran Gateway &amp; Insiden</span>
            {bucketLabel && (
              <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-full bg-blue-500/10 text-[#0073ea] dark:text-[#3894ff] border border-blue-500/20">
                {bucketLabel}
              </span>
            )}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Klik marker untuk melihat status, diagnosa root cause, dan log telemetri perangkat
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setMapFilter("all")}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer border ${
              mapFilter === "all"
                ? "bg-[#0073ea] text-white border-[#0073ea] shadow-xs"
                : "bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-[#0073ea]/50"
            }`}
          >
            <Layers className="size-3.5" />
            <span>Semua ({devices.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setMapFilter("offline")}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer border ${
              mapFilter === "offline"
                ? "bg-rose-600 text-white border-rose-600 shadow-xs"
                : "bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-rose-500/50"
            }`}
          >
            <WifiOff className="size-3.5" />
            <span>Hanya Offline ({offlineCount})</span>
          </button>
          <button
            type="button"
            onClick={() => setMapFilter("incidents")}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer border ${
              mapFilter === "incidents"
                ? "bg-amber-600 text-white border-amber-600 shadow-xs"
                : "bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-amber-500/50"
            }`}
          >
            <AlertTriangle className="size-3.5" />
            <span>Ada Insiden ({incidentCount})</span>
          </button>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-500 dark:text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-emerald-500 inline-block" />
          Online Sehat
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-amber-500 inline-block" />
          Online (Ada Riwayat Insiden)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-rose-500 inline-block" />
          Offline
        </span>
      </div>

      {/* Map Container */}
      <div className="relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 h-[380px] z-0">
        {isLoading && (
          <div className="absolute inset-0 z-10 bg-white/60 dark:bg-slate-950/60 backdrop-blur-[1px] flex items-center justify-center">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 shadow">
              <div className="size-3.5 border-2 border-[#0073ea] border-t-transparent rounded-full animate-spin" />
              <span>Memuat koordinat perangkat...</span>
            </div>
          </div>
        )}
        <div ref={mapContainerRef} className="w-full h-full" />
      </div>
    </div>
  );
};
