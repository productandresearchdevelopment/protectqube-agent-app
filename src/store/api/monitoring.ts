import { IGatewayHealthTelemetry } from "@/types/model";
import { getToken, handleFetchError } from "@/utils/common";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000/api/v1";

export const fetchGatewayHealth =
  async (): Promise<IGatewayHealthTelemetry> => {
    const token = getToken();
    const headers: HeadersInit = {};
    if (token) headers["Authorization"] = `Bearer ${token}`;

    const response = await fetch(`${API_BASE_URL}/monitoring/health`, {
      headers,
      cache: "no-store",
    });

    if (!response.ok) {
      await handleFetchError(response);
    }

    const data = await response.json();
    return data.data;
  };

export const triggerManualInspection =
  async (): Promise<IGatewayHealthTelemetry> => {
    const token = getToken();
    const headers: HeadersInit = { "Content-Type": "application/json" };
    if (token) headers["Authorization"] = `Bearer ${token}`;

    const response = await fetch(`${API_BASE_URL}/monitoring/trigger`, {
      method: "POST",
      headers,
    });

    if (!response.ok) {
      await handleFetchError(response);
    }

    const data = await response.json();
    return data.data;
  };

export const useGatewayHealth = () => {
  return useQuery({
    queryKey: ["gatewayHealth"],
    queryFn: fetchGatewayHealth,
    refetchInterval: 5000, // Real-time poll every 5s from Python backend
  });
};

export const useTriggerInspection = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: triggerManualInspection,
    onSuccess: (newData) => {
      queryClient.setQueryData(["gatewayHealth"], newData);
    },
  });
};

export interface ISystemHealthSummary {
  total_gateways: number;
  online?: number;
  online_percent?: number;
  offline?: number;
  offline_percent?: number;
  healthy: number;
  healthy_percent: number;
  hardware_issue?: number;
  hardware_issue_percent?: number;
  warning: number;
  warning_percent: number;
  critical: number;
  critical_percent: number;
  smartbox_hitam: {
    name: string;
    model: string;
    total: number;
    online?: number;
    offline?: number;
    healthy: number;
    warning: number;
    critical: number;
  };
  smartbox_putih: {
    name: string;
    model: string;
    total: number;
    online?: number;
    offline?: number;
    healthy: number;
    warning: number;
    critical: number;
  };
}

export interface IChartData {
  avg: number;
  max?: number;
  min?: number;
  timeline: { time: string; value: number }[];
}

export interface IAIOpsEvidence {
  badge: string;
  badge_color: "amber" | "rose" | "purple" | "sky" | "slate" | "emerald" | string;
  metrics?: string;
  snippet?: string;
  evidence_ts?: string;
}

export interface IGatewayItem {
  no: number;
  id: string;
  device_uuid?: string;
  device_name?: string;
  customer?: string;
  client_name?: string;
  location: string;
  type: string;
  model: string;
  cpu: number | string;
  ram: number | string;
  sd_used_gb: number | string;
  sd_total_gb: number | string;
  sd_percent: number | string;
  sd_health: "Good" | "Wear" | "Bad" | string;
  sd_health_percent?: number | string;
  uptime: string;
  status: "Online" | "Offline" | "Healthy" | "Warning" | "Critical" | string;
  last_update: string;
  power_source?: string;
  power_status?: string;
  power_badge?: string;
  power_text?: string;
  battery_percent?: number | null;
  is_power_drop?: boolean;
  voltage?: string;
  reason?: string;
  reason_desc?: string;
  evidence?: IAIOpsEvidence;
  last_valid_provider?: string | null;
  last_valid_rsrp?: string | null;
  condition_label?: string;
  condition_desc?: string;
  condition_severity?: "ok" | "warning" | "critical" | "neutral" | string;
  hardware_issue?: boolean;
  cellular_issue?: boolean;
  offline_duration?: string | null;
  cpu_temp?: number | null;
}

export interface ISystemHealthDashboardData {
  summary: ISystemHealthSummary;
  charts: {
    cpu: IChartData;
    ram: IChartData;
    sd_card: IChartData;
    uptime: IChartData;
  };
  gateways: IGatewayItem[];
  pagination: {
    total_items: number;
    total_pages: number;
    current_page: number;
    page_size: number;
    showing_start: number;
    showing_end: number;
  };
  client_options?: string[];
}

export interface ISystemHealthFilters {
  search?: string;
  type?: string;
  status?: string;
  client?: string;
  page?: number;
  pageSize?: number;
  sortBy?: string | null;
  sortOrder?: "asc" | "desc" | string | null;
}

export const fetchSystemHealthDashboard = async (
  filters?: ISystemHealthFilters,
): Promise<ISystemHealthDashboardData> => {
  const token = getToken();
  const headers: HeadersInit = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const params = new URLSearchParams();
  if (filters?.search) params.append("search", filters.search);
  if (
    filters?.type &&
    !filters.type.startsWith("Semua") &&
    !filters.type.startsWith("All")
  )
    params.append("gateway_type", filters.type);
  if (
    filters?.status &&
    !filters.status.startsWith("Semua") &&
    !filters.status.startsWith("All")
  )
    params.append("status", filters.status);
  if (
    filters?.client &&
    !filters.client.startsWith("Semua") &&
    !filters.client.startsWith("All")
  )
    params.append("client", filters.client);
  if (filters?.page) params.append("page", String(filters.page));
  if (filters?.pageSize) params.append("page_size", String(filters.pageSize));
  if (filters?.sortBy) params.append("sort_by", filters.sortBy);
  if (filters?.sortOrder) params.append("sort_order", filters.sortOrder);

  const url = `${API_BASE_URL}/monitoring/system-health-dashboard?${params.toString()}`;
  const response = await fetch(url, { headers, cache: "no-store" });

  if (!response.ok) {
    await handleFetchError(response);
  }

  const json = await response.json();
  return json.data;
};

export const useSystemHealthDashboard = (filters?: ISystemHealthFilters) => {
  return useQuery({
    queryKey: ["systemHealthDashboard", filters],
    queryFn: () => fetchSystemHealthDashboard(filters),
    refetchInterval: 60000,
    staleTime: 25000,
    placeholderData: (prev) => prev,
  });
};

export interface ICellularSummary {
  total_gateways: number;
  online: number;
  online_percent: number;
  connected?: number;
  connected_percent?: number;
  cellular_issue?: number;
  cellular_issue_percent?: number;
  offline: number;
  offline_percent: number;
  degraded: number;
  degraded_percent: number;
  warning?: number;
  warning_percent?: number;
  smartbox_hitam: {
    name: string;
    model: string;
    total: number;
    online: number;
    offline: number;
    degraded: number;
  };
  smartbox_putih: {
    name: string;
    model: string;
    total: number;
    online: number;
    offline: number;
    degraded: number;
  };
}

export interface IDonutSlice {
  label: string;
  count: number;
  percent: number;
  color: string;
}

export interface IDonutChart {
  total_label: string;
  total_count: number;
  total_percent: number;
  slices: IDonutSlice[];
}

export interface ICellularCharts {
  cpu_modem_comm: IDonutChart;
  modem_network_status: IDonutChart;
  signal_strength: IChartData;
  modem_temperature: IChartData;
}

export interface ICellularGatewayItem {
  no: number;
  id: string;
  device_uuid?: string;
  device_name?: string;
  customer?: string;
  client_name?: string;
  location: string;
  type: string;
  model: string;
  modem: string;
  provider: string;
  sim_status: string;
  cpu_modem: string;
  network: string;
  signal_rsrp: string;
  signal_bars: number;
  modem_temp: string;
  status: string;
  uptime?: string;
  incident_count?: number;
  trouble_events_count?: number;
  last_update: string;
  reason?: string;
  reason_desc?: string;
  evidence?: IAIOpsEvidence;
  last_valid_provider?: string | null;
  last_valid_rsrp?: string | null;
  condition_label?: string;
  condition_desc?: string;
  condition_severity?: "ok" | "warning" | "critical" | "neutral" | string;
  hardware_issue?: boolean;
  cellular_issue?: boolean;
  offline_duration?: string | null;
  cpu_temp?: number | null;
}

export interface ICellularDashboardData {
  summary: ICellularSummary;
  charts: ICellularCharts;
  gateways: ICellularGatewayItem[];
  pagination: {
    total_items: number;
    total_pages: number;
    current_page: number;
    page_size: number;
    showing_start: number;
    showing_end: number;
  };
  client_options?: string[];
}

export interface ICellularFilters {
  search?: string;
  type?: string;
  status?: string;
  provider?: string;
  cpu_modem?: string;
  client?: string;
  page?: number;
  pageSize?: number;
  sortBy?: string | null;
  sortOrder?: "asc" | "desc" | string | null;
}

export const fetchCellularDashboard = async (
  filters?: ICellularFilters,
): Promise<ICellularDashboardData> => {
  const token = getToken();
  const headers: HeadersInit = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const params = new URLSearchParams();
  if (filters?.search) params.append("search", filters.search);
  if (
    filters?.type &&
    !filters.type.startsWith("Semua") &&
    !filters.type.startsWith("All")
  )
    params.append("gateway_type", filters.type);
  if (
    filters?.status &&
    !filters.status.startsWith("Semua") &&
    !filters.status.startsWith("All")
  )
    params.append("status", filters.status);
  if (
    filters?.provider &&
    !filters.provider.startsWith("Semua") &&
    !filters.provider.startsWith("All")
  )
    params.append("provider", filters.provider);
  if (
    filters?.cpu_modem &&
    !filters.cpu_modem.startsWith("Semua") &&
    !filters.cpu_modem.startsWith("All")
  )
    params.append("cpu_modem", filters.cpu_modem);
  if (
    filters?.client &&
    !filters.client.startsWith("Semua") &&
    !filters.client.startsWith("All")
  )
    params.append("client", filters.client);
  if (filters?.page) params.append("page", String(filters.page));
  if (filters?.pageSize) params.append("page_size", String(filters.pageSize));
  if (filters?.sortBy) params.append("sort_by", filters.sortBy);
  if (filters?.sortOrder) params.append("sort_order", filters.sortOrder);

  const url = `${API_BASE_URL}/monitoring/cellular-dashboard?${params.toString()}`;
  const response = await fetch(url, { headers, cache: "no-store" });

  if (!response.ok) {
    await handleFetchError(response);
  }

  const json = await response.json();
  return json.data;
};

export const exportCellularDashboardExcelUrl = (
  filters?: ICellularFilters,
): string => {
  const params = new URLSearchParams();
  if (filters?.search) params.append("search", filters.search);
  if (
    filters?.type &&
    !filters.type.startsWith("Semua") &&
    !filters.type.startsWith("All")
  )
    params.append("gateway_type", filters.type);
  if (
    filters?.status &&
    !filters.status.startsWith("Semua") &&
    !filters.status.startsWith("All")
  )
    params.append("status", filters.status);
  if (
    filters?.provider &&
    !filters.provider.startsWith("Semua") &&
    !filters.provider.startsWith("All")
  )
    params.append("provider", filters.provider);
  if (
    filters?.cpu_modem &&
    !filters.cpu_modem.startsWith("Semua") &&
    !filters.cpu_modem.startsWith("All")
  )
    params.append("cpu_modem", filters.cpu_modem);
  if (
    filters?.client &&
    !filters.client.startsWith("Semua") &&
    !filters.client.startsWith("All")
  )
    params.append("client", filters.client);

  return `${API_BASE_URL}/monitoring/cellular/export-excel?${params.toString()}`;
};

export const useCellularDashboard = (filters?: ICellularFilters) => {
  return useQuery({
    queryKey: ["cellularDashboard", filters],
    queryFn: () => fetchCellularDashboard(filters),
    refetchInterval: 60000,
    staleTime: 25000,
    placeholderData: (prev) => prev,
  });
};

