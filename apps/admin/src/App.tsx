import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type {
  HandoverItem,
  HandoverLocationItem,
  ModerationReportItem,
  PublicUser,
  ReportItem,
  ReportStatus,
  ReportType,
} from '@isoli/shared';
import {
  adminLogin,
  adminLogout,
  createAdminCategory,
  createAdminHandoverLocation,
  fetchAdminAuditLogs,
  fetchAdminCategories,
  fetchAdminDisputes,
  fetchAdminHandoverLocations,
  fetchAdminModeration,
  fetchAdminReports,
  fetchAdminStats,
  fetchAdminUsers,
  getAdminProfile,
  removeAdminReport,
  resolveAdminDispute,
  reviewAdminModeration,
  toggleAdminCategory,
  updateAdminUserStatus,
  type AdminCategoryItem,
  type AdminStats,
  type AuditLogItem,
} from './services/api';

const ACCESS_KEY = 'isoli_admin_access_token';
const REFRESH_KEY = 'isoli_admin_refresh_token';

type AdminTab = 'OVERVIEW' | 'REPORTS' | 'USERS' | 'CATEGORIES' | 'HANDOVERS' | 'MODERATION';

function formatLabel(value: string): string {
  return value
    .toLowerCase()
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function getStatusColor(status: string): string {
  switch (status) {
    case 'RECOVERED':
    case 'ACTIVE':
    case 'FOUND':
    case 'COMPLETED':
      return 'var(--isoli-primary)';
    case 'CLAIMED':
    case 'PENDING':
    case 'PENDING_VERIFICATION':
    case 'RESTRICTED':
      return 'var(--isoli-accent)';
    case 'REMOVED':
    case 'SUSPENDED':
    case 'LOST':
    case 'CANCELLED':
    case 'ACTION_TAKEN':
      return 'var(--isoli-danger)';
    default:
      return 'var(--isoli-text-muted)';
  }
}

export function App() {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('OVERVIEW');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [dataLoading, setDataLoading] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);

  const [stats, setStats] = useState<AdminStats | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [typeFilter, setTypeFilter] = useState<ReportType | ''>('');
  const [statusFilter, setStatusFilter] = useState<ReportStatus | ''>('');
  const [search, setSearch] = useState('');

  const [users, setUsers] = useState<PublicUser[]>([]);
  const [userSearch, setUserSearch] = useState('');

  const [categories, setCategories] = useState<AdminCategoryItem[]>([]);
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');

  const [disputes, setDisputes] = useState<HandoverItem[]>([]);
  const [locations, setLocations] = useState<HandoverLocationItem[]>([]);
  const [moderationItems, setModerationItems] = useState<ModerationReportItem[]>([]);
  const [newLocName, setNewLocName] = useState('');
  const [newLocDesc, setNewLocDesc] = useState('');

  const loadDashboardData = useCallback(async () => {
    const token = sessionStorage.getItem(ACCESS_KEY);
    if (!token) return;
    setDataLoading(true);
    try {
      const [
        statsRes,
        logsRes,
        reportsRes,
        usersRes,
        catRes,
        disputesRes,
        locRes,
        modRes,
      ] = await Promise.all([
        fetchAdminStats(token),
        fetchAdminAuditLogs(token),
        fetchAdminReports(token, {
          type: typeFilter,
          status: statusFilter,
          search: search.trim(),
        }),
        fetchAdminUsers(token, userSearch.trim()),
        fetchAdminCategories(token),
        fetchAdminDisputes(token),
        fetchAdminHandoverLocations(token),
        fetchAdminModeration(token),
      ]);
      setStats(statsRes.stats);
      setAuditLogs(logsRes.logs);
      setReports(reportsRes.items);
      setUsers(usersRes.users);
      setCategories(catRes.categories);
      setDisputes(disputesRes.handovers);
      setLocations(locRes.locations);
      setModerationItems(modRes.items);
      setLastSyncedAt(new Date());
    } catch {
      // ignore transient error
    } finally {
      setDataLoading(false);
    }
  }, [search, statusFilter, typeFilter, userSearch]);

  useEffect(() => {
    const token = sessionStorage.getItem(ACCESS_KEY);
    if (!token) {
      setLoading(false);
      return;
    }

    getAdminProfile(token)
      .then((res) => {
        if (res.user.role === 'ADMIN') {
          setUser(res.user);
        } else {
          sessionStorage.removeItem(ACCESS_KEY);
          sessionStorage.removeItem(REFRESH_KEY);
        }
      })
      .catch(() => {
        sessionStorage.removeItem(ACCESS_KEY);
        sessionStorage.removeItem(REFRESH_KEY);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (user) {
      loadDashboardData();
    }
  }, [user, loadDashboardData]);

  useEffect(() => {
    if (!user || !autoRefresh) return;
    const timer = setInterval(() => {
      void loadDashboardData();
    }, 15000);
    return () => clearInterval(timer);
  }, [autoRefresh, loadDashboardData, user]);

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await adminLogin({ email, password });
      sessionStorage.setItem(ACCESS_KEY, res.tokens.accessToken);
      sessionStorage.setItem(REFRESH_KEY, res.tokens.refreshToken);
      setUser(res.user);
      setPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLogout() {
    const refreshToken = sessionStorage.getItem(REFRESH_KEY);
    if (refreshToken) {
      await adminLogout(refreshToken).catch(() => undefined);
    }
    sessionStorage.removeItem(ACCESS_KEY);
    sessionStorage.removeItem(REFRESH_KEY);
    setUser(null);
  }

  async function handleRemoveReport(reportId: string) {
    const token = sessionStorage.getItem(ACCESS_KEY);
    if (!token) return;
    await removeAdminReport(token, reportId, 'Removed by administrator');
    await loadDashboardData();
  }

  async function handleUserStatus(
    userId: string,
    status: 'ACTIVE' | 'RESTRICTED' | 'SUSPENDED'
  ) {
    const token = sessionStorage.getItem(ACCESS_KEY);
    if (!token) return;
    await updateAdminUserStatus(token, userId, status);
    await loadDashboardData();
  }

  async function handleCreateCategory(e: FormEvent) {
    e.preventDefault();
    const token = sessionStorage.getItem(ACCESS_KEY);
    if (!token || !newCatName.trim()) return;
    await createAdminCategory(token, {
      name: newCatName.trim(),
      description: newCatDesc.trim() || undefined,
    });
    setNewCatName('');
    setNewCatDesc('');
    await loadDashboardData();
  }

  async function handleToggleCategory(cat: AdminCategoryItem) {
    const token = sessionStorage.getItem(ACCESS_KEY);
    if (!token) return;
    await toggleAdminCategory(token, cat.id, !cat.isActive);
    await loadDashboardData();
  }

  async function handleResolveDispute(handoverId: string, outcome: 'COMPLETED' | 'CANCELLED') {
    const token = sessionStorage.getItem(ACCESS_KEY);
    if (!token) return;
    await resolveAdminDispute(
      token,
      handoverId,
      outcome,
      `Resolved as ${outcome} by administrator`
    );
    await loadDashboardData();
  }

  async function handleAddLocation(e: FormEvent) {
    e.preventDefault();
    const token = sessionStorage.getItem(ACCESS_KEY);
    if (!token || !newLocName.trim()) return;
    await createAdminHandoverLocation(token, {
      name: newLocName.trim(),
      description: newLocDesc.trim() || undefined,
    });
    setNewLocName('');
    setNewLocDesc('');
    await loadDashboardData();
  }

  async function handleReviewModeration(
    id: string,
    status: 'ACTION_TAKEN' | 'DISMISSED',
    removeTargetReport = false
  ) {
    const token = sessionStorage.getItem(ACCESS_KEY);
    if (!token) return;
    await reviewAdminModeration(token, id, {
      status,
      removeTargetReport,
      reviewNote: `Marked ${status} by administrator`,
    });
    await loadDashboardData();
  }

  if (loading) {
    return (
      <main
        style={{
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          gap: 12,
        }}
      >
        <img
          src="/logo.png"
          alt="ISOLI Logo"
          className="isoli-login-logo"
          style={{ width: 132, height: 132, objectFit: 'contain' }}
        />
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span className="isoli-typing-word">ISOLI</span>
          <span className="isoli-mag-bounce" aria-hidden="true">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
          </span>
        </div>
      </main>
    );
  }

  if (!user) {
    return (
      <main
        style={{
          minHeight: '100vh',
          display: 'grid',
          placeItems: 'center',
          padding: 24,
        }}
      >
        <section
          style={{
            width: '100%',
            maxWidth: 380,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
          }}
        >
          <img
            src="/logo.png"
            alt="ISOLI Logo"
            className="isoli-login-logo"
            style={{ width: 128, height: 128, objectFit: 'contain', marginBottom: 14 }}
          />

          <div className="isoli-login-header" style={{ marginBottom: 28 }}>
            <h1
              style={{
                margin: 0,
                fontSize: 28,
                fontWeight: 800,
                letterSpacing: '0.06em',
                color: 'var(--isoli-primary)',
              }}
            >
              ISOLI
            </h1>
            <p style={{ margin: '4px 0 0', color: 'var(--isoli-text-muted)', fontSize: 13 }}>
              Administrator Console
            </p>
          </div>

          <form
            onSubmit={handleLogin}
            className="isoli-login-form"
            style={{ width: '100%', display: 'grid', gap: 12 }}
          >
            <input
              type="email"
              required
              className="isoli-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="CLSU Administrator Email"
            />

            <input
              type="password"
              required
              className="isoli-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
            />

            {error && (
              <p style={{ margin: 0, color: 'var(--isoli-danger)', fontSize: 13 }}>{error}</p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="isoli-btn-primary"
              style={{ marginTop: 4 }}
            >
              {submitting ? 'Signing in...' : 'Sign In'}
            </button>
          </form>
        </section>
      </main>
    );
  }

  const pendingModerationCount = moderationItems.filter((m) => m.status === 'PENDING').length;

  function exportReportsCsv() {
    const headers = ['Type', 'Item Name', 'Category', 'Location', 'Author', 'Status', 'Date'];
    const escapeCell = (val: string) => `"${val.replace(/"/g, '""')}"`;
    const rows = reports.map((r) => [
      formatLabel(r.type),
      r.itemName,
      r.category.name,
      r.locationName,
      r.author.displayName,
      formatLabel(r.status),
      new Date(r.incidentDate).toLocaleDateString(),
    ]);
    const csv = [headers, ...rows].map((row) => row.map(escapeCell).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `isoli-reports-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const navItems: { key: AdminTab; label: string; badge?: number; icon: JSX.Element }[] = [
    {
      key: 'OVERVIEW',
      label: 'Overview & Audit Logs',
      icon: (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="3" width="7" height="9" rx="1" />
          <rect x="14" y="3" width="7" height="5" rx="1" />
          <rect x="14" y="12" width="7" height="9" rx="1" />
          <rect x="3" y="16" width="7" height="5" rx="1" />
        </svg>
      ),
    },
    {
      key: 'REPORTS',
      label: 'Reports',
      icon: (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="16" y1="13" x2="8" y2="13" />
          <line x1="16" y1="17" x2="8" y2="17" />
        </svg>
      ),
    },
    {
      key: 'USERS',
      label: 'Users',
      icon: (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      ),
    },
    {
      key: 'CATEGORIES',
      label: 'Categories',
      icon: (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
          <line x1="7" y1="7" x2="7.01" y2="7" />
        </svg>
      ),
    },
    {
      key: 'HANDOVERS',
      label: 'Disputes & Locations',
      badge: disputes.length,
      icon: (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
          <circle cx="12" cy="10" r="3" />
        </svg>
      ),
    },
    {
      key: 'MODERATION',
      label: 'Moderation',
      badge: pendingModerationCount,
      icon: (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        </svg>
      ),
    },
  ];

  const activeNavLabel = navItems.find((item) => item.key === activeTab)?.label ?? 'Overview';

  return (
    <div className="isoli-admin-shell">
      <div
        className={`isoli-sidebar-backdrop ${sidebarOpen ? 'open' : ''}`}
        onClick={() => setSidebarOpen(false)}
      />

      <aside className={`isoli-sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="isoli-sidebar-brand">
          <img src="/logo.png" alt="ISOLI" style={{ width: 32, height: 32, objectFit: 'contain' }} />
          <div>
            <div style={{ color: 'var(--isoli-primary)', fontWeight: 800, fontSize: 17, lineHeight: 1.1 }}>
              ISOLI
            </div>
            <div style={{ color: 'var(--isoli-text-muted)', fontSize: 11.5 }}>
              Admin Console
            </div>
          </div>
        </div>

        <nav className="isoli-sidebar-nav" aria-label="Admin navigation">
          {navItems.map((tab) => {
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setActiveTab(tab.key);
                  setSidebarOpen(false);
                }}
                className={`isoli-nav-item ${active ? 'active' : ''}`}
              >
                {tab.icon}
                <span>{tab.label}</span>
                {tab.badge && tab.badge > 0 ? (
                  <span className="isoli-nav-badge">{tab.badge}</span>
                ) : null}
              </button>
            );
          })}
        </nav>

        <div className="isoli-sidebar-footer">
          <div style={{ minWidth: 0 }}>
            <div
              style={{
                fontSize: 13,
                fontWeight: 600,
                color: 'var(--isoli-text)',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {user.displayName}
            </div>
            <div
              style={{
                fontSize: 11.5,
                color: 'var(--isoli-text-muted)',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {user.email}
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            style={{
              width: '100%',
              padding: '8px 12px',
              borderRadius: 8,
              border: '1px solid var(--isoli-border)',
              background: 'var(--isoli-surface)',
              color: 'var(--isoli-text)',
              cursor: 'pointer',
              fontFamily: 'inherit',
              fontSize: 13,
              fontWeight: 600,
            }}
          >
            Sign Out
          </button>
        </div>
      </aside>

      <div className="isoli-admin-content-wrap">
        <header className="isoli-mobile-topbar">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open menu"
            style={{
              border: '1px solid var(--isoli-border)',
              background: 'var(--isoli-surface)',
              borderRadius: 8,
              padding: '6px 8px',
              display: 'inline-flex',
              alignItems: 'center',
              cursor: 'pointer',
            }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="3" y1="18" x2="21" y2="18" />
            </svg>
          </button>
          <span style={{ fontWeight: 700, fontSize: 14 }}>{activeNavLabel}</span>
          <div style={{ width: 34 }} />
        </header>

        <header className="isoli-desktop-topbar">
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 12 }}>
            <h1 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>{activeNavLabel}</h1>
            {lastSyncedAt && (
              <span style={{ fontSize: 12, color: 'var(--isoli-text-muted)' }}>
                Updated {lastSyncedAt.toLocaleTimeString()}
              </span>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button
              type="button"
              onClick={() => setAutoRefresh((prev) => !prev)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '7px 12px',
                borderRadius: 8,
                border: '1px solid var(--isoli-border)',
                background: autoRefresh ? 'var(--isoli-primary-light)' : 'var(--isoli-surface)',
                color: autoRefresh ? 'var(--isoli-primary)' : 'var(--isoli-text-muted)',
                fontFamily: 'inherit',
                fontSize: 12.5,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <span
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: 9999,
                  background: autoRefresh ? 'var(--isoli-primary)' : '#94a3b8',
                }}
              />
              {autoRefresh ? 'Live 15s' : 'Paused'}
            </button>
            <button
              type="button"
              onClick={() => {
                void loadDashboardData();
              }}
              disabled={dataLoading}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '7px 14px',
                borderRadius: 8,
                border: '1px solid var(--isoli-border)',
                background: 'var(--isoli-surface)',
                color: 'var(--isoli-text)',
                fontFamily: 'inherit',
                fontSize: 13,
                fontWeight: 600,
                cursor: dataLoading ? 'wait' : 'pointer',
                opacity: dataLoading ? 0.65 : 1,
              }}
            >
              {dataLoading ? 'Refreshing...' : 'Refresh'}
            </button>
          </div>
        </header>

        <main className="isoli-admin-main">
        {dataLoading && !stats ? (
          <div style={{ display: 'grid', gap: 12 }}>
            <div className="isoli-skeleton" style={{ height: 80 }} />
            <div className="isoli-skeleton" style={{ height: 180 }} />
          </div>
        ) : (
          <div key={activeTab} className="isoli-tab-fade">
            {activeTab === 'OVERVIEW' && (
              <div style={{ display: 'grid', gap: 20 }}>
                {/* Live Monitoring Bar */}
                <div
                  style={{
                    background: 'var(--isoli-surface)',
                    border: '1px solid var(--isoli-border)',
                    borderRadius: 12,
                    padding: '12px 18px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 12,
                    fontSize: 13,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap' }}>
                    <span>
                      <strong>{reports.filter((r) => r.status === 'ACTIVE').length}</strong>{' '}
                      <span style={{ color: 'var(--isoli-text-muted)' }}>Active listings</span>
                    </span>
                    <span>
                      <strong>{stats?.claims.pending ?? 0}</strong>{' '}
                      <span style={{ color: 'var(--isoli-text-muted)' }}>Pending claims</span>
                    </span>
                    <span>
                      <strong>{locations.length}</strong>{' '}
                      <span style={{ color: 'var(--isoli-text-muted)' }}>Safe handover spots</span>
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    {disputes.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('HANDOVERS')}
                        style={{
                          padding: '5px 10px',
                          borderRadius: 8,
                          border: '1px solid #fecaca',
                          background: '#fef2f2',
                          color: 'var(--isoli-danger)',
                          fontFamily: 'inherit',
                          fontSize: 12,
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        {disputes.length} Open Dispute{disputes.length > 1 ? 's' : ''}
                      </button>
                    )}
                    {pendingModerationCount > 0 && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('MODERATION')}
                        style={{
                          padding: '5px 10px',
                          borderRadius: 8,
                          border: '1px solid #fde68a',
                          background: '#fffbeb',
                          color: 'var(--isoli-accent)',
                          fontFamily: 'inherit',
                          fontSize: 12,
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        {pendingModerationCount} Pending Review
                      </button>
                    )}
                  </div>
                </div>

                <div className="isoli-kpi-grid">
                  {[
                    {
                      label: 'Total Users',
                      value: stats?.users.total ?? 0,
                      sub: `${stats?.users.active ?? 0} active · ${stats?.users.restrictedOrSuspended ?? 0} restricted`,
                    },
                    {
                      label: 'Total Reports',
                      value: stats?.reports.total ?? 0,
                      sub: `${stats?.reports.lost ?? 0} lost · ${stats?.reports.found ?? 0} found`,
                    },
                    {
                      label: 'Recovered Items',
                      value: stats?.reports.recovered ?? 0,
                      sub: `${
                        stats?.reports.total
                          ? Math.round((stats.reports.recovered / stats.reports.total) * 100)
                          : 0
                      }% recovery rate`,
                    },
                    {
                      label: 'Completed Handovers',
                      value: stats?.handovers.completed ?? 0,
                      sub: `${stats?.claims.pending ?? 0} pending claims`,
                    },
                    {
                      label: 'Pending Moderation',
                      value: stats?.moderation.pending ?? 0,
                      sub: `${disputes.length} open disputes`,
                    },
                  ].map((kpi) => (
                    <div
                      key={kpi.label}
                      style={{
                        background: 'var(--isoli-surface)',
                        border: '1px solid var(--isoli-border)',
                        borderRadius: 12,
                        padding: '18px 20px',
                      }}
                    >
                      <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--isoli-text-muted)' }}>
                        {kpi.label}
                      </div>
                      <div
                        style={{
                          fontSize: 28,
                          fontWeight: 800,
                          color: 'var(--isoli-text)',
                          marginTop: 6,
                          lineHeight: 1.1,
                        }}
                      >
                        {kpi.value}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--isoli-text-muted)', marginTop: 8 }}>
                        {kpi.sub}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Analytics Charts Row */}
                <div className="isoli-analytics-grid">
                  {(() => {
                    const lost = stats?.reports.lost ?? 0;
                    const found = stats?.reports.found ?? 0;
                    const totalReports = stats?.reports.total ?? 0;
                    const recovered = stats?.reports.recovered ?? 0;
                    const recoveryPct =
                      totalReports > 0 ? Math.round((recovered / totalReports) * 100) : 0;
                    const lostFoundSum = lost + found;
                    const r = 44;
                    const circ = 2 * Math.PI * r;
                    const foundLen = lostFoundSum > 0 ? (found / lostFoundSum) * circ : 0;
                    const lostLen = lostFoundSum > 0 ? (lost / lostFoundSum) * circ : 0;

                    return (
                      <section
                        style={{
                          background: 'var(--isoli-surface)',
                          border: '1px solid var(--isoli-border)',
                          borderRadius: 12,
                          padding: 22,
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'space-between',
                          gap: 18,
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                          <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>
                            Report Mix &amp; Recovery
                          </h2>
                          <span style={{ fontSize: 12, color: 'var(--isoli-text-muted)' }}>
                            {totalReports} total listings
                          </span>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: 24, flexWrap: 'wrap' }}>
                          <svg width="112" height="112" viewBox="0 0 112 112" style={{ flexShrink: 0 }}>
                            <circle
                              cx="56"
                              cy="56"
                              r={r}
                              fill="none"
                              stroke="#e2e8f0"
                              strokeWidth="12"
                            />
                            {foundLen > 0 && (
                              <circle
                                cx="56"
                                cy="56"
                                r={r}
                                fill="none"
                                stroke="var(--isoli-primary)"
                                strokeWidth="12"
                                strokeDasharray={`${foundLen} ${circ}`}
                                transform="rotate(-90 56 56)"
                              />
                            )}
                            {lostLen > 0 && (
                              <circle
                                cx="56"
                                cy="56"
                                r={r}
                                fill="none"
                                stroke="var(--isoli-danger)"
                                strokeWidth="12"
                                strokeDasharray={`${lostLen} ${circ}`}
                                strokeDashoffset={-foundLen}
                                transform="rotate(-90 56 56)"
                              />
                            )}
                            <text
                              x="56"
                              y="53"
                              textAnchor="middle"
                              fontSize="18"
                              fontWeight="800"
                              fill="var(--isoli-text)"
                            >
                              {totalReports}
                            </text>
                            <text
                              x="56"
                              y="69"
                              textAnchor="middle"
                              fontSize="10"
                              fill="var(--isoli-text-muted)"
                            >
                              Reports
                            </text>
                          </svg>

                          <div style={{ flex: 1, minWidth: 180, display: 'grid', gap: 10 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                              <span style={{ color: 'var(--isoli-primary)', fontWeight: 600 }}>Found Items</span>
                              <strong>{found}</strong>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                              <span style={{ color: 'var(--isoli-danger)', fontWeight: 600 }}>Lost Items</span>
                              <strong>{lost}</strong>
                            </div>
                            <div style={{ borderTop: '1px solid var(--isoli-border)', paddingTop: 10 }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 6 }}>
                                <span style={{ color: 'var(--isoli-text-muted)' }}>Recovery Rate</span>
                                <strong style={{ color: 'var(--isoli-primary)' }}>{recoveryPct}%</strong>
                              </div>
                              <div
                                style={{
                                  height: 7,
                                  borderRadius: 9999,
                                  background: '#e2e8f0',
                                  overflow: 'hidden',
                                }}
                              >
                                <div
                                  style={{
                                    width: `${recoveryPct}%`,
                                    height: '100%',
                                    background: 'var(--isoli-primary)',
                                  }}
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      </section>
                    );
                  })()}

                  {(() => {
                    const counts = new Map<string, number>();
                    for (const rep of reports) {
                      const cat = rep.category?.name || 'Other';
                      counts.set(cat, (counts.get(cat) || 0) + 1);
                    }
                    const rows = Array.from(counts.entries())
                      .sort((a, b) => b[1] - a[1])
                      .slice(0, 6);
                    const maxCount = rows[0]?.[1] || 1;

                    return (
                      <section
                        style={{
                          background: 'var(--isoli-surface)',
                          border: '1px solid var(--isoli-border)',
                          borderRadius: 12,
                          padding: 22,
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 14,
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                          <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>
                            Reports by Category
                          </h2>
                          <span style={{ fontSize: 12, color: 'var(--isoli-text-muted)' }}>
                            {reports.length} loaded
                          </span>
                        </div>

                        {rows.length === 0 ? (
                          <p style={{ margin: '12px 0', fontSize: 13, color: 'var(--isoli-text-muted)' }}>
                            No report data yet to chart by category.
                          </p>
                        ) : (
                          <div style={{ display: 'grid', gap: 11 }}>
                            {rows.map(([catName, count]) => (
                              <div key={catName} style={{ display: 'grid', gap: 5 }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
                                  <span style={{ fontWeight: 500 }}>{catName}</span>
                                  <strong style={{ color: 'var(--isoli-text)' }}>{count}</strong>
                                </div>
                                <div
                                  style={{
                                    height: 7,
                                    borderRadius: 9999,
                                    background: '#f1f5f9',
                                    overflow: 'hidden',
                                  }}
                                >
                                  <div
                                    style={{
                                      width: `${Math.round((count / maxCount) * 100)}%`,
                                      height: '100%',
                                      background: 'var(--isoli-primary)',
                                      borderRadius: 9999,
                                    }}
                                  />
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </section>
                    );
                  })()}
                  {(() => {
                    const statuses: ReportStatus[] = [
                      'ACTIVE',
                      'CLAIMED',
                      'RECOVERED',
                      'CLOSED',
                      'REMOVED',
                    ];
                    const totalLoaded = reports.length || 1;
                    return (
                      <section
                        style={{
                          background: 'var(--isoli-surface)',
                          border: '1px solid var(--isoli-border)',
                          borderRadius: 12,
                          padding: 22,
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 14,
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                          <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>
                            Lifecycle Status
                          </h2>
                          <span style={{ fontSize: 12, color: 'var(--isoli-text-muted)' }}>
                            {reports.length} reports
                          </span>
                        </div>

                        <div style={{ display: 'grid', gap: 11 }}>
                          {statuses.map((st) => {
                            const count = reports.filter((r) => r.status === st).length;
                            const pct = reports.length > 0 ? Math.round((count / totalLoaded) * 100) : 0;
                            return (
                              <div key={st} style={{ display: 'grid', gap: 5 }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
                                  <span style={{ fontWeight: 600, color: getStatusColor(st) }}>
                                    {formatLabel(st)}
                                  </span>
                                  <span>
                                    <strong>{count}</strong>{' '}
                                    <span style={{ color: 'var(--isoli-text-muted)', fontSize: 11.5 }}>
                                      ({pct}%)
                                    </span>
                                  </span>
                                </div>
                                <div
                                  style={{
                                    height: 7,
                                    borderRadius: 9999,
                                    background: '#f1f5f9',
                                    overflow: 'hidden',
                                  }}
                                >
                                  <div
                                    style={{
                                      width: `${pct}%`,
                                      height: '100%',
                                      background: getStatusColor(st),
                                      borderRadius: 9999,
                                    }}
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </section>
                    );
                  })()}
                </div>

                <section
                  style={{
                    background: 'var(--isoli-surface)',
                    border: '1px solid var(--isoli-border)',
                    borderRadius: 12,
                    padding: 22,
                  }}
                >
                  <h2 style={{ marginTop: 0, fontSize: 16, fontWeight: 700 }}>Recent Audit Logs</h2>
                  <div style={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                      <thead>
                        <tr style={{ borderBottom: '1px solid var(--isoli-border)', textAlign: 'left' }}>
                          <th style={{ padding: '10px 8px' }}>Action</th>
                          <th style={{ padding: '10px 8px' }}>Actor</th>
                          <th style={{ padding: '10px 8px' }}>Target</th>
                          <th style={{ padding: '10px 8px' }}>Timestamp</th>
                        </tr>
                      </thead>
                      <tbody>
                        {auditLogs.map((log) => (
                          <tr key={log.id} style={{ borderBottom: '1px solid var(--isoli-border)' }}>
                            <td style={{ padding: '10px 8px', fontWeight: 600 }}>
                              {formatLabel(log.action)}
                            </td>
                            <td style={{ padding: '10px 8px' }}>{log.actor?.email || 'System'}</td>
                            <td style={{ padding: '10px 8px', color: 'var(--isoli-text-muted)' }}>
                              {log.targetType ? `${log.targetType} (${log.targetId || '-'})` : '-'}
                            </td>
                            <td style={{ padding: '10px 8px', color: 'var(--isoli-text-muted)' }}>
                              {new Date(log.createdAt).toLocaleString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              </div>
            )}

            {activeTab === 'REPORTS' && (
              <section
                style={{
                  background: 'var(--isoli-surface)',
                  border: '1px solid var(--isoli-border)',
                  borderRadius: 12,
                  padding: 24,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 12,
                    marginBottom: 18,
                  }}
                >
                  <h2 style={{ margin: 0, fontSize: 18 }}>Lost &amp; Found Reports</h2>
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <input
                      type="text"
                      placeholder="Search item or location..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      className="isoli-input"
                      style={{ width: 220, height: 38 }}
                    />
                    <select
                      value={typeFilter}
                      onChange={(e) => setTypeFilter(e.target.value as ReportType | '')}
                      className="isoli-input"
                      style={{ width: 130, height: 38 }}
                    >
                      <option value="">All Types</option>
                      <option value="LOST">Lost</option>
                      <option value="FOUND">Found</option>
                    </select>
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value as ReportStatus | '')}
                      className="isoli-input"
                      style={{ width: 140, height: 38 }}
                    >
                      <option value="">All Statuses</option>
                      <option value="ACTIVE">Active</option>
                      <option value="CLAIMED">Claimed</option>
                      <option value="RECOVERED">Recovered</option>
                      <option value="CLOSED">Closed</option>
                      <option value="REMOVED">Removed</option>
                    </select>
                    <button
                      type="button"
                      onClick={exportReportsCsv}
                      disabled={reports.length === 0}
                      style={{
                        height: 38,
                        padding: '0 14px',
                        borderRadius: 8,
                        border: '1px solid var(--isoli-border)',
                        background: 'var(--isoli-surface)',
                        color: 'var(--isoli-text)',
                        fontFamily: 'inherit',
                        fontSize: 13,
                        fontWeight: 600,
                        cursor: reports.length === 0 ? 'not-allowed' : 'pointer',
                        opacity: reports.length === 0 ? 0.5 : 1,
                      }}
                    >
                      Export CSV
                    </button>
                  </div>
                </div>

                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid var(--isoli-border)', textAlign: 'left' }}>
                        <th style={{ padding: '10px 8px' }}>Type</th>
                        <th style={{ padding: '10px 8px' }}>Item</th>
                        <th style={{ padding: '10px 8px' }}>Category</th>
                        <th style={{ padding: '10px 8px' }}>Location</th>
                        <th style={{ padding: '10px 8px' }}>Author</th>
                        <th style={{ padding: '10px 8px' }}>Status</th>
                        <th style={{ padding: '10px 8px' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reports.map((rep) => (
                        <tr key={rep.id} style={{ borderBottom: '1px solid var(--isoli-border)' }}>
                          <td
                            style={{
                              padding: '10px 8px',
                              fontWeight: 600,
                              color: getStatusColor(rep.type),
                            }}
                          >
                            {formatLabel(rep.type)}
                          </td>
                          <td style={{ padding: '10px 8px', fontWeight: 600 }}>{rep.itemName}</td>
                          <td style={{ padding: '10px 8px' }}>{rep.category.name}</td>
                          <td style={{ padding: '10px 8px' }}>{rep.locationName}</td>
                          <td style={{ padding: '10px 8px' }}>{rep.author.displayName}</td>
                          <td
                            style={{
                              padding: '10px 8px',
                              fontWeight: 600,
                              color: getStatusColor(rep.status),
                            }}
                          >
                            {formatLabel(rep.status)}
                          </td>
                          <td style={{ padding: '10px 8px' }}>
                            {rep.status !== 'REMOVED' ? (
                              <button
                                onClick={() => handleRemoveReport(rep.id)}
                                style={{
                                  padding: '5px 10px',
                                  borderRadius: 6,
                                  border: '1px solid var(--isoli-danger)',
                                  background: 'transparent',
                                  color: 'var(--isoli-danger)',
                                  cursor: 'pointer',
                                  fontSize: 12,
                                  fontWeight: 600,
                                }}
                              >
                                Remove
                              </button>
                            ) : (
                              <span style={{ color: 'var(--isoli-text-muted)' }}>Removed</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {activeTab === 'USERS' && (
              <section
                style={{
                  background: 'var(--isoli-surface)',
                  border: '1px solid var(--isoli-border)',
                  borderRadius: 12,
                  padding: 24,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: 16,
                  }}
                >
                  <h2 style={{ margin: 0, fontSize: 18 }}>User Accounts</h2>
                  <input
                    type="text"
                    placeholder="Search email or name..."
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    className="isoli-input"
                    style={{ width: 240, height: 38 }}
                  />
                </div>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid var(--isoli-border)', textAlign: 'left' }}>
                      <th style={{ padding: '8px' }}>Name</th>
                      <th style={{ padding: '8px' }}>Email</th>
                      <th style={{ padding: '8px' }}>Role</th>
                      <th style={{ padding: '8px' }}>Status</th>
                      <th style={{ padding: '8px' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => (
                      <tr key={u.id} style={{ borderBottom: '1px solid var(--isoli-border)' }}>
                        <td style={{ padding: '8px', fontWeight: 600 }}>{u.displayName}</td>
                        <td style={{ padding: '8px' }}>{u.email}</td>
                        <td style={{ padding: '8px' }}>{formatLabel(u.role)}</td>
                        <td
                          style={{
                            padding: '8px',
                            fontWeight: 600,
                            color: getStatusColor(u.status),
                          }}
                        >
                          {formatLabel(u.status)}
                        </td>
                        <td style={{ padding: '8px', display: 'flex', gap: 6 }}>
                          {u.role !== 'ADMIN' && (
                            <>
                              {u.status !== 'ACTIVE' && (
                                <button
                                  onClick={() => handleUserStatus(u.id, 'ACTIVE')}
                                  style={{
                                    padding: '4px 8px',
                                    borderRadius: 6,
                                    border: 'none',
                                    background: 'var(--isoli-primary)',
                                    color: '#fff',
                                    fontSize: 11,
                                    cursor: 'pointer',
                                  }}
                                >
                                  Activate
                                </button>
                              )}
                              {u.status !== 'RESTRICTED' && (
                                <button
                                  onClick={() => handleUserStatus(u.id, 'RESTRICTED')}
                                  style={{
                                    padding: '4px 8px',
                                    borderRadius: 6,
                                    border: '1px solid var(--isoli-accent)',
                                    background: 'transparent',
                                    color: 'var(--isoli-accent)',
                                    fontSize: 11,
                                    cursor: 'pointer',
                                  }}
                                >
                                  Restrict
                                </button>
                              )}
                              {u.status !== 'SUSPENDED' && (
                                <button
                                  onClick={() => handleUserStatus(u.id, 'SUSPENDED')}
                                  style={{
                                    padding: '4px 8px',
                                    borderRadius: 6,
                                    border: '1px solid var(--isoli-danger)',
                                    background: 'transparent',
                                    color: 'var(--isoli-danger)',
                                    fontSize: 11,
                                    cursor: 'pointer',
                                  }}
                                >
                                  Suspend
                                </button>
                              )}
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            )}

            {activeTab === 'CATEGORIES' && (
              <section
                style={{
                  background: 'var(--isoli-surface)',
                  border: '1px solid var(--isoli-border)',
                  borderRadius: 12,
                  padding: 24,
                }}
              >
                <h2 style={{ marginTop: 0, fontSize: 18 }}>Item Categories</h2>
                <form
                  onSubmit={handleCreateCategory}
                  style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 16 }}
                >
                  <input
                    type="text"
                    placeholder="Category name"
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    className="isoli-input"
                    style={{ width: 220, height: 38 }}
                    required
                  />
                  <input
                    type="text"
                    placeholder="Description (optional)"
                    value={newCatDesc}
                    onChange={(e) => setNewCatDesc(e.target.value)}
                    className="isoli-input"
                    style={{ width: 260, height: 38 }}
                  />
                  <button
                    type="submit"
                    className="isoli-btn-primary"
                    style={{ width: 'auto', padding: '0 16px', height: 38 }}
                  >
                    Add Category
                  </button>
                </form>

                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid var(--isoli-border)', textAlign: 'left' }}>
                      <th style={{ padding: '8px' }}>Name</th>
                      <th style={{ padding: '8px' }}>Slug</th>
                      <th style={{ padding: '8px' }}>Status</th>
                      <th style={{ padding: '8px' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {categories.map((cat) => (
                      <tr key={cat.id} style={{ borderBottom: '1px solid var(--isoli-border)' }}>
                        <td style={{ padding: '8px', fontWeight: 600 }}>{cat.name}</td>
                        <td style={{ padding: '8px' }}>{cat.slug}</td>
                        <td style={{ padding: '8px' }}>{cat.isActive ? 'Active' : 'Inactive'}</td>
                        <td style={{ padding: '8px' }}>
                          <button
                            onClick={() => handleToggleCategory(cat)}
                            style={{
                              padding: '4px 10px',
                              borderRadius: 6,
                              border: '1px solid var(--isoli-border)',
                              background: 'transparent',
                              cursor: 'pointer',
                              fontSize: 12,
                            }}
                          >
                            {cat.isActive ? 'Disable' : 'Enable'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            )}

            {activeTab === 'HANDOVERS' && (
              <div style={{ display: 'grid', gap: 20 }}>
                <section
                  style={{
                    background: 'var(--isoli-surface)',
                    border: '1px solid var(--isoli-border)',
                    borderRadius: 12,
                    padding: 24,
                  }}
                >
                  <h2 style={{ marginTop: 0, fontSize: 18 }}>Disputed Handovers</h2>
                  {disputes.length === 0 ? (
                    <p style={{ color: 'var(--isoli-text-muted)', fontSize: 13 }}>
                      No disputed handovers at this time.
                    </p>
                  ) : (
                    <div style={{ display: 'grid', gap: 12 }}>
                      {disputes.map((d) => (
                        <div
                          key={d.id}
                          style={{
                            border: '1px solid var(--isoli-border)',
                            borderRadius: 8,
                            padding: 12,
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: 12,
                          }}
                        >
                          <div>
                            <div style={{ fontWeight: 700, fontSize: 13 }}>Handover {d.id}</div>
                            <div style={{ fontSize: 13, color: 'var(--isoli-text-muted)' }}>
                              Reason: {d.disputeReason}
                            </div>
                          </div>
                          <div style={{ display: 'flex', gap: 8 }}>
                            <button
                              onClick={() => handleResolveDispute(d.id, 'COMPLETED')}
                              style={{
                                padding: '6px 12px',
                                borderRadius: 6,
                                border: 'none',
                                background: 'var(--isoli-primary)',
                                color: '#fff',
                                fontSize: 12,
                                cursor: 'pointer',
                              }}
                            >
                              Mark Completed
                            </button>
                            <button
                              onClick={() => handleResolveDispute(d.id, 'CANCELLED')}
                              style={{
                                padding: '6px 12px',
                                borderRadius: 6,
                                border: '1px solid var(--isoli-danger)',
                                background: 'transparent',
                                color: 'var(--isoli-danger)',
                                fontSize: 12,
                                cursor: 'pointer',
                              }}
                            >
                              Cancel Handover
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                <section
                  style={{
                    background: 'var(--isoli-surface)',
                    border: '1px solid var(--isoli-border)',
                    borderRadius: 12,
                    padding: 24,
                  }}
                >
                  <h2 style={{ marginTop: 0, fontSize: 18 }}>Suggested Campus Handover Locations</h2>
                  <form
                    onSubmit={handleAddLocation}
                    style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 16 }}
                  >
                    <input
                      type="text"
                      placeholder="Location name"
                      value={newLocName}
                      onChange={(e) => setNewLocName(e.target.value)}
                      className="isoli-input"
                      style={{ width: 220, height: 38 }}
                      required
                    />
                    <input
                      type="text"
                      placeholder="Description (optional)"
                      value={newLocDesc}
                      onChange={(e) => setNewLocDesc(e.target.value)}
                      className="isoli-input"
                      style={{ width: 260, height: 38 }}
                    />
                    <button
                      type="submit"
                      className="isoli-btn-primary"
                      style={{ width: 'auto', padding: '0 16px', height: 38 }}
                    >
                      Add Location
                    </button>
                  </form>

                  <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13 }}>
                    {locations.map((loc) => (
                      <li key={loc.id} style={{ marginBottom: 6 }}>
                        <strong>{loc.name}</strong>
                        {loc.description ? ` — ${loc.description}` : ''}
                      </li>
                    ))}
                  </ul>
                </section>
              </div>
            )}

            {activeTab === 'MODERATION' && (
              <section
                style={{
                  background: 'var(--isoli-surface)',
                  border: '1px solid var(--isoli-border)',
                  borderRadius: 12,
                  padding: 24,
                }}
              >
                <h2 style={{ marginTop: 0, fontSize: 18 }}>Moderation Queue</h2>
                {moderationItems.length === 0 ? (
                  <p style={{ color: 'var(--isoli-text-muted)', fontSize: 13 }}>
                    No moderation reports submitted.
                  </p>
                ) : (
                  <div style={{ display: 'grid', gap: 10 }}>
                    {moderationItems.map((m) => (
                      <div
                        key={m.id}
                        style={{
                          border: '1px solid var(--isoli-border)',
                          borderRadius: 8,
                          padding: 12,
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 12,
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 700, fontSize: 13 }}>
                            {formatLabel(m.targetType)} · {formatLabel(m.reason)} ·{' '}
                            <span style={{ color: getStatusColor(m.status) }}>
                              {formatLabel(m.status)}
                            </span>
                          </div>
                          {m.explanation && (
                            <div style={{ fontSize: 12, color: 'var(--isoli-text-muted)' }}>
                              {m.explanation}
                            </div>
                          )}
                        </div>
                        {m.status === 'PENDING' && (
                          <div style={{ display: 'flex', gap: 8 }}>
                            <button
                              onClick={() =>
                                handleReviewModeration(
                                  m.id,
                                  'ACTION_TAKEN',
                                  m.targetType === 'REPORT'
                                )
                              }
                              style={{
                                padding: '6px 10px',
                                borderRadius: 6,
                                border: 'none',
                                background: 'var(--isoli-danger)',
                                color: '#fff',
                                fontSize: 12,
                                cursor: 'pointer',
                              }}
                            >
                              Take Action
                            </button>
                            <button
                              onClick={() => handleReviewModeration(m.id, 'DISMISSED')}
                              style={{
                                padding: '6px 10px',
                                borderRadius: 6,
                                border: '1px solid var(--isoli-border)',
                                background: 'transparent',
                                fontSize: 12,
                                cursor: 'pointer',
                              }}
                            >
                              Dismiss
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}
          </div>
        )}
      </main>
      </div>
    </div>
  );
}
