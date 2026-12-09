import axiosInstance from "../core/axios";
import type {
  ForceLogoutResponse,
  MaintenanceCleanupResponse,
  MaintenanceRetrySyncResponse,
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
};

export default SystemHealthService;
