"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { useSystemHealthDashboard, IGatewayItem } from "@/store/api/monitoring";
import { formatToWIB } from "@/utils/common";
import {
  DataTable,
  ColumnDef,
  FilterHeader,
  SummaryCard,
  ChartCard,
  StatusBadge,
  DeviceTypeBadge,
  LoadProgressBar,
  IFilterConfig,
  TypeFilterDropdown,
  ClientFilterDropdown,
} from "@/components/ui";
import { DeviceDetailCard } from "@/components/system-health/DeviceDetailCard";
import {
  Server,
  Check,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  AlertOctagon,
  Box,
  Cpu,
  HardDrive,
  Clock,
  MoreHorizontal,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";

const CustomMetricTooltip = ({ active, payload, label, unit, color }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-slate-900/95 dark:bg-slate-900/95 text-white text-[11px] px-2.5 py-1.5 rounded-lg shadow-xl border border-slate-700/80 backdrop-blur-xs font-sans z-50">
        <div className="text-slate-400 font-mono text-[10px] mb-0.5">{label}</div>
        <div className="flex items-center gap-1.5">
          <span
            className="size-2 rounded-full"
            style={{ backgroundColor: color || "#00c875" }}
          />
          <span className="font-medium text-slate-200">{payload[0].name}:</span>
          <span className="font-bold text-white">
            {payload[0].value}{unit}
          </span>
        </div>
      </div>
    );
  }
  return null;
};

