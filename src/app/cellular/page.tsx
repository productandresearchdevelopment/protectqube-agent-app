"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import {
  useCellularDashboard,
  ICellularGatewayItem,
  exportCellularDashboardExcelUrl,
  downloadReportFile,
} from "@/store/api/monitoring";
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
import { CellularDeviceDetailCard } from "@/components/cellular/CellularDeviceDetailCard";
import {
  Server,
  Check,
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  Signal,
} from "lucide-react";

function getSignalQuality(rsrpStr: string): {
  label: string;
  textClass: string;
  badgeClass: string;
} {
  if (!rsrpStr || rsrpStr === "-") {
    return {
      label: "No Signal",
      textClass: "text-slate-400",
      badgeClass:
        "bg-slate-100 dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700",
    };
  }
  const match = rsrpStr.match(/-?\d+/);
  if (!match) {
    return {
      label: "-",
      textClass: "text-slate-400",
      badgeClass:
        "bg-slate-100 dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700",
    };
  }
  const val = parseInt(match[0], 10);
  if (val >= -85) {
    return {
      label: "Excellent",
      textClass: "text-emerald-600 dark:text-[#00c875]",
      badgeClass:
        "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-[#00c875] border-emerald-200/60 dark:border-emerald-500/25",
    };
  }
  if (val >= -95) {
    return {
      label: "Good",
      textClass: "text-teal-600 dark:text-teal-400",
      badgeClass:
        "bg-teal-50 dark:bg-teal-500/15 text-teal-700 dark:text-teal-400 border-teal-200/60 dark:border-teal-500/25",
    };
  }
  if (val >= -105) {
    return {
      label: "Fair",
      textClass: "text-amber-600 dark:text-[#fdab3d]",
      badgeClass:
        "bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-[#fdab3d] border-amber-200/60 dark:border-amber-500/25",
    };
  }
  return {
    label: "Poor",
    textClass: "text-rose-600 dark:text-[#e2445c]",
    badgeClass:
      "bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-[#e2445c] border-rose-200/60 dark:border-rose-500/25",
  };
}

