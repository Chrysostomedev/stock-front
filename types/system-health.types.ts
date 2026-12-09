export type OverallHealthStatus = "HEALTHY" | "WARNING" | "CRITICAL";
export type HealthAlertSeverity = "INFO" | "WARNING" | "CRITICAL";
export type DatabaseHealthStatus = "HEALTHY" | "DEGRADED" | "DOWN";
export type DatabaseProvider = "postgresql" | "sqlite";
export type MailTransportMode = "BREVO_HTTP_API_443" | "SMTP_NODEMAILER";
export type UserPresenceStatus = "ONLINE" | "IDLE" | "OFFLINE";
export type UserClientPlatform = "Electron" | "Mobile" | "Web" | "API" | null;

export interface SystemHealthAlert {
  severity: HealthAlertSeverity;
  code: string;
  message: string;
  recommendation: string;
}

export interface DatabaseConnectionsInfo {
  active: number;
  idle: number;
  total: number;
  maxConnections: number;
  usagePct: number;
}

export interface DatabaseTopTable {
  table: string;
  sizeMb: number;
  estimatedRows: number;
}

export interface DatabaseSlowQuery {
  pid: number;
  durationSec: number;
  state: string;
  query: string;
}

export interface DatabaseEntityCounts {
  activeShops: number;
  activeUsers: number;
  activeProducts: number;
  sales: number;
  customers: number;
  quotes: number;
}

export interface SystemHealthDatabase {
  status: DatabaseHealthStatus;
  provider: DatabaseProvider;
  latencyMs: number;
  sizeMb: number | null;
  connections: DatabaseConnectionsInfo | null;
  cacheHitRatioPct: number | null;
  topTables: DatabaseTopTable[];
  slowQueries: DatabaseSlowQuery[];
  counts: DatabaseEntityCounts;
}

export interface OnlineUsersSummary {
  onlineCount: number;
  idleCount: number;
  openCashSessionsCount: number;
  totalActiveSessions: number;
}

export interface ServerMemoryMetrics {
  rssMb: number;
  heapUsedMb: number;
  heapTotalMb: number;
  externalMb: number;
}

export interface ServerHttpMetrics {
  windowMinutes: number;
  totalRequests: number;
  errors5xx: number;
  errorRatePct: number;
  avgLatencyMs: number;
  maxLatencyMs: number;
}

export interface SystemHealthServer {
  uptimeSeconds: number;
  uptimeFormatted: string;
  nodeVersion: string;
  platform: string;
  environment: string;
  cpuCores: number;
  memory: ServerMemoryMetrics;
  http: ServerHttpMetrics;
  services: {
    mailTransport: MailTransportMode;
    mailConfigured: boolean;
  };
}

export interface SyncQueueOldestItem {
  id: string;
  entityType: string;
  syncStatus: string;
  createdAt: string;
  lastError: string | null;
}

export interface StaleCashSession {
  sessionId: string;
  shopName: string;
  cashierName: string;
  openedAt: string;
  openHours: number;
}

export interface SystemHealthOperational {
  syncQueue: {
    pending: number;
    error: number;
    conflict: number;
    synced: number;
    oldestPendingAgeMinutes: number;
    oldestItem: SyncQueueOldestItem | null;
  };
  staleCashSessions: StaleCashSession[];
  lastAutoReport: {
    reportType: string;
    lastSentAt: string;
    email: string;
  } | null;
}

export interface SystemHealthOverviewResponse {
  timestamp: string;
  overallStatus: OverallHealthStatus;
  healthScore: number;
  alerts: SystemHealthAlert[];
  database: SystemHealthDatabase;
  onlineUsers: OnlineUsersSummary;
  server: SystemHealthServer;
  operational: SystemHealthOperational;
}

export interface OnlineUserItem {
  userId: string;
  name: string;
  username: string;
  role: string;
  phone: string | null;
  email: string | null;
  presence: UserPresenceStatus;
  hasActiveRefreshToken: boolean;
  hasOpenCashSession: boolean;
  openCashSessionSince: string | null;
  shopName: string | null;
  lastSeenAt: string | null;
  lastEndpoint: string | null;
  platform: UserClientPlatform;
  ip: string | null;
}

