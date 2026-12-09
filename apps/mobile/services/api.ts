import * as SecureStore from 'expo-secure-store';
import type {
  AuthResponse,
  CategoryItem,
  ClaimItem,
  CreateClaimInput,
  CreateItemTagInput,
  CreateModerationReportInput,
  CreateReportInput,
  ForgotPasswordInput,
  HandoverItem,
  HandoverLocationItem,
  InitiateHandoverInput,
  ItemTagItem,
  LoginInput,
  MessageItem,
  ModerationReportItem,
  NotificationItem,
  PaginatedReportsResponse,
  PublicUser,
  RegisterInput,
  ReportItem,
  ReportStatus,
  ReportType,
  ResendOtpInput,
  ResetPasswordInput,
  RespondClaimInput,
  UpdateItemTagInput,
  UpdateProfileInput,
  UpdateReportInput,
  VerifyEmailInput,
} from '@isoli/shared';

const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_BASE_URL || 'http://10.0.2.2:4000/api';

export const SERVER_ORIGIN = API_BASE_URL.replace(/\/api\/?$/, '');

export function resolveMediaUrl(url: string | null): string | null {
  if (!url) return null;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  return `${SERVER_ORIGIN}${url.startsWith('/') ? '' : '/'}${url}`;
}

const ACCESS_TOKEN_KEY = 'isoli_access_token';
const REFRESH_TOKEN_KEY = 'isoli_refresh_token';

export async function saveTokens(accessToken: string, refreshToken: string): Promise<void> {
  await SecureStore.setItemAsync(ACCESS_TOKEN_KEY, accessToken);
  await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, refreshToken);
}

export async function getAccessToken(): Promise<string | null> {
  return SecureStore.getItemAsync(ACCESS_TOKEN_KEY);
}

export async function getRefreshToken(): Promise<string | null> {
  return SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
}

export async function clearTokens(): Promise<void> {
  await SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY);
  await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
}

async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  withAuth = false
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };

  if (withAuth) {
    const token = await getAccessToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  const data = await response.json();
  if (!response.ok) {
    const details = data?.error?.details as Record<string, string[] | undefined> | undefined;
    const firstDetail = details
      ? Object.values(details).flat().find((msg) => typeof msg === 'string' && msg.length > 0)
      : undefined;
    throw new Error(firstDetail || data?.error?.message || 'Request failed');
  }
  return data as T;
}