export default function CellularConnectivityPage() {
  const [search, setSearch] = useState("");
  const [clientFilter, setClientFilter] = useState("All Clients");
  const [typeFilter, setTypeFilter] = useState("All Types");
  const [statusFilter, setStatusFilter] = useState("All Statuses");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sortBy, setSortBy] = useState<string | null>(null);
  const [sortOrder, setSortOrder] = useState<"asc" | "desc" | string | null>(
    null,
  );
  const [selectedGateways, setSelectedGateways] = useState<string[]>([]);
  const [selectedGatewayId, setSelectedGatewayId] = useState<string | null>(
    null,
  );
  const [isExporting, setIsExporting] = useState(false);

  const detailRef = useRef<HTMLDivElement>(null);
  const autoOpenedFromUrlRef = useRef(false);

  // Support `?search=<gateway_id>` deep-link (e.g. from System Health "Check Cellular ↗" button)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const q = params.get("search");
    if (q && q.trim()) {
      setSearch(q.trim());
      setCurrentPage(1);
    }
  }, []);

  const { data: dashboard, refetch: refetchDashboard } = useCellularDashboard({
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

  // Auto-open detail card if arrived via `?search=<id>` and matched a single gateway
  useEffect(() => {
    if (autoOpenedFromUrlRef.current || typeof window === "undefined") return;
    const q = new URLSearchParams(window.location.search).get("search");
    if (q && gateways.length > 0) {
      const exact = gateways.find(
        (g) => g.id.toLowerCase() === q.trim().toLowerCase(),
      );
      const target = exact || (gateways.length === 1 ? gateways[0] : null);
      if (target) {
        autoOpenedFromUrlRef.current = true;
        setSelectedGatewayId(target.id);
        setTimeout(() => {
          detailRef.current?.scrollIntoView({
            behavior: "smooth",
            block: "nearest",
          });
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
          .filter((c): c is string => Boolean(c && c !== "-")),
      ),
    );
  }, [dashboard?.client_options, gateways]);

  const handleExport = async () => {
    try {
      setIsExporting(true);
      const url = exportCellularDashboardExcelUrl({
        search,
        client: clientFilter,
        type: typeFilter,
        status: statusFilter,
      });
      const now = new Date();
      const dd = String(now.getDate()).padStart(2, "0");
      const mm = String(now.getMonth() + 1).padStart(2, "0");
      const yyyy = now.getFullYear();
      await downloadReportFile(
        url,
        `CELLULAR_TELEMETRY_${dd}${mm}${yyyy}.xlsx`,
      );
    } catch (err) {
      console.error("Export cellular error:", err);
    } finally {
      setIsExporting(false);
    }
  };

  const toggleSelectAll = () => {
    if (selectedGateways.length === gateways.length) {
      setSelectedGateways([]);
    } else {
      setSelectedGateways(gateways.map((g) => g.id));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedGateways((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleSelectGateway = (gateway: ICellularGatewayItem) => {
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
    const isCurrent =
      (typeVal === "SmartBox Hitam" &&
        (typeFilter.toLowerCase().includes("hitam") ||
          typeFilter.toLowerCase().includes("black"))) ||
      (typeVal === "SmartBox Putih" &&
        (typeFilter.toLowerCase().includes("putih") ||
          typeFilter.toLowerCase().includes("white")));

    setTypeFilter(isCurrent ? "All Types" : typeVal);
    setCurrentPage(1);
  };

  const hitamTotal = summary?.smartbox_hitam.total ?? 0;
  const hitamOnline = summary?.smartbox_hitam.online ?? 0;
  const hitamOffline = summary?.smartbox_hitam.offline ?? 0;
  const hitamIssue = summary?.smartbox_hitam.degraded ?? 0;

  const putihTotal = summary?.smartbox_putih.total ?? 0;
  const putihOnline = summary?.smartbox_putih.online ?? 0;
  const putihOffline = summary?.smartbox_putih.offline ?? 0;
  const putihIssue = summary?.smartbox_putih.degraded ?? 0;

  const totalCount = summary?.total_gateways ?? 0;
  const connectedCount = summary?.connected ?? summary?.online ?? 0;
  const connectedPct =
    summary?.connected_percent ??
    (totalCount > 0
      ? Math.round((connectedCount / totalCount) * 1000) / 10
      : 0);
  const issueCount = summary?.cellular_issue ?? summary?.degraded ?? 0;
  const issuePct =
    summary?.cellular_issue_percent ??
    (totalCount > 0 ? Math.round((issueCount / totalCount) * 1000) / 10 : 0);
  const offlineCount = summary?.offline ?? 0;
  const offlinePct = summary?.offline_percent ?? 0;

  // 9 Crisp, Scannable Columns (Zero fake offline values, consistent with System Health)
  const columns: ColumnDef<ICellularGatewayItem>[] = [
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
        const isOffline = (item.status || "").toLowerCase().includes("off");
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
      id: "cpu_modem",
      header: "Modem USB",
      align: "center",
      sortable: true,
      sortCycle: ["not_connected", "no_response", "connected", null],
      cell: (item) => {
        const isOffline = (item.status || "").toLowerCase() === "offline";
        if (isOffline) {
          const lastLbl =
            item.cpu_modem && item.cpu_modem !== "-" ? item.cpu_modem : "-";
          return (
            <span
              className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 dark:bg-slate-800/80 text-slate-400 dark:text-slate-500 border border-slate-200 dark:border-slate-700/70 whitespace-nowrap"
              title="Last recorded USB modem status before offline"
            >
              {lastLbl}
            </span>
          );
        }

        const isConnected = item.cpu_modem === "Connected";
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
      id: "provider",
      header: "Provider",
      align: "center",
      cell: (item) => {
        const isOffline = (item.status || "").toLowerCase() === "offline";
        const rawProvider = (item.provider || "").trim();
        const hasValidProvider =
          rawProvider &&
          rawProvider !== "-" &&
          rawProvider !== "No SIM" &&
          rawProvider !== "N/A";

        if (isOffline) {
          return (
            <span
              className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 dark:bg-slate-800/80 text-slate-400 dark:text-slate-500 border border-slate-200 dark:border-slate-700/70"
              title="Last recorded provider before offline"
            >
              {hasValidProvider ? rawProvider : "-"}
            </span>
          );
        }

        const isModemDown =
          item.cpu_modem === "Not Connected" ||
          item.cpu_modem === "No Response";
        const rawSim = (item.sim_status || "").toLowerCase();
        const isSimNotDetected =
          rawSim.includes("not detected") || rawSim.includes("no sim");

        if (isModemDown || isSimNotDetected || !hasValidProvider) {
          const lastProv = (item.last_valid_provider || "").trim();
          const showLast = Boolean(
            lastProv &&
            lastProv !== "-" &&
            lastProv !== "No SIM" &&
            lastProv !== "N/A",
          );
          return (
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 dark:bg-slate-800/80 text-slate-400 dark:text-slate-500 border ${
                showLast
                  ? "border-dashed border-slate-300 dark:border-slate-700"
                  : "border-slate-200 dark:border-slate-700"
              }`}
              title={
                showLast
                  ? "Last known provider before disconnect"
                  : "No SIM detected"
              }
            >
              {showLast ? lastProv : "No SIM"}
            </span>
          );
        }

        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-500/10 text-[#0073ea] dark:text-blue-400 border border-blue-500/20">
            {rawProvider}
          </span>
        );
      },
    },
    {
      id: "sim_status",
      header: "Status SIM",
      align: "center",
      sortable: true,
      defaultSortOrder: "asc",
      cell: (item) => {
        const isOffline = (item.status || "").toLowerCase() === "offline";
        const raw = (item.sim_status || "").trim();
        if (isOffline) {
          return (
            <span
              className="font-mono text-[11px] font-medium text-slate-400 dark:text-slate-500"
              title="Last recorded SIM status before offline"
            >
              {raw && raw !== "-" ? raw : "-"}
            </span>
          );
        }

        const isModemDown =
          item.cpu_modem === "Not Connected" ||
          item.cpu_modem === "No Response";
        const low = raw.toLowerCase();
        const isNoQuota =
          !isModemDown &&
          (low.includes("quota") || (item as any).is_quota_empty);
        const isReady =
          !isModemDown &&
          !isNoQuota &&
          (low.includes("ready") ||
            low.includes("aktif") ||
            low.includes("active") ||
            low.includes("inserted"));
        const displayLabel = isNoQuota
          ? "No Quota"
          : isReady
            ? "Ready"
            : "Not Detected";

        return (
          <span
            className={`font-mono text-xs font-bold ${
              isNoQuota
                ? "text-amber-600 dark:text-[#fdab3d]"
                : isReady
                  ? "text-emerald-600 dark:text-[#00c875]"
                  : "text-rose-600 dark:text-[#e2445c]"
            }`}
          >
            {displayLabel}
          </span>
        );
      },
    },
    {
      id: "signal_rsrp",
      header: "Signal",
      align: "center",
      sortable: true,
      defaultSortOrder: "asc",
      cell: (item) => {
        const isOffline = (item.status || "").toLowerCase() === "offline";
        const rawRsrp = (item.signal_rsrp || "").trim();
        const hasValidRsrp = Boolean(rawRsrp && rawRsrp !== "-");

        if (isOffline) {
          if (!hasValidRsrp) {
            return <span className="font-mono text-xs text-slate-400">-</span>;
          }
          const q = getSignalQuality(rawRsrp);
          return (
            <div
              className="flex flex-col items-center leading-tight"
              title="Last recorded signal before offline"
            >
              <span className="font-mono text-xs font-semibold text-slate-400 dark:text-slate-500">
                {rawRsrp}
              </span>
              <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500">
                {q.label}
              </span>
            </div>
          );
        }

        const isModemDown =
          item.cpu_modem === "Not Connected" ||
          item.cpu_modem === "No Response";
        const rawSim = (item.sim_status || "").toLowerCase();
        const isNoQuota =
          rawSim.includes("quota") || (item as any).is_quota_empty;
        const isDataBlocked =
          isNoQuota || (item as any).data_status === "No Internet";
        const isNoSim =
          !isNoQuota &&
          !rawSim.includes("ready") &&
          !rawSim.includes("aktif") &&
          !rawSim.includes("active");

        if (isModemDown || isNoSim || !hasValidRsrp) {
          const lastRsrp = (item.last_valid_rsrp || "").trim();
          if (lastRsrp && lastRsrp !== "-") {
            return (
              <div
                className="flex flex-col items-center leading-tight"
                title="Last recorded signal before disconnect"
              >
                <span className="font-mono text-xs font-semibold text-slate-400 dark:text-slate-500">
                  {lastRsrp}
                </span>
                <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500">
                  Last
                </span>
              </div>
            );
          }
          return (
            <span className="text-[11px] font-semibold text-slate-400">
              No Signal
            </span>
          );
        }

        const q = getSignalQuality(rawRsrp);
        return (
          <div className="flex flex-col items-center leading-tight">
            <span className={`font-mono text-xs font-bold ${q.textClass}`}>
              {rawRsrp}
            </span>
            <span
              className={`text-[10px] font-semibold ${
                isDataBlocked
                  ? "text-rose-600 dark:text-[#e2445c]"
                  : q.textClass
              }`}
            >
              {isDataBlocked ? "No Internet" : q.label}
            </span>
          </div>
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
          (isOffline ? "Last Cellular Normal" : "Connected");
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
      title="Cellular"
      headerRight={
        <FilterHeader
          inline
          search={search}
          onSearchChange={(val) => {
            setSearch(val);
            setCurrentPage(1);
          }}
          searchPlaceholder="Search Device ID or Location..."
          onExportClick={handleExport}
          exportLoading={isExporting}
          exportLabel="Export Excel"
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
        {/* 1. Top Summary Metric Cards (Connected + Cellular Issue + Offline = Total Devices) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3 pt-1 pb-0.5">
          <SummaryCard
            title="Total Devices"
            value={totalCount}
            icon={Server}
            color="blue"
            onClick={() => handleCardFilter("All Statuses")}
            active={statusFilter === "All Statuses"}
          />
          <SummaryCard
            title="Connected"
            value={connectedCount}
            icon={Check}
            color="emerald"
            percentage={`${connectedPct}%`}
            onClick={() => handleCardFilter("Connected")}
            active={statusFilter === "Connected"}
          />
          <SummaryCard
            title="Cellular Issue"
            value={issueCount}
            icon={Signal}
            color="amber"
            percentage={`${issuePct}%`}
            onClick={() => handleCardFilter("Cellular Issue")}
            active={statusFilter === "Cellular Issue"}
          />
          <SummaryCard
            title="Offline"
            value={offlineCount}
            icon={AlertTriangle}
            color="rose"
            percentage={`${offlinePct}%`}
            onClick={() => handleCardFilter("Offline")}
            active={statusFilter === "Offline"}
          />
          <SummaryCard
            title="SmartBox Black"
            value={hitamTotal}
            deviceType="hitam"
            color="slate"
            onClick={() => handleTypeCardFilter("SmartBox Hitam")}
            active={
              typeFilter.toLowerCase().includes("hitam") ||
              typeFilter.toLowerCase().includes("black")
            }
            breakdown={{
              healthy: hitamOnline,
              warning: hitamIssue,
              critical: hitamOffline,
            }}
          />
          <SummaryCard
            title="SmartBox White"
            value={putihTotal}
            deviceType="putih"
            color="slate"
            onClick={() => handleTypeCardFilter("SmartBox Putih")}
            active={
              typeFilter.toLowerCase().includes("putih") ||
              typeFilter.toLowerCase().includes("white")
            }
            breakdown={{
              healthy: putihOnline,
              warning: putihIssue,
              critical: putihOffline,
            }}
          />
        </div>

        {/* 2. Cellular Devices Table */}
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

        {/* 3. Cellular Device Detail Section */}
        {selectedGatewayId && (
          <div
            ref={detailRef}
            className="pt-2 animate-in fade-in slide-in-from-top-4 duration-300"
          >
            <CellularDeviceDetailCard
              gatewayId={selectedGatewayId}
              onClose={() => setSelectedGatewayId(null)}
              onStatusSync={(gwId, condLabel, gwStatus) => {
                const row = gateways.find((g) => g.id === gwId);
                if (!row) return;
                if (
                  (condLabel &&
                    row.condition_label &&
                    row.condition_label !== condLabel) ||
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