export interface OnlineUsersResponse extends OnlineUsersSummary {
  users: OnlineUserItem[];
}

export interface ForceLogoutResponse {
  userId: string;
  message: string;
}

export interface MaintenanceCleanupResponse {
  message: string;
  deleted: {
    syncQueueSyncedOlderThan7d: number;
    changeLogOlderThan14d: number;
    auditLogOlderThan30d: number;
  };
}

export interface MaintenanceRetrySyncResponse {
  message: string;
  resetToPending: number;
}

export interface AlertCheckNowResponse {
  notified: boolean;
  sentTo?: string[];
  reason?: string;
  healthScore: number;
  overallStatus: OverallHealthStatus | string;
  alertsCount: number;
}

export interface MonthlySummaryTopProduct {
  productId: string;
  productName: string;
  quantity: number;
  revenue: number;
}

export interface MonthlyShopSummaryItem {
  id: string;
  shopId: string;
  period: string; // "YYYY-MM"
  totalSalesCount: number;
  voidedSalesCount: number;
  grossRevenue: number;
  totalDiscount: number;
  totalTax: number;
  netRevenue: number;
  cashCollected: number;
  creditIssued: number;
  creditCollected: number;
  totalExpenses: number;
  payrollExpenses: number;
  netProfitEstimate: number;
  averageBasket: number;
  paymentBreakdown: Record<string, number>;
  topProducts: MonthlySummaryTopProduct[];
  computedAt: string;
  shop: {
    id: string;
    name: string;
    currency: string;
  };
}

export interface MonthlySummariesTotals {
  totalSalesCount: number;
  netRevenue: number;
  totalDiscount: number;
  totalExpenses: number;
  netProfitEstimate: number;
}

export interface MonthlySummariesResponse {
  count: number;
  totals: MonthlySummariesTotals;
  items: MonthlyShopSummaryItem[];
}

export interface MonthlySummariesQuery {
  shopId?: string;
  fromPeriod?: string;
  toPeriod?: string;
  limit?: number;
}

/* ── 3B. Archivage Cold Data (.jsonl.gz) ── */

export interface ColdArchivePayload {
  auditDays?: number;
  changeLogDays?: number;
  syncDays?: number;
  dryRun?: boolean;
}

export interface ColdArchiveTableResult {
  table: string;
  matchedRows: number;
  archivedRows: number;
  deletedRows: number;
  archiveFile: string | null;
  compressedBytes: number | null;
  sha256: string | null;
}

export interface ColdArchiveRunResponse {
  dryRun: boolean;
  totalMatchedRows: number;
  totalArchivedRows: number;
  totalDeletedRows: number;
  tables: ColdArchiveTableResult[];
}

export interface ColdArchiveFileItem {
  filename: string;
  sizeBytes: number;
  sizeKb: number;
  createdAt: string;
}

export interface ColdArchivesListResponse {
  count: number;
  totalSizeKb: number;
  files: ColdArchiveFileItem[];
}

/* ── 4. Qualité de Données ── */

export type DataQualityCheckSeverity = "OK" | "INFO" | "WARNING" | "CRITICAL";

export interface DataQualityCheckItem {
  code: string;
  severity: DataQualityCheckSeverity;
  count: number;
  message: string;
  recommendation: string;
  samples: Record<string, unknown>[];
}

export interface DataQualityAuditResponse {
  auditedAt: string;
  scope: string | { shopId: string };
  qualityScore: number; // 0..100
  status: OverallHealthStatus;
  summary: {
    totalChecks: number;
    criticalChecks: number;
    warningChecks: number;
    infoChecks: number;
    okChecks: number;
  };
  checks: DataQualityCheckItem[];
}

/* ── 5. Clôture & Archives Comptables ── */

export interface AccountingLockItem {
  id: string;
  shopId: string;
  period: string; // "YYYY-MM"
  lockedById: string;
  lockedAt: string;
  snapshotHash: string;
  notes: string | null;
  shop: {
    id: string;
    name: string;
  };
}

export interface AccountingLocksListResponse {
  count: number;
  items: AccountingLockItem[];
}

export interface CreateAccountingLockDto {
  shopId: string;
  period: string;
  notes?: string;
}