export interface IDVRSummary {
  total_gateways: number;
  online?: number;
  online_percent?: number;
  recording_normal: number;
  recording_normal_percent: number;
  good?: number;
  good_percent?: number;
  issue: number;
  issue_percent: number;
  warning?: number;
  warning_percent?: number;
  offline: number;
  offline_percent: number;
  total_kamera: number;
  kamera_online: number;
  kamera_no_video: number;
  kamera_offline: number;
  kamera_success_rate?: number;
  total_storage_tb: number;
  storage_used_tb: number;
  storage_warning_tb: number;
  storage_critical_tb: number;
}

export interface IDVRCharts {
  cpu_dvr_comm: IDonutChart;
  status_kamera: IDonutChart;
  recording_status: IDonutChart;
  storage_usage: IChartData;
}

export interface IDVRGatewayItem {
  no: number;
  id: string;
  device_uuid?: string;
  device_name?: string;
  customer?: string;
  client_name?: string;
  location: string;
  type: string;
  dvr_model: string;
  has_dvr?: boolean;
  status?: string;
  is_offline?: boolean;
  cpu_dvr: string;
  total_kamera: number;
  kamera_online: number | string;
  kamera_no_video: number | string;
  kamera_offline: number | string;
  recording_status: string;
  storage_usage_percent: number | string | null;
  last_cpu_dvr?: string | null;
  last_kamera_online?: number | null;
  last_recording_status?: string | null;
  last_storage_usage_percent?: number | null;
  dvr_health: string;
  last_update: string;
  reason?: string;
  reason_desc?: string;
  evidence?: IAIOpsEvidence;
  last_valid_provider?: string | null;
  last_valid_rsrp?: string | null;
  condition_label?: string;
  condition_desc?: string;
  condition_severity?: "ok" | "warning" | "critical" | "neutral" | string;
  hardware_issue?: boolean;
  cellular_issue?: boolean;
  offline_duration?: string | null;
  cpu_temp?: number | null;
}

export interface IDVRDashboardData {
  summary: IDVRSummary;
  charts: IDVRCharts;
  gateways: IDVRGatewayItem[];
  client_options?: string[];
  pagination: {
    total_items: number;
    total_pages: number;
    current_page: number;
    page_size: number;
    showing_start: number;
    showing_end: number;
  };
}

export interface IDVRFilters {
  search?: string;
  type?: string;
  status?: string;
  client?: string;
  page?: number;
  pageSize?: number;
  sortBy?: string | null;
  sortOrder?: "asc" | "desc" | string | null;
}

export const fetchDVRDashboard = async (
  filters?: IDVRFilters,
): Promise<IDVRDashboardData> => {
  const token = getToken();
  const headers: HeadersInit = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const params = new URLSearchParams();
  if (filters?.search) params.append("search", filters.search);
  if (
    filters?.type &&
    !filters.type.startsWith("Semua") &&
    !filters.type.startsWith("All")
  )
    params.append("gateway_type", filters.type);
  if (
    filters?.status &&
    !filters.status.startsWith("Semua") &&
    !filters.status.startsWith("All")
  )
    params.append("status", filters.status);
  if (
    filters?.client &&
    !filters.client.startsWith("Semua") &&
    !filters.client.startsWith("All")
  )
    params.append("client", filters.client);
  if (filters?.page) params.append("page", String(filters.page));
  if (filters?.pageSize) params.append("page_size", String(filters.pageSize));
  if (filters?.sortBy) params.append("sort_by", filters.sortBy);
  if (filters?.sortOrder) params.append("sort_order", filters.sortOrder);

  const url = `${API_BASE_URL}/monitoring/dvr-dashboard?${params.toString()}`;
  const response = await fetch(url, { headers, cache: "no-store" });

  if (!response.ok) {
    await handleFetchError(response);
  }

  const json = await response.json();
  return json.data;
};

export const useDVRDashboard = (filters?: IDVRFilters) => {
  return useQuery({
    queryKey: ["dvrDashboard", filters],
    queryFn: () => fetchDVRDashboard(filters),
    refetchInterval: 60000,
    staleTime: 25000,
    placeholderData: (prev) => prev,
  });
};

export interface ICellularReportItem {
  no: number;
  id: string;
  location: string;
  customer?: string;
  type: string;
  modem: string;
  modem_name?: string;
  modem_temp?: number;
  provider: string;
  sim_number: string;
  quota_remaining_gb?: number;
  cpu_modem_uptime: string;
  cpu_modem_offline: string;
  cpu_modem_success_rate: number;
  cpu_modem_avg_resp_ms?: number;
  network_uptime: string;
  network_offline: string;
  network_success_rate?: number;
  network_avg_rsrp: number;
  network_avg_temp?: number;
  sla?: number;
  trouble_events_count: number;
  trouble_last_offline: string;
}

export interface ICellularReportData {
  gateways: ICellularReportItem[];
  client_options?: string[];
  pagination: {
    total_items: number;
    total_pages: number;
    current_page: number;
    page_size: number;
    showing_start: number;
    showing_end: number;
  };
}

export interface ICellularReportFilters {
  search?: string;
  type?: string;
  provider?: string;
  location?: string;
  client?: string;
  date_range?: string;
  page?: number;
  pageSize?: number;
  sort_by?: string;
  sort_dir?: "asc" | "desc";
}

export const fetchCellularReport = async (
  filters?: ICellularReportFilters,
): Promise<ICellularReportData> => {
  const token = getToken();
  const headers: HeadersInit = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const params = new URLSearchParams();
  if (filters?.search) params.append("search", filters.search);
  if (
    filters?.type &&
    !filters.type.startsWith("Semua") &&
    !filters.type.startsWith("All")
  )
    params.append("gateway_type", filters.type);
  if (
    filters?.provider &&
    !filters.provider.startsWith("Semua") &&
    !filters.provider.startsWith("All")
  )
    params.append("provider", filters.provider);
  if (
    filters?.location &&
    !filters.location.startsWith("Semua") &&
    !filters.location.startsWith("All")
  )
    params.append("location", filters.location);
  if (
    filters?.client &&
    !filters.client.startsWith("Semua") &&
    !filters.client.startsWith("All")
  )
    params.append("client", filters.client);
  if (filters?.date_range) params.append("date_range", filters.date_range);
  if (filters?.page) params.append("page", String(filters.page));
  if (filters?.pageSize) params.append("page_size", String(filters.pageSize));
  if (filters?.sort_by) params.append("sort_by", filters.sort_by);
  if (filters?.sort_by && filters?.sort_dir)
    params.append("sort_dir", filters.sort_dir);

  const url = `${API_BASE_URL}/monitoring/reports/cellular?${params.toString()}`;
  const response = await fetch(url, { headers, cache: "no-store" });

  if (!response.ok) {
    await handleFetchError(response);
  }

  const json = await response.json();
  return json.data;
};

export const useCellularReport = (filters?: ICellularReportFilters) => {
  return useQuery({
    queryKey: ["cellularReport", filters],
    queryFn: () => fetchCellularReport(filters),
    placeholderData: (prev) => prev,
    refetchInterval: 30000,
    staleTime: 20000,
  });
};

export const exportCellularReportExcelUrl = (
  filters?: ICellularReportFilters,
) => {
  const params = new URLSearchParams();
  if (filters?.search) params.append("search", filters.search);
  if (
    filters?.type &&
    !filters.type.startsWith("Semua") &&
    !filters.type.startsWith("All")
  )
    params.append("gateway_type", filters.type);
  if (
    filters?.provider &&
    !filters.provider.startsWith("Semua") &&
    !filters.provider.startsWith("All")
  )
    params.append("provider", filters.provider);
  if (
    filters?.location &&
    !filters.location.startsWith("Semua") &&
    !filters.location.startsWith("All")
  )
    params.append("location", filters.location);
  if (
    filters?.client &&
    !filters.client.startsWith("Semua") &&
    !filters.client.startsWith("All")
  )
    params.append("client", filters.client);
  if (filters?.date_range) params.append("date_range", filters.date_range);
  if (filters?.sort_by) params.append("sort_by", filters.sort_by);
  if (filters?.sort_dir) params.append("sort_dir", filters.sort_dir);
  return `${API_BASE_URL}/monitoring/reports/cellular/export-excel?${params.toString()}`;
};
export const exportCellularReportCsvUrl = exportCellularReportExcelUrl;

export const exportCellularDetailPdfUrl = (
  gatewayId: string,
  dateRange?: string,
) => {
  const params = new URLSearchParams();
  if (dateRange) params.append("date_range", dateRange);
  return `${API_BASE_URL}/monitoring/reports/cellular/gateway/${gatewayId}/export-pdf?${params.toString()}`;
};

export interface ITroubleEventItem {
  no: number;
  start_time: string;
  end_time: string;
  duration: string;
  cause: string;
  status?: string;
  title?: string;
  description?: string;
  category?: string;
  recommendation?: string;
  metric?: string;
  date_str?: string;
  day_downtime_minutes?: number;
}

export interface ITimelineSegment {
  status: "online" | "degraded" | "offline" | "no_data";
  start_pct: number;
  width_pct: number;
  label: string;
  period: string;
}

export interface ICellularReportGatewayDetail {
  id: string;
  customer?: string;
  status: string;
  location: string;
  type: string;
  modem: string;
  provider: string;
  sim_number: string;
  sim_status: string;
  ip_address: string;
  quota_main_gb?: number | null;
  quota_info?: string;
  period: string;
  period_hours: string;
  cpu_modem_uptime: string;
  cpu_modem_uptime_pct: string;
  cpu_modem_offline: string;
  cpu_modem_offline_pct: string;
  success_rate: string;
  success_rate_checks: string;
  avg_response_time: string;
  network_uptime: string;
  network_uptime_pct: string;
  network_offline: string;
  network_offline_pct: string;
  avg_rsrp: string;
  avg_modem_temp: string;
  temp_range: string;
  total_gangguan: string;
  timeline_segments: ITimelineSegment[];
  trouble_events: ITroubleEventItem[];
  daily_breakdown?: IDailySlaRecord[];
  daily_summary?: IDailySlaSummary;
  camera_list?: any[];
  recording_info?: any;
  cameras_info?: any;
}

export interface IDailySlaRecord {
  day: number;
  date: string;
  day_name: string;
  target_sla: number;
  observation_min?: number;
  uptime_min: number;
  downtime_min: number;
  success_rate: number;
  sla_diff: number;
  sla_status: string;
  cpu_modem_uptime_min: number;
  cpu_modem_downtime_min: number;
  cpu_modem_success_rate: number;
  cpu_modem_sla_diff: number;
  cpu_modem_status_sla: string;
  cellular_uptime_min: number;
  cellular_downtime_min: number;
  cellular_success_rate: number;
  cellular_sla_diff: number;
  cellular_status_sla: string;
  cpu_dvr_uptime_min?: number;
  cpu_dvr_downtime_min?: number;
  cpu_dvr_success_rate?: number;
  cpu_dvr_sla_diff?: number;
  cpu_dvr_status_sla?: string;
  rec_uptime_min?: number;
  rec_downtime_min?: number;
  rec_success_rate?: number;
  rec_sla_diff?: number;
  rec_status_sla?: string;
  rec_channels?: string;
  rec_condition?: string;
  per_camera_recording?: Record<
    string,
    { up_min: number; down_min: number; sr: number; status: string }
  >;
}

