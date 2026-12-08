"use client";

import React, { useState, useRef, useMemo, useEffect } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import {
  useCellularReport,
  ICellularReportFilters,
  ICellularReportItem,
  exportCellularReportExcelUrl,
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
import { CellularReportDetailCard } from "@/components/reports/cellular/CellularReportDetailCard";
import { MoreHorizontal, Radio, ArrowUpDown, ArrowUp, ArrowDown } from "lucide-react";
import { getCurrentMonthPeriodStr } from "@/lib/reportPeriodUtils";

export default function ReportCellularPage() {
  const [filters, setFilters] = useState<ICellularReportFilters>({
    search: "",
    type: "All Types",
    client: "All Clients",
    date_range: getCurrentMonthPeriodStr(),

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
  const { data: reportData, isLoading, isFetching } = useCellularReport(filters);

  const gateways = reportData?.gateways || [];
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

  const handleFilterChange = (
    key: keyof ICellularReportFilters,
    value: any,
  ) => {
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

  const handleSort = (col: string) => {
    // High-is-bad columns start DESC (highest downtime / hottest temp first);
    // Low-is-bad & text columns start ASC (lowest SLA / worst RSRP / A-Z first).
    const defaultDir: "asc" | "desc" =
      col === "cpu_modem_offline" ||
      col === "network_offline" ||
      col === "modem_temp"
        ? "desc"
        : "asc";
    const secondDir: "asc" | "desc" = defaultDir === "desc" ? "asc" : "desc";

    setFilters((prev) => {
      if (prev.sort_by !== col) {
        return { ...prev, sort_by: col, sort_dir: defaultDir, page: 1 };
      }
      if (prev.sort_dir === defaultDir) {
        return { ...prev, sort_by: col, sort_dir: secondDir, page: 1 };
      }
      return { ...prev, sort_by: undefined, sort_dir: undefined, page: 1 };
    });
  };

  const renderSortIcon = (col: string) => {
    if (filters.sort_by !== col) {
      return <ArrowUpDown className="size-3 opacity-40 shrink-0" />;
    }
    return filters.sort_dir === "asc" ? (
      <ArrowUp className="size-3 text-blue-500 dark:text-blue-400 shrink-0" />
    ) : (
      <ArrowDown className="size-3 text-blue-500 dark:text-blue-400 shrink-0" />
    );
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

  const handleSelectGateway = (gateway: ICellularReportItem) => {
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
      const url = exportCellularReportExcelUrl(filters);
      const now = new Date();
      const dd = String(now.getDate()).padStart(2, "0");
      const mm = String(now.getMonth() + 1).padStart(2, "0");
      const yyyy = now.getFullYear();
      const filename = `CELLULAR_REPORT_${dd}${mm}${yyyy}.xlsx`;
      await downloadReportFile(url, filename);
    } catch (err) {
      console.error("Export cellular report error:", err);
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

  // Table Columns Definition matching report structure
  const columns = useMemo<ColumnDef<ICellularReportItem>[]>(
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
        id: "type",
        header: "Type",
        align: "center",
        className: "border-r-2 border-slate-300 dark:border-slate-700/80",
        cell: (gw) => {
          const isBlack = gw.type.includes("Hitam");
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
              <span className="text-slate-700 dark:text-slate-300 text-[11px]">
                {isBlack ? "Black" : "White"}
              </span>
            </div>
          );
        },
      },
      // Group: Modem Device (Apple Indigo / Slate Group) - Avg Temp
      {
        id: "modem_temp",
        header: "Avg Temperature",
        align: "center",
        className:
          "bg-indigo-500/[0.025] dark:bg-indigo-500/[0.04] border-r-2 border-r-indigo-300 dark:border-r-indigo-700/80 w-[105px] max-w-[105px] px-1",
        cell: (gw) => {
          const temp = gw.modem_temp ?? gw.network_avg_temp;
          if (temp === null || temp === undefined) {
            return <span className="text-slate-400 font-mono text-[11px]">-</span>;
          }
          return (
            <span
              className={`font-semibold whitespace-nowrap ${
                temp >= 65
                  ? "text-[#e2445c]"
                  : temp >= 50
                    ? "text-[#fdab3d]"
                    : "text-slate-800 dark:text-slate-200"
              }`}
            >
              {temp}&deg;C
            </span>
          );
        },
      },
      /* Sementara di-comment (SIM Card & Data):
      // Group: SIM Card & Data (Apple Warm Amber Group)
      {
        id: "provider",
        header: "Provider",
        className: "bg-amber-500/[0.025] dark:bg-amber-500/[0.04] w-[110px] max-w-[110px]",
        cell: (gw) => {
          const isNoSim =
            !gw.provider ||
            gw.provider === "-" ||
            gw.provider === "No SIM" ||
            gw.provider === "N/A";
          if (isNoSim) {
            return (
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-500/10 text-slate-400 dark:text-slate-400 border border-slate-500/20">
                No SIM
              </span>
            );
          }
          return (
            <span
              className="text-slate-800 dark:text-slate-200 font-medium truncate block max-w-[100px]"
              title={gw.provider}
            >
              {gw.provider}
            </span>
          );
        },
      },
      {
        id: "sim_number",
        header: "SIM Card No.",
        className: "bg-amber-500/[0.025] dark:bg-amber-500/[0.04]",
        cell: (gw) => (
          <span className="font-mono text-slate-800 dark:text-slate-200 whitespace-nowrap">
            {gw.sim_number}
          </span>
        ),
      },
      {
        id: "quota_remaining_gb",
        header: "Remaining Quota",
        align: "center",
        className:
          "bg-amber-500/[0.025] dark:bg-amber-500/[0.04] border-r-2 border-r-amber-300 dark:border-r-amber-700/80",
        cell: (gw) => {
          if (
            gw.quota_remaining_gb === undefined ||
            gw.quota_remaining_gb === null
          ) {
            return (
              <span className="text-slate-400 font-mono text-[11px]">-</span>
            );
          }
          const quota = gw.quota_remaining_gb;
          return (
            <span
              className={`font-mono font-semibold whitespace-nowrap ${
                quota <= 3
                  ? "text-[#e2445c]"
                  : quota <= 8
                    ? "text-[#fdab3d]"
                    : "text-[#00c875]"
              }`}
            >
              {quota} GB
            </span>
          );
        },
      },
      */
      // Group 1: Komunikasi CPU – Modem (Apple Blue Tint)
      {
        id: "cpu_modem_uptime",
        header: "Uptime",
        align: "center",
        className: "bg-blue-500/[0.025] dark:bg-blue-500/[0.04]",
        cell: (gw) => (
          <span className="font-bold text-[#00c875] whitespace-nowrap">
            {gw.cpu_modem_uptime}
          </span>
        ),
      },
      {
        id: "cpu_modem_offline",
        header: "Downtime",
        align: "center",
        className: "bg-blue-500/[0.025] dark:bg-blue-500/[0.04]",
        cell: (gw) => {
          const down = gw.cpu_modem_offline || "0m";
          const isZero = down === "0m" || down === "0s" || down === "0h 00m" || down === "0h 0m" || down === "-";
          return (
            <span
              className={`font-bold whitespace-nowrap ${
                isZero ? "text-slate-400 dark:text-slate-500 font-normal" : "text-[#e2445c]"
              }`}
            >
              {down}
            </span>
          );
        },
      },
      {
        id: "cpu_modem_success_rate",
        header: "Success Rate",
        align: "center",
        className:
          "bg-blue-500/[0.025] dark:bg-blue-500/[0.04] border-r-2 border-r-blue-300 dark:border-r-blue-700/80",
        cell: (gw) => (
          <span className="text-slate-800 dark:text-slate-200 whitespace-nowrap">
            {gw.cpu_modem_success_rate}%
          </span>
        ),
      },
      // Group 2: Network Connection (Apple Teal Tint)
      {
        id: "network_uptime",
        header: "Uptime",
        align: "center",
        className: "bg-teal-500/[0.025] dark:bg-teal-500/[0.04]",
        cell: (gw) => (
          <span className="font-bold text-[#00c875] whitespace-nowrap">
            {gw.network_uptime}
          </span>
        ),
      },
      {
        id: "network_offline",
        header: "Downtime",
        align: "center",
        className: "bg-teal-500/[0.025] dark:bg-teal-500/[0.04]",
        cell: (gw) => {
          const down = gw.network_offline || "0m";
          const isZero = down === "0m" || down === "0s" || down === "0h 00m" || down === "0h 0m" || down === "-";
          return (
            <span
              className={`font-bold whitespace-nowrap ${
                isZero ? "text-slate-400 dark:text-slate-500 font-normal" : "text-[#e2445c]"
              }`}
            >
              {down}
            </span>
          );
        },
      },
      {
        id: "network_success_rate",
        header: "Success Rate",
        align: "center",
        className: "bg-teal-500/[0.025] dark:bg-teal-500/[0.04]",
        cell: (gw) => {
          const sr = gw.network_success_rate;
          if (sr === null || sr === undefined) {
            return <span className="text-slate-400 font-mono text-[11px]">-</span>;
          }
          return (
            <span
              className={`font-semibold whitespace-nowrap ${
                sr >= 98
                  ? "text-[#00c875]"
                  : sr >= 85
                    ? "text-[#fdab3d]"
                    : "text-[#e2445c]"
              }`}
            >
              {sr}%
            </span>
          );
        },
      },
      {
        id: "network_avg_rsrp",
        header: "Avg RSRP (dBm)",
        align: "center",
        className:
          "bg-teal-500/[0.025] dark:bg-teal-500/[0.04] border-r-2 border-r-teal-300 dark:border-r-teal-700/80",
        cell: (gw) => {
          const rsrp = gw.network_avg_rsrp;
          if (rsrp === null || rsrp === undefined || rsrp === 0) {
            return <span className="text-slate-400 font-mono text-[11px]">-</span>;
          }
          return (
            <span
              className={`whitespace-nowrap font-medium ${
                rsrp > -85
                  ? "text-[#00c875]"
                  : rsrp > -100
                    ? "text-[#fdab3d]"
                    : "text-[#e2445c]"
              }`}
            >
              {rsrp} dBm
            </span>
          );
        },
      },
      // Trailing Group: SLA (Combined: CPU-Modem Success Rate + Network Success Rate) / 2
      {
        id: "sla",
        header: "SLA",
        align: "center",
        className:
          "bg-purple-500/[0.025] dark:bg-purple-500/[0.04] border-r-2 border-r-purple-300 dark:border-r-purple-700/80",
        cell: (gw) => {
          const cpuSr = Number(gw.cpu_modem_success_rate ?? 100);
          const netSr = Number(gw.network_success_rate ?? 100);
          const calculatedSla = Number(((cpuSr + netSr) / 2).toFixed(1));
          const finalSla = gw.sla !== undefined ? gw.sla : calculatedSla;

          const isAchieved = finalSla >= 98.0;
          const isWarning = finalSla >= 85.0 && finalSla < 98.0;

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
      /* Sementara di-comment (Incident Period):
      // Group 3: Incident Period (Apple Purple Tint)
      {
        id: "trouble_events_count",
        header: "Total Events",
        align: "center",
        className: "bg-purple-500/[0.025] dark:bg-purple-500/[0.04]",
        cell: (gw) => (
          <span
            className={`font-bold whitespace-nowrap ${
              gw.trouble_events_count > 0 ? "text-[#e2445c]" : "text-slate-400"
            }`}
          >
            {gw.trouble_events_count} event
          </span>
        ),
      },
      {
        id: "trouble_last_offline",
        header: "Last Update",
        className: "bg-purple-500/[0.025] dark:bg-purple-500/[0.04] border-r-2 border-r-purple-300 dark:border-r-purple-700/80",
        cell: (gw) => (
          <span className="text-slate-500 dark:text-slate-400 whitespace-nowrap font-mono text-[11px]">
            {gw.trouble_last_offline}
          </span>
        ),
      },
      */
    ],
    [],
  );

  // Grouped Multi-level 2-Tier Header for DataTable
  const customHeaderRow = (
    <>
      <tr className="border-b border-slate-200/80 dark:border-slate-800/80 bg-slate-100 dark:bg-[#0e1628] text-slate-700 dark:text-slate-200 font-semibold text-xs">
        <th
          rowSpan={2}
          className="py-2.5 px-3 w-10 text-center border-r border-slate-200/80 dark:border-slate-800/60 bg-slate-100 dark:bg-[#0e1628]"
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
          className="py-2.5 px-3.5 text-left border-r border-slate-200/80 dark:border-slate-800/60 bg-slate-100 dark:bg-[#0e1628] w-[200px] max-w-[200px] cursor-pointer select-none hover:bg-slate-200/60 dark:hover:bg-slate-800/60 transition-colors"
        >
          <span className="inline-flex items-center gap-1.5">
            <span>Location</span>
            {renderSortIcon("location")}
          </span>
        </th>
        <th
          rowSpan={2}
          className="py-2.5 px-3 text-center border-r border-slate-200/80 dark:border-slate-800/60 whitespace-nowrap bg-slate-100 dark:bg-[#0e1628] w-[110px] max-w-[110px]"
        >
          Client
        </th>
        <th
          rowSpan={2}
          className="py-2.5 px-3 text-center whitespace-nowrap border-r-2 border-r-slate-300 dark:border-r-slate-700/80 bg-slate-100 dark:bg-[#0e1628]"
        >
          Type
        </th>

        {/* Group: Modem Device (Apple Indigo / Slate) */}
        <th
          colSpan={1}
          className="py-2 px-3 text-center border-r-2 border-r-indigo-300 dark:border-r-indigo-700/80 font-bold text-indigo-950 dark:text-indigo-200 bg-[#edf0ff] dark:bg-[#12132e] border-b border-b-indigo-200 dark:border-b-indigo-800/60"
        >
          Modem Device
        </th>

        {/* Sementara di-comment (SIM Card & Data):
        <th
          colSpan={3}
          className="py-2 px-3 text-center border-r-2 border-r-amber-300 dark:border-r-amber-700/80 font-bold text-amber-950 dark:text-amber-200 bg-[#fff8eb] dark:bg-[#261a08] border-b border-b-amber-200 dark:border-b-amber-800/60"
        >
          SIM Card & Data
        </th>
        */}

        {/* Group 1: Komunikasi CPU – Modem (Apple Blue) */}
        <th
          colSpan={3}
          className="py-2 px-3 text-center border-r-2 border-r-blue-300 dark:border-r-blue-700 font-bold text-blue-900 dark:text-blue-200 bg-[#edf4ff] dark:bg-[#0c1e3d] border-b border-b-blue-200 dark:border-b-blue-800/60"
        >
          CPU &ndash; Modem Communication
        </th>

        {/* Group 2: Cellular Connection (Apple Teal) */}
        <th
          colSpan={4}
          className="py-2 px-3 text-center border-r-2 border-r-teal-300 dark:border-r-teal-700 font-bold text-teal-900 dark:text-teal-200 bg-[#e6fbf5] dark:bg-[#062422] border-b border-b-teal-200 dark:border-b-teal-800/60"
        >
          Cellular Connection
        </th>

        {/* Individual Trailing Column: SLA (Apple Purple) */}
        <th
          rowSpan={2}
          onClick={() => handleSort("sla")}
          className="py-2.5 px-4 text-center whitespace-nowrap border-r-2 border-r-purple-300 dark:border-r-purple-700 font-bold bg-[#f5f0ff] dark:bg-[#1a0f30] text-purple-900 dark:text-purple-200 cursor-pointer select-none hover:brightness-95 dark:hover:brightness-125 transition-all"
        >
          <span className="inline-flex items-center justify-center gap-1">
            <span>UPTIME</span>
            {renderSortIcon("sla")}
          </span>
        </th>

        {/* Sementara di-comment (Incident Period):
        <th
          colSpan={2}
          className="py-2 px-3 text-center border-r-2 border-r-purple-300 dark:border-r-purple-700 font-bold text-purple-900 dark:text-purple-200 bg-[#f5f0ff] dark:bg-[#1a0f30] border-b border-b-purple-200 dark:border-b-purple-800/60"
        >
          Incident Period
        </th>
        */}
      </tr>

      {/* Level 2 Sub-headers */}
      <tr className="border-b border-slate-200/80 dark:border-slate-800/80 text-[11px] font-semibold">
        {/* Under Modem Device */}
        <th
          onClick={() => handleSort("modem_temp")}
          className="py-2 px-2 text-center whitespace-nowrap text-indigo-900/90 dark:text-indigo-200 bg-[#f5f6ff] dark:bg-[#181a3a] border-r-2 border-r-indigo-300 dark:border-r-indigo-700/80 w-[118px] max-w-[118px] cursor-pointer select-none hover:brightness-95 dark:hover:brightness-125 transition-all"
        >
          <span className="inline-flex items-center justify-center gap-1">
            <span>Avg Temperature</span>
            {renderSortIcon("modem_temp")}
          </span>
        </th>

        {/* Sementara di-comment (Under SIM Card & Data):
        <th className="py-2 px-2 text-center text-amber-900/90 dark:text-amber-200 bg-[#fffcf4] dark:bg-[#30220c] border-r border-amber-200/60 dark:border-amber-900/50 w-[110px] max-w-[110px]">
          Provider
        </th>
        <th className="py-2 px-3.5 text-center whitespace-nowrap text-amber-900/90 dark:text-amber-200 bg-[#fffcf4] dark:bg-[#30220c] border-r border-amber-200/60 dark:border-amber-900/50">
          SIM Card No.
        </th>
        <th className="py-2 px-3 text-center whitespace-nowrap text-amber-900/90 dark:text-amber-200 bg-[#fffcf4] dark:bg-[#30220c] border-r-2 border-r-amber-300 dark:border-r-amber-700/80">
          Remaining Quota
        </th>
        */}

        {/* Under CPU - Modem (Blue Sub-headers) */}
        <th
          onClick={() => handleSort("cpu_modem_uptime")}
          className="py-2 px-2.5 text-center whitespace-nowrap text-[#00c875] bg-[#f4f8ff] dark:bg-[#08152b] border-r border-blue-200/60 dark:border-blue-900/50 cursor-pointer select-none hover:brightness-95 dark:hover:brightness-125 transition-all"
        >
          <span className="inline-flex items-center justify-center gap-1">
            <span>Uptime</span>
            {renderSortIcon("cpu_modem_uptime")}
          </span>
        </th>
        <th
          onClick={() => handleSort("cpu_modem_offline")}
          className="py-2 px-2.5 text-center whitespace-nowrap text-[#e2445c] bg-[#f4f8ff] dark:bg-[#08152b] border-r border-blue-200/60 dark:border-blue-900/50 cursor-pointer select-none hover:brightness-95 dark:hover:brightness-125 transition-all"
        >
          <span className="inline-flex items-center justify-center gap-1">
            <span>Downtime</span>
            {renderSortIcon("cpu_modem_offline")}
          </span>
        </th>
        <th
          onClick={() => handleSort("cpu_modem_success_rate")}
          className="py-2 px-2.5 text-center whitespace-nowrap text-blue-900 dark:text-blue-200 bg-[#f4f8ff] dark:bg-[#08152b] border-r-2 border-r-blue-300 dark:border-r-blue-700 cursor-pointer select-none hover:brightness-95 dark:hover:brightness-125 transition-all"
        >
          <span className="inline-flex items-center justify-center gap-1">
            <span>Success Rate</span>
            {renderSortIcon("cpu_modem_success_rate")}
          </span>
        </th>

        {/* Under Network Connection (Teal Sub-headers) */}
        <th
          onClick={() => handleSort("network_uptime")}
          className="py-2 px-2.5 text-center whitespace-nowrap text-[#00c875] bg-[#effcf8] dark:bg-[#041a18] border-r border-teal-200/60 dark:border-teal-900/50 cursor-pointer select-none hover:brightness-95 dark:hover:brightness-125 transition-all"
        >
          <span className="inline-flex items-center justify-center gap-1">
            <span>Uptime</span>
            {renderSortIcon("network_uptime")}
          </span>
        </th>
        <th
          onClick={() => handleSort("network_offline")}
          className="py-2 px-2.5 text-center whitespace-nowrap text-[#e2445c] bg-[#effcf8] dark:bg-[#041a18] border-r border-teal-200/60 dark:border-teal-900/50 cursor-pointer select-none hover:brightness-95 dark:hover:brightness-125 transition-all"
        >
          <span className="inline-flex items-center justify-center gap-1">
            <span>Downtime</span>
            {renderSortIcon("network_offline")}
          </span>
        </th>
        <th
          onClick={() => handleSort("network_success_rate")}
          className="py-2 px-2.5 text-center whitespace-nowrap text-[#00c875] bg-[#effcf8] dark:bg-[#041a18] border-r border-teal-200/60 dark:border-teal-900/50 cursor-pointer select-none hover:brightness-95 dark:hover:brightness-125 transition-all"
        >
          <span className="inline-flex items-center justify-center gap-1">
            <span>Success Rate</span>
            {renderSortIcon("network_success_rate")}
          </span>
        </th>
        <th
          onClick={() => handleSort("network_avg_rsrp")}
          className="py-2 px-2.5 text-center whitespace-nowrap text-teal-900 dark:text-teal-200 bg-[#effcf8] dark:bg-[#041a18] border-r-2 border-r-teal-300 dark:border-r-teal-700 cursor-pointer select-none hover:brightness-95 dark:hover:brightness-125 transition-all"
        >
          <span className="inline-flex items-center justify-center gap-1">
            <span>Avg RSRP (dBm)</span>
            {renderSortIcon("network_avg_rsrp")}
          </span>
        </th>

        {/* Sementara di-comment (Incident Period Sub-headers):
        <th className="py-2 px-2.5 text-center whitespace-nowrap text-purple-900 dark:text-purple-200 bg-[#f8f4ff] dark:bg-[#120a22] border-r border-purple-200/60 dark:border-purple-900/50">Total Events</th>
        <th className="py-2 px-3 whitespace-nowrap text-purple-900 dark:text-purple-200 bg-[#f8f4ff] dark:bg-[#120a22] border-r-2 border-r-purple-300 dark:border-r-purple-700">
          Last Update
        </th>
        */}
      </tr>
    </>
  );

  return (
    <AppLayout
      title="Report Cellular"
      headerRight={
        <FilterHeader
          inline
          search={filters.search || ""}
          onSearchChange={(val) => handleFilterChange("search", val)}
          searchPlaceholder="Search Location / Device ID..."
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
          isLoading={isLoading || isFetching}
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
            <CellularReportDetailCard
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
