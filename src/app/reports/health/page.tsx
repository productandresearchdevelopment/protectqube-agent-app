"use client";

import React, { useState, useRef, useMemo, useEffect } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import {
  useHealthReport,
  IHealthReportFilters,
  IHealthReportItem,
  exportHealthReportExcelUrl,
  downloadReportFile,
} from "@/store/api/monitoring";
import {
  DataTable,
  ColumnDef,
  FilterHeader,
  IFilterConfig,
  TypeFilterDropdown,
  ClientFilterDropdown,
} from "@/components/ui";
import { HealthReportDetailCard } from "@/components/reports/health/HealthReportDetailCard";
import { ArrowUpDown, ArrowUp, ArrowDown } from "lucide-react";
import { getCurrentMonthPeriodStr } from "@/lib/reportPeriodUtils";

export default function ReportHealthPage() {
  const [filters, setFilters] = useState<IHealthReportFilters>({
    search: "",
    type: "All Types",
    client: "All Clients",
    date_range: getCurrentMonthPeriodStr(),
    sort_by: undefined,
    sort_dir: "desc",
    page: 1,
    pageSize: 50,
  });

  const [selectedGateways, setSelectedGateways] = useState<string[]>([]);
  const [selectedGatewayId, setSelectedGatewayId] = useState<string | null>(
    null,
  );

  const detailRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const q = params.get("search");
    if (q && q.trim()) {
      setFilters((prev) => ({ ...prev, search: q.trim(), page: 1 }));
      setSelectedGatewayId(q.trim());
    }
  }, []);

  // Fetch real-time telemetry from Python backend (FastAPI)
  const { data: reportData, isLoading } = useHealthReport(filters);

  const gateways = reportData?.gateways || [];
  const pagination = reportData?.pagination;
  const clientOptions = reportData?.client_options || [];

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

  const handleFilterChange = (key: keyof IHealthReportFilters, value: any) => {
    setFilters((prev) => ({
      ...prev,
      [key]: value,
      page: key === "page" ? value : 1, // Reset to page 1 on filter changes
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

  const handleSelectGateway = (gateway: IHealthReportItem) => {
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
      const url = exportHealthReportExcelUrl(filters);
      const now = new Date();
      const dd = String(now.getDate()).padStart(2, "0");
      const mm = String(now.getMonth() + 1).padStart(2, "0");
      const yyyy = now.getFullYear();
      const filename = `HEALTH_REPORT_${dd}${mm}${yyyy}.xlsx`;
      await downloadReportFile(url, filename);
    } catch (err) {
      console.error("Export health report error:", err);
    } finally {
      setIsExporting(false);
    }
  };

  const isAllSelected =
    gateways.length > 0 &&
    gateways.every((g) => selectedGateways.includes(g.id));

  // Global FilterHeader configs
  const filterConfigs: IFilterConfig[] = [
    {
      id: "type",
      value: filters.type || "All Types",
      onChange: (val) => handleFilterChange("type", val),
      options: [
        { label: "All Types", value: "All Types" },
        { label: "SmartBox Black", value: "SmartBox Hitam" },
        { label: "SmartBox White", value: "SmartBox Putih" },
      ],
    },
  ];

  // Helper colors
  const getLoadBarColor = (pct: number) => {
    if (pct >= 80) return "bg-[#e2445c]";
    if (pct >= 60) return "bg-[#fdab3d]";
    return "bg-[#00c875]";
  };

  const getSdStatusBadge = (status: string) => {
    if (status === "Good") {
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-[#00c875] border border-emerald-500/25">
          Good
        </span>
      );
    }
    if (status === "Warning" || status === "Caution") {
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-[#fdab3d] border border-amber-500/25">
          Warning
        </span>
      );
    }
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/15 text-[#e2445c] border border-rose-500/25">
        Critical
      </span>
    );
  };

  // Table Columns Definition matching report structure
  const columns = useMemo<ColumnDef<IHealthReportItem>[]>(
    () => [
      {
        id: "location",
        header: "Location",
        className: "w-[200px] max-w-[200px] border-r border-slate-200/80 dark:border-slate-800/60",
        cell: (gw) => (
          <span
            className="font-semibold text-slate-900 dark:text-white truncate block max-w-[190px]"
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
        className: "border-r border-slate-200/80 dark:border-slate-800/60 w-[110px] max-w-[110px]",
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
        id: "tipe",
        header: "Type",
        className: "border-r border-slate-200/60 dark:border-slate-800/60",
        cell: (gw) => {
          const isBlack = gw.type.includes("Hitam");
          return (
            <div className="flex items-center gap-2">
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
              <span className="text-slate-700 dark:text-slate-300 text-[11px]">
                {isBlack ? "Black" : "White"}
              </span>
            </div>
          );
        },
      },
      // Group 1: Avg RAM (Single Avg % column - placed after Type)
      {
        id: "ram_avg",
        header: "Avg RAM",
        align: "center",
        className:
          "bg-teal-500/[0.025] dark:bg-teal-500/[0.04] border-r-2 border-r-teal-300 dark:border-r-teal-700/80",
        cell: (gw) => (
          <span
            className={`font-bold whitespace-nowrap tabular-nums ${
              gw.ram_avg >= 85
                ? "text-[#e2445c]"
                : gw.ram_avg >= 70
                  ? "text-[#fdab3d]"
                  : "text-slate-800 dark:text-slate-200"
            }`}
          >
            {gw.ram_avg}%
          </span>
        ),
      },
      // Group 2: CPU (Avg Usage % & Avg Temp °C)
      {
        id: "cpu_avg",
        header: "Avg Usage",
        align: "center",
        className: "bg-blue-500/[0.025] dark:bg-blue-500/[0.04]",
        cell: (gw) => (
          <span
            className={`font-bold whitespace-nowrap tabular-nums ${
              gw.cpu_avg >= 80
                ? "text-[#e2445c]"
                : gw.cpu_avg >= 60
                  ? "text-[#fdab3d]"
                  : "text-slate-800 dark:text-slate-200"
            }`}
          >
            {gw.cpu_avg}%
          </span>
        ),
      },
      {
        id: "temp_avg",
        header: "Avg Temp",
        align: "center",
        className:
          "bg-blue-500/[0.025] dark:bg-blue-500/[0.04] border-r-2 border-r-blue-300 dark:border-r-blue-700/80",
        cell: (gw) => (
          <span
            className={`font-bold whitespace-nowrap tabular-nums ${
              gw.temp_avg >= 70
                ? "text-[#e2445c]"
                : gw.temp_avg >= 60
                  ? "text-[#fdab3d]"
                  : "text-[#00c875]"
            }`}
          >
            {gw.temp_avg}&deg;C
          </span>
        ),
      },
      // Group 3: Storage (Avg Usage % & Health %)
      {
        id: "sd_usage_avg",
        header: "Avg Usage",
        align: "center",
        className: "bg-amber-500/[0.025] dark:bg-amber-500/[0.04]",
        cell: (gw) => (
          <span
            className={`font-bold whitespace-nowrap tabular-nums ${
              gw.sd_avg >= 90
                ? "text-[#e2445c]"
                : gw.sd_avg >= 75
                  ? "text-[#fdab3d]"
                  : "text-slate-800 dark:text-slate-200"
            }`}
          >
            {gw.sd_avg}%
          </span>
        ),
      },
      {
        id: "sd_wear_level",
        header: "Health",
        align: "center",
        className:
          "bg-amber-500/[0.025] dark:bg-amber-500/[0.04] border-r-2 border-r-amber-300 dark:border-r-amber-700/80",
        cell: (gw) => (
          <div className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap">
            <span
              className={`font-bold tabular-nums ${
                gw.sd_life_pct < 75
                  ? "text-[#e2445c]"
                  : gw.sd_life_pct < 90
                    ? "text-[#fdab3d]"
                    : "text-[#00c875]"
              }`}
            >
              {gw.sd_life_pct}%
            </span>
            {getSdStatusBadge(gw.sd_health_status)}
          </div>
        ),
      },
      // Group 4: Device (Uptime & Downtime) - Placed right before UPTIME
      {
        id: "uptime",
        header: "Uptime",
        align: "center",
        className: "bg-indigo-500/[0.025] dark:bg-indigo-500/[0.04]",
        cell: (gw) => (
          <span className="font-bold text-[#00c875] whitespace-nowrap tabular-nums">
            {gw.uptime_duration || "0m"}
          </span>
        ),
      },
      {
        id: "downtime",
        header: "Downtime",
        align: "center",
        className:
          "bg-indigo-500/[0.025] dark:bg-indigo-500/[0.04] border-r-2 border-r-indigo-300 dark:border-r-indigo-700/80",
        cell: (gw) => {
          const down = gw.downtime_duration || "0m";
          const isZero =
            down === "0m" || down === "0s" || down === "0h 00m" || down === "-";
          return (
            <span
              className={`font-bold whitespace-nowrap tabular-nums ${
                !isZero
                  ? "text-[#e2445c]"
                  : "text-slate-400"
              }`}
            >
              {down}
            </span>
          );
        },
      },
      // Individual Trailing Column: SLA (Apple Purple Group)
      {
        id: "sla",
        header: "SLA",
        align: "center",
        className:
          "bg-purple-500/[0.025] dark:bg-purple-500/[0.04] border-r-2 border-r-purple-300 dark:border-r-purple-700/80",
        cell: (gw) => {
          const rawSla = gw.sla !== undefined ? gw.sla : gw.uptime_pct;
          const finalSla = Number(Number(rawSla ?? 100).toFixed(1));
          const isAchieved = finalSla >= 98.0;
          const isWarning = finalSla >= 95.0 && finalSla < 98.0;

          return (
            <div className="flex items-center justify-center">
              <span
                className={`inline-flex items-center justify-center px-2.5 py-0.5 rounded-full font-bold text-xs font-mono border whitespace-nowrap ${
                  isAchieved
                    ? "bg-[#00c875]/15 text-[#00c875] border-[#00c875]/30"
                    : isWarning
                      ? "bg-[#fdab3d]/15 text-[#fdab3d] border-[#fdab3d]/30"
                      : "bg-[#e2445c]/15 text-[#e2445c] border-[#e2445c]/30"
                }`}
              >
                {finalSla}%
              </span>
            </div>
          );
        },
      },
    ],
    [],
  );

  // Grouped Multi-level 2-Tier Header for DataTable
  const customHeaderRow = (
    <>
      <tr className="border-b border-slate-200/80 dark:border-slate-800/80 bg-slate-100 dark:bg-[#0e1628] text-slate-700 dark:text-slate-200 font-semibold text-xs">
        <th
          rowSpan={2}
          className="py-2.5 px-3 w-10 text-center border-r border-slate-200/60 dark:border-slate-800/60"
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
          className="py-2.5 px-3.5 text-left border-r border-slate-200/60 dark:border-slate-800/60 w-[200px] max-w-[200px] cursor-pointer hover:bg-slate-200/50 dark:hover:bg-slate-800/60 select-none"
        >
          Location{renderSortIcon("location")}
        </th>
        <th
          rowSpan={2}
          onClick={() => handleSort("customer")}
          className="py-2.5 px-3 text-center border-r border-slate-200/60 dark:border-slate-800/60 whitespace-nowrap bg-slate-100 dark:bg-[#0e1628] w-[110px] max-w-[110px] cursor-pointer hover:bg-slate-200/50 dark:hover:bg-slate-800/60 select-none"
        >
          Client{renderSortIcon("customer")}
        </th>
        <th
          rowSpan={2}
          onClick={() => handleSort("type")}
          className="py-2.5 px-3 whitespace-nowrap border-r border-slate-200/60 dark:border-slate-800/60 cursor-pointer hover:bg-slate-200/50 dark:hover:bg-slate-800/60 select-none"
        >
          Type{renderSortIcon("type")}
        </th>

        {/* Group 1: Avg RAM (Single Avg % column - placed after Type) */}
        <th
          rowSpan={2}
          onClick={() => handleSort("ram_avg")}
          className="py-2.5 px-3 text-center whitespace-nowrap border-r-2 border-r-teal-300 dark:border-r-teal-700 font-bold text-teal-900 dark:text-teal-200 bg-[#e6fbf5] dark:bg-[#062422] cursor-pointer hover:brightness-95 select-none"
        >
          Avg RAM{renderSortIcon("ram_avg")}
        </th>

        {/* Group 2: CPU (Avg Usage % + Avg Temp °C) */}
        <th
          colSpan={2}
          className="py-2 px-3 text-center border-r-2 border-r-blue-300 dark:border-r-blue-700 font-bold text-blue-900 dark:text-blue-200 bg-[#edf4ff] dark:bg-[#0c1e3d] border-b border-b-blue-200 dark:border-b-blue-800/60"
        >
          CPU
        </th>

        {/* Group 3: Storage (Avg Usage % + Health %) */}
        <th
          colSpan={2}
          className="py-2 px-3 text-center border-r-2 border-r-amber-300 dark:border-r-amber-700 font-bold text-amber-900 dark:text-amber-200 bg-[#fffbeb] dark:bg-[#261705] border-b border-b-amber-200 dark:border-b-amber-800/60"
        >
          Storage
        </th>

        {/* Group 4: Device (Apple Indigo Group) - Right before UPTIME */}
        <th
          colSpan={2}
          className="py-2 px-3 text-center border-r-2 border-r-indigo-300 dark:border-r-indigo-700 font-bold text-indigo-900 dark:text-indigo-200 bg-[#eef2ff] dark:bg-[#1a1c3d] border-b border-b-indigo-200 dark:border-b-indigo-800/60"
        >
          Device
        </th>

        {/* Individual Trailing Column: UPTIME / SLA (Apple Purple Group) */}
        <th
          rowSpan={2}
          onClick={() => handleSort("sla")}
          className="py-2.5 px-4 text-center whitespace-nowrap border-r-2 border-r-purple-300 dark:border-r-purple-700 font-bold bg-[#f5f0ff] dark:bg-[#1a0f30] text-purple-900 dark:text-purple-200 cursor-pointer hover:brightness-95 select-none"
        >
          UPTIME{renderSortIcon("sla")}
        </th>
      </tr>

      {/* Level 2 Sub-headers */}
      <tr className="border-b border-slate-200/80 dark:border-slate-800/80 text-[11px] font-semibold">
        {/* Under CPU (Blue Sub-headers: Avg Usage + Avg Temp) */}
        <th
          onClick={() => handleSort("cpu_avg")}
          className="py-2 px-2.5 text-center text-blue-900 dark:text-blue-200 bg-[#f4f8ff] dark:bg-[#08152b] border-r border-blue-200/60 dark:border-blue-900/50 cursor-pointer hover:brightness-95 select-none whitespace-nowrap"
        >
          Avg Usage{renderSortIcon("cpu_avg")}
        </th>
        <th
          onClick={() => handleSort("temp_avg")}
          className="py-2 px-2.5 text-center text-blue-900 dark:text-blue-200 bg-[#f4f8ff] dark:bg-[#08152b] border-r-2 border-r-blue-300 dark:border-r-blue-700 cursor-pointer hover:brightness-95 select-none whitespace-nowrap"
        >
          Avg Temp{renderSortIcon("temp_avg")}
        </th>

        {/* Under Storage (Amber Sub-headers: Avg Usage + Health) */}
        <th
          onClick={() => handleSort("sd_avg")}
          className="py-2 px-2.5 text-center text-amber-900 dark:text-amber-200 bg-[#fffdf5] dark:bg-[#1a0f02] border-r border-amber-200/60 dark:border-amber-900/50 cursor-pointer hover:brightness-95 select-none whitespace-nowrap"
        >
          Avg Usage{renderSortIcon("sd_avg")}
        </th>
        <th
          onClick={() => handleSort("sd_life_pct")}
          className="py-2 px-2.5 text-center text-amber-900 dark:text-amber-200 bg-[#fffdf5] dark:bg-[#1a0f02] border-r-2 border-r-amber-300 dark:border-r-amber-700 cursor-pointer hover:brightness-95 select-none whitespace-nowrap"
        >
          Health{renderSortIcon("sd_life_pct")}
        </th>

        {/* Under Device (Indigo Sub-headers: Uptime + Downtime) */}
        <th
          onClick={() => handleSort("uptime")}
          className="py-2 px-2.5 text-center text-indigo-900 dark:text-indigo-200 bg-[#f5f7ff] dark:bg-[#12132e] border-r border-indigo-200/60 dark:border-indigo-900/50 cursor-pointer hover:brightness-95 select-none whitespace-nowrap"
        >
          Uptime{renderSortIcon("uptime")}
        </th>
        <th
          onClick={() => handleSort("downtime")}
          className="py-2 px-2.5 text-center text-indigo-900 dark:text-indigo-200 bg-[#f5f7ff] dark:bg-[#12132e] border-r-2 border-r-indigo-300 dark:border-r-indigo-700 cursor-pointer hover:brightness-95 select-none whitespace-nowrap"
        >
          Downtime{renderSortIcon("downtime")}
        </th>
      </tr>
    </>
  );

  return (
    <AppLayout
      title="Report System Health"
      headerRight={
        <FilterHeader
          inline
          search={filters.search || ""}
          onSearchChange={(val) => handleFilterChange("search", val)}
          searchPlaceholder="Search Device ID / Location..."
          actions={
            <div className="flex items-center gap-2">
              <ClientFilterDropdown
                value={filters.client || "All Clients"}
                onChange={(val) => handleFilterChange("client", val)}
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
        {/* 2. Global DataTable with Grouped Multi-Level Telemetry Header */}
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
          currentPage={filters.page || 1}
          pageSize={filters.pageSize || 50}
          onPageChange={handlePageChange}
          onPageSizeChange={handlePageSizeChange}
          customHeaderRow={customHeaderRow}
          isLoading={isLoading}
          className={
            selectedGatewayId ? "min-h-125" : "h-[calc(100vh-84px)] flex-1"
          }
        />

        {/* 3. Detail Performa Gateway - Muncul di bawah saat baris diklik */}
        {selectedGatewayId && (
          <div
            ref={detailRef}
            className="pt-2 animate-in fade-in slide-in-from-top-4 duration-300"
          >
            <HealthReportDetailCard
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