export interface IDailySlaSummary {
  total_days: number;
  target_sla_pct: number;
  total_obs_min: number;
  total_cpu_modem_uptime_min: number;
  total_cpu_modem_downtime_min: number;
  avg_cpu_modem_success_rate: number;
  cpu_modem_sla_status: string;
  total_cellular_uptime_min: number;
  total_cellular_downtime_min: number;
  avg_cellular_success_rate: number;
  cellular_sla_status: string;
  total_cpu_dvr_uptime_min?: number;
  total_cpu_dvr_downtime_min?: number;
  avg_cpu_dvr_success_rate?: number;
  cpu_dvr_sla_status?: string;
  total_rec_uptime_min?: number;
  total_rec_downtime_min?: number;
  avg_rec_success_rate?: number;
  rec_sla_status?: string;
}

export const fetchCellularReportGatewayDetail = async (
  gatewayId: string,
  dateRange?: string,
): Promise<ICellularReportGatewayDetail> => {
  const token = getToken();
  const headers: HeadersInit = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const params = new URLSearchParams();
  if (dateRange) params.append("date_range", dateRange);

  const url = `${API_BASE_URL}/monitoring/reports/cellular/gateway/${encodeURIComponent(gatewayId)}/detail?${params.toString()}`;
  const response = await fetch(url, { headers, cache: "no-store" });

  if (!response.ok) {
    await handleFetchError(response);
  }

  const json = await response.json();
  return json.data;
};

export const useCellularReportGatewayDetail = (
  gatewayId: string | null,
  dateRange?: string,
) => {
  return useQuery({
    queryKey: ["cellularReportGatewayDetail", gatewayId, dateRange],
    queryFn: () =>
      gatewayId ? fetchCellularReportGatewayDetail(gatewayId, dateRange) : null,
    enabled: !!gatewayId,
    refetchInterval: 30000,
    staleTime: 20000,
  });
};

export interface ICellularIncidentEvidence {
  evidence_summary?: string | null;
  snapshot: {
    recorded_at: string;
    modem_usb: string;
    sim_status: string;
    provider: string;
    data_flow: string;
    csq: number | null;
    rsrp_dbm: string;
    ip_address: string;
    ping_ms: string;
    cpu_temp: string;
  } | null;
  system_logs: { line: string; is_error: boolean }[];
}

export const useCellularIncidentEvidence = (
  gatewayId: string | null | undefined,
  startTime?: string,
  endTime?: string,
) => {
  return useQuery<ICellularIncidentEvidence | null>({
    queryKey: ["cellularIncidentEvidence", gatewayId, startTime, endTime],
    queryFn: async () => {
      if (!gatewayId || !startTime) return null;
      const token = getToken();
      const headers: HeadersInit = {};
      if (token) headers["Authorization"] = `Bearer ${token}`;
      const params = new URLSearchParams({ start_time: startTime });
      if (endTime && endTime !== "-" && !endTime.toLowerCase().includes("now") && !endTime.toLowerCase().includes("ongoing")) {
        params.append("end_time", endTime);
      }
      const url = `${API_BASE_URL}/monitoring/reports/cellular/gateway/${encodeURIComponent(gatewayId)}/incident-evidence?${params.toString()}`;
      const res = await fetch(url, { headers, cache: "no-store" });
      if (!res.ok) return null;
      const json = await res.json();
      return json.data as ICellularIncidentEvidence;
    },
    enabled: Boolean(gatewayId && startTime),
    staleTime: 60000,
  });
};

export interface IDVRReportItem {
  no: number;
  id: string;
  location: string;
  customer?: string;
  type: string;
  has_dvr?: boolean;
  dvr_model: string;
  cpu_dvr_uptime: string;
  cpu_dvr_offline: string;
  cpu_dvr_success_rate: number | null;
  cpu_dvr_avg_resp_ms: number;
  kamera_total: number;
  kamera_online: number;
  kamera_no_video: number;
  kamera_offline: number;
  kamera_success_rate?: number | null;
  rec_uptime: string;
  rec_tidak_merekam: string;
  rec_error: string;
  rec_success_rate?: number | null;
  sla?: number | null;
  storage_kapasitas: string;
  storage_terpakai_pct: number | null;
  storage_rata_rata: string;
  jumlah_event: number;
  terakhir_offline: string;
}

export interface IDVRReportData {
  gateways: IDVRReportItem[];
  client_options?: string[];
  pagination: {
    total_items: number;
    total_pages: number;
    current_page: number;
    page_size: number;
    showing_start: number;
    showing_end: number;
  };
}

export interface IDVRReportFilters {
  search?: string;
  type?: string;
  dvr_brand?: string;
  location?: string;
  client?: string;
  date_range?: string;
  page?: number;
  pageSize?: number;
  sort_by?: string;
  sort_dir?: "asc" | "desc";
}

export const fetchDVRReport = async (
  filters?: IDVRReportFilters,
): Promise<IDVRReportData> => {
  const token = getToken();
  const headers: HeadersInit = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const params = new URLSearchParams();
  if (filters?.search) params.append("search", filters.search);
  if (filters?.type && filters.type !== "Semua Tipe")
    params.append("gateway_type", filters.type);
  if (
    filters?.dvr_brand &&
    !filters.dvr_brand.startsWith("Semua") &&
    !filters.dvr_brand.startsWith("All")
  )
    params.append("dvr_brand", filters.dvr_brand);
  if (
    filters?.location &&
    !filters.location.startsWith("Semua") &&
    !filters.location.startsWith("All")
  )
    params.append("location", filters.location);
  if (
    filters?.client &&
    !filters.client.startsWith("Semua") &&
    !filters.client.startsWith("All")
  )
    params.append("client", filters.client);
  if (filters?.date_range) params.append("date_range", filters.date_range);
  if (filters?.page) params.append("page", String(filters.page));
  if (filters?.pageSize) params.append("page_size", String(filters.pageSize));
  if (filters?.sort_by) params.append("sort_by", filters.sort_by);
  if (filters?.sort_by && filters?.sort_dir)
    params.append("sort_dir", filters.sort_dir);

  const url = `${API_BASE_URL}/monitoring/reports/dvr?${params.toString()}`;
  const response = await fetch(url, { headers, cache: "no-store" });

  if (!response.ok) {
    await handleFetchError(response);
  }

  const json = await response.json();
  return json.data;
};

export const useDVRReport = (filters?: IDVRReportFilters) => {
  return useQuery({
    queryKey: ["dvrReport", filters],
    queryFn: () => fetchDVRReport(filters),
    placeholderData: (prev) => prev,
    refetchInterval: 30000,
    staleTime: 20000,
  });
};

export const exportDVRReportExcelUrl = (filters?: IDVRReportFilters) => {
  const params = new URLSearchParams();
  if (filters?.search) params.append("search", filters.search);
  if (
    filters?.type &&
    !filters.type.startsWith("Semua") &&
    !filters.type.startsWith("All")
  )
    params.append("gateway_type", filters.type);
  if (
    filters?.dvr_brand &&
    !filters.dvr_brand.startsWith("Semua") &&
    !filters.dvr_brand.startsWith("All")
  )
    params.append("dvr_brand", filters.dvr_brand);
  if (
    filters?.location &&
    !filters.location.startsWith("Semua") &&
    !filters.location.startsWith("All")
  )
    params.append("location", filters.location);
  if (
    filters?.client &&
    !filters.client.startsWith("Semua") &&
    !filters.client.startsWith("All")
  )
    params.append("client", filters.client);
  if (filters?.date_range) params.append("date_range", filters.date_range);
  if (filters?.sort_by) params.append("sort_by", filters.sort_by);
  if (filters?.sort_dir) params.append("sort_dir", filters.sort_dir);
  return `${API_BASE_URL}/monitoring/reports/dvr/export-excel?${params.toString()}`;
};
export const exportDVRReportCsvUrl = exportDVRReportExcelUrl;

export const exportDVRDetailPdfUrl = (
  gatewayId: string,
  dateRange?: string,
) => {
  const params = new URLSearchParams();
  if (dateRange) params.append("date_range", dateRange);
  return `${API_BASE_URL}/monitoring/reports/dvr/gateway/${encodeURIComponent(gatewayId)}/export-pdf?${params.toString()}`;
};

export interface IDVRTroubleEventItem {
  no: number;
  start_time: string;
  end_time: string;
  duration: string;
  category: string;
  description: string;
  title?: string;
  cause?: string;
  recommendation?: string;
  metric?: string;
  date_str?: string;
  day_downtime_minutes?: number;
  status?: string;
  epoch?: number;
}

export interface IDVRTimelineSegment {
  status: "online" | "degraded" | "offline" | "no_data";
  start_pct: number;
  width_pct: number;
  label: string;
  period: string;
}

export interface IDVRTimelineTrack {
  track_name: string;
  segments: IDVRTimelineSegment[];
}

export interface IDVRReportGatewayDetail {
  id: string;
  status: string;
  location: string;
  customer?: string;
  has_dvr?: boolean;
  cpu_dvr_status?: string;
  sla?: number | null;
  is_last_known?: boolean;
  last_connected_at?: string;
  type: string;
  dvr_model: string;
  kamera_channels: string;
  storage_capacity: string;
  period: string;
  period_hours: string;
  cpu_dvr_uptime: string;
  cpu_dvr_uptime_pct: string;
  cpu_dvr_offline: string;
  cpu_dvr_offline_pct: string;
  success_rate: string;
  success_rate_checks: string;
  avg_response_time: string;
  rec_uptime: string;
  rec_uptime_pct: string;
  rec_tidak_merekam: string;
  rec_tidak_merekam_pct: string;
  rec_error: string;
  rec_error_pct: string;
  camera_offline?: string;
  camera_offline_pct?: string;
  storage_used_pct: number | null;
  kamera_total: number;
  kamera_online: number;
  kamera_no_video: number;
  kamera_offline: number;
  timeline_tracks: IDVRTimelineTrack[];
  trouble_events: IDVRTroubleEventItem[];
  daily_breakdown?: IDailySlaRecord[];
  daily_summary?: IDailySlaSummary;
  camera_list?: any[];
  recording_info?: any;
  cameras_info?: any;
}

export const fetchDVRReportGatewayDetail = async (
  gatewayId: string,
  dateRange?: string,
): Promise<IDVRReportGatewayDetail> => {
  const token = getToken();
  const headers: HeadersInit = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const params = new URLSearchParams();
  if (dateRange) params.append("date_range", dateRange);

  const url = `${API_BASE_URL}/monitoring/reports/dvr/gateway/${encodeURIComponent(gatewayId)}/detail?${params.toString()}`;
  const response = await fetch(url, { headers, cache: "no-store" });

  if (!response.ok) {
    await handleFetchError(response);
  }

  const json = await response.json();
  return json.data;
};

export const useDVRReportGatewayDetail = (
  gatewayId: string | null,
  dateRange?: string,
) => {
  return useQuery({
    queryKey: ["dvrReportGatewayDetail", gatewayId, dateRange],
    queryFn: () =>
      gatewayId ? fetchDVRReportGatewayDetail(gatewayId, dateRange) : null,
    enabled: !!gatewayId,
    refetchInterval: 30000,
    staleTime: 20000,
  });
};

export interface IDVRIncidentEvidence {
  evidence_summary?: string | null;
  system_logs: { line: string; is_error: boolean }[];
}

export const fetchDVRIncidentEvidence = async (
  gatewayId: string,
  startTime: string,
  endTime?: string,
): Promise<IDVRIncidentEvidence> => {
  const token = getToken();
  const headers: HeadersInit = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const params = new URLSearchParams();
  params.append("start_time", startTime);
  if (endTime) params.append("end_time", endTime);

  const url = `${API_BASE_URL}/monitoring/reports/dvr/gateway/${encodeURIComponent(gatewayId)}/incident-evidence?${params.toString()}`;
  const response = await fetch(url, { headers, cache: "no-store" });
  if (!response.ok) {
    await handleFetchError(response);
  }
  const json = await response.json();
  return json.data;
};

