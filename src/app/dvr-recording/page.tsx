"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { useDVRDashboard, IDVRGatewayItem } from "@/store/api/monitoring";
import {
  DataTable,
  ColumnDef,
  FilterHeader,
  SummaryCard,
  StatusBadge,
  DeviceTypeBadge,
  TypeFilterDropdown,
  ClientFilterDropdown,
} from "@/components/ui";
import { DVRDeviceDetailCard } from "@/components/dvr/DVRDeviceDetailCard";
import {
  Server,
  Video,
  HardDrive,
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  CircleDot,
} from "lucide-react";

export default function DVRRecordingPage() {
  const [search, setSearch] = useState("");
  const [clientFilter, setClientFilter] = useState("All Clients");
  const [typeFilter, setTypeFilter] = useState("All Types");
  const [statusFilter, setStatusFilter] = useState("All Statuses");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sortBy, setSortBy] = useState<string | null>(null);
  const [sortOrder, setSortOrder] = useState<"asc" | "desc" | string | null>(null);
  const [selectedGateways, setSelectedGateways] = useState<string[]>([]);
  const [selectedGatewayId, setSelectedGatewayId] = useState<string | null>(null);

  const detailRef = useRef<HTMLDivElement>(null);
  const autoOpenedFromUrlRef = useRef(false);

  // Support `?search=<gateway_id>` deep-link
  useEffect(() => {
    if (typeof window === "undefined") return;
    const q = new URLSearchParams(window.location.search).get("search");
    if (q && q.trim()) {
      setSearch(q.trim());
      setCurrentPage(1);
    }
  }, []);

  const { data: dashboard, refetch: refetchDashboard } = useDVRDashboard({
    search,
    client: clientFilter,
    type: typeFilter,
    status: statusFilter,
    page: currentPage,
    pageSize,
    sortBy,
    sortOrder,
  });

  const summary = dashboard?.summary;
  const gateways = dashboard?.gateways || [];
  const pagination = dashboard?.pagination;

  // Auto-open detail card if arrived via `?search=<id>`
  useEffect(() => {
    if (autoOpenedFromUrlRef.current || typeof window === "undefined") return;
    const q = new URLSearchParams(window.location.search).get("search");
    if (q && gateways.length > 0) {
      const exact = gateways.find(
        (g) => g.id.toLowerCase() === q.trim().toLowerCase()
      );
      const target = exact || (gateways.length === 1 ? gateways[0] : null);
      if (target) {
        autoOpenedFromUrlRef.current = true;
        setSelectedGatewayId(target.id);
        setSelectedGateways([target.id]);
        setTimeout(() => {
          detailRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }, 150);
      }
    }
  }, [gateways]);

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

  const handleSelectGateway = (gateway: IDVRGatewayItem) => {
    setSelectedGatewayId(gateway.id);
    setSelectedGateways([gateway.id]);
    setTimeout(() => {
      detailRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }, 120);
  };

  const handleCardFilter = (statusVal: string) => {
    setStatusFilter(statusFilter === statusVal ? "All Statuses" : statusVal);
    setCurrentPage(1);
  };

  const totalGw = summary?.total_gateways ?? 0;
  const recActive = summary?.recording_normal ?? 0;
  const recPct = summary?.recording_normal_percent ?? 0;
  const dvrIssue = summary?.issue ?? 0;
  const dvrIssuePct = summary?.issue_percent ?? 0;
  const offlineCount = summary?.offline ?? 0;
  const offlinePct = summary?.offline_percent ?? 0;

  const totalCams = summary?.total_kamera ?? 0;
  const kameraOnline = summary?.kamera_online ?? 0;
  const kameraOffline =
    (summary?.kamera_no_video ?? 0) + (summary?.kamera_offline ?? 0);

  const storageUsed = summary?.storage_used_tb ?? 0;
  const storageTotal = summary?.total_storage_tb ?? 0;
  const storagePct =
    storageTotal > 0 ? Math.round((storageUsed / storageTotal) * 100) : 0;

  // 9 Crisp Surveillance Columns (Tailored to CCTV/NVR operations)
  const columns: ColumnDef<IDVRGatewayItem>[] = [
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
      className: "w-[115px] max-w-[115px]",
      cell: (item) => (
        <span
          className="text-xs text-slate-600 dark:text-slate-400 font-medium truncate block max-w-[105px]"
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
        const isOffline = (item.status || "").toLowerCase() === "offline";
        return (
          <div className="flex flex-col items-center gap-0.5">
            <StatusBadge
              status={isOffline ? "Offline" : "Online"}
              variant={isOffline ? "offline" : "online"}
            />
            {isOffline && item.offline_duration && (
              <span className="text-[10px] font-mono text-rose-500 dark:text-rose-400">
                {item.offline_duration} ago
              </span>
            )}
          </div>
        );
      },
    },
    {
      id: "cpu_dvr",
      header: "DVR Connection",
      align: "center",
      sortable: true,
      defaultSortOrder: "asc",
      cell: (item) => {
        if (item.has_dvr === false || item.cpu_dvr === "Not Installed") {
          return <span className="font-mono text-xs text-slate-400">-</span>;
        }
        const isOffline = (item.status || "").toLowerCase() === "offline";
        if (isOffline) {
          const lastLink =
            item.last_cpu_dvr === "Connected"
              ? "Connected"
              : item.last_cpu_dvr === "Not Connected" || item.last_cpu_dvr === "No Response"
                ? "Disconnected"
                : "-";
          if (lastLink === "-") {
            return <span className="font-mono font-bold text-xs text-slate-400 dark:text-slate-500">-</span>;
          }
          const wasConnected = lastLink === "Connected";
          return (
            <span
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 dark:bg-slate-800/80 text-slate-400 dark:text-slate-500 border border-slate-200 dark:border-slate-700/70 whitespace-nowrap"
              title="Last recorded DVR link status before device offline"
            >
              {wasConnected ? (
                <CheckCircle2 className="size-3 shrink-0" />
              ) : (
                <AlertCircle className="size-3 shrink-0" />
              )}
              <span>{lastLink}</span>
            </span>
          );
        }
        const isConnected = item.cpu_dvr === "Connected";
        return (
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${
              isConnected
                ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-[#00c875] border-emerald-200/60 dark:border-emerald-500/25"
                : "bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-[#e2445c] border-rose-200/60 dark:border-rose-500/25"
            }`}
          >
            {isConnected ? (
              <CheckCircle2 className="size-3 shrink-0" />
            ) : (
              <AlertCircle className="size-3 shrink-0" />
            )}
            <span>{isConnected ? "Connected" : "Disconnected"}</span>
          </span>
        );
      },
    },
    {
      id: "camera",
      header: "Cameras",
      align: "center",
      sortable: true,
      defaultSortOrder: "asc",
      cell: (item) => {
        if (item.has_dvr === false || item.cpu_dvr === "Not Installed") {
          return <span className="font-mono text-xs text-slate-400">-</span>;
        }
        const isOffline = (item.status || "").toLowerCase() === "offline";
        const hasNums =
          typeof item.kamera_online === "number" &&
          typeof item.total_kamera === "number";

        if (isOffline) {
          return (
            <span
              className="font-mono font-bold text-xs text-slate-400 dark:text-slate-500 whitespace-nowrap"
              title="Last recorded online cameras before offline"
            >
              {hasNums ? `${item.kamera_online} / ${item.total_kamera} Online` : "-"}
            </span>
          );
        }

        const isCpuDvrDown =
          item.cpu_dvr === "Not Connected" || item.cpu_dvr === "No Response";
        if (isCpuDvrDown) {
          const lastCam =
            typeof item.last_kamera_online === "number"
              ? `${item.last_kamera_online} / ${item.total_kamera || 4} Online`
              : "-";
          return (
            <span
              className="font-mono font-bold text-xs text-slate-400 dark:text-slate-500 whitespace-nowrap"
              title="Last recorded online cameras before DVR disconnected"
            >
              {lastCam}
            </span>
          );
        }
        if (!hasNums) {
          return <span className="font-mono text-xs text-slate-400">-</span>;
        }

        const camOn = item.kamera_online as number;
        const camTot = item.total_kamera;
        const isAllUp = camOn === camTot && camTot > 0;
        const isZero = camOn === 0;
        return (
          <span
            className={`font-mono font-bold text-xs ${
              isAllUp
                ? "text-emerald-600 dark:text-[#00c875]"
                : isZero
                  ? "text-rose-600 dark:text-[#e2445c]"
                  : "text-amber-600 dark:text-[#fdab3d]"
            }`}
          >
            {camOn} / {camTot} Online
          </span>
        );
      },
    },
    {
      id: "recording_status",
      header: "Recording",
      align: "center",
      sortable: true,
      defaultSortOrder: "asc",
      cell: (item) => {
        if (
          item.has_dvr === false ||
          item.cpu_dvr === "Not Installed" ||
          item.recording_status === "N/A"
        ) {
          return <span className="font-mono text-xs text-slate-400">-</span>;
        }
        const isOffline = (item.status || "").toLowerCase() === "offline";
        const recStr = item.recording_status || "Not Recording";

        if (isOffline) {
          return (
            <span
              className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold font-mono bg-slate-100 dark:bg-slate-800/80 text-slate-400 dark:text-slate-500 border border-slate-200 dark:border-slate-700/70 whitespace-nowrap"
              title="Last recorded recording status before offline"
            >
              <span className="size-1.5 rounded-full bg-slate-400 dark:bg-slate-500" />
              <span>{recStr}</span>
            </span>
          );
        }

        const isCpuDvrDown =
          item.cpu_dvr === "Not Connected" || item.cpu_dvr === "No Response";
        if (isCpuDvrDown) {
          const lastRec = item.last_recording_status;
          if (!lastRec) {
            return (
              <span
                className="font-mono font-bold text-xs text-slate-400 dark:text-slate-500"
                title="No recorded status before DVR disconnected"
              >
                -
              </span>
            );
          }
          return (
            <span
              className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold font-mono bg-slate-100 dark:bg-slate-800/80 text-slate-400 dark:text-slate-500 border border-slate-200 dark:border-slate-700/70 whitespace-nowrap"
              title="Last recorded recording status before DVR disconnected"
            >
              <span className="size-1.5 rounded-full bg-slate-400 dark:bg-slate-500" />
              <span>{lastRec}</span>
            </span>
          );
        }

        const match = recStr.match(/(\d+)\s*\/\s*(\d+)/);
        const totalCount = match ? parseInt(match[2], 10) : item.total_kamera;
        const recCount = match
          ? parseInt(match[1], 10)
          : recStr.toLowerCase().includes("recording") &&
              !recStr.toLowerCase().includes("not")
            ? typeof item.kamera_online === "number"
              ? item.kamera_online
              : 0
            : 0;

        const isFull = recCount === totalCount && totalCount > 0;
        const isPartial = recCount > 0 && recCount < totalCount;

        return (
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold font-mono border whitespace-nowrap ${
              isFull
                ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-[#00c875] border-emerald-200/60 dark:border-emerald-500/25"
                : isPartial
                  ? "bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-[#fdab3d] border-amber-200/60 dark:border-amber-500/25"
                  : "bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-[#e2445c] border-rose-200/60 dark:border-rose-500/25"
            }`}
          >
            <span
              className={`size-1.5 rounded-full ${
                isFull
                  ? "bg-[#00c875] animate-pulse"
                  : isPartial
                    ? "bg-[#fdab3d]"
                    : "bg-[#e2445c]"
              }`}
            />
            <span>{recStr}</span>
          </span>
        );
      },
    },
    {
      id: "storage_percent",
      header: "HDD Storage",
      align: "center",
      sortable: true,
      defaultSortOrder: "desc",
      cell: (item) => {
        if (item.has_dvr === false || item.cpu_dvr === "Not Installed") {
          return <span className="font-mono text-xs text-slate-400">-</span>;
        }
        const isOffline = (item.status || "").toLowerCase() === "offline";
        const pct =
          typeof item.storage_usage_percent === "number"
            ? Math.round(item.storage_usage_percent)
            : null;
        if (pct === null) {
          return <span className="font-mono text-xs text-slate-400">-</span>;
        }
        if (isOffline) {
          return (
            <span
              className="font-mono font-bold text-xs text-slate-400 dark:text-slate-500"
              title="Last recorded HDD usage before offline"
            >
              {pct}%
            </span>
          );
        }
        const isCpuDvrDown =
          item.cpu_dvr === "Not Connected" || item.cpu_dvr === "No Response";
        if (isCpuDvrDown) {
          const lastHdd =
            typeof item.last_storage_usage_percent === "number"
              ? `${Math.round(item.last_storage_usage_percent)}%`
              : "-";
          return (
            <span
              className="font-mono font-bold text-xs text-slate-400 dark:text-slate-500"
              title="Last recorded HDD usage before DVR disconnected"
            >
              {lastHdd}
            </span>
          );
        }
        // NVR 24/7 loop overwrite normally runs at 95-100%; keep neutral unless HDD/DVR fault
        const isHddFault = item.dvr_health === "Critical" && pct === 0;
        const tone = isHddFault
          ? "text-rose-600 dark:text-[#e2445c]"
          : "text-slate-700 dark:text-slate-200";
        return (
          <span
            className={`font-mono font-bold text-xs ${tone}`}
            title={pct >= 90 ? "24/7 loop overwrite active (normal for NVR)" : undefined}
          >
            {pct}%
          </span>
        );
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
        const isOffline = (item.status || "").toLowerCase() === "offline";
        const label =
          item.condition_label ||
          (isOffline ? "Last DVR Normal" : "Recording Active");
        const sev = item.condition_severity || (isOffline ? "neutral" : "ok");
        const desc = item.condition_desc || "";

        if (sev === "ok") {
          return (
            <span
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-[#00c875]"
              title={desc}
            >
              <span className="size-1.5 rounded-full bg-[#00c875] shrink-0" />
              {label}
            </span>
          );
        }
        if (sev === "critical") {
          return (
            <span
              className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-600 dark:text-[#e2445c]"
              title={desc}
            >
              <span className="size-1.5 rounded-full bg-[#e2445c] shrink-0" />
              {label}
            </span>
          );
        }
        if (sev === "warning") {
          return (
            <span
              className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700 dark:text-[#fdab3d]"
              title={desc}
            >
              <span className="size-1.5 rounded-full bg-[#fdab3d] shrink-0" />
              {label}
            </span>
          );
        }
        return (
          <span
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400"
            title={desc}
          >
            <span className="size-1.5 rounded-full bg-slate-400 shrink-0" />
            {label}
          </span>
        );
      },
    },
  ];

  return (
    <AppLayout
      title="DVR & Recording"
      headerRight={
        <FilterHeader
          inline
          search={search}
          onSearchChange={(val) => {
            setSearch(val);
            setCurrentPage(1);
          }}
          searchPlaceholder="Search Location, Device ID, Model, IP..."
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
        {/* 1. Top 6 Surveillance KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3 pt-1 pb-0.5">
          <SummaryCard
            title="Total Devices"
            value={totalGw}
            icon={Server}
            color="blue"
            onClick={() => handleCardFilter("All Statuses")}
            active={statusFilter === "All Statuses"}
          />
          <SummaryCard
            title="Recording Active"
            value={recActive}
            icon={CircleDot}
            color="emerald"
            percentage={`${recPct}%`}
            onClick={() => handleCardFilter("Recording")}
            active={statusFilter === "Recording"}
          />
          <SummaryCard
            title="DVR / Camera Issue"
            value={dvrIssue}
            icon={AlertTriangle}
            color="amber"
            percentage={`${dvrIssuePct}%`}
            onClick={() => handleCardFilter("DVR Issue")}
            active={statusFilter === "DVR Issue"}
          />
          <SummaryCard
            title="Offline"
            value={offlineCount}
            icon={AlertCircle}
            color="rose"
            percentage={`${offlinePct}%`}
            onClick={() => handleCardFilter("Offline")}
            active={statusFilter === "Offline"}
          />
          <SummaryCard
            title="Total Cameras"
            value={totalCams}
            icon={Video}
            color="slate"
            footer={
              <div className="flex items-center gap-2.5 text-[11px] font-semibold mt-1">
                <span className="flex items-center gap-1 text-emerald-600 dark:text-[#00c875]">
                  <span className="size-1.5 rounded-full bg-[#00c875]" />
                  {kameraOnline.toLocaleString()} up
                </span>
                <span className="flex items-center gap-1 text-rose-600 dark:text-[#e2445c]">
                  <span className="size-1.5 rounded-full bg-[#e2445c]" />
                  {kameraOffline.toLocaleString()} down
                </span>
              </div>
            }
          />
          <SummaryCard
            title="HDD Storage"
            value={`${storageUsed} / ${storageTotal} TB`}
            icon={HardDrive}
            color="purple"
            percentage={`${storagePct}%`}
          />
        </div>

        {/* 2. DVR & Recording Table */}
        <DataTable
          data={gateways}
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
          className={
            selectedGatewayId ? "min-h-100" : "h-[calc(100vh-215px)] flex-1"
          }
        />

        {/* 3. DVR Device Detail Card */}
        {selectedGatewayId && (
          <div
            ref={detailRef}
            className="pt-2 animate-in fade-in slide-in-from-top-4 duration-300"
          >
            <DVRDeviceDetailCard
              gatewayId={selectedGatewayId}
              onClose={() => {
                setSelectedGateways((prev) => prev.filter((id) => id !== selectedGatewayId));
                setSelectedGatewayId(null);
              }}
              onStatusSync={(gwId, condLabel, gwStatus) => {
                const row = gateways.find((g) => g.id === gwId);
                if (!row) return;
                if (
                  (condLabel && row.condition_label && row.condition_label !== condLabel) ||
                  (gwStatus && row.status && row.status !== gwStatus)
                ) {
                  refetchDashboard();
                }
              }}
            />
          </div>
        )}
      </div>
    </AppLayout>
  );
}
