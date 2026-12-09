import type {
  AuthResponse,
  HandoverItem,
  HandoverLocationItem,
  LoginInput,
  ModerationReportItem,
  PaginatedReportsResponse,
  PublicUser,
  ReportItem,
  ReportStatus,
  ReportType,
} from '@isoli/shared';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000/api';

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data?.error?.message || 'Request failed');
  }
  return data as T;
}

export function adminLogin(payload: LoginInput): Promise<AuthResponse> {
  return request<AuthResponse>('/auth/admin/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function getAdminProfile(accessToken: string): Promise<{ user: PublicUser }> {
  return request<{ user: PublicUser }>('/users/me', {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
}

export function adminLogout(refreshToken: string): Promise<{ message: string }> {
  return request<{ message: string }>('/auth/logout', {
    method: 'POST',
    body: JSON.stringify({ refreshToken }),
  });
}

export function fetchAdminReports(
  accessToken: string,
  filters: { type?: ReportType | ''; status?: ReportStatus | ''; search?: string } = {}
): Promise<PaginatedReportsResponse> {
  const params = new URLSearchParams();
  if (filters.type) params.append('type', filters.type);
  if (filters.status) params.append('status', filters.status);
  if (filters.search) params.append('search', filters.search);
  const qs = params.toString();

  return request<PaginatedReportsResponse>(`/reports${qs ? `?${qs}` : ''}`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
}

export function removeAdminReport(
  accessToken: string,
  reportId: string,
  reason?: string
): Promise<{ report: ReportItem }> {
  return request<{ report: ReportItem }>(`/reports/${reportId}/remove`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ reason }),
  });
}

export function fetchAdminDisputes(
  accessToken: string
): Promise<{ handovers: HandoverItem[] }> {
  return request<{ handovers: HandoverItem[] }>('/handovers/disputes', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
}

export function resolveAdminDispute(
  accessToken: string,
  handoverId: string,
  outcome: 'COMPLETED' | 'CANCELLED',
  resolutionNote: string
): Promise<{ handover: HandoverItem }> {
  return request<{ handover: HandoverItem }>(`/handovers/${handoverId}/resolve`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}` },
    body: JSON.stringify({ outcome, resolutionNote }),
  });
}

export function fetchAdminHandoverLocations(
  accessToken: string
): Promise<{ locations: HandoverLocationItem[] }> {
  return request<{ locations: HandoverLocationItem[] }>('/handovers/locations?all=true', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
}

export function createAdminHandoverLocation(
  accessToken: string,
  payload: { name: string; description?: string }
): Promise<{ location: HandoverLocationItem }> {
  return request<{ location: HandoverLocationItem }>('/handovers/locations', {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}` },
    body: JSON.stringify(payload),
  });
}

export function fetchAdminModeration(
  accessToken: string
): Promise<{ items: ModerationReportItem[] }> {
  return request<{ items: ModerationReportItem[] }>('/moderation', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
}

export function reviewAdminModeration(
  accessToken: string,
  id: string,
  payload: {
    status: 'REVIEWED' | 'ACTION_TAKEN' | 'DISMISSED';
    reviewNote?: string;
    userAction?: 'NONE' | 'RESTRICT' | 'SUSPEND';
    removeTargetReport?: boolean;
  }
): Promise<{ moderationReport: ModerationReportItem }> {
  return request<{ moderationReport: ModerationReportItem }>(`/moderation/${id}/review`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}` },
    body: JSON.stringify(payload),
  });
}

export interface AdminStats {
  users: { total: number; active: number; restrictedOrSuspended: number };
  reports: { total: number; lost: number; found: number; recovered: number };
  claims: { pending: number };
  handovers: { completed: number };
  moderation: { pending: number };
}

export interface AdminCategoryItem {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  isActive: boolean;
}

export interface AuditLogItem {
  id: string;
  action: string;
  targetType: string | null;
  targetId: string | null;
  createdAt: string;
  actor: { id: string; email: string; displayName: string } | null;
}

export function fetchAdminStats(accessToken: string): Promise<{ stats: AdminStats }> {
  return request<{ stats: AdminStats }>('/admin/stats', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
}

export function fetchAdminUsers(
  accessToken: string,
  search?: string
): Promise<{ users: PublicUser[] }> {
  const qs = search ? `?search=${encodeURIComponent(search)}` : '';
  return request<{ users: PublicUser[] }>(`/admin/users${qs}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
}

export function updateAdminUserStatus(
  accessToken: string,
  userId: string,
  status: 'ACTIVE' | 'RESTRICTED' | 'SUSPENDED'
): Promise<{ user: PublicUser }> {
  return request<{ user: PublicUser }>(`/admin/users/${userId}/status`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${accessToken}` },
    body: JSON.stringify({ status }),
  });
}

export function fetchAdminCategories(
  accessToken: string
): Promise<{ categories: AdminCategoryItem[] }> {
  return request<{ categories: AdminCategoryItem[] }>('/admin/categories', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
}

export function createAdminCategory(
  accessToken: string,
  payload: { name: string; description?: string }
): Promise<{ category: AdminCategoryItem }> {
  return request<{ category: AdminCategoryItem }>('/admin/categories', {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}` },
    body: JSON.stringify(payload),
  });
}

export function toggleAdminCategory(
  accessToken: string,
  categoryId: string,
  isActive: boolean
): Promise<{ category: AdminCategoryItem }> {
  return request<{ category: AdminCategoryItem }>(`/admin/categories/${categoryId}`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${accessToken}` },
    body: JSON.stringify({ isActive }),
  });
}

export function fetchAdminAuditLogs(
  accessToken: string
): Promise<{ logs: AuditLogItem[] }> {
  return request<{ logs: AuditLogItem[] }>('/admin/audit-logs', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
}