export const useDVRIncidentEvidence = (
  gatewayId: string | null,
  startTime: string | null,
  endTime?: string | null,
) => {
  return useQuery({
    queryKey: ["dvrIncidentEvidence", gatewayId, startTime, endTime],
    queryFn: () =>
      gatewayId && startTime
        ? fetchDVRIncidentEvidence(gatewayId, startTime, endTime || undefined)
        : null,
    enabled: !!gatewayId && !!startTime,
    staleTime: 60000,
  });
};

export interface IHealthReportItem {
  no: number;
  id: string;
  location: string;
  customer?: string;
  type: string;
  cpu_avg: number;
  cpu_max: number;
  cpu_gt_80_duration: string;
  ram_avg: number;
  ram_max: number;
  ram_gt_80_duration: string;
  sd_avg: number;
  sd_max: number;
  sd_gt_90_duration: string;
  sd_health_status: string;
  sd_life_pct: number;
  temp_avg: number;
  temp_max: number;
  uptime_duration: string;
  downtime_duration?: string;
  uptime_pct: number;
  sla?: number;
  jumlah_event: number;
}

export interface IHealthReportData {
  gateways: IHealthReportItem[];
  client_options?: string[];
  pagination: {
    total_items: number;
    total_pages: number;
    current_page: number;
    page_size: number;
    showing_start: number;
    showing_end: number;
  };
}

export interface IHealthReportFilters {
  search?: string;
  type?: string;
  location?: string;
  client?: string;
  date_range?: string;
  page?: number;
  pageSize?: number;
  sort_by?: string;
  sort_dir?: "asc" | "desc";
}

export const fetchHealthReport = async (
  filters?: IHealthReportFilters,
): Promise<IHealthReportData> => {
  const token = getToken();
  const headers: HeadersInit = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const params = new URLSearchParams();
  if (filters?.search) params.append("search", filters.search);
  if (filters?.type && filters.type !== "Semua Tipe")
    params.append("gateway_type", filters.type);
  if (
    filters?.location &&
    !filters.location.startsWith("Semua") &&
    !filters.location.startsWith("All")
  )
    params.append("location", filters.location);
  if (
    filters?.client &&
    !filters.client.startsWith("Semua") &&
    !filters.client.startsWith("All")
  )
    params.append("client", filters.client);
  if (filters?.date_range) params.append("date_range", filters.date_range);
  if (filters?.page) params.append("page", String(filters.page));
  if (filters?.pageSize) params.append("page_size", String(filters.pageSize));
  if (filters?.sort_by) params.append("sort_by", filters.sort_by);
  if (filters?.sort_by && filters?.sort_dir)
    params.append("sort_dir", filters.sort_dir);

  const url = `${API_BASE_URL}/monitoring/reports/health?${params.toString()}`;
  const response = await fetch(url, { headers, cache: "no-store" });

  if (!response.ok) {
    await handleFetchError(response);
  }

  const json = await response.json();
  return json.data;
};

export const useHealthReport = (filters?: IHealthReportFilters) => {
  return useQuery({
    queryKey: ["healthReport", filters],
    queryFn: () => fetchHealthReport(filters),
    refetchInterval: 30000,
    staleTime: 20000,
    placeholderData: (prev) => prev,
  });
};

export const exportHealthReportExcelUrl = (filters?: IHealthReportFilters) => {
  const params = new URLSearchParams();
  if (filters?.search) params.append("search", filters.search);
  if (filters?.type && filters.type !== "Semua Tipe")
    params.append("gateway_type", filters.type);
  if (
    filters?.location &&
    !filters.location.startsWith("Semua") &&
    !filters.location.startsWith("All")
  )
    params.append("location", filters.location);
  if (
    filters?.client &&
    !filters.client.startsWith("Semua") &&
    !filters.client.startsWith("All")
  )
    params.append("client", filters.client);
  if (filters?.date_range) params.append("date_range", filters.date_range);
  return `${API_BASE_URL}/monitoring/reports/health/export-excel?${params.toString()}`;
};
export const exportHealthReportCsvUrl = exportHealthReportExcelUrl;

export const exportHealthDetailPdfUrl = (
  gatewayId: string,
  dateRange?: string,
) => {
  const params = new URLSearchParams();
  if (dateRange) params.append("date_range", dateRange);
  return `${API_BASE_URL}/monitoring/reports/health/gateway/${encodeURIComponent(gatewayId)}/export-pdf?${params.toString()}`;
};

export interface IHealthTrendPoint {
  date: string;
  value: number;
  peak?: number;
  min?: number;
  time?: string;
  day?: number;
  date_key?: string;
}

export interface IHealthReportEvent {
  no: number;
  start_time: string;
  end_time: string;
  duration: string;
  category: string;
  value: string;
  description: string;
  title?: string;
  cause?: string;
  reason?: string;
  status?: string;
  duration_minutes?: number;
  metric?: string;
  date_str?: string;
  recommendation?: string;
}

export interface IHealthTimelineSegment {
  status:
    | "normal"
    | "cpu_high"
    | "ram_high"
    | "sd_high"
    | "suhu_high"
    | "no_data"
    | "offline";
  start_pct: number;
  width_pct: number;
  label: string;
  period: string;
}

export interface IHealthTimelineTrack {
  track_name: string;
  segments: IHealthTimelineSegment[];
}

export interface IHealthReportGatewayDetail {
  id: string;
  status: string;
  is_offline?: boolean;
  customer?: string;
  location: string;
  type: string;
  cpu_spec: string;
  ram_spec: string;
  sd_spec: string;
  modem_spec: string;
  provider_spec: string;
  period: string;
  period_hours: string;
  uptime_duration: string;
  uptime_pct: string;
  downtime_duration?: string;
  downtime_pct?: string;
  sla_target?: string | number;
  sla_target_hours?: string;
  sla_status?: string;
  sla_downtime_allowed?: string;
  cpu_avg: number;
  cpu_max: number;
  ram_avg: number;
  ram_max: number;
  sd_avg: number;
  sd_max: number;
  sd_health_status: string;
  sd_life_pct: number;
  temp_avg: number;
  temp_max: number;
  cpu_trend: IHealthTrendPoint[];
  ram_trend: IHealthTrendPoint[];
  sd_trend: IHealthTrendPoint[];
  temp_trend?: IHealthTrendPoint[];
  timeline_tracks: IHealthTimelineTrack[];
  events: IHealthReportEvent[];
  daily_breakdown?: IDailySlaRecord[];
  daily_summary?: IDailySlaSummary;
  camera_list?: any[];
  recording_info?: any;
  cameras_info?: any;
}

export const fetchHealthReportGatewayDetail = async (
  gatewayId: string,
  dateRange?: string,
): Promise<IHealthReportGatewayDetail> => {
  const token = getToken();
  const headers: HeadersInit = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const params = new URLSearchParams();
  if (dateRange) params.append("date_range", dateRange);

  const url = `${API_BASE_URL}/monitoring/reports/health/gateway/${encodeURIComponent(gatewayId)}/detail?${params.toString()}`;
  const response = await fetch(url, { headers, cache: "no-store" });

  if (!response.ok) {
    await handleFetchError(response);
  }

  const json = await response.json();
  return json.data;
};

export const useHealthReportGatewayDetail = (
  gatewayId: string | null,
  dateRange?: string,
) => {
  return useQuery({
    queryKey: ["healthReportGatewayDetail", gatewayId, dateRange],
    queryFn: () =>
      gatewayId ? fetchHealthReportGatewayDetail(gatewayId, dateRange) : null,
    enabled: !!gatewayId,
    refetchInterval: 30000,
    staleTime: 20000,
  });
};

export const useHealthIncidentEvidence = (
  gatewayId: string | null,
  startTime: string | null,
  endTime?: string | null,
) => {
  return useQuery<{
    evidence_summary: string | null;
    system_logs: { line: string; is_error: boolean }[];
  }>({
    queryKey: ["healthIncidentEvidence", gatewayId, startTime, endTime],
    queryFn: async () => {
      const token = getToken();
      const headers: HeadersInit = {};
      if (token) headers["Authorization"] = `Bearer ${token}`;
      const params = new URLSearchParams();
      if (startTime) params.append("start_time", startTime);
      if (endTime) params.append("end_time", endTime);
      const url = `${API_BASE_URL}/monitoring/reports/health/gateway/${encodeURIComponent(gatewayId || "")}/incident-evidence?${params.toString()}`;
      const response = await fetch(url, { headers, cache: "no-store" });
      if (!response.ok) return { evidence_summary: null, system_logs: [] };
      const json = await response.json();
      return json.data || { evidence_summary: null, system_logs: [] };
    },
    enabled: Boolean(gatewayId && startTime),
    staleTime: 60000,
  });
};

export interface ISDHealthDetails {
  status: string;
  health_percent?: number | string;
  bad_sector: number | string;
  wear_level: string;
  temperature: string;
  io_error: number | string;
}

export interface IDowntimeEvent {
  no: number;
  date_str?: string;
  start_time: string;
  end_time: string;
  duration: string;
  accumulated_hours: string;
  category: string;
  reason: string;
  description?: string;
  title?: string;
  sla_impact_pct: number;
  status: string;
}

export interface ISystemHealthEventItem {
  id?: string;
  title: string;
  time: string;
  status?: "success" | "warning" | "error" | "info";
  duration?: string;
  category?: string;
  epoch?: number;
}

export interface IDailyBreakdownRow {
  date: string;
  day_name: string;
  date_full: string;
  date_iso: string;
  uptime_min: number;
  downtime_min: number;
  success_rate: number;
  is_sla_met: boolean;
  sla_status: string;
  total_observed_min: number;
}

export interface IDailySummary {
  count: number;
  total_observed_min: number;
  total_uptime_min: number;
  total_downtime_min: number;
  avg_success_rate: number;
  is_sla_met: boolean;
  sla_status: string;
}

export interface IDailyUptime {
  date_str: string;
  total_period_hours: number;
  total_period_str: string;
  total_period_minutes: number;
  uptime_minutes: number;
  uptime_text: string;
  uptime_pct: number;
  downtime_minutes: number;
  downtime_text: string;
  downtime_pct: number;
  sla_target_pct: number;
  sla_min_uptime_text: string;
  sla_max_down_text: string;
  is_sla_met: boolean;
  sla_diff_pct: string;
  tolerance_text: string;
  incidents: IDowntimeEvent[];
  daily_breakdown?: IDailyBreakdownRow[];
  summary?: IDailySummary;
}

export interface IPowerInfo {
  source: string;
  status: string;
  badge: string;
  is_drop: boolean;
  voltage: string;
  adapter_voltage: string;
  battery_percent: number | null;
  charging_state: string;
  raw_text: string;
  explanation: string;
  broadcom_register: string;
}

