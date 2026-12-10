"use client";

import React, { useState, useRef, useMemo, useEffect } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import {
  useSLAReport,
  ISLAReportFilters,
  ISLAReportItem,
  exportSLAReportExcelUrl,
  downloadReportFile,
} from "@/store/api/monitoring";
import {
  DataTable,
  ColumnDef,
  FilterHeader,
  IFilterConfig,
  SummaryCard,
  TypeFilterDropdown,
  ClientFilterDropdown,
} from "@/components/ui";
import {
  BarChart2,
  Package,
  Video,
  Wifi,
  Award,
  X,
  ShieldCheck,
  MapPin,
  Server,
  Database,
  AlertTriangle,
  Bell,
  Clock,
  Activity,
  ChevronDown,
  Check,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import { getCurrentMonthPeriodStr } from "@/lib/reportPeriodUtils";
import { SLAReportDetailCard } from "@/components/reports/sla/SLAReportDetailCard";

export default function ReportSLAPage() {
  const [filters, setFilters] = useState<ISLAReportFilters>({
    search: "",
    type: "All Types",
    client: "All Clients",
    date_range: getCurrentMonthPeriodStr(),
    sort_by: undefined,
    sort_dir: "desc",
    page: 1,
    pageSize: 50,
  });

  const handleSort = (colKey: string) => {
    setFilters((prev) => {
      const isSame = prev.sort_by === colKey;
      const nextDir: "asc" | "desc" =
        isSame && prev.sort_dir === "desc" ? "asc" : "desc";
      return {
        ...prev,
        sort_by: colKey,
        sort_dir: nextDir,
        page: 1,
      };
    });
  };

  const renderSortIcon = (colKey: string) => {
    if (filters.sort_by !== colKey) {
      return <ArrowUpDown className="size-3 opacity-35 inline-block ml-1 shrink-0" />;
    }
    return filters.sort_dir === "asc" ? (
      <ArrowUp className="size-3 text-[#0073ea] inline-block ml-1 shrink-0" />
    ) : (
      <ArrowDown className="size-3 text-[#0073ea] inline-block ml-1 shrink-0" />
    );
  };

  const [clientFilter, setClientFilter] = useState("All Clients");
  const [selectedGateways, setSelectedGateways] = useState<string[]>([]);
  const [selectedGatewayId, setSelectedGatewayId] = useState<string | null>(
    null,
  );
  const detailRef = useRef<HTMLDivElement>(null);

  // Fetch real SLA report data from FastAPI backend
  const { data: reportData, isLoading } = useSLAReport(filters);

  const gateways = reportData?.gateways || [];
  const summary = reportData?.summary;
  const pagination = reportData?.pagination;

  const clientOptions = useMemo(() => {
    if (reportData?.client_options && reportData.client_options.length > 0) {
      return reportData.client_options;
    }
    return Array.from(
      new Set(
        gateways
          .map((g) => (g as any).customer || (g as any).client_name)
          .filter((c): c is string => Boolean(c && c !== "-"))
      )
    );
  }, [reportData?.client_options, gateways]);

  const displayedGateways = gateways;

  const handleFilterChange = (key: keyof ISLAReportFilters, value: any) => {
    setFilters((prev) => ({
      ...prev,
      [key]: value,
      page: key === "page" ? value : 1,
    }));
  };

  const handlePageChange = (page: number) => {
    setFilters((prev) => ({ ...prev, page }));
  };

  const handlePageSizeChange = (pageSize: number) => {
    setFilters((prev) => ({ ...prev, pageSize, page: 1 }));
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

  const handleSelectGateway = (gateway: ISLAReportItem) => {
    setSelectedGatewayId(gateway.id);
    setTimeout(() => {
      detailRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    }, 120);
  };

  const [isExporting, setIsExporting] = useState(false);
  const handleExport = async () => {
    try {
      setIsExporting(true);
      const url = exportSLAReportExcelUrl(filters);
      const now = new Date();
      const dd = String(now.getDate()).padStart(2, "0");
      const mm = String(now.getMonth() + 1).padStart(2, "0");
      const yyyy = now.getFullYear();
      const filename = `SLA_REPORT_${dd}${mm}${yyyy}.xlsx`;
      await downloadReportFile(url, filename);
    } catch (err) {
      console.error("Export SLA report error:", err);
    } finally {
      setIsExporting(false);
    }
  };

  const isAllSelected =
    gateways.length > 0 &&
    gateways.every((g) => selectedGateways.includes(g.id));

  const activeGateway = useMemo(
    () => gateways.find((g) => g.id === selectedGatewayId) || null,
    [gateways, selectedGatewayId],
  );

  const storageUsedPct = useMemo(() => {
    if (!summary || !summary.total_storage_tb || summary.total_storage_tb <= 0)
      return 0;
    return Math.round(
      (summary.storage_used_tb / summary.total_storage_tb) * 100,
    );
  }, [summary]);

  // Status Badge Helper matching the client visual spec
  const renderStatusBadge = (status: string, muted = false) => {
    if (!status || status === "-" || status === "N/A") {
      return (
        <span className="inline-flex items-center justify-center px-2 py-0.5 text-xs font-semibold text-slate-400 dark:text-slate-500">
          —
        </span>
      );
    }
    if (status === "Not Installed") {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 dark:bg-slate-800/70 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 whitespace-nowrap">
          Not Installed
        </span>
      );
    }
    if (muted) {
      return (
        <span
          title="Last known status before device went offline"
          className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 dark:bg-slate-800/70 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700"
        >
          <span className="size-1.5 rounded-full bg-slate-400 dark:bg-slate-500" />
          {status}
        </span>
      );
    }
    const isOk =
      status === "Online" || status === "Connected" || status === "Working";
    if (isOk) {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60">
          <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
          {status}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800/60">
        <span className="size-1.5 rounded-full bg-rose-500" />
        {status}
      </span>
    );
  };

  // SLA Uptime Pill Badge Helper matching unified 98% threshold
  const renderSlaBadge = (pct: number) => {
    const isAchieved = pct >= 98.0;
    const isWarning = pct >= 95.0 && pct < 98.0;
    return (
      <span
        className={`inline-flex items-center justify-center px-2.5 py-0.5 rounded-full text-xs font-bold tabular-nums border whitespace-nowrap ${
          isAchieved
            ? "bg-[#00c875]/15 text-[#00c875] border-[#00c875]/30"
            : isWarning
              ? "bg-[#fdab3d]/15 text-[#fdab3d] border-[#fdab3d]/30"
              : "bg-[#e2445c]/15 text-[#e2445c] border-[#e2445c]/30"
        }`}
      >
        {pct.toFixed(2)}%
      </span>
    );
  };

  const columns = useMemo<ColumnDef<ISLAReportItem>[]>(
    () => [
      {
        id: "location",
        header: "Location",
        className: "w-[200px] max-w-[200px] border-r border-slate-200/80 dark:border-slate-800/60",
        cell: (gw) => (
          <span
            className="font-semibold text-slate-900 dark:text-white text-xs truncate block max-w-[190px]"
            title={gw.location}
          >
            {gw.location}
          </span>
        ),
      },
      {
        id: "customer",
        header: "Client",
        align: "center",
        className: "w-[110px] max-w-[110px] border-r border-slate-200/80 dark:border-slate-800/60",
        cell: (gw) => (
          <span
            className="text-xs text-slate-600 dark:text-slate-400 font-medium truncate block max-w-[100px]"
            title={gw.customer || "-"}
          >
            {gw.customer || "-"}
          </span>
        ),
      },
      {
        id: "type",
        header: "Type",
        align: "center",
        className: "border-r border-slate-200/80 dark:border-slate-800/60",
        cell: (gw) => {
          const isBlack = (gw.type || "").toLowerCase().includes("hitam");
          return (
            <div className="flex items-center gap-2 justify-center">
              <div
                className={`size-5 rounded flex items-center justify-center shrink-0 border ${
                  isBlack
                    ? "bg-slate-900 border-slate-700 text-white"
                    : "bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-600 text-slate-700"
                }`}
              >
                <div
                  className={`w-3 h-1.5 rounded-xs ${
                    isBlack ? "bg-slate-700" : "bg-white"
                  }`}
                />
              </div>
              <span className="text-slate-700 dark:text-slate-300 text-[11px] font-medium">
                {isBlack ? "Black" : "White"}
              </span>
            </div>
          );
        },
      },

      // --- DEVICE COLUMNS ---
      {
        id: "sb_status",
        header: "Status",
        align: "center",
        className: "bg-blue-500/[0.02] dark:bg-blue-500/[0.03] border-r border-blue-100/60 dark:border-blue-950/40",
        cell: (gw) => renderStatusBadge(gw.smartbox_status),
      },
      {
        id: "sb_uptime",
        header: "Uptime",
        align: "center",
        className:
          "bg-blue-500/[0.02] dark:bg-blue-500/[0.03] border-r-2 border-r-blue-300 dark:border-r-blue-700/80",
        cell: (gw) => (
          <span
            className={`text-xs font-bold tabular-nums whitespace-nowrap ${
              gw.smartbox_uptime_pct >= 98
                ? "text-[#00c875]"
                : gw.smartbox_uptime_pct >= 95
                  ? "text-[#fdab3d]"
                  : "text-[#e2445c]"
            }`}
          >
            {gw.smartbox_uptime_pct.toFixed(1)}%
          </span>
        ),
      },

      // --- DVR COLUMNS ---
      {
        id: "dvr_status",
        header: "Status",
        align: "center",
        className: "bg-emerald-500/[0.02] dark:bg-emerald-500/[0.03] border-r border-emerald-100/60 dark:border-emerald-950/40",
        cell: (gw) => renderStatusBadge(gw.dvr_status, gw.smartbox_status !== "Online"),
      },
      {
        id: "dvr_uptime",
        header: "Uptime",
        align: "center",
        className:
          "bg-emerald-500/[0.02] dark:bg-emerald-500/[0.03] border-r-2 border-r-emerald-300 dark:border-r-emerald-700/80",
        cell: (gw) =>
          gw.dvr_uptime_pct == null ? (
            <span className="text-xs font-semibold text-slate-400 dark:text-slate-500">-</span>
          ) : (
            <span
              className={`text-xs font-bold tabular-nums whitespace-nowrap ${
                gw.dvr_uptime_pct >= 98
                  ? "text-[#00c875]"
                  : gw.dvr_uptime_pct >= 95
                    ? "text-[#fdab3d]"
                    : "text-[#e2445c]"
              }`}
            >
              {gw.dvr_uptime_pct.toFixed(1)}%
            </span>
          ),
      },

      // --- NETWORK COLUMNS ---
      {
        id: "net_status",
        header: "Status",
        align: "center",
        className: "bg-purple-500/[0.02] dark:bg-purple-500/[0.03] border-r border-purple-100/60 dark:border-purple-950/40",
        cell: (gw) => renderStatusBadge(gw.network_status, gw.smartbox_status !== "Online"),
      },
      {
        id: "net_uptime",
        header: "Uptime",
        align: "center",
        className:
          "bg-purple-500/[0.02] dark:bg-purple-500/[0.03] border-r-2 border-r-purple-300 dark:border-r-purple-700/80",
        cell: (gw) => (
          <span
            className={`text-xs font-bold tabular-nums whitespace-nowrap ${
              gw.network_uptime_pct >= 98
                ? "text-[#00c875]"
                : gw.network_uptime_pct >= 95
                  ? "text-[#fdab3d]"
                  : "text-[#e2445c]"
            }`}
          >
            {gw.network_uptime_pct.toFixed(1)}%
          </span>
        ),
      },

      // --- SLA COLUMNS ---
      {
        id: "sla_uptime",
        header: "Uptime",
        align: "center",
        className: "bg-amber-500/[0.02] dark:bg-amber-500/[0.03] border-r border-amber-100/60 dark:border-amber-950/40",
        cell: (gw) => renderSlaBadge(gw.sla_uptime_pct),
      },
      {
        id: "sla_fail",
        header: "Failure Rate",
        align: "center",
        className: "bg-amber-500/[0.02] dark:bg-amber-500/[0.03] border-r-2 border-r-amber-300 dark:border-r-amber-700/80",
        cell: (gw) => (
          <span
            className={`text-xs font-bold tabular-nums whitespace-nowrap ${
              gw.sla_failure_rate_pct > 2.0 ? "text-[#e2445c]" : "text-slate-500 dark:text-slate-400"
            }`}
          >
            {gw.sla_failure_rate_pct.toFixed(2)}%
          </span>
        ),
      },
    ],
    [],
  );

  // Multi-Level Grouped Header Row (Unified Order + Sortable Columns)
  const customHeaderRow = (
    <>
      <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-[#0e1628] text-xs font-bold select-none">
        <th
          rowSpan={2}
          className="w-10 px-3 text-center border-r border-slate-200/80 dark:border-slate-800"
        >
          <input
            type="checkbox"
            checked={isAllSelected}
            onChange={toggleSelectAll}
            className="rounded border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[#0073ea] focus:ring-[#0073ea] size-3.5 cursor-pointer"
          />
        </th>
        <th
          rowSpan={2}
          onClick={() => handleSort("location")}
          className="py-3 px-3.5 text-left border-r border-slate-200/80 dark:border-slate-800 text-slate-900 dark:text-white w-[200px] max-w-[200px] cursor-pointer hover:bg-slate-200/50 dark:hover:bg-slate-800/60"
        >
          Location{renderSortIcon("location")}
        </th>
        <th
          rowSpan={2}
          onClick={() => handleSort("customer")}
          className="py-3 px-3 text-center border-r border-slate-200/80 dark:border-slate-800 whitespace-nowrap text-slate-900 dark:text-white w-[110px] max-w-[110px] cursor-pointer hover:bg-slate-200/50 dark:hover:bg-slate-800/60"
        >
          Client{renderSortIcon("customer")}
        </th>
        <th
          rowSpan={2}
          onClick={() => handleSort("type")}
          className="py-3 px-3 text-center border-r border-slate-200/80 dark:border-slate-800 whitespace-nowrap text-slate-900 dark:text-white cursor-pointer hover:bg-slate-200/50 dark:hover:bg-slate-800/60"
        >
          Type{renderSortIcon("type")}
        </th>

        {/* Group: Device (Blue Theme) */}
        <th
          colSpan={2}
          className="py-2.5 px-3 text-center border-r-2 border-r-blue-300 dark:border-r-blue-700/80 bg-[#edf5ff] dark:bg-[#0c1e3d] text-blue-700 dark:text-blue-300 font-bold border-b border-b-blue-200 dark:border-b-blue-800/60"
        >
          <div className="flex items-center justify-center gap-1.5">
            <Package className="size-4" />
            <span>Device</span>
          </div>
        </th>

        {/* Group: DVR (Green Theme) */}
        <th
          colSpan={2}
          className="py-2.5 px-3 text-center border-r-2 border-r-emerald-300 dark:border-r-emerald-700/80 bg-[#eefbf3] dark:bg-[#072414] text-emerald-700 dark:text-emerald-300 font-bold border-b border-b-emerald-200 dark:border-b-emerald-800/60"
        >
          <div className="flex items-center justify-center gap-1.5">
            <Video className="size-4" />
            <span>DVR</span>
          </div>
        </th>

        {/* Group: Cellular (Purple Theme) */}
        <th
          colSpan={2}
          className="py-2.5 px-3 text-center border-r-2 border-r-purple-300 dark:border-r-purple-700/80 bg-[#f7f0ff] dark:bg-[#1a0f30] text-purple-700 dark:text-purple-300 font-bold border-b border-b-purple-200 dark:border-b-purple-800/60"
        >
          <div className="flex items-center justify-center gap-1.5">
            <Wifi className="size-4" />
            <span>Cellular</span>
          </div>
        </th>

        {/* Group: SLA (Gold Theme) */}
        <th
          colSpan={2}
          className="py-2.5 px-3 text-center bg-[#fffbeb] dark:bg-[#261d07] text-amber-800 dark:text-amber-300 font-bold border-b border-b-amber-200 dark:border-b-amber-800/60 border-r-2 border-r-amber-300 dark:border-r-amber-700/80"
        >
          <div className="flex items-center justify-center gap-1.5">
            <Award className="size-4" />
            <span>SLA</span>
          </div>
        </th>
      </tr>

      {/* Level 2 Sub-Headers */}
      <tr className="border-b border-slate-200/80 dark:border-slate-800/80 text-[11px] font-semibold text-slate-700 dark:text-slate-300 select-none">
        {/* Device */}
        <th
          onClick={() => handleSort("smartbox_status")}
          className="py-2 px-2.5 text-center bg-[#f4f8ff] dark:bg-[#08152b] border-r border-blue-200 dark:border-blue-900/40 cursor-pointer hover:brightness-95 whitespace-nowrap"
        >
          Status{renderSortIcon("smartbox_status")}
        </th>
        <th
          onClick={() => handleSort("smartbox_uptime_pct")}
          className="py-2 px-2.5 text-center bg-[#f4f8ff] dark:bg-[#08152b] border-r-2 border-r-blue-300 dark:border-r-blue-700/80 cursor-pointer hover:brightness-95 whitespace-nowrap"
        >
          Uptime{renderSortIcon("smartbox_uptime_pct")}
        </th>

        {/* DVR */}
        <th
          onClick={() => handleSort("dvr_status")}
          className="py-2 px-2.5 text-center bg-[#f4fdf7] dark:bg-[#041a0d] border-r border-emerald-200 dark:border-emerald-900/40 cursor-pointer hover:brightness-95 whitespace-nowrap"
        >
          Status{renderSortIcon("dvr_status")}
        </th>
        <th
          onClick={() => handleSort("dvr_uptime_pct")}
          className="py-2 px-2.5 text-center bg-[#f4fdf7] dark:bg-[#041a0d] border-r-2 border-r-emerald-300 dark:border-r-emerald-700/80 cursor-pointer hover:brightness-95 whitespace-nowrap"
        >
          Uptime{renderSortIcon("dvr_uptime_pct")}
        </th>

        {/* Network */}
        <th
          onClick={() => handleSort("network_status")}
          className="py-2 px-2.5 text-center bg-[#faf5ff] dark:bg-[#140b24] border-r border-purple-200 dark:border-purple-900/40 cursor-pointer hover:brightness-95 whitespace-nowrap"
        >
          Status{renderSortIcon("network_status")}
        </th>
        <th
          onClick={() => handleSort("network_uptime_pct")}
          className="py-2 px-2.5 text-center bg-[#faf5ff] dark:bg-[#140b24] border-r-2 border-r-purple-300 dark:border-r-purple-700/80 cursor-pointer hover:brightness-95 whitespace-nowrap"
        >
          Uptime{renderSortIcon("network_uptime_pct")}
        </th>

        {/* SLA */}
        <th
          onClick={() => handleSort("sla_uptime_pct")}
          className="py-2 px-2.5 text-center bg-[#fffdf5] dark:bg-[#1c1503] border-r border-amber-200 dark:border-amber-900/40 cursor-pointer hover:brightness-95 whitespace-nowrap"
        >
          Uptime{renderSortIcon("sla_uptime_pct")}
        </th>
        <th
          onClick={() => handleSort("sla_failure_rate_pct")}
          className="py-2 px-2.5 text-center bg-[#fffdf5] dark:bg-[#1c1503] border-r-2 border-r-amber-300 dark:border-r-amber-700/80 cursor-pointer hover:brightness-95 whitespace-nowrap"
        >
          Failure Rate{renderSortIcon("sla_failure_rate_pct")}
        </th>
      </tr>
    </>
  );

  return (
    <AppLayout
      title="Report SLA"
      headerRight={
        <FilterHeader
          inline
          search={filters.search || ""}
          onSearchChange={(val) => handleFilterChange("search", val)}
          searchPlaceholder="Search Device ID / Location..."
          actions={
            <div className="flex items-center gap-2">
              <ClientFilterDropdown
                value={clientFilter}
                onChange={(val) => {
                  setClientFilter(val);
                  handleFilterChange("client", val);
                }}
                options={clientOptions}
              />
              <TypeFilterDropdown
                value={filters.type || "All Types"}
                onChange={(val) => handleFilterChange("type", val)}
              />
            </div>
          }
          timeframe={filters.date_range || getCurrentMonthPeriodStr()}
          onDateRangeChange={(range) => handleFilterChange("date_range", range)}
          onExportClick={handleExport}
          exportLoading={isExporting}
        />
      }
    >
      <div className="w-full flex-1 flex flex-col min-h-0 font-sans transition-colors pb-2">
        {/* Executive Period Summary Cards (2 Baris x 4 Kolom) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-slate-50 dark:bg-slate-900/40 border-b pb-2 border-slate-200/80 dark:border-slate-800/80 shrink-0">
          {/* Row 1 / Card 1: Total Devices */}
          <SummaryCard
            title="Total Devices"
            value={summary?.total_gateways ?? 0}
            icon={Package}
            color="blue"
          />

          {/* Row 1 / Card 2: Device Status */}
          <SummaryCard icon={Server} color="emerald">
            <div>
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block mb-1">
                Device Status
              </span>
              <div className="flex items-center gap-2.5">
                {/* Online Column */}
                <div>
                  <div className="flex items-baseline gap-1">
                    <span className="text-xl sm:text-2xl font-black text-[#00c875] tracking-tight leading-none">
                      {summary?.device_online_count ?? 0}
                    </span>
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      Online
                    </span>
                  </div>
                  <div className="text-[11px] font-semibold text-[#00c875] mt-0.5">
                    (
                    {summary && summary.total_gateways > 0
                      ? (
                          (summary.device_online_count /
                            summary.total_gateways) *
                          100
                        ).toFixed(1)
                      : "0.0"}
                    %)
                  </div>
                </div>

                {/* Vertical Divider */}
                <div className="w-[1.5px] h-8 bg-slate-300 dark:bg-slate-700 mx-1 shrink-0" />

                {/* Offline Column */}
                <div>
                  <div className="flex items-baseline gap-1">
                    <span className="text-xl sm:text-2xl font-black text-[#e2445c] tracking-tight leading-none">
                      {summary?.device_offline_count ?? 0}
                    </span>
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      Offline
                    </span>
                  </div>
                  <div className="text-[11px] font-semibold text-[#e2445c] mt-0.5">
                    (
                    {summary && summary.total_gateways > 0
                      ? (
                          (summary.device_offline_count /
                            summary.total_gateways) *
                          100
                        ).toFixed(1)
                      : "0.0"}
                    %)
                  </div>
                </div>
              </div>
            </div>
          </SummaryCard>

          {/* Row 1 / Card 3: Total Cameras */}
          <SummaryCard icon={Video} color="cyan">
            <div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-xl sm:text-2xl font-black tracking-tight text-[#0073ea] dark:text-[#0091ff] leading-none">
                  {summary?.total_cameras?.toLocaleString() ?? 0}
                </span>
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  Total Cameras
                </span>
              </div>
              <div className="flex items-center gap-3 text-xs font-semibold mt-1.5">
                <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                  <span className="size-2 rounded-full bg-[#00c875]" />
                  <span>
                    {summary?.cameras_online?.toLocaleString() ?? 0} Online
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                  <span className="size-2 rounded-full bg-[#e2445c]" />
                  <span>
                    {summary?.cameras_offline?.toLocaleString() ?? 0} Offline
                  </span>
                </div>
              </div>
            </div>
          </SummaryCard>

          {/* Row 1 / Card 4: Total Storage (Strictly TB) */}
          <SummaryCard icon={Database} color="purple">
            <div className="w-full">
              <div className="flex items-baseline gap-1.5">
                <span className="text-xl sm:text-2xl font-black tracking-tight text-purple-600 dark:text-purple-400 leading-none tabular-nums">
                  {summary?.total_storage_tb
                    ? `${summary.total_storage_tb.toLocaleString(undefined, { maximumFractionDigits: 1 })} TB`
                    : "0 TB"}
                </span>
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  Total Storage
                </span>
              </div>
              <div className="text-[11px] font-bold text-purple-600 dark:text-purple-400 mt-1 tabular-nums">
                {storageUsedPct}% Used
                {summary?.storage_used_tb
                  ? ` · ${summary.storage_used_tb.toLocaleString(undefined, { maximumFractionDigits: 1 })} TB`
                  : ""}
              </div>
              <div className="mt-1 w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-purple-600 dark:bg-purple-500 transition-all duration-500"
                  style={{
                    width: `${Math.min(100, Math.max(0, storageUsedPct))}%`,
                  }}
                />
              </div>
            </div>
          </SummaryCard>

          {/* Row 2 / Card 5: Average SLA */}
          <SummaryCard
            title="Average SLA"
            value={`${summary ? summary.avg_sla_uptime.toFixed(2) : "100.00"}%`}
            icon={Award}
            color="purple"
          />

          {/* Row 2 / Card 6: Failure Rate */}
          <SummaryCard
            title="Failure Rate"
            value={`${summary ? summary.avg_sla_failure_rate.toFixed(2) : "0.00"}%`}
            icon={AlertTriangle}
            color="rose"
          />

          {/* Row 2 / Card 7: Incident Count */}
          <SummaryCard
            title="Incident Count"
            value={
              summary?.total_incidents
                ? summary.total_incidents.toLocaleString()
                : 0
            }
            icon={Bell}
            color="amber"
          />

          {/* Row 2 / Card 8: MTTR & MTBF */}
          <SummaryCard icon={Clock} color="indigo">
            <div>
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block mb-1">
                MTTR &amp; MTBF
              </span>
              <div className="flex items-center gap-2.5">
                {/* MTTR Column */}
                <div className="flex items-baseline gap-1">
                  <span className="text-xl sm:text-2xl font-black text-indigo-600 dark:text-indigo-400 tracking-tight leading-none tabular-nums">
                    {summary?.mttr_formatted || "0m"}
                  </span>
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    MTTR
                  </span>
                </div>

                {/* Vertical Divider */}
                <div className="w-[1.5px] h-6 bg-slate-300 dark:bg-slate-700 mx-1 shrink-0" />

                {/* MTBF Column */}
                <div className="flex items-baseline gap-1">
                  <span className="text-xl sm:text-2xl font-black text-indigo-600 dark:text-indigo-400 tracking-tight leading-none tabular-nums">
                    {summary?.mtbf_formatted || "0h"}
                  </span>
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    MTBF
                  </span>
                </div>
              </div>
            </div>
          </SummaryCard>
        </div>

        {/* Global DataTable */}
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
          currentPage={filters.page || 1}
          pageSize={filters.pageSize || 50}
          onPageChange={handlePageChange}
          onPageSizeChange={handlePageSizeChange}
          customHeaderRow={customHeaderRow}
          isLoading={isLoading}
          className={
            selectedGatewayId ? "min-h-125" : "h-[calc(100vh-140px)] flex-1"
          }
        />

        {/* Detail Performa Gateway SLA (Muncul saat baris diklik) */}
        {selectedGatewayId && (
          <div
            ref={detailRef}
            className="pt-2 animate-in fade-in slide-in-from-top-4 duration-300 pb-2"
          >
            <SLAReportDetailCard
              gatewayId={selectedGatewayId}
              dateRange={filters.date_range}
              onClose={() => setSelectedGatewayId(null)}
            />
          </div>
        )}
      </div>
    </AppLayout>
  );
}
