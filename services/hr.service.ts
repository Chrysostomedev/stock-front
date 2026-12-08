import axiosInstance from "@/core/axios";
import {
  AttendanceRecord,
  AttendanceScanDto,
  AttendanceScanResponse,
  CreateAdvanceDto,
  CreateEmployeeDto,
  CreateLeaveDto,
  DynamicQrResponse,
  GeneratePayrollResponse,
  HrEmployee,
  HrPaymentMethod,
  LeaveRequest,
  MyAttendanceResponse,
  Payslip,
  PerformanceRecord,
  RegularizeAttendanceDto,
  SalaryAdvance,
  ShopAttendanceConfigDto,
  ShopAttendanceResponse,
  StaticQrResponse,
  UpdateEmployeeDto,
  UpdatePayslipDto,
} from "@/types/hr.types";

const DEVICE_STORAGE_KEY = "sp_hr_device_id";

/** Retourne ou génère un identifiant d'appareil stable pour le pointage anti-fraude */
export function getOrCreateDeviceId(): string {
  if (typeof window === "undefined") return "server";
  let existing = localStorage.getItem(DEVICE_STORAGE_KEY);
  if (!existing) {
    const rand =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `dev_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    existing = rand;
    localStorage.setItem(DEVICE_STORAGE_KEY, existing);
  }
  return existing;
}

/** Formate le mois courant en YYYY-MM */
export function getCurrentPeriod(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

const HrService = {
  /* ══ A. PERSONNEL (/hr/employees) ══════════════════════════════════════════ */

  async createEmployee(dto: CreateEmployeeDto): Promise<HrEmployee> {
    const res = await axiosInstance.post("/hr/employees", dto);
    return res.data;
  },

  async getMyEmployee(): Promise<HrEmployee> {
    const res = await axiosInstance.get("/hr/employees/me");
    return res.data;
  },

  async getEmployees(params?: {
    shopId?: string;
    status?: string;
    search?: string;
  }): Promise<HrEmployee[]> {
    const res = await axiosInstance.get("/hr/employees", { params });
    const d = res.data;
    return Array.isArray(d) ? d : Array.isArray(d?.data) ? d.data : [];
  },

  async getEmployeeById(id: string): Promise<HrEmployee> {
    const res = await axiosInstance.get(`/hr/employees/${id}`);
    return res.data;
  },

  async updateEmployee(id: string, dto: UpdateEmployeeDto): Promise<HrEmployee> {
    const res = await axiosInstance.patch(`/hr/employees/${id}`, dto);
    return res.data;
  },

  async syncFromUsers(dto: {
    shopId: string;
    defaultBaseSalary?: number;
  }): Promise<{ message?: string; created?: number; skipped?: number }> {
    const res = await axiosInstance.post("/hr/employees/sync-from-users", dto);
    return res.data;
  },

  async getUnlinkedUsers(shopId: string): Promise<
    Array<{
      id: string;
      name: string;
      email?: string | null;
      phone?: string | null;
      role?: string;
    }>
  > {
    const res = await axiosInstance.get("/hr/employees/unlinked-users", {
      params: { shopId },
    });
    const d = res.data;
    return Array.isArray(d) ? d : Array.isArray(d?.data) ? d.data : [];
  },

  /* ══ B. POINTAGE ANTI-FRAUDE QR & GPS ══════════════════════════════════════ */

  async updateShopAttendanceConfig(
    shopId: string,
    dto: ShopAttendanceConfigDto
  ): Promise<any> {
    const res = await axiosInstance.patch(
      `/hr/shops/${shopId}/attendance-config`,
      dto
    );
    return res.data;
  },

  async getStaticQr(shopId: string): Promise<StaticQrResponse> {
    const res = await axiosInstance.get(`/hr/shops/${shopId}/qr/static`);
    return res.data;
  },

  async getDynamicQr(shopId: string): Promise<DynamicQrResponse> {
    const res = await axiosInstance.get(`/hr/shops/${shopId}/qr/dynamic`);
    return res.data;
  },

  async scanAttendance(dto: AttendanceScanDto): Promise<AttendanceScanResponse> {
    const res = await axiosInstance.post("/hr/attendance/scan", dto);
    return res.data;
  },

  async getMyAttendance(params?: {
    fromDate?: string;
    toDate?: string;
  }): Promise<MyAttendanceResponse> {
    const res = await axiosInstance.get("/hr/attendance/me", { params });
    return res.data;
  },

  async getShopAttendance(
    shopId: string,
    params?: { date?: string; fromDate?: string; toDate?: string; flaggedOnly?: boolean }
  ): Promise<ShopAttendanceResponse> {
    const res = await axiosInstance.get(`/hr/attendance/shop/${shopId}`, {
      params,
    });
    return res.data;
  },

  async regularizeAttendance(
    id: string,
    dto: RegularizeAttendanceDto
  ): Promise<AttendanceRecord> {
    const res = await axiosInstance.patch(
      `/hr/attendance/${id}/regularize`,
      dto
    );
    return res.data;
  },

  /* ══ C. CONGÉS & ABSENCES (/hr/leaves) ═════════════════════════════════════ */

  async createLeave(dto: CreateLeaveDto): Promise<LeaveRequest> {
    const res = await axiosInstance.post("/hr/leaves", dto);
    return res.data;
  },

  async getMyLeaves(): Promise<LeaveRequest[]> {
    const res = await axiosInstance.get("/hr/leaves/me");
    const d = res.data;
    return Array.isArray(d) ? d : Array.isArray(d?.data) ? d.data : [];
  },

  async getShopLeaves(
    shopId: string,
    params?: { status?: string }
  ): Promise<LeaveRequest[]> {
    const res = await axiosInstance.get(`/hr/leaves/shop/${shopId}`, {
      params,
    });
    const d = res.data;
    return Array.isArray(d) ? d : Array.isArray(d?.data) ? d.data : [];
  },

  async reviewLeave(
    id: string,
    dto: { status: "APPROVED" | "REJECTED"; reviewNote?: string }
  ): Promise<LeaveRequest> {
    const res = await axiosInstance.patch(`/hr/leaves/${id}/review`, dto);
    return res.data;
  },

  /* ══ D. AVANCES SUR SALAIRE (/hr/advances) ═════════════════════════════════ */

  async createAdvance(dto: CreateAdvanceDto): Promise<SalaryAdvance> {
    const res = await axiosInstance.post("/hr/advances", dto);
    return res.data;
  },

  async getMyAdvances(): Promise<SalaryAdvance[]> {
    const res = await axiosInstance.get("/hr/advances/me");
    const d = res.data;
    return Array.isArray(d) ? d : Array.isArray(d?.data) ? d.data : [];
  },

  async getShopAdvances(
    shopId: string,
    params?: { targetMonth?: string; status?: string }
  ): Promise<SalaryAdvance[]> {
    const res = await axiosInstance.get(`/hr/advances/shop/${shopId}`, {
      params,
    });
    const d = res.data;
    return Array.isArray(d) ? d : Array.isArray(d?.data) ? d.data : [];
  },

  async reviewAdvance(
    id: string,
    dto: { status: "APPROVED" | "REJECTED"; reviewNote?: string }
  ): Promise<SalaryAdvance> {
    const res = await axiosInstance.patch(`/hr/advances/${id}/review`, dto);
    return res.data;
  },

  async disburseAdvance(
    id: string,
    dto: { paymentMethod?: HrPaymentMethod; notes?: string } = {}
  ): Promise<SalaryAdvance> {
    const res = await axiosInstance.post(`/hr/advances/${id}/disburse`, dto);
    return res.data;
  },

  /* ══ E. PERFORMANCE MENSUELLE (/hr/performance) ════════════════════════════ */

  async getMyPerformance(period?: string): Promise<PerformanceRecord> {
    const res = await axiosInstance.get("/hr/performance/me", {
      params: period ? { period } : undefined,
    });
    return res.data;
  },

  async getShopPerformance(
    shopId: string,
    period?: string
  ): Promise<PerformanceRecord[]> {
    const res = await axiosInstance.get(`/hr/performance/shop/${shopId}`, {
      params: period ? { period } : undefined,
    });
    const d = res.data;
    return Array.isArray(d) ? d : Array.isArray(d?.data) ? d.data : [];
  },

  async rateEmployee(
    employeeId: string,
    dto: { period: string; managerScore: number; managerComment?: string }
  ): Promise<PerformanceRecord> {
    const res = await axiosInstance.post(
      `/hr/performance/employees/${employeeId}/rate`,
      dto
    );
    return res.data;
  },

  /* ══ F. PAIE SIMPLIFIÉE & BULLETINS PDF (/hr/payroll) ══════════════════════ */

  async generatePayroll(dto: {
    shopId: string;
    period: string;
  }): Promise<GeneratePayrollResponse> {
    const res = await axiosInstance.post("/hr/payroll/generate", dto);
    return res.data;
  },

  async getShopPayslips(
    shopId: string,
    period?: string
  ): Promise<Payslip[]> {
    const res = await axiosInstance.get(`/hr/payroll/payslips/shop/${shopId}`, {
      params: period ? { period } : undefined,
    });
    const d = res.data;
    return Array.isArray(d) ? d : Array.isArray(d?.data) ? d.data : [];
  },

  async getMyPayslips(): Promise<Payslip[]> {
    const res = await axiosInstance.get("/hr/payroll/payslips/me");
    const d = res.data;
    return Array.isArray(d) ? d : Array.isArray(d?.data) ? d.data : [];
  },

  async updatePayslip(id: string, dto: UpdatePayslipDto): Promise<Payslip> {
    const res = await axiosInstance.patch(`/hr/payroll/payslips/${id}`, dto);
    return res.data;
  },

  async validatePayslip(id: string): Promise<Payslip> {
    const res = await axiosInstance.post(`/hr/payroll/payslips/${id}/validate`);
    return res.data;
  },

  async payPayslip(
    id: string,
    dto: { paymentMethod?: HrPaymentMethod; notes?: string } = {}
  ): Promise<Payslip> {
    const res = await axiosInstance.post(`/hr/payroll/payslips/${id}/pay`, dto);
    return res.data;
  },

  async downloadPayslipPdf(id: string, filename?: string): Promise<void> {
    const res = await axiosInstance.get(`/hr/payroll/payslips/${id}/pdf`, {
      responseType: "blob",
    });
    const blob = new Blob([res.data], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename || `bulletin-paie-${id.slice(0, 8)}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  },

  async sendPayslipEmail(
    id: string,
    dto: { email?: string } = {}
  ): Promise<{ message?: string }> {
    const res = await axiosInstance.post(
      `/hr/payroll/payslips/${id}/send-email`,
      dto
    );
    return res.data;
  },
};

export default HrService;