export interface IGatewayDetailData {
  id: string;
  device_uuid?: string;
  device_name?: string;
  customer?: string;
  client_name?: string;
  location: string;
  type: string;
  model: string;
  ip_address: string;
  vpn_ip?: string | null;
  uptime: string;
  last_update: string;
  service_status: string;
  condition_label?: string;
  condition_desc?: string;
  condition_severity?: "ok" | "warning" | "critical" | "neutral" | string;
  hardware_issue?: boolean;
  cellular_issue?: boolean;
  offline_duration?: string | null;
  last_seen_wib?: string;
  evidence_badges?: Array<{ label: string; tone: string }>;
  recent_logs?: Array<{ time_wib: string; metric: string; message: string; status: string }>;
  last_hardware_snapshot?: {
    cpu_percent?: number | string | null;
    cpu_temp?: number | null;
    ram_percent?: number | string | null;
    ram_used_mb?: number | null;
    ram_total_mb?: number | null;
    disk_percent?: number | string | null;
    sd_used_gb?: number | string | null;
    sd_total_gb?: number | string | null;
    storage_health?: string | null;
    storage_health_percent?: number | string | null;
    power_status?: string | null;
    battery_percent?: number | null;
    voltage?: string | null;
  };
  cpu_percent: number | string;
  cpu_min: string;
  cpu_max: string;
  cpu_sparkline: number[];
  ram_percent: number | string;
  ram_min: string;
  ram_max: string;
  ram_sparkline: number[];
  ram_total_gb?: number | string;
  ram_used_gb?: number | string;
  ram_free_gb?: number | string;
  sd_percent: number | string;
  sd_used_gb: number | string;
  sd_total_gb: number | string;
  sd_sparkline: number[];
  sd_health: ISDHealthDetails;
  uptime_days: number | string;
  uptime_hours: number | string;
  uptime_status: string;
  uptime_subtext: string;
  month_period?: string;
  month_total_hours?: number;
  uptime_duration?: string;
  uptime_pct?: string;
  downtime_duration?: string;
  downtime_pct?: string;
  sla_target?: number;
  sla_target_hours?: string;
  sla_status?: string;
  sla_downtime_allowed?: string;
  downtime_events?: IDowntimeEvent[];
  events?: ISystemHealthEventItem[];
  daily_uptime?: IDailyUptime;
  power_info?: IPowerInfo;
  status?: string;
  reason?: string;
  reason_desc?: string;
  evidence?: IAIOpsEvidence | any;
}

export const fetchGatewayDetail = async (
  gatewayId: string,
): Promise<IGatewayDetailData> => {
  const token = getToken();
  const headers: HeadersInit = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const url = `${API_BASE_URL}/monitoring/gateway/${encodeURIComponent(gatewayId)}/detail`;
  const response = await fetch(url, { headers, cache: "no-store" });

  if (!response.ok) {
    await handleFetchError(response);
  }

  const json = await response.json();
  return json.data;
};

export const useGatewayDetail = (gatewayId: string | null) => {
  return useQuery({
    queryKey: ["gatewayDetail", gatewayId],
    queryFn: () => (gatewayId ? fetchGatewayDetail(gatewayId) : null),
    enabled: !!gatewayId,
    refetchInterval: 60000,
    staleTime: 20000,
  });
};

export interface ICPUModemDetail {
  status: string;
  message: string;
  port: string;
  baudrate: number;
  driver: string;
  last_check: string;
}

export interface ISignalHistoryPoint {
  date: string;
  date_iso: string;
  date_key: string;
  day: number;
  time: string;
  hour: number;
  value: number;
}

export interface ISignalStrengthDetail {
  rsrp: number;
  unit: string;
  max_rsrp: string;
  min_rsrp: string;
  avg_rsrp: string;
  sparkline: number[];
  max_time?: string;
  min_time?: string;
  csq?: number;
  history?: ISignalHistoryPoint[];
  period_start?: string;
  period_end?: string;
}

export interface INetworkSIMDetail {
  network_type: string;
  network_sub: string;
  operator: string;
  sim_status: string;
  imsi: string;
  iccid: string;
  phone_number?: string;
  quota_info?: string;
  quota_main_gb?: number;
  data_upload: string;
  data_download: string;
  ping_ms?: number | null;
  packet_loss_pct?: number | null;
  throughput?: string;
  roaming: string;
}

export interface IModemTempDetail {
  temperature: number;
  unit: string;
  max_temp: string;
  min_temp: string;
  avg_temp: string;
  sparkline: number[];
  max_time?: string;
  min_time?: string;
}

export interface ICellularEventItem {
  id?: string;
  title: string;
  time: string;
  status?: "success" | "warning" | "error" | "info";
  duration?: string;
  category?: string;
  event_type?: "incident" | "activity" | string;
  type?: "incident" | "activity" | string;
  epoch?: number;
}

export interface ICellularGatewayDetailData {
  id: string;
  device_uuid?: string;
  device_name?: string;
  customer?: string;
  client_name?: string;
  location: string;
  type: string;
  model: string;
  modem: string;
  provider: string;
  sim_card: string;
  ip_address: string;
  last_update: string;
  status?: string;
  service_status: string;
  cpu_modem: ICPUModemDetail;
  signal_strength: ISignalStrengthDetail;
  network_sim: INetworkSIMDetail;
  modem_temperature: IModemTempDetail;
  events?: ICellularEventItem[];
  incident_events?: ICellularEventItem[];
  activity_events?: ICellularEventItem[];
  evidence?: IAIOpsEvidence | Array<{
    num?: number;
    label: string;
    badge?: string;
    value?: string;
    status: "good" | "warn" | "bad";
    detail?: string;
  }> | any;
  reason?: string;
  reason_desc?: string;
  evidence_verdict?: string;
  evidence_badge?: string;
  data_traffic?: {
    interface?: string;
    cellular_ip?: string;
    ping_ms?: number | null;
    packet_loss_pct?: number | null;
    throughput?: string;
    rx_human?: string;
    tx_human?: string;
  };
  last_incident?: {
    title: string;
    code: string;
    duration: string;
    message: string;
    recommendation?: string;
    time_wib: string;
    status: string;
    severity?: string;
  } | null;
  condition_label?: string;
  condition_desc?: string;
  condition_severity?: "ok" | "warning" | "critical" | "neutral" | string;
  cellular_issue?: boolean;
  vpn_ip?: string | null;
  offline_duration?: string | null;
  last_seen_wib?: string;
  evidence_badges?: Array<{ label: string; tone: string }>;
  recent_logs?: Array<{ time_wib: string; metric: string; message: string; status: string }>;
  last_cellular_snapshot?: {
    provider?: string | null;
    sim_status?: string | null;
    cpu_modem?: string | null;
    modem_model?: string | null;
    signal_rsrp?: string | null;
    rsrp_num?: number | null;
    data_status?: string | null;
    is_quota_empty?: boolean;
    no_internet_reason?: "quota_empty" | "ppp_down" | "ping_timeout" | null;
    cellular_ip?: string | null;
    network_type?: string | null;
    apn?: string | null;
    iccid?: string | null;
    imei?: string | null;
    quota_main_gb?: number | null;
    quota_info?: string | null;
  };
  last_valid_cellular?: {
    time_wib: string;
    date_iso: string;
    ago: string;
    rsrp?: number | null;
    csq?: number | null;
    provider?: string | null;
  } | null;
}

export const fetchCellularGatewayDetail = async (
  gatewayId: string,
): Promise<ICellularGatewayDetailData> => {
  const token = getToken();
  const headers: HeadersInit = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const url = `${API_BASE_URL}/monitoring/cellular/gateway/${encodeURIComponent(gatewayId)}/detail`;
  const response = await fetch(url, { headers, cache: "no-store" });

  if (!response.ok) {
    await handleFetchError(response);
  }

  const json = await response.json();
  return json.data;
};

export const useCellularGatewayDetail = (gatewayId: string | null) => {
  return useQuery({
    queryKey: ["cellularGatewayDetail", gatewayId],
    queryFn: () => (gatewayId ? fetchCellularGatewayDetail(gatewayId) : null),
    enabled: !!gatewayId,
    refetchInterval: 60000,
    staleTime: 20000,
  });
};

export interface IGatewaySystemLogItem {
  timestamp: string;
  level: "INFO" | "WARN" | "ERROR" | string;
  message: string;
  is_alert: boolean;
}

export interface IGatewaySystemLogsData {
  gateway_id: string;
  device_uuid?: string;
  location?: string;
  date: string;
  total_logs: number;
  logs: IGatewaySystemLogItem[];
  raw_text: string;
}

export const fetchGatewaySystemLogs = async (
  gatewayId: string,
  date?: string,
  search?: string,
  level?: string,
): Promise<IGatewaySystemLogsData> => {
  const token = getToken();
  const headers: HeadersInit = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const params = new URLSearchParams();
  if (date) params.append("date", date);
  if (search) params.append("search", search);
  if (level && level !== "ALL") params.append("level", level);

  const url = `${API_BASE_URL}/monitoring/cellular/gateway/${encodeURIComponent(gatewayId)}/system-logs?${params.toString()}`;
  const response = await fetch(url, { headers, cache: "no-store" });
  if (!response.ok) {
    await handleFetchError(response);
  }
  const json = await response.json();
  return json.data;
};

export const useGatewaySystemLogs = (
  gatewayId: string | null,
  date?: string,
  search?: string,
  level?: string,
) => {
  return useQuery({
    queryKey: ["gatewaySystemLogs", gatewayId, date, search, level],
    queryFn: () =>
      gatewayId
        ? fetchGatewaySystemLogs(gatewayId, date, search, level)
        : null,
    enabled: Boolean(gatewayId),
    refetchInterval: 60000,
  });
};

export const downloadGatewaySystemLogsUrl = (
  gatewayId: string,
  date?: string,
  search?: string,
  level?: string,
): string => {
  const params = new URLSearchParams();
  if (date) params.append("date", date);
  if (search) params.append("search", search);
  if (level && level !== "ALL") params.append("level", level);
  params.append("download", "true");
  return `${API_BASE_URL}/monitoring/cellular/gateway/${encodeURIComponent(gatewayId)}/system-logs?${params.toString()}`;
};

export interface ICPUDVRDetail {
  status: string;
  message: string;
  port: string;
  response_time: string;
  packet_loss: string;
  last_check: string;
}

export interface ICameraStatusDetail {
  total: number;
  online: number;
  no_video: number;
  offline: number;
  percent: number;
  sparkline: number[];
  is_offline?: boolean;
}

export interface IRecordingStorageDetail {
  status: string;
  used_tb: number;
  total_tb: number;
  percent: number;
  retention_days: number;
  sparkline: number[];
  is_offline?: boolean;
}

export interface IDVRHealthDetail {
  status: string;
  hdd_status: string;
  temperature: string;
  fan_status: string;
  bad_sector: number;
  power_on_hours?: number;
  health_percent?: number;
  health_label?: string;
  is_offline?: boolean;
}

export interface ICameraChannelPreview {
  channel: number;
  name: string;
  status: string;
  is_recording: boolean;
  fps: number;
  resolution: string;
  bitrate: string;
  timestamp: string;
  is_offline?: boolean;
}

export interface IDVREventItem {
  id?: string;
  title: string;
  time: string;
  status?: "success" | "warning" | "error" | "info";
  duration?: string;
  category?: string;
  epoch?: number;
}

export interface IDVRGatewayDetailData {
  id: string;
  device_uuid?: string;
  device_name?: string;
  customer?: string;
  client_name?: string;
  location: string;
  type: string;
  model: string;
  dvr_model: string;
  has_dvr?: boolean;
  is_last_known?: boolean;
  last_connected_at?: string | null;
  ip_address: string;
  vpn_ip?: string | null;
  last_update: string;
  status?: string;
  is_offline?: boolean;
  offline_duration?: string;
  last_telemetry_time?: string;
  service_status: string;
  cpu_dvr: ICPUDVRDetail;
  camera_status: ICameraStatusDetail;
  recording_storage: IRecordingStorageDetail;
  dvr_health: IDVRHealthDetail;
  cameras: ICameraChannelPreview[];
  firmware?: string;
  serial_number?: string;
  device_type?: string;
  events?: IDVREventItem[];
  reason?: string;
  reason_desc?: string;
  evidence?: IAIOpsEvidence;
  last_valid_provider?: string | null;
  last_valid_rsrp?: string | null;
  condition_label?: string;
  condition_desc?: string;
  condition_severity?: "ok" | "warning" | "critical" | "neutral" | string;
  hardware_issue?: boolean;
  last_seen_wib?: string;
  evidence_badges?: Array<{ label: string; tone: string }>;
  recent_logs?: Array<{ time_wib: string; metric: string; message: string; status: string }>;
}