export const authApi = {
  register(payload: RegisterInput) {
    return apiRequest<{ message: string; email: string }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  verifyEmail(payload: VerifyEmailInput) {
    return apiRequest<AuthResponse>('/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  resendOtp(payload: ResendOtpInput) {
    return apiRequest<{ message: string }>('/auth/resend-otp', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  login(payload: LoginInput) {
    return apiRequest<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  forgotPassword(payload: ForgotPasswordInput) {
    return apiRequest<{ message: string }>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  resetPassword(payload: ResetPasswordInput) {
    return apiRequest<{ message: string }>('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  logout(refreshToken: string) {
    return apiRequest<{ message: string }>('/auth/logout', {
      method: 'POST',
      body: JSON.stringify({ refreshToken }),
    });
  },
  getMe() {
    return apiRequest<{ user: PublicUser }>('/users/me', {}, true);
  },
  updateMe(payload: UpdateProfileInput) {
    return apiRequest<{ user: PublicUser }>(
      '/users/me',
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
      true
    );
  },
};

export const categoriesApi = {
  list() {
    return apiRequest<{ categories: CategoryItem[] }>('/categories', {}, true);
  },
};

export interface PublicMapConfig {
  mapTileUrl: string;
  defaultCenter: { latitude: number; longitude: number };
  handoverLocations: Array<{
    id: string;
    name: string;
    description: string | null;
    imageUrl: string | null;
    latitude: number | null;
    longitude: number | null;
  }>;
}

export const configApi = {
  getPublic() {
    return apiRequest<PublicMapConfig>('/config/public', {}, true);
  },
};

export const uploadsApi = {
  async uploadReportPhoto(uri: string, mimeType = 'image/jpeg') {
    const token = await getAccessToken();
    const safeMime =
      mimeType === 'image/png' || mimeType === 'image/webp'
        ? mimeType
        : 'image/jpeg';
    const ext = safeMime.split('/')[1] || 'jpg';

    const formData = new FormData();
    formData.append('photo', {
      uri,
      name: `report.${ext}`,
      type: safeMime,
    } as unknown as Blob);

    return new Promise<{ storageKey: string; url: string }>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${API_BASE_URL}/uploads/report-photo`);
      if (token) {
        xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      }

      xhr.onload = () => {
        try {
          const data = JSON.parse(xhr.responseText || '{}');
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve(data as { storageKey: string; url: string });
          } else {
            reject(new Error(data?.error?.message || 'Photo upload failed'));
          }
        } catch {
          reject(new Error('Photo upload failed'));
        }
      };

      xhr.onerror = () => {
        reject(new Error('Network error while uploading photo'));
      };

      xhr.send(formData);
    });
  },
};

export interface ReportListFilters {
  type?: ReportType;
  status?: ReportStatus;
  categoryId?: string;
  search?: string;
  mine?: boolean;
  page?: number;
  limit?: number;
}

export const reportsApi = {
  list(filters: ReportListFilters = {}) {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, val]) => {
      if (val !== undefined && val !== '') {
        params.append(key, String(val));
      }
    });
    const qs = params.toString();
    return apiRequest<PaginatedReportsResponse>(
      `/reports${qs ? `?${qs}` : ''}`,
      {},
      true
    );
  },
  getById(id: string) {
    return apiRequest<{ report: ReportItem }>(`/reports/${id}`, {}, true);
  },
  create(payload: CreateReportInput) {
    return apiRequest<{ report: ReportItem }>(
      '/reports',
      { method: 'POST', body: JSON.stringify(payload) },
      true
    );
  },
  update(id: string, payload: UpdateReportInput) {
    return apiRequest<{ report: ReportItem }>(
      `/reports/${id}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      true
    );
  },
  close(id: string) {
    return apiRequest<{ report: ReportItem }>(
      `/reports/${id}/close`,
      { method: 'POST' },
      true
    );
  },
  archive(id: string) {
    return apiRequest<{ message: string }>(
      `/reports/${id}`,
      { method: 'DELETE' },
      true
    );
  },
};

export const claimsApi = {
  create(payload: CreateClaimInput) {
    return apiRequest<{ claim: ClaimItem }>(
      '/claims',
      { method: 'POST', body: JSON.stringify(payload) },
      true
    );
  },
  listMine() {
    return apiRequest<{ claims: ClaimItem[] }>('/claims/mine', {}, true);
  },
  listReceived() {
    return apiRequest<{ claims: ClaimItem[] }>('/claims/received', {}, true);
  },
  getById(id: string) {
    return apiRequest<{ claim: ClaimItem }>(`/claims/${id}`, {}, true);
  },
  respond(id: string, payload: RespondClaimInput) {
    return apiRequest<{ claim: ClaimItem }>(
      `/claims/${id}/respond`,
      { method: 'POST', body: JSON.stringify(payload) },
      true
    );
  },
  withdraw(id: string) {
    return apiRequest<{ claim: ClaimItem }>(
      `/claims/${id}/withdraw`,
      { method: 'POST' },
      true
    );
  },
};

export const messagesApi = {
  list(claimId: string) {
    return apiRequest<{ messages: MessageItem[] }>(
      `/claims/${claimId}/messages`,
      {},
      true
    );
  },
  send(claimId: string, content: string) {
    return apiRequest<{ message: MessageItem }>(
      `/claims/${claimId}/messages`,
      { method: 'POST', body: JSON.stringify({ content }) },
      true
    );
  },
  markRead(claimId: string) {
    return apiRequest<{ updatedCount: number }>(
      `/claims/${claimId}/messages/read`,
      { method: 'POST' },
      true
    );
  },
  unreadCount() {
    return apiRequest<{ unreadCount: number }>(
      '/claims/unread-messages-count',
      {},
      true
    );
  },
  deleteChat(claimId: string) {
    return apiRequest<{ deleted: true }>(
      `/claims/${claimId}/messages`,
      { method: 'DELETE' },
      true
    );
  },
};

export const handoversApi = {
  getLocations() {
    return apiRequest<{ locations: HandoverLocationItem[] }>(
      '/handovers/locations',
      {},
      true
    );
  },
  getByClaim(claimId: string) {
    return apiRequest<{ handover: HandoverItem | null }>(
      `/handovers/claim/${claimId}`,
      {},
      true
    );
  },
  initiate(payload: InitiateHandoverInput) {
    return apiRequest<{ handover: HandoverItem; verificationCode?: string }>(
      '/handovers',
      { method: 'POST', body: JSON.stringify(payload) },
      true
    );
  },
  issueCode(handoverId: string) {
    return apiRequest<{ verificationCode: string; codeExpiresAt: string }>(
      `/handovers/${handoverId}/code`,
      { method: 'POST' },
      true
    );
  },
  verifyCode(handoverId: string, code: string) {
    return apiRequest<{ handover: HandoverItem }>(
      `/handovers/${handoverId}/verify-code`,
      { method: 'POST', body: JSON.stringify({ code }) },
      true
    );
  },
  confirm(handoverId: string) {
    return apiRequest<{ handover: HandoverItem }>(
      `/handovers/${handoverId}/confirm`,
      { method: 'POST' },
      true
    );
  },
  dispute(handoverId: string, reason: string) {
    return apiRequest<{ handover: HandoverItem }>(
      `/handovers/${handoverId}/dispute`,
      { method: 'POST', body: JSON.stringify({ reason }) },
      true
    );
  },
};

export const notificationsApi = {
  list() {
    return apiRequest<{ items: NotificationItem[]; unreadCount: number }>(
      '/notifications',
      {},
      true
    );
  },
  markRead(id: string) {
    return apiRequest<{ message: string }>(
      `/notifications/${id}/read`,
      { method: 'POST' },
      true
    );
  },
  markAllRead() {
    return apiRequest<{ message: string }>(
      '/notifications/read-all',
      { method: 'POST' },
      true
    );
  },
  deleteAll() {
    return apiRequest<{ message: string }>(
      '/notifications',
      { method: 'DELETE' },
      true
    );
  },
  updatePreferences(payload: {
    emailNotificationsEnabled?: boolean;
    pushNotificationsEnabled?: boolean;
  }) {
    return apiRequest<{
      preferences: {
        emailNotificationsEnabled: boolean;
        pushNotificationsEnabled: boolean;
      };
    }>('/notifications/preferences', { method: 'PATCH', body: JSON.stringify(payload) }, true);
  },
};

export const moderationApi = {
  create(payload: CreateModerationReportInput) {
    return apiRequest<{ moderationReport: ModerationReportItem }>(
      '/moderation',
      { method: 'POST', body: JSON.stringify(payload) },
      true
    );
  },
};

export const itemTagsApi = {
  listMine() {
    return apiRequest<{ tags: ItemTagItem[] }>('/tags/mine', {}, true);
  },
  create(payload: CreateItemTagInput) {
    return apiRequest<{ tag: ItemTagItem }>(
      '/tags',
      { method: 'POST', body: JSON.stringify(payload) },
      true
    );
  },
  update(id: string, payload: UpdateItemTagInput) {
    return apiRequest<{ tag: ItemTagItem }>(
      `/tags/${id}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      true
    );
  },
  remove(id: string) {
    return apiRequest<{ deleted: true }>(
      `/tags/${id}`,
      { method: 'DELETE' },
      true
    );
  },
  scanByToken(token: string) {
    return apiRequest<{ tag: ItemTagItem }>(
      `/tags/scan/${encodeURIComponent(token)}`,
      {},
      true
    );
  },
};
