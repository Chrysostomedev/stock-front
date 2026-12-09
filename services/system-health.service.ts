import axiosInstance from "../core/axios";
import type {
  AccountingLockItem,
  AccountingLocksListResponse,
  AlertCheckNowResponse,
  ColdArchivePayload,
  ColdArchiveRunResponse,
  ColdArchivesListResponse,
  CreateAccountingLockDto,
  DataQualityAuditResponse,
  ForceLogoutResponse,
  MaintenanceCleanupResponse,
  MaintenanceRetrySyncResponse,
  MonthlySummariesQuery,
  MonthlySummariesResponse,
  OnlineUsersResponse,
  SystemHealthOverviewResponse,
} from "../types/system-health.types";

function unwrap<T>(raw: unknown, keyCheck: string): T {
  if (raw && typeof raw === "object" && keyCheck in raw) {
    return raw as T;
  }
  const nested = (raw as { data?: T } | null)?.data;
  return (nested ?? raw) as T;
}

const SystemHealthService = {
  /** GET /api/v1/system-health/overview (SUPER_ADMIN, ADMIN) */
  async getOverview(): Promise<SystemHealthOverviewResponse> {
    const res = await axiosInstance.get("/system-health/overview");
    return unwrap<SystemHealthOverviewResponse>(res.data, "overallStatus");
  },

  /** GET /api/v1/system-health/online-users (SUPER_ADMIN, ADMIN) */
  async getOnlineUsers(): Promise<OnlineUsersResponse> {
    const res = await axiosInstance.get("/system-health/online-users");
    return unwrap<OnlineUsersResponse>(res.data, "users");
  },

  /** POST /api/v1/system-health/users/:userId/force-logout (SUPER_ADMIN uniquement) */
  async forceLogoutUser(userId: string): Promise<ForceLogoutResponse> {
    const res = await axiosInstance.post(
      `/system-health/users/${encodeURIComponent(userId)}/force-logout`
    );
    return unwrap<ForceLogoutResponse>(res.data, "message");
  },

  /** POST /api/v1/system-health/maintenance/cleanup (SUPER_ADMIN uniquement) */
  async runCleanup(): Promise<MaintenanceCleanupResponse> {
    const res = await axiosInstance.post("/system-health/maintenance/cleanup");
    return unwrap<MaintenanceCleanupResponse>(res.data, "deleted");
  },

  /** POST /api/v1/system-health/maintenance/retry-sync (SUPER_ADMIN uniquement) */
  async retrySyncErrors(): Promise<MaintenanceRetrySyncResponse> {
    const res = await axiosInstance.post("/system-health/maintenance/retry-sync");
    return unwrap<MaintenanceRetrySyncResponse>(res.data, "resetToPending");
  },

  /** POST /api/v1/system-health/alerts/check-now (SUPER_ADMIN uniquement) */
  async checkAlertsNow(force: boolean): Promise<AlertCheckNowResponse> {
    const res = await axiosInstance.post("/system-health/alerts/check-now", {
      force,
    });
    return unwrap<AlertCheckNowResponse>(res.data, "notified");
  },

  /** GET /api/v1/system-health/finops/monthly-summaries (SUPER_ADMIN, ADMIN) */
  async getMonthlySummaries(
    params?: MonthlySummariesQuery
  ): Promise<MonthlySummariesResponse> {
    const cleanParams: Record<string, string | number> = {};
    if (params?.shopId) cleanParams.shopId = params.shopId;
    if (params?.fromPeriod) cleanParams.fromPeriod = params.fromPeriod;
    if (params?.toPeriod) cleanParams.toPeriod = params.toPeriod;
    cleanParams.limit = params?.limit ?? 36;

    const res = await axiosInstance.get(
      "/system-health/finops/monthly-summaries",
      { params: cleanParams }
    );
    return unwrap<MonthlySummariesResponse>(res.data, "items");
  },

  /** POST /api/v1/system-health/finops/monthly-summaries/backfill (SUPER_ADMIN) */
  async backfillMonthlySummaries(payload: {
    monthsBack: number;
    shopId?: string;
  }): Promise<{ message?: string; count?: number; [key: string]: unknown }> {
    const body: Record<string, unknown> = { monthsBack: payload.monthsBack };
    if (payload.shopId) body.shopId = payload.shopId;
    const res = await axiosInstance.post(
      "/system-health/finops/monthly-summaries/backfill",
      body
    );
    return res.data;
  },

  /** POST /api/v1/system-health/finops/monthly-summaries/compute (SUPER_ADMIN) */
  async computeMonthlySummary(payload: {
    period: string;
    shopId?: string;
  }): Promise<{ message?: string; [key: string]: unknown }> {
    const body: Record<string, unknown> = { period: payload.period };
    if (payload.shopId) body.shopId = payload.shopId;
    const res = await axiosInstance.post(
      "/system-health/finops/monthly-summaries/compute",
      body
    );
    return res.data;
  },

  /* ── 3B. Archivage Cold Data (.jsonl.gz) ── */

  /** POST /api/v1/system-health/finops/archive (SUPER_ADMIN) */
  async runColdArchive(payload: ColdArchivePayload): Promise<ColdArchiveRunResponse> {
    const res = await axiosInstance.post("/system-health/finops/archive", payload);
    return unwrap<ColdArchiveRunResponse>(res.data, "tables");
  },

  /** GET /api/v1/system-health/finops/archives (SUPER_ADMIN) */
  async listColdArchives(): Promise<ColdArchivesListResponse> {
    const res = await axiosInstance.get("/system-health/finops/archives");
    return unwrap<ColdArchivesListResponse>(res.data, "files");
  },

  /** GET /api/v1/system-health/finops/archives/:filename/download (Blob authentifié) */
  async downloadColdArchive(filename: string): Promise<Blob> {
    const res = await axiosInstance.get(
      `/system-health/finops/archives/${encodeURIComponent(filename)}/download`,
      { responseType: "blob" }
    );
    return res.data as Blob;
  },

  /* ── 4. Qualité de Données ── */

  /** GET /api/v1/system-health/data-quality?shopId= (SUPER_ADMIN, ADMIN) */
  async getDataQualityAudit(shopId?: string): Promise<DataQualityAuditResponse> {
    const params = shopId ? { shopId } : undefined;
    const res = await axiosInstance.get("/system-health/data-quality", { params });
    return unwrap<DataQualityAuditResponse>(res.data, "checks");
  },

  /* ── 5. Clôture & Archives Comptables ── */

  /** GET /api/v1/system-health/accounting/locks?shopId=&period= (SUPER_ADMIN, ADMIN) */
  async listAccountingLocks(params?: {
    shopId?: string;
    period?: string;
  }): Promise<AccountingLocksListResponse> {
    const clean: Record<string, string> = {};
    if (params?.shopId) clean.shopId = params.shopId;
    if (params?.period) clean.period = params.period;
    const res = await axiosInstance.get("/system-health/accounting/locks", {
      params: Object.keys(clean).length > 0 ? clean : undefined,
    });
    return unwrap<AccountingLocksListResponse>(res.data, "items");
  },

  /** POST /api/v1/system-health/accounting/locks (SUPER_ADMIN, ADMIN) */
  async lockAccountingPeriod(
    payload: CreateAccountingLockDto
  ): Promise<{ message?: string; lock?: AccountingLockItem; [key: string]: unknown }> {
    const body: Record<string, string> = {
      shopId: payload.shopId,
      period: payload.period,
    };
    if (payload.notes?.trim()) body.notes = payload.notes.trim();
    const res = await axiosInstance.post("/system-health/accounting/locks", body);
    return res.data;
  },

  /** DELETE /api/v1/system-health/accounting/locks/:shopId/:period (SUPER_ADMIN uniquement) */
  async unlockAccountingPeriod(
    shopId: string,
    period: string
  ): Promise<{ message?: string }> {
    const res = await axiosInstance.delete(
      `/system-health/accounting/locks/${encodeURIComponent(shopId)}/${encodeURIComponent(period)}`
    );
    return res.data;
  },

  /** GET /api/v1/system-health/accounting/export?shopId=&period= (Blob Excel .xlsx authentifié) */
  async exportAccountingExcel(shopId: string, period: string): Promise<Blob> {
    const res = await axiosInstance.get("/system-health/accounting/export", {
      params: { shopId, period },
      responseType: "blob",
    });
    return res.data as Blob;
  },
};

export default SystemHealthService;