export const fetchDVRGatewayDetail = async (
  gatewayId: string,
): Promise<IDVRGatewayDetailData> => {
  const token = getToken();
  const headers: HeadersInit = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const url = `${API_BASE_URL}/monitoring/dvr/gateway/${encodeURIComponent(gatewayId)}/detail`;
  const response = await fetch(url, { headers, cache: "no-store" });

  if (!response.ok) {
    await handleFetchError(response);
  }

  const json = await response.json();
  return json.data;
};

export const useDVRGatewayDetail = (gatewayId: string | null) => {
  return useQuery({
    queryKey: ["dvrGatewayDetail", gatewayId],
    queryFn: () => (gatewayId ? fetchDVRGatewayDetail(gatewayId) : null),
    enabled: !!gatewayId,
    refetchInterval: 60000,
    staleTime: 20000,
  });
};

export const rebootDVRGateway = async (gatewayId: string): Promise<any> => {
  const token = getToken();
  const headers: HeadersInit = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const response = await fetch(
    `${API_BASE_URL}/monitoring/dvr/gateway/${gatewayId}/reboot`,
    {
      method: "POST",
      headers,
    },
  );

  if (!response.ok) {
    await handleFetchError(response);
  }

  const json = await response.json();
  return json.data;
};

export const useRebootDVRGateway = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (gatewayId: string) => rebootDVRGateway(gatewayId),
    onSuccess: (_, gatewayId) => {
      queryClient.invalidateQueries({
        queryKey: ["dvrGatewayDetail", gatewayId],
      });
      queryClient.invalidateQueries({ queryKey: ["dvrDashboard"] });
    },
  });
};

/**
 * Client-side file downloader that carries authorization token headers,
 * extracts filename from Content-Disposition if present, and triggers browser save.
 */
export const downloadReportFile = async (
  url: string,
  defaultFilename = "report_export",
): Promise<void> => {
  const token = getToken();
  const headers: HeadersInit = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const response = await fetch(url, { headers });
  if (!response.ok) {
    let errorMsg = `Download failed with status ${response.status}`;
    try {
      const errJson = await response.json();
      if (errJson.detail) errorMsg = errJson.detail;
    } catch {}
    throw new Error(errorMsg);
  }

  let filename = defaultFilename;
  const disposition = response.headers.get("Content-Disposition");
  if (disposition && disposition.includes("filename=")) {
    const match = disposition.match(/filename=(?:"([^"]+)"|([^;]+))/);
    if (match && (match[1] || match[2])) {
      filename = (match[1] || match[2]).trim();
    }
  }

  const blob = await response.blob();
  const downloadUrl = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = downloadUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.URL.revokeObjectURL(downloadUrl);
};

// =========================================================================
// REPORT SLA (FLEET SLA & AVAILABILITY)
// =========================================================================

export interface ISLAReportFilters {
  search?: string;
  type?: string;
  sla_status?: string;
  date_range?: string;
  client?: string;
  page?: number;
  pageSize?: number;
  sort_by?: string;
  sort_dir?: "asc" | "desc";
}

export interface ISLAReportItem {
  no: number;
  id: string;
  device_uuid?: string;
  device_name?: string;
  location: string;
  type: string;
  customer: string;
  hardware_model: string;

  // Smartbox
  smartbox_status: string;
  smartbox_uptime_pct: number;
  smartbox_uptime_duration?: string;

  // DVR
  dvr_status: string;
  dvr_uptime_pct: number | null;
  dvr_uptime_duration?: string;

  // Network
  network_status: string;
  network_uptime_pct: number;
  network_uptime_duration?: string;

  // SLA
  sla_uptime_pct: number;
  sla_failure_rate_pct: number;

  // References
  overall_sla_pct: number;
  gateway_sla_pct: number;
  cellular_sla_pct: number;
  dvr_sla_pct: number;
  gateway_uptime_str?: string;
  gateway_offline_str?: string;
  cellular_uptime_str?: string;
  cellular_offline_str?: string;
  dvr_uptime_str?: string;
  dvr_offline_str?: string;
  events_count: number;
  last_update?: string;
}

export interface ISLAReportSummary {
  total_gateways: number;
  total_locations: number;
  inactive_devices_count?: number;
  device_online_count: number;
  device_offline_count: number;
  total_cameras: number;
  cameras_online: number;
  cameras_offline: number;
  total_storage_tb: number;
  storage_used_tb: number;
  avg_sla_uptime: number;
  avg_sla_failure_rate: number;
  avg_smartbox_uptime: number;
  avg_dvr_uptime: number;
  avg_network_uptime: number;
  total_incidents: number;
  mttr_minutes: number;
  mttr_formatted: string;
  mtbf_hours: number;
  mtbf_formatted: string;
  meet_sla_count: number;
  breach_sla_count: number;
  meet_sla_percent: number;
  smartbox_hitam_sla: number;
  smartbox_putih_sla: number;
}

export interface ISLAReportData {
  gateways: ISLAReportItem[];
  summary: ISLAReportSummary;
  pagination: {
    total_items: number;
    total_pages: number;
    current_page: number;
    page_size: number;
    showing_start: number;
    showing_end: number;
  };
  client_options?: string[];
}

export const fetchSLAReport = async (
  filters?: ISLAReportFilters,
): Promise<ISLAReportData> => {
  const token = getToken();
  const headers: HeadersInit = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const params = new URLSearchParams();
  if (filters?.search) params.append("search", filters.search);
  if (
    filters?.type &&
    filters.type !== "All Types" &&
    filters.type !== "Semua Tipe"
  )
    params.append("type", filters.type);
  if (
    filters?.sla_status &&
    filters.sla_status !== "All SLA" &&
    filters.sla_status !== "Semua SLA"
  )
    params.append("sla_status", filters.sla_status);
  if (
    filters?.client &&
    filters.client !== "All Clients" &&
    filters.client !== "Semua Client"
  )
    params.append("client", filters.client);
  if (filters?.date_range) params.append("date_range", filters.date_range);
  if (filters?.page) params.append("page", filters.page.toString());
  if (filters?.pageSize)
    params.append("page_size", filters.pageSize.toString());
  if (filters?.sort_by) params.append("sort_by", filters.sort_by);
  if (filters?.sort_by && filters?.sort_dir)
    params.append("sort_dir", filters.sort_dir);

  const url = `${API_BASE_URL}/monitoring/reports/sla?${params.toString()}`;
  const response = await fetch(url, { headers, cache: "no-store" });
  if (!response.ok) {
    await handleFetchError(response);
  }
  const json = await response.json();
  return json.data;
};

export const useSLAReport = (filters?: ISLAReportFilters) => {
  return useQuery({
    queryKey: ["slaReport", filters],
    queryFn: () => fetchSLAReport(filters),
    refetchInterval: 30000,
    staleTime: 20000,
    placeholderData: (prev) => prev,
  });
};

export const exportSLAReportExcelUrl = (filters?: ISLAReportFilters) => {
  const params = new URLSearchParams();
  if (filters?.search) params.append("search", filters.search);
  if (
    filters?.type &&
    filters.type !== "All Types" &&
    filters.type !== "Semua Tipe"
  )
    params.append("type", filters.type);
  if (
    filters?.sla_status &&
    filters.sla_status !== "All SLA" &&
    filters.sla_status !== "Semua SLA"
  )
    params.append("sla_status", filters.sla_status);
  if (
    filters?.client &&
    filters.client !== "All Clients" &&
    filters.client !== "Semua Client"
  )
    params.append("client", filters.client);
  if (filters?.date_range) params.append("date_range", filters.date_range);
  return `${API_BASE_URL}/monitoring/reports/sla/export-excel?${params.toString()}`;
};

export const exportSLADetailPdfUrl = (
  gatewayId: string,
  dateRange?: string,
) => {
  const params = new URLSearchParams();
  if (dateRange) params.append("date_range", dateRange);
  return `${API_BASE_URL}/monitoring/reports/sla/gateway/${encodeURIComponent(gatewayId)}/export-pdf?${params.toString()}`;
};

export interface ISLAReportGatewayDetail {
  id: string;
  device_uuid?: string;
  device_name?: string;
  client_id?: string;
  client_name?: string;
  location: string;
  type: string;
  customer: string;
  hardware_model: string;
  status: string;
  period: string;
  period_hours: string;
  sla_target: number;
  sla_uptime_pct: number;
  sla_failure_rate_pct: number;
  meets_sla: boolean;
  smartbox_status: string;
  smartbox_uptime_pct: number;
  smartbox_uptime_duration: string;
  smartbox_offline_duration: string;
  dvr_status: string;
  dvr_uptime_pct: number | null;
  dvr_uptime_duration: string;
  dvr_offline_duration: string;
  network_status: string;
  network_uptime_pct: number;
  network_uptime_duration: string;
  network_offline_duration: string;
  trouble_events: any[];
  daily_breakdown: any[];
  daily_summary?: any;
  timeline_tracks?: any[];
}

export const fetchSLAReportGatewayDetail = async (
  gatewayId: string,
  dateRange?: string,
): Promise<ISLAReportGatewayDetail> => {
  const token = getToken();
  const headers: HeadersInit = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const params = new URLSearchParams();
  if (dateRange) params.append("date_range", dateRange);

  const url = `${API_BASE_URL}/monitoring/reports/sla/gateway/${encodeURIComponent(gatewayId)}/detail?${params.toString()}`;
  const response = await fetch(url, { headers, cache: "no-store" });

  if (!response.ok) {
    await handleFetchError(response);
  }

  const json = await response.json();
  return json.data;
};

export const useSLAReportGatewayDetail = (
  gatewayId: string | null,
  dateRange?: string,
) => {
  return useQuery({
    queryKey: ["slaReportGatewayDetail", gatewayId, dateRange],
    queryFn: () =>
      gatewayId ? fetchSLAReportGatewayDetail(gatewayId, dateRange) : null,
    enabled: Boolean(gatewayId),
    refetchInterval: 30000,
    staleTime: 20000,
  });
};

// =========================================================================
// UNIFIED OVERVIEW SUMMARY (100% REAL FLEET + INCIDENT ALERTS)
// =========================================================================

export interface IOverviewActiveIncident {
  id: string;
  device_id: string;
  location: string;
  client: string;
  model: "SmartBox Black" | "SmartBox White" | string;
  category: "offline" | "cellular" | "dvr" | "system";
  severity: "offline" | "disconnected" | "critical" | "warning" | string;
  alert_title: string;
  alert_detail: string;
  metric: string;
  duration: string;
  last_update: string;
  detail_href: string;
}

export interface IOverviewHistoryAlert {
  id: string;
  device_id: string;
  device_name: string;
  metric: string;
  category: string;
  title: string;
  description: string;
  duration: string;
  duration_minutes: number;
  start_time_wib?: string;
  end_time_wib?: string;
  status: string;
}