export default function SystemHealthPage() {
  const [mounted, setMounted] = useState(false);
  const [search, setSearch] = useState("");
  const [clientFilter, setClientFilter] = useState("All Clients");
  const [typeFilter, setTypeFilter] = useState("All Types");
  const [statusFilter, setStatusFilter] = useState("All Statuses");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sortBy, setSortBy] = useState<string | null>(null);
  const [sortOrder, setSortOrder] = useState<"asc" | "desc" | null>(null);
  const [selectedGateways, setSelectedGateways] = useState<string[]>([]);
  const [selectedGatewayId, setSelectedGatewayId] = useState<string | null>(null);

  const detailRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const qStatus = params.get("status");
      if (qStatus && ["Online", "Offline", "Warning", "Critical"].includes(qStatus)) {
        setStatusFilter(qStatus);
      }
    }
  }, []);

  // Fetch real-time telemetry from Python backend (FastAPI)
  const { data: dashboard } = useSystemHealthDashboard({
    search,
    type: typeFilter,
    status: statusFilter,
    client: clientFilter,
    page: currentPage,
    pageSize,
    sortBy,
    sortOrder,
  });

  const summary = dashboard?.summary;
  const charts = dashboard?.charts;
  const gateways = dashboard?.gateways || [];
  const pagination = dashboard?.pagination;

  const clientOptions = useMemo(() => {
    if (dashboard?.client_options && dashboard.client_options.length > 0) {
      return dashboard.client_options;
    }
    return Array.from(
      new Set(
        gateways
          .map((g) => g.customer || g.client_name)
          .filter((c): c is string => Boolean(c && c !== "-"))
      )
    );
  }, [dashboard?.client_options, gateways]);

  const displayedGateways = gateways;

  const toggleSelectAll = () => {
    if (selectedGateways.length === gateways.length) {
      setSelectedGateways([]);
    } else {
      setSelectedGateways(gateways.map((g) => g.id));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedGateways((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectGateway = (gateway: IGatewayItem) => {
    setSelectedGatewayId(gateway.id);
    setTimeout(() => {
      detailRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    }, 120);
  };

  const handleCardFilter = (statusVal: string) => {
    if (statusFilter === statusVal) {
      setStatusFilter("All Statuses");
    } else {
      setStatusFilter(statusVal);
    }
    setCurrentPage(1);
  };

  const handleTypeCardFilter = (typeVal: string) => {
    if (typeFilter === typeVal) {
      setTypeFilter("All Types");
    } else {
      setTypeFilter(typeVal);
    }
    setCurrentPage(1);
  };

  const filters: IFilterConfig[] = [
    {
      id: "status",
      value: statusFilter,
      onChange: (val) => {
        setStatusFilter(val);
        setCurrentPage(1);
      },
      options: [
        { label: "All Statuses", value: "All Statuses" },
        { label: "Online", value: "Online" },
        { label: "Healthy", value: "Healthy" },
        { label: "Hardware Issue", value: "Hardware Issue" },
        { label: "Offline", value: "Offline" },
      ],
    },
    {
      id: "type",
      value: typeFilter,
      onChange: (val) => {
        setTypeFilter(val);
        setCurrentPage(1);
      },
      options: [
        { label: "All Types", value: "All Types" },
        { label: "SmartBox Black", value: "SmartBox Hitam" },
        { label: "SmartBox White", value: "SmartBox Putih" },
      ],
    },
  ];

  // Chart Timelines
  const cpuTimeline = charts?.cpu.timeline || [
    { time: "00:00", value: 38 },
    { time: "04:00", value: 42 },
    { time: "08:00", value: 48 },
    { time: "12:00", value: 45 },
    { time: "16:00", value: 46 },
    { time: "20:00", value: 40 },
  ];

  const ramTimeline = charts?.ram.timeline || [
    { time: "00:00", value: 55 },
    { time: "04:00", value: 58 },
    { time: "08:00", value: 62 },
    { time: "12:00", value: 60 },
    { time: "16:00", value: 61 },
    { time: "20:00", value: 59 },
  ];

  const sdCardTimeline = charts?.sd_card.timeline || [
    { time: "00:00", value: 40 },
    { time: "04:00", value: 41 },
    { time: "08:00", value: 43 },
    { time: "12:00", value: 45 },
    { time: "16:00", value: 44 },
    { time: "20:00", value: 42 },
  ];

  const uptimeTimeline = charts?.uptime.timeline || [
    { time: "00:00", value: 42 },
    { time: "04:00", value: 44 },
    { time: "08:00", value: 48 },
    { time: "12:00", value: 50 },
    { time: "16:00", value: 49 },
    { time: "20:00", value: 46 },
  ];

  const hitamTotal = summary?.smartbox_hitam.total ?? 0;
  const hitamHealthy = summary?.smartbox_hitam.healthy ?? summary?.smartbox_hitam.online ?? 0;
  const hitamWarning = summary?.smartbox_hitam.warning ?? 0;
  const hitamOffline = summary?.smartbox_hitam.offline ?? 0;

  const putihTotal = summary?.smartbox_putih.total ?? 0;
  const putihHealthy = summary?.smartbox_putih.healthy ?? summary?.smartbox_putih.online ?? 0;
  const putihWarning = summary?.smartbox_putih.warning ?? 0;
  const putihOffline = summary?.smartbox_putih.offline ?? 0;

  // Table Columns
  const columns: ColumnDef<IGatewayItem>[] = [
    {
      id: "location",
      header: "Location",
      accessorKey: "location",
      className: "w-[200px] max-w-[200px]",
      cell: (item) => {
        const isSelected = selectedGatewayId === item.id;
        return (
          <div className="flex items-center gap-1.5">
            <span
              className="font-semibold text-slate-900 dark:text-white truncate block max-w-[180px]"
              title={item.location}
            >
              {item.location}
            </span>
            {isSelected && (
              <span className="relative flex h-2 w-2 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#0073ea] opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-[#0073ea]" />
              </span>
            )}
          </div>
        );
      },
    },
    {
      id: "customer",
      header: "Client",
      align: "center",
      className: "w-[120px] max-w-[120px]",
      cell: (item) => (
        <span
          className="text-xs text-slate-600 dark:text-slate-400 font-medium truncate block max-w-[110px]"
          title={item.customer || item.client_name || "-"}
        >
          {item.customer || item.client_name || "-"}
        </span>
      ),
    },
    {
      id: "type",
      header: "Type",
      cell: (item) => <DeviceTypeBadge type={item.type} />,
    },
    {
      id: "status",
      header: "Status",
      align: "center",
      sortable: true,
      defaultSortOrder: "asc",
      cell: (item) => {
        const isOnline = item.status === "Online" || item.status === "Healthy";
        return (
          <div className="flex flex-col items-center gap-0.5">
            <StatusBadge
              status={isOnline ? "Online" : "Offline"}
              variant={isOnline ? "online" : "offline"}
            />
            {!isOnline && item.offline_duration && (
              <span className="text-[10px] font-mono text-rose-500 dark:text-rose-400">
                {item.offline_duration} ago
              </span>
            )}
          </div>
        );
      },
    },
    {
      id: "cpu",
      header: "CPU",
      align: "center",
      sortable: true,
      defaultSortOrder: "desc",
      cell: (item) => {
        if (typeof item.cpu !== "number") {
          return <span className="font-mono text-slate-400 font-bold text-[11px]">-</span>;
        }
        if (item.status === "Offline") {
          return (
            <span
              className="font-mono text-slate-400 dark:text-slate-500 font-semibold text-xs"
              title="Last recorded CPU before offline"
            >
              {item.cpu}%
            </span>
          );
        }
        return <LoadProgressBar percent={item.cpu} />;
      },
    },
    {
      id: "temp",
      header: "Temp",
      align: "center",
      cell: (item) => {
        if (typeof item.cpu_temp !== "number") {
          return <span className="font-mono text-slate-400 font-bold text-[11px]">-</span>;
        }
        const tv = Number(item.cpu_temp.toFixed(1));
        if (item.status === "Offline") {
          return (
            <span
              className="font-mono text-slate-400 dark:text-slate-500 font-semibold text-xs"
              title="Last recorded temperature before offline"
            >
              {tv}°C
            </span>
          );
        }
        const cls =
          tv >= 85
            ? "text-rose-600 dark:text-[#e2445c] font-bold"
            : tv >= 75
              ? "text-amber-600 dark:text-[#fdab3d] font-bold"
              : "text-slate-700 dark:text-slate-200 font-semibold";
        return <span className={`font-mono text-xs tabular-nums ${cls}`}>{tv}°C</span>;
      },
    },
    {
      id: "ram",
      header: "RAM",
      align: "center",
      sortable: true,
      defaultSortOrder: "desc",
      cell: (item) => {
        if (typeof item.ram !== "number") {
          return <span className="font-mono text-slate-400 font-bold text-[11px]">-</span>;
        }
        if (item.status === "Offline") {
          return (
            <span
              className="font-mono text-slate-400 dark:text-slate-500 font-semibold text-xs"
              title="Last recorded RAM before offline"
            >
              {item.ram}%
            </span>
          );
        }
        return <LoadProgressBar percent={item.ram} />;
      },
    },
    {
      id: "sd_card",
      header: "Storage",
      align: "center",
      sortable: true,
      defaultSortOrder: "desc",
      cell: (item) => {
        if (typeof item.sd_percent !== "number") {
          return <span className="font-mono text-slate-400 font-bold text-[11px]">-</span>;
        }
        if (item.status === "Offline") {
          return (
            <span
              className="font-mono text-slate-400 dark:text-slate-500 font-semibold text-xs"
              title="Last recorded storage before offline"
            >
              {item.sd_percent}%
            </span>
          );
        }
        return <LoadProgressBar percent={item.sd_percent} />;
      },
    },
    {
      id: "sd_health",
      header: "Storage Health",
      align: "center",
      sortable: true,
      defaultSortOrder: "asc",
      cell: (item) => {
        if (!item.sd_health || item.sd_health === "-") {
          return <span className="font-mono text-slate-400 font-bold text-[11px]">-</span>;
        }
        const isGood = item.sd_health === "Good" || item.sd_health === "Normal";
        const isWarn = item.sd_health === "Wear" || item.sd_health === "Warning" || item.sd_health === "Caution";
        const statusLabel = isGood ? "Good" : isWarn ? "Warning" : "Critical";
        if (item.status === "Offline") {
          return (
            <span
              className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 dark:bg-slate-800/80 text-slate-400 dark:text-slate-500 border border-slate-200 dark:border-slate-700/70"
              title="Last recorded storage health before offline"
            >
              {statusLabel}
            </span>
          );
        }
        const variant = isGood ? "good" : isWarn ? "warning" : "critical";
        return (
          <StatusBadge
            status={statusLabel}
            variant={variant}
          />
        );
      },
    },
    {
      id: "battery",
      header: "Battery / Power",
      align: "center",
      sortable: true,
      defaultSortOrder: "asc",
      cell: (item) => {
        const isOffline = item.status === "Offline";
        const isWhite = item.type.includes("Putih") || item.model.includes("210") || item.model.includes("RK3328");
        if (isWhite) {
          const isDischarging = item.is_power_drop || item.power_status === "Discharging" || item.power_source === "BATT";
          const pct = item.battery_percent ?? 100;
          const isFull = pct >= 100 || item.power_status === "Full" || item.power_text?.toLowerCase().includes("100% full");

          if (isOffline) {
            const lbl = isDischarging ? `Battery (${pct}%)` : isFull ? `Full (${pct}%)` : `Charging (${pct}%)`;
            return (
              <span
                className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 dark:bg-slate-800/80 text-slate-400 dark:text-slate-500 border border-slate-200 dark:border-slate-700/70 whitespace-nowrap"
                title="Last recorded power status before offline"
              >
                {lbl}
              </span>
            );
          }

          if (isDischarging) {
            return (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-500/15 text-rose-600 dark:text-[#e2445c] border border-rose-500/30 whitespace-nowrap">
                <span className="size-1.5 rounded-full bg-rose-500 animate-pulse" />
                Discharging ({pct}%)
              </span>
            );
          }
          if (!isFull && pct < 100) {
            return (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-500/30 whitespace-nowrap">
                <span className="size-1.5 rounded-full bg-blue-500" />
                Charging ({pct}%)
              </span>
            );
          }
          return (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-600 dark:text-[#00c875] border border-emerald-500/30 whitespace-nowrap">
              <span className="size-1.5 rounded-full bg-[#00c875]" />
              Full ({pct}%)
            </span>
          );
        } else {
          // SmartBox Hitam (Raspberry Pi 5V adapter — undervoltage flag triggers < 4.63V)
          const isDrop = item.is_power_drop || item.power_status === "Voltage Drop" || item.power_status === "Pernah Drop";
          if (isOffline) {
            return (
              <span
                className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 dark:bg-slate-800/80 text-slate-400 dark:text-slate-500 border border-slate-200 dark:border-slate-700/70 whitespace-nowrap"
                title="Last recorded power status before offline"
              >
                {isDrop ? "Voltage Drop (< 4.63V)" : "AC Normal (5V)"}
              </span>
            );
          }
          if (isDrop) {
            return (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30 whitespace-nowrap">
                <span className="size-1.5 rounded-full bg-amber-500" />
                Voltage Drop (&lt; 4.63V)
              </span>
            );
          }
          return (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-700 dark:text-[#00c875] border border-emerald-500/30 whitespace-nowrap">
              <span className="size-1.5 rounded-full bg-[#00c875]" />
              AC Normal (5V)
            </span>
          );
        }
      },
    },
    {
      id: "condition",
      header: "Condition / Cause",
      align: "left",
      sortable: true,
      defaultSortOrder: "asc",
      className: "min-w-[175px]",
      cell: (item) => {
        const isOnline = item.status === "Online" || item.status === "Healthy";
        const lbl = item.condition_label || (isOnline ? "Healthy" : "Last Telemetry Normal");
        const sev = item.condition_severity || (isOnline ? "ok" : "neutral");
        const pillClass =
          sev === "critical"
            ? "bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-[#e2445c] border-rose-200 dark:border-rose-500/30"
            : sev === "warning"
              ? "bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-[#fdab3d] border-amber-200 dark:border-amber-500/30"
              : sev === "ok"
                ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-[#00c875] border-emerald-200 dark:border-emerald-500/30"
                : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700";

        return (
          <span
            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${pillClass}`}
            title={item.condition_desc || lbl}
          >
            {lbl}
          </span>
        );
      },
    },
  ];

  return (
    <AppLayout
      title="System Health"
      headerRight={
        <FilterHeader
          inline
          search={search}
          onSearchChange={(val) => {
            setSearch(val);
            setCurrentPage(1);
          }}
          searchPlaceholder="Search Device ID or Location..."
          actions={
            <div className="flex items-center gap-2">
              <ClientFilterDropdown
                value={clientFilter}
                onChange={(val) => {
                  setClientFilter(val);
                  setCurrentPage(1);
                }}
                options={clientOptions}
              />
              <TypeFilterDropdown
                value={typeFilter}
                onChange={(val) => {
                  setTypeFilter(val);
                  setCurrentPage(1);
                }}
              />
            </div>
          }
        />
      }
    >
      <div className="w-full flex-1 flex flex-col min-h-0 space-y-3.5 font-sans transition-colors pb-2">

        {/* 2. Top Summary Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3 pt-1 pb-0.5">
          <SummaryCard
            title="Total Devices"
            value={summary ? summary.total_gateways : 0}
            icon={Server}
            color="blue"
            onClick={() => handleCardFilter("All Statuses")}
            active={statusFilter === "All Statuses"}
          />
          <SummaryCard
            title="Healthy"
            value={summary ? (summary.healthy ?? 0) : 0}
            icon={Check}
            color="emerald"
            percentage={summary ? `${summary.healthy_percent ?? 0}%` : "0%"}
            onClick={() => handleCardFilter("Healthy")}
            active={statusFilter === "Healthy"}
          />
          <SummaryCard
            title="Hardware Issue"
            value={summary ? (summary.hardware_issue ?? summary.warning ?? 0) : 0}
            icon={AlertTriangle}
            color="amber"
            percentage={summary ? `${summary.hardware_issue_percent ?? summary.warning_percent ?? 0}%` : "0%"}
            onClick={() => handleCardFilter("Hardware Issue")}
            active={statusFilter === "Hardware Issue"}
          />
          <SummaryCard
            title="Offline"
            value={summary ? (summary.offline ?? 0) : 0}
            icon={AlertTriangle}
            color="rose"
            percentage={summary ? `${summary.offline_percent ?? 0}%` : "0%"}
            onClick={() => handleCardFilter("Offline")}
            active={statusFilter === "Offline"}
          />
          <SummaryCard
            title="SmartBox Black"
            value={hitamTotal}
            deviceType="hitam"
            color="slate"
            onClick={() => handleTypeCardFilter("SmartBox Hitam")}
            active={typeFilter === "SmartBox Hitam"}
            breakdown={{
              healthy: hitamHealthy,
              warning: hitamWarning,
              critical: hitamOffline,
            }}
          />
          <SummaryCard
            title="SmartBox White"
            value={putihTotal}
            deviceType="putih"
            color="slate"
            onClick={() => handleTypeCardFilter("SmartBox Putih")}
            active={typeFilter === "SmartBox Putih"}
            breakdown={{
              healthy: putihHealthy,
              warning: putihWarning,
              critical: putihOffline,
            }}
          />
        </div>

        {/* 3. Filterable & Paginated Daftar Gateway Table (Full Viewport Height) */}
        <DataTable
          data={displayedGateways}
          columns={columns}
          keyField="id"
          enableSelection
          selectedIds={selectedGateways}
          onToggleSelectAll={toggleSelectAll}
          onToggleSelectOne={toggleSelectOne}
          selectedRowId={selectedGatewayId}
          onRowClick={handleSelectGateway}
          pagination={pagination}
          currentPage={currentPage}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
          onPageSizeChange={(newSize) => {
            setPageSize(newSize);
            setCurrentPage(1);
          }}
          sortBy={sortBy}
          sortOrder={sortOrder}
          onSortChange={(col, order) => {
            setSortBy(col);
            setSortOrder(order);
            setCurrentPage(1);
          }}
          className={selectedGatewayId ? "min-h-100" : "h-[calc(100vh-215px)] flex-1"}
        />

        {/* 5. Device Detail Section - Appears below table upon row click with smooth auto-scroll */}
        {selectedGatewayId && (
          <div ref={detailRef} className="pt-2 animate-in fade-in slide-in-from-top-4 duration-300">
            <DeviceDetailCard
              gatewayId={selectedGatewayId}
              onClose={() => setSelectedGatewayId(null)}
            />
          </div>
        )}
      </div>
    </AppLayout>
  );
}
