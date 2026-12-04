import axiosInstance from "../core/axios";

export interface DebtReminderCandidate {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  totalDebt: number;
  hasEmail: boolean;
}

export interface SendDebtReminderPayload {
  email?: string;
  shopId?: string;
  message?: string;
}

export interface SendDebtReminderResponse {
  message: string;
  sentTo: string;
}

export interface SendAllDebtRemindersPayload {
  minDebt?: number;
  message?: string;
}

export interface SendAllDebtRemindersResponse {
  candidates: number;
  sent: number;
  skippedNoEmail: number;
  failed: number;
}

const DebtReminderService = {
  /**
   * GET /api/v1/debt-reminders/shops/:shopId/candidates?minDebt=1
   */
  async getCandidates(
    shopId: string,
    minDebt = 1
  ): Promise<DebtReminderCandidate[]> {
    const res = await axiosInstance.get(
      `/debt-reminders/shops/${shopId}/candidates`,
      { params: { minDebt } }
    );
    return Array.isArray(res.data) ? res.data : [];
  },

  /**
   * POST /api/v1/debt-reminders/customers/:customerId/send
   */
  async sendToCustomer(
    customerId: string,
    payload: SendDebtReminderPayload = {}
  ): Promise<SendDebtReminderResponse> {
    const clean: SendDebtReminderPayload = {};
    if (payload.email?.trim()) clean.email = payload.email.trim();
    if (payload.shopId) clean.shopId = payload.shopId;
    if (payload.message?.trim()) clean.message = payload.message.trim();

    const res = await axiosInstance.post(
      `/debt-reminders/customers/${customerId}/send`,
      clean
    );
    return res.data;
  },

  /**
   * POST /api/v1/debt-reminders/shops/:shopId/send-all
   */
  async sendAll(
    shopId: string,
    payload: SendAllDebtRemindersPayload = {}
  ): Promise<SendAllDebtRemindersResponse> {
    const clean: SendAllDebtRemindersPayload = {};
    if (payload.minDebt !== undefined && payload.minDebt >= 0) {
      clean.minDebt = payload.minDebt;
    }
    if (payload.message?.trim()) clean.message = payload.message.trim();

    const res = await axiosInstance.post(
      `/debt-reminders/shops/${shopId}/send-all`,
      clean
    );
    return res.data;
  },
};

export default DebtReminderService;