export interface IOverviewSummaryData {
  fleet: {
    total_locations: number;
    total_clients: number;
    total_gateways: number;
    online: number;
    healthy: number;
    warning: number;
    offline: number;
    online_percent: number;
    warning_percent: number;
    offline_percent: number;
    offline_by_cause?: {
      system: number;
      cellular: number;
      unknown: number;
    };
    smartbox_hitam: { total: number; online: number; offline: number };
    smartbox_putih: { total: number; online: number; offline: number };
  };
  system_health: {
    cpu_avg: number;
    cpu_max: number;
    ram_avg: number;
    ram_max: number;
    sd_avg: number;
    avg_sd_life: number;
    sd_good: number;
    sd_warning: number;
    sd_critical: number;
    temp_avg: number;
    temp_max: number;
    sla_pct: number;
    health_distribution: {
      normal: number;
      warning: number;
      critical: number;
      offline: number;
    };
    variant_breakdown?: Record<string, { black: number; white: number }>;
  };
  cellular: {
    avg_rsrp: number | null;
    signal_quality: string;
    modem_connected: number;
    modem_disconnected: number;
    modem_connected_pct: number;
    sim_ready: number;
    sim_not_detected: number;
    top_provider: string;
    top_provider_pct: number;
    providers: Array<{ name: string; count: number; percent: number }>;
    signal_distribution: {
      excellent: number;
      good: number;
      fair: number;
      poor: number;
      no_signal: number;
    };
    sla_pct: number;
    connection_distribution?: {
      connected: number;
      sim_issue: number;
      modem_disconnected: number;
      offline: number;
    };
    variant_breakdown?: Record<string, { black: number; white: number }>;
  };
  dvr: {
    total_cameras: number;
    cameras_online: number;
    cameras_no_video: number;
    cameras_offline: number;
    camera_online_pct: number;
    dvr_connected: number;
    dvr_disconnected: number;
    dvr_connected_pct: number;
    recording_active: number;
    recording_not_recording: number;
    recording_issue: number;
    recording_active_pct: number;
    recording_distribution: {
      recording: number;
      not_recording: number;
      disconnected: number;
      offline: number;
    };
    variant_breakdown?: Record<string, { black: number; white: number }>;
    total_storage_tb: number;
    used_storage_tb: number;
    storage_used_pct: number | null;
    top_brand: string;
    sla_pct: number;
  };
  clients_summary: Array<{
    name: string;
    total: number;
    online: number;
    offline: number;
    health_normal?: number;
    health_issue?: number;
    sim_ready: number;
    sim_issue?: number;
    recording_active: number;
    dvr_not_recording?: number;
    dvr_disconnected?: number;
    dvr_issue?: number;
  }>;
  subsystem_comparison: Array<{
    name: string;
    healthy: number;
    issue: number;
    healthy_pct: number;
  }>;
  incidents_summary: {
    total_active_alerts: number;
    offline_count: number;
    critical_count: number;
    warning_count: number;
    cellular_count: number;
    dvr_count: number;
    system_count: number;
    db_stats: {
      total_offline_incidents: number;
      active_outages: number;
      cpu_modem_issues: number;
      cellular_issues: number;
      cpu_dvr_issues: number;
    };
  };
  active_incidents: IOverviewActiveIncident[];
  recent_history_alerts: IOverviewHistoryAlert[];
  charts: {
    system: ISystemHealthDashboardData["charts"];
    cellular: ICellularCharts;
    dvr: IDVRCharts;
  };
  updated_at: string;
}

export const fetchOverviewSummary = async (): Promise<IOverviewSummaryData> => {
  const token = getToken();
  const headers: HeadersInit = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const url = `${API_BASE_URL}/monitoring/overview`;
  const response = await fetch(url, { headers, cache: "no-store" });
  if (!response.ok) {
    await handleFetchError(response);
  }
  const json = await response.json();
  return json.data;
};

export const useOverviewSummary = () => {
  return useQuery({
    queryKey: ["overviewSummary"],
    queryFn: fetchOverviewSummary,
    refetchInterval: 60000,
    staleTime: 30000,
    placeholderData: (prev) => prev,
  });
};

export interface IOfflineDiagnosticItem {
  device_uuid: string;
  gateway_id: string;
  location: string;
  client_name: string;
  variant: string;
  vpn_ip?: string | null;
  host_reachable?: boolean | null;
  last_seen_wib: string;
  offline_duration: string;
  offline_minutes: number | null;
  cause_key:
    | "agent_down"
    | "power_loss"
    | "overheat"
    | "cellular_drop"
    | "unknown_disconnect"
    | "never_seen"
    | string;
  cause_label: string;
  cause_severity: "critical" | "warning" | "neutral" | string;
  parameter_source: string;
  evidence_badges: Array<{ label: string; tone: "critical" | "warning" | "ok" | "neutral" | string }>;
  recent_logs: Array<{ time_wib: string; metric: string; message: string; status: string }>;
  last_temp_c: number | null;
  last_csq: number | null;
}

export interface IOverviewOfflineDiagnostics {
  total_offline: number;
  cause_summary: {
    agent_down: number;
    power_loss: number;
    overheat: number;
    cellular_drop: number;
    unknown_disconnect: number;
    never_seen: number;
  };
  devices: IOfflineDiagnosticItem[];
  updated_at: string;
}

export const useOverviewOfflineDiagnostics = (
  enabled: boolean,
  category: string = "offline",
) => {
  return useQuery({
    queryKey: ["overviewOfflineDiagnostics", category],
    queryFn: () =>
      fetchAuthJson<IOverviewOfflineDiagnostics>(
        `${API_BASE_URL}/monitoring/overview/offline-diagnostics?category=${encodeURIComponent(category)}`
      ),
    enabled,
    staleTime: 15000,
    placeholderData: (prev) => prev,
  });
};

export interface IIncidentAnalyticsSummary {
  selected_month: string;
  selected_date: string;
  total_incidents_month: number;
  total_incidents_today: number;
  active_outages: number;
  top_cause_today: string;
  top_cause_today_metric: string | null;
  top_cause_today_count: number;
  top_cause_month: string;
  top_cause_month_metric: string | null;
  top_cause_month_count: number;
  most_affected_gateway: {
    gateway_id: string;
    location: string;
    client_name: string;
    incident_count: number;
  };
  total_offline_devices: number;
}

export interface IMonthlyTrendPoint {
  date: string;
  total: number;
  cellular: number;
  cpu_dvr: number;
  cpu_modem: number;
  other: number;
}

export interface IRootCauseItem {
  metric: string;
  title: string;
  description: string;
  count: number;
  percentage: number;
  avg_duration_minutes: number;
  color: string;
  icon: string;
}

export interface IOfflineDeviceItem {
  gateway_id: string;
  location: string;
  client_name: string;
  hardware_type: string;
  status: string;
  signal_csq: number | null;
  provider: string;
  cpu_modem_status: string;
  primary_cause: string;
  root_cause_metric: string;
  uptime: string;
  reason?: string;
  reason_desc?: string;
  evidence?: IAIOpsEvidence;
  last_valid_provider?: string | null;
  last_valid_rsrp?: string | null;
  condition_label?: string;
  condition_desc?: string;
  condition_severity?: "ok" | "warning" | "critical" | "neutral" | string;
  hardware_issue?: boolean;
  cellular_issue?: boolean;
  offline_duration?: string | null;
  cpu_temp?: number | null;
}

export interface IIncidentDetailItem {
  id: string;
  gateway_id: string;
  location: string;
  client_name: string;
  hardware_model: string | null;
  metric: string;
  title: string;
  description: string;
  start_time_wib: string | null;
  end_time_wib: string | null;
  duration: string;
  status: string;
}

export interface IIncidentAnalyticsResponse {
  status: boolean;
  available_months: string[];
  selected_month: string;
  selected_date: string;
  summary: IIncidentAnalyticsSummary;
  monthly_trend: IMonthlyTrendPoint[];
  daily_causes: IRootCauseItem[];
  monthly_causes: IRootCauseItem[];
  offline_devices: IOfflineDeviceItem[];
  incidents: {
    total: number;
    limit: number;
    offset: number;
    items: IIncidentDetailItem[];
  };
}

export interface IIncidentAnalyticsParams {
  month?: string;
  date?: string;
  client?: string;
  search?: string;
  limit?: number;
  offset?: number;
}

export const fetchIncidentAnalytics = async (
  params?: IIncidentAnalyticsParams
): Promise<IIncidentAnalyticsResponse> => {
  const token = getToken();
  const headers: HeadersInit = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const queryParams = new URLSearchParams();
  if (params?.month) queryParams.set("month", params.month);
  if (params?.date) queryParams.set("date", params.date);
  if (params?.client && params.client !== "All Clients") queryParams.set("client", params.client);
  if (params?.search) queryParams.set("search", params.search);
  if (params?.limit) queryParams.set("limit", params.limit.toString());
  if (params?.offset !== undefined) queryParams.set("offset", params.offset.toString());

  const url = `${API_BASE_URL}/monitoring/analytics/incidents?${queryParams.toString()}`;
  const response = await fetch(url, { headers, cache: "no-store" });
  if (!response.ok) {
    await handleFetchError(response);
  }
  return response.json();
};

export const useIncidentAnalytics = (params?: IIncidentAnalyticsParams) => {
  return useQuery({
    queryKey: ["incidentAnalytics", params],
    queryFn: () => fetchIncidentAnalytics(params),
    refetchInterval: 30000,
    staleTime: 20000,
  });
};

// ============================================================================
// AI OPS OBSERVATORY & SLA RELIABILITY ANALYTICS TYPES & HOOKS
// ============================================================================

export interface IObservatoryOverview {
  status: string;
  last_sync_wib: string;
  total_devices: number;
  smartbox_putih_total: number;
  smartbox_hitam_total: number;
  online_total: number;
  online_putih: number;
  online_hitam: number;
  offline_total: number;
  offline_putih: number;
  offline_hitam: number;
  total_incidents: number;
  clients: string[];
}

export interface IObservatoryTrendPoint {
  bucket_utc: string;
  bucket_wib: string;
  total_online: number;
  total_offline: number;
  putih_online: number;
  putih_offline: number;
  hitam_online: number;
  hitam_offline: number;
  reasons: Record<string, { total: number; putih: number; hitam: number }>;
  providers: Record<string, number>;
}

export interface IObservatoryTrendResponse {
  granularity: "hour" | "day";
  days: number;
  total_devices: number;
  total_putih: number;
  total_hitam: number;
  points: IObservatoryTrendPoint[];
}

export interface IObservatoryIncidentTrendPoint {
  bucket_utc: string;
  bucket_wib: string;
  total_offline: number;
  putih_offline: number;
  hitam_offline: number;
  total_incidents: number;
  cellular: { total: number; hitam: number; putih: number };
  cpu_dvr: { total: number; hitam: number; putih: number };
  cpu_modem: { total: number; hitam: number; putih: number };
}

export interface IObservatoryIncidentTrendResponse {
  granularity: "hour" | "day";
  days: number;
  points: IObservatoryIncidentTrendPoint[];
}

export interface IObservatoryPointDevice {
  device_id: string;
  name: string;
  location: string;
  client_name: string;
  provider: string;
  lat: number;
  lng: number;
  region: string;
  hardware_model: string;
  box_type: "putih" | "hitam";
  box_label: string;
  status: "ONLINE" | "OFFLINE";
  has_offline_history: boolean;
  uptime_str: string;
  uptime_seconds: number;
  incident_count: number;
  cellular_incidents: number;
  nvr_incidents: number;
  modem_incidents: number;
  last_incident_wib: string;
  offline_reason: string;
  offline_reason_desc: string;
  offline_category: string;
  evidence: {
    badge: string;
    badge_color: string;
    metrics: string;
    snippet: string;
    last_seen_wib: string;
    evidence_ts: string | null;
  };
  last_log_before: string;
  last_log_wib: string;
  first_log_after: string;
  first_log_wib: string;
  temp_c: string;
  csq: number | string;
  nvr_status: string;
}

export interface IObservatoryPointDetail {
  bucket_utc: string;
  bucket_wib: string;
  granularity: "hour" | "day";
  total_devices: number;
  online_count: number;
  offline_count: number;
  devices: IObservatoryPointDevice[];
}

export interface IObservatoryDeviceIncidents {
  device_id: string;
  name: string;
  location: string;
  hardware_model: string;
  box_type: string;
  total_incidents: number;
  cellular_count: number;
  dvr_count: number;
  modem_count: number;
  incidents: {
    id: string;
    metric: string;
    metric_label: string;
    description: string;
    start_time_wib: string;
    end_time_wib: string;
    duration: string;
    status: string;
  }[];
}

export interface IObservatoryDeviceLogs {
  device_name: string;
  location: string;
  hardware_model: string;
  box_type: string;
  trails: {
    recorded_at_wib: string;
    system_logs: string[];
    active_alerts: { category?: string; severity?: string; message?: string; timestamp_wib?: string }[];
    power: Record<string, any>;
    cpu: Record<string, any>;
    nvr: Record<string, any>;
    signal_csq?: number | null;
  }[];
}

export interface IObservatorySlaResponse {
  overall: {
    start_date: string;
    end_date: string;
    period_days: number;
    period_hours: number;
    observed_hours?: number;
    total_devices: number;
    affected_devices: number;
    total_device_hours: number;
    total_uptime_hours: number;
    total_downtime_hours: number;
    sla_pct: number;
    failure_rate_pct: number;
    total_incidents: number;
    cellular_incidents?: number;
    dvr_incidents?: number;
    modem_incidents?: number;
    mtbf_hours: number;
    mttr_hours: number;
  };
  providers: {
    provider: string;
    device_count: number;
    downtime_hours: number;
    incidents: number;
    share_pct: number;
  }[];
  root_causes: {
    category: string;
    label: string;
    count: number;
    downtime_hours: number;
    share_pct: number;
  }[];
  clients_breakdown: {
    client_name: string;
    device_count: number;
    affected_devices: number;
    sla_pct: number;
    failure_rate_pct: number;
    downtime_hours: number;
    incidents: number;
  }[];
  devices: {
    device_id: string;
    name: string;
    location: string;
    client_name: string;
    box_type: "putih" | "hitam";
    provider: string;
    status: "ONLINE" | "OFFLINE";
    sla_pct: number;
    failure_rate_pct: number;
    uptime_hours: number;
    downtime_hours: number;
    incident_count: number;
    mtbf_hours: number;
    mttr_hours: number;
    primary_cause: string;
    cause_category: string;
  }[];
}

async function fetchAuthJson<T>(url: string, init?: RequestInit): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;
  const res = await fetch(url, { ...init, headers: { ...headers, ...(init?.headers as Record<string, string>) }, cache: "no-store" });
  if (!res.ok) await handleFetchError(res);
  const json = await res.json();
  return (json?.data ?? json) as T;
}

export const useObservatoryOverview = (client = "all") =>
  useQuery({
    queryKey: ["observatoryOverview", client],
    queryFn: () => fetchAuthJson<IObservatoryOverview>(`${API_BASE_URL}/monitoring/analytics/overview?client=${encodeURIComponent(client)}`),
    refetchInterval: 60000,
    staleTime: 60000,
    placeholderData: (prev) => prev,
    refetchOnWindowFocus: false,
  });

export const useObservatoryTrend = (granularity: "hour" | "day", days: number, client = "all") =>
  useQuery({
    queryKey: ["observatoryTrend", granularity, days, client],
    queryFn: () =>
      fetchAuthJson<IObservatoryTrendResponse>(
        `${API_BASE_URL}/monitoring/analytics/trend?granularity=${granularity}&days=${days}&client=${encodeURIComponent(client)}`
      ),
    staleTime: 60000,
    placeholderData: (prev) => prev,
    refetchOnWindowFocus: false,
  });

export const useObservatoryIncidentTrend = (granularity: "hour" | "day", days: number, client = "all") =>
  useQuery({
    queryKey: ["observatoryIncidentTrend", granularity, days, client],
    queryFn: () =>
      fetchAuthJson<IObservatoryIncidentTrendResponse>(
        `${API_BASE_URL}/monitoring/analytics/incident-trend?granularity=${granularity}&days=${days}&client=${encodeURIComponent(client)}`
      ),
    staleTime: 60000,
    placeholderData: (prev) => prev,
    refetchOnWindowFocus: false,
  });

export const useObservatoryPointDetail = (bucketUtc: string | null, granularity: "hour" | "day", client = "all") =>
  useQuery({
    queryKey: ["observatoryPointDetail", bucketUtc, granularity, client],
    queryFn: () =>
      fetchAuthJson<IObservatoryPointDetail>(
        `${API_BASE_URL}/monitoring/analytics/point-detail?bucket_utc=${encodeURIComponent(bucketUtc || "")}&granularity=${granularity}&client=${encodeURIComponent(client)}`
      ),
    enabled: Boolean(bucketUtc),
    staleTime: 60000,
    placeholderData: (prev) => prev,
    refetchOnWindowFocus: false,
  });

export const useObservatoryDeviceIncidents = (deviceId: string | null) =>
  useQuery({
    queryKey: ["observatoryDeviceIncidents", deviceId],
    queryFn: () =>
      fetchAuthJson<IObservatoryDeviceIncidents>(
        `${API_BASE_URL}/monitoring/analytics/device-incidents?device_id=${encodeURIComponent(deviceId || "")}`
      ),
    enabled: Boolean(deviceId),
    staleTime: 60000,
    refetchOnWindowFocus: false,
  });

export const useObservatoryDeviceLogs = (deviceId: string | null, bucketUtc?: string | null) =>
  useQuery({
    queryKey: ["observatoryDeviceLogs", deviceId, bucketUtc],
    queryFn: () => {
      const qs = new URLSearchParams({ device_id: deviceId || "" });
      if (bucketUtc) qs.set("bucket_utc", bucketUtc);
      return fetchAuthJson<IObservatoryDeviceLogs>(`${API_BASE_URL}/monitoring/analytics/device-logs?${qs.toString()}`);
    },
    enabled: Boolean(deviceId),
    staleTime: 60000,
    refetchOnWindowFocus: false,
  });

export const useObservatorySla = (startDate: string, endDate: string, client = "all") =>
  useQuery({
    queryKey: ["observatorySla", startDate, endDate, client],
    queryFn: () => {
      const qs = new URLSearchParams({ client });
      if (startDate) qs.set("start_date", startDate);
      if (endDate) qs.set("end_date", endDate);
      return fetchAuthJson<IObservatorySlaResponse>(`${API_BASE_URL}/monitoring/analytics/sla?${qs.toString()}`);
    },
    staleTime: 60000,
    placeholderData: (prev) => prev,
    refetchOnWindowFocus: false,
  });

export const triggerObservatorySync = async () =>
  fetchAuthJson<IObservatoryOverview>(`${API_BASE_URL}/monitoring/analytics/sync`, { method: "POST" });

// =========================================================================
// PREDICTIVE MAINTENANCE (CATBOOST ML)
// =========================================================================

export type PredictiveModuleKey = "system_health" | "cellular" | "dvr";

export interface IPredictiveModulePrediction {
  probability: number;
  prob_pct: number;
  severity: "Critical" | "Warning" | "Normal" | string;
  horizon: string;
}

export interface IPredictiveRecommendation {
  module: string;
  severity: string;
  action: string;
  detail?: string;
}

export interface IPredictiveDeviceItem {
  gateway_id: string;
  device_uuid: string;
  location: string;
  client_name: string;
  variant: string;
  vpn_ip?: string | null;
  prob_pct: number;
  probability: number;
  severity: "Critical" | "Warning" | "Normal" | string;
  overall_severity: string;
  horizon: string;
  telemetry: Record<string, any>;
  all_predictions: {
    system_health: IPredictiveModulePrediction;
    cellular: IPredictiveModulePrediction;
    dvr: IPredictiveModulePrediction;
  };
  top_action: string;
  recommendations: IPredictiveRecommendation[];
  last_telemetry_wib: string;
  records_analyzed: number;
}

export interface IPredictiveDashboardData {
  module: {
    key: PredictiveModuleKey;
    title: string;
    horizon: string;
    warn_threshold: number;
    crit_threshold: number;
    model_file: string;
    description: string;
    top_features: Array<{ name: string; weight: string; desc: string }>;
  };
  ml_status: {
    online: boolean;
    is_syncing: boolean;
    last_sync: string | null;
    error: string | null;
    source: string;
  };
  summary: {
    total: number;
    critical: number;
    warning: number;
    normal: number;
    avg_risk_pct: number;
    smartbox_black: number;
    smartbox_white: number;
  };
  client_options: string[];
  devices: IPredictiveDeviceItem[];
  pagination: {
    total_items: number;
    total_pages: number;
    current_page: number;
    page_size: number;
    showing_start: number;
    showing_end: number;
  };
}

export interface IPredictiveFilters {
  module: PredictiveModuleKey;
  search?: string;
  client?: string;
  severity?: string;
  variant?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
  page?: number;
  pageSize?: number;
  sort_by?: string;
  sort_dir?: "asc" | "desc";
}

export interface IPredictiveTrendPoint {
  time: string;
  cpu_temp: number | null;
  cpu_percent: number | null;
  ram_pct: number | null;
  disk_pct: number | null;
  csq: number | null;
  rsrp: number | null;
  ping_ms: number | null;
  packet_loss: number | null;
  hdd_temp: number | null;
  hdd_health: number | null;
  nvr_online: number;
}

export interface IPredictiveDeviceDetail {
  gateway_id: string;
  device_uuid: string;
  location: string;
  client_name: string;
  variant: string;
  vpn_ip?: string | null;
  overall_severity: string;
  predictions: {
    system_health: IPredictiveModulePrediction;
    cellular: IPredictiveModulePrediction;
    dvr: IPredictiveModulePrediction;
  };
  telemetry: Record<string, any>;
  recommendations: IPredictiveRecommendation[];
  last_telemetry_wib: string;
  records_analyzed: number;
  data_source: string;
  trend_48h: IPredictiveTrendPoint[];
}

export const usePredictiveDashboard = (filters: IPredictiveFilters) =>
  useQuery({
    queryKey: ["predictiveDashboard", filters],
    queryFn: () => {
      const qs = new URLSearchParams({ module: filters.module });
      if (filters.search) qs.set("search", filters.search);
      if (filters.client && !filters.client.startsWith("All")) qs.set("client", filters.client);
      if (filters.severity && !filters.severity.startsWith("All")) qs.set("severity", filters.severity);
      if (filters.variant && !filters.variant.startsWith("All")) qs.set("variant", filters.variant);
      if (filters.sortBy) qs.set("sort_by", filters.sortBy);
      if (filters.sortOrder) qs.set("sort_order", filters.sortOrder);
      if (filters.page) qs.set("page", String(filters.page));
      if (filters.pageSize) qs.set("page_size", String(filters.pageSize));
      return fetchAuthJson<IPredictiveDashboardData>(
        `${API_BASE_URL}/monitoring/predictive/dashboard?${qs.toString()}`
      );
    },
    refetchInterval: 60000,
    staleTime: 30000,
  });

export const usePredictiveDeviceDetail = (gatewayId: string | null) =>
  useQuery({
    queryKey: ["predictiveDeviceDetail", gatewayId],
    queryFn: () =>
      fetchAuthJson<IPredictiveDeviceDetail>(
        `${API_BASE_URL}/monitoring/predictive/device/${encodeURIComponent(gatewayId || "")}`
      ),
    enabled: Boolean(gatewayId),
    staleTime: 30000,
  });

export const triggerPredictiveRefresh = async () =>
  fetchAuthJson<Record<string, any>>(`${API_BASE_URL}/monitoring/predictive/refresh`, { method: "POST" });

