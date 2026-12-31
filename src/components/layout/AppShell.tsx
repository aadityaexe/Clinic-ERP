import React, { useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  Bell,
  ChevronRight,
  LogOut,
  Menu,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { loginByRole, logout } from '@/features/auth/authSlice';
import {
  clearClinicError,
  markAllNotificationsRead,
  markNotificationRead,
  resetDemoData,
} from '@/features/clinic/clinicSlice';
import {
  isNotificationReadByUser,
  selectUnreadNotificationCount,
  selectVisibleNotifications,
} from '@/features/clinic/selectors';
import { hasPermission, ROLE_CONFIG } from '@/permissions/permissions';
import { NAV_ITEMS } from './navigation';
import { Badge, SearchField } from '@/components/common';
import { BrandLogo } from '@/components/common/BrandLogo';
import { cn } from '@/utils/cn';
import { formatDateTime, getInitials } from '@/utils/formatters';
import type { UserRole } from '@/types/domain';

export const AppShell: React.FC = () => {
  const user = useAppSelector((s) => s.auth.currentUser);
  const notifications = useAppSelector((s) => s.clinic.notifications);
  const patients = useAppSelector((s) => s.clinic.patients);
  const prescriptions = useAppSelector((s) => s.clinic.prescriptions);
  const medicationSchedules = useAppSelector((s) => s.clinic.medicationSchedules);
  const invoices = useAppSelector((s) => s.clinic.invoices);
  const settings = useAppSelector((s) => s.clinic.settings);
  const lastError = useAppSelector((s) => s.clinic.lastError);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [globalQuery, setGlobalQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);

  const filteredNav = useMemo(() => {
    if (!user) return [];
    return NAV_ITEMS.filter((item) => {
      if (item.roles && !item.roles.includes(user.role)) return false;
      if (item.permission && !hasPermission(user.role, item.permission)) return false;
      return true;
    });
  }, [user]);

  const groupedNav = useMemo(() => {
    const groups: Record<string, typeof filteredNav> = {};
    for (const item of filteredNav) {
      if (!groups[item.group]) groups[item.group] = [];
      groups[item.group].push(item);
    }
    return Object.entries(groups);
  }, [filteredNav]);

  const userNotifications = useMemo(
    () => selectVisibleNotifications(notifications, user),
    [notifications, user]
  );

  const unreadCount = useMemo(
    () => selectUnreadNotificationCount(notifications, user),
    [notifications, user]
  );

  const breadcrumbs = useMemo(() => {
    const parts = location.pathname.split('/').filter(Boolean);
    const isPatient = user?.role === 'patient';
    return parts.map((part, idx) => {
      let label = part.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
      const prev = parts[idx - 1];
      if (prev === 'patients' && !isPatient) {
        const matchedPatient = patients.find((p) => p.id === part);
        if (matchedPatient) label = matchedPatient.fullName;
      } else if (prev === 'medications') {
        const m = medicationSchedules.find(
          (x) => x.id === part && (!isPatient || x.patientId === user?.patientId)
        );
        if (m) label = m.medicineName;
      } else if (prev === 'prescriptions') {
        const r = prescriptions.find(
          (x) => x.id === part && (!isPatient || x.patientId === user?.patientId)
        );
        if (r) label = r.rxNumber;
      } else if (prev === 'billing') {
        const inv = invoices.find(
          (x) => x.id === part && (!isPatient || x.patientId === user?.patientId)
        );
        if (inv) label = inv.invoiceNumber;
      } else if (prev === 'reports' && user?.patientId) {
        const pat = patients.find((p) => p.id === user.patientId);
        const d = pat?.documents.find((x) => x.id === part);
        if (d) label = d.title;
      }
      return {
        label,
        to: '/' + parts.slice(0, idx + 1).join('/'),
      };
    });
  }, [location.pathname, patients, medicationSchedules, prescriptions, invoices, user]);

  const handleRoleSwitch = (nextRole: UserRole) => {
    dispatch(loginByRole(nextRole));
    navigate(ROLE_CONFIG[nextRole].defaultRoute, { replace: true });
    setMobileMenuOpen(false);
  };

  const handleBack = () => {
    const historyIdx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (historyIdx > 0) {
      navigate(-1);
    } else if (user) {
      navigate(ROLE_CONFIG[user.role].defaultRoute);
    } else {
      navigate('/');
    }
  };

  const showTopbarBack = user ? location.pathname !== ROLE_CONFIG[user.role].defaultRoute : false;

  const handleLogout = () => {
    dispatch(logout());
    navigate('/login');
  };

  const searchResults = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    if (!q || user?.role === 'patient') return [];
    const results: { id: string; label: string; sub: string; badge: string; to: string }[] = [];

    patients
      .filter(
        (p) =>
          p.fullName.toLowerCase().includes(q) ||
          p.patientCode.toLowerCase().includes(q) ||
          p.phone.toLowerCase().includes(q)
      )
      .slice(0, 4)
      .forEach((p) =>
        results.push({
          id: p.id,
          label: p.fullName,
          sub: `${p.patientCode} · ${p.phone}`,
          badge: 'Patient',
          to: `/patients/${p.id}`,
        })
      );

    if (hasPermission(user?.role, 'prescriptions:read:clinic')) {
      prescriptions
        .filter(
          (r) =>
            r.rxNumber.toLowerCase().includes(q) ||
            r.diagnosisSummary.toLowerCase().includes(q)
        )
        .slice(0, 3)
        .forEach((r) =>
          results.push({
            id: r.id,
            label: r.rxNumber,
            sub: r.diagnosisSummary,
            badge: 'Rx',
            to: '/prescriptions',
          })
        );
    }

    if (hasPermission(user?.role, 'billing:read:clinic')) {
      invoices
        .filter(
          (i) =>
            i.invoiceNumber.toLowerCase().includes(q) ||
            String(i.totalAmount).includes(q)
        )
        .slice(0, 3)
        .forEach((i) =>
          results.push({
            id: i.id,
            label: i.invoiceNumber,
            sub: `₹${i.totalAmount} · ${i.status}`,
            badge: 'Invoice',
            to: '/billing',
          })
        );
    }

    return results;
  }, [globalQuery, user?.role, patients, prescriptions, invoices]);

  const handleGlobalSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!globalQuery.trim()) return;
    setSearchFocused(false);
    if (user?.role === 'patient') {
      navigate('/portal');
    } else if (searchResults.length > 0) {
      navigate(searchResults[0].to);
      setGlobalQuery('');
    } else {
      navigate(`/patients?q=${encodeURIComponent(globalQuery.trim())}`);
    }
  };

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col bg-white border-r border-border-subtle">
      {/* Brand mark */}
      <div className="flex items-center justify-between px-4 py-4">
        <Link
          to={user ? ROLE_CONFIG[user.role].defaultRoute : '/'}
          className="flex items-center gap-2 group"
        >
          <BrandLogo className="h-8 w-auto transition-transform group-hover:scale-105" />
          <div>
            <div className="font-display text-body font-bold tracking-tight text-ink-950 leading-none">
              Nexmool
            </div>
            <div className="mt-1 text-caption font-semibold uppercase tracking-[0.14em] text-mint-700 leading-none">
              Clinic ERP
            </div>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden rounded-full p-2 text-text-secondary hover:bg-ink-100 cursor-pointer"
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Role indicator card */}
      {user && (
        <div className="mx-4 mb-4 rounded-2xl glass-dark p-3 text-white">
          <div className="flex items-center gap-2">
            <div
              className={cn(
                'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-caption font-bold',
                user.avatarColor
              )}
            >
              {getInitials(user.name)}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-caption font-semibold text-white">{user.name}</div>
              <div className="truncate text-caption text-mint-200">
                {ROLE_CONFIG[user.role].label}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Navigation links */}
      <nav className="flex-1 overflow-y-auto px-2 pb-4 space-y-4" aria-label="Main navigation">
        {groupedNav.map(([group, items]) => (
          <div key={group}>
            <div className="px-2 mb-2 text-caption font-semibold uppercase tracking-[0.14em] text-text-muted">
              {group}
            </div>
            <div className="space-y-1">
              {items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/portal'}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-2 rounded-xl px-2 py-2 text-caption font-medium transition-all duration-150',
                      isActive
                        ? 'ambient-nav-active text-ink-950 font-semibold'
                        : 'text-text-secondary hover:bg-bg-subtle hover:text-ink-950'
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span className={cn(isActive ? 'text-mint-700' : 'text-text-muted')}>
                        {item.icon}
                      </span>
                      <span className="truncate">{item.label}</span>
                      {item.to === '/notifications' && unreadCount > 0 && (
                        <span className="ml-auto rounded-full bg-ink-950 px-2 py-0.5 text-caption font-semibold text-mint-200 leading-none">
                          {unreadCount}
                        </span>
                      )}
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      {/* Demo quick role switch */}
      {settings.demoMode && user && (
        <div className="border-t border-border-subtle p-4 space-y-2 bg-bg-secondary/70">
          <div className="flex items-center justify-between text-caption font-semibold uppercase tracking-wider text-text-muted">
            <span className="flex items-center gap-1">
              <RefreshCw className="h-3 w-3" /> Demo Role
            </span>
            <button
              type="button"
              onClick={() => dispatch(resetDemoData())}
              className="inline-flex items-center gap-1 text-text-secondary hover:text-ink-950 cursor-pointer normal-case font-medium"
              title="Reset fictional demo data"
            >
              <RotateCcw className="h-3 w-3" /> Reset
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {(['admin', 'doctor', 'patient'] as UserRole[]).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => handleRoleSwitch(r)}
                className={cn(
                  'rounded-lg px-2 py-2 text-caption font-semibold capitalize transition-colors cursor-pointer leading-none',
                  user.role === r
                    ? 'bg-ink-950 text-mint-200'
                    : 'bg-white border border-border-subtle text-text-secondary hover:text-ink-950 hover:border-border-strong'
                )}
              >
                {r}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-border-subtle bg-white py-2 text-caption font-semibold text-text-secondary hover:text-status-danger hover:border-status-danger/30 transition-colors cursor-pointer"
          >
            <LogOut className="h-4 w-4" /> Sign Out
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="flex min-h-screen overflow-x-hidden ambient-background text-text-primary">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64 no-print">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden no-print">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileMenuOpen(false)}
              className="absolute inset-0 bg-ink-950/40 backdrop-blur-xs"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="relative h-full w-72 max-w-[85vw] shadow-xl"
            >
              {renderSidebarContent()}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64 print-reset-layout">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-ink-950 focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-white"
        >
          Skip to main content
        </a>
        {/* Topbar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-border-subtle glass-surface px-4 lg:px-6 no-print">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden inline-flex h-10 w-10 items-center justify-center rounded-full border border-border-subtle bg-white text-ink-900 cursor-pointer"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            {showTopbarBack && (
              <button
                type="button"
                onClick={handleBack}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border-subtle bg-white text-ink-900 transition-colors hover:border-ink-950/30 hover:bg-ink-50 cursor-pointer"
                aria-label="Go back"
                title="Go back"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
              </button>
            )}
            <nav aria-label="Breadcrumb" className="hidden sm:flex items-center gap-2 text-caption text-text-muted">
              <Link
                to={user ? ROLE_CONFIG[user.role].defaultRoute : '/'}
                className="font-medium text-text-secondary hover:text-ink-950 transition-colors"
              >
                Nexmool
              </Link>
              {breadcrumbs.map((crumb, idx) => {
                const isLast = idx === breadcrumbs.length - 1;
                return (
                  <React.Fragment key={crumb.to}>
                    <ChevronRight className="h-3.5 w-3.5 text-ink-300 shrink-0" />
                    {isLast ? (
                      <span className="truncate font-semibold text-ink-950">{crumb.label}</span>
                    ) : (
                      <Link
                        to={crumb.to}
                        className="truncate font-medium text-text-secondary hover:text-ink-950 transition-colors"
                      >
                        {crumb.label}
                      </Link>
                    )}
                  </React.Fragment>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            {user?.role !== 'patient' && (
              <div className="relative hidden lg:block w-64 xl:w-80">
                <form onSubmit={handleGlobalSearch}>
                  <SearchField
                    className="h-10 bg-bg-subtle/80 text-caption"
                    placeholder="Search patient, ID, phone..."
                    value={globalQuery}
                    onChange={(e) => {
                      setGlobalQuery(e.target.value);
                      setSearchFocused(true);
                    }}
                    onFocus={() => setSearchFocused(true)}
                    onBlur={() => window.setTimeout(() => setSearchFocused(false), 160)}
                    onClear={() => setGlobalQuery('')}
                  />
                </form>
                {searchFocused && globalQuery.trim().length > 0 && (
                  <div className="absolute right-0 left-0 top-12 z-40 overflow-hidden rounded-2xl glass-floating">
                    {searchResults.length === 0 ? (
                      <div className="px-4 py-4 text-caption text-text-muted">
                        No matches for “{globalQuery.trim()}”. Press Enter to filter patients.
                      </div>
                    ) : (
                      <div className="divide-y divide-border-subtle">
                        {searchResults.map((res) => (
                          <button
                            key={`${res.badge}-${res.id}`}
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              navigate(res.to);
                              setGlobalQuery('');
                              setSearchFocused(false);
                            }}
                            className="flex w-full items-center justify-between gap-2 px-4 py-2 text-left hover:bg-bg-secondary transition-colors cursor-pointer"
                          >
                            <div className="min-w-0">
                              <div className="truncate text-caption font-semibold text-ink-950">{res.label}</div>
                              <div className="truncate text-caption text-text-muted">{res.sub}</div>
                            </div>
                            <Badge tone="neutral">{res.badge}</Badge>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            <Badge
              tone="mint"
              className="hidden sm:inline-flex h-10 px-4 gap-2 text-caption font-semibold"
            >
              <ShieldCheck className="h-4 w-4" /> Demo Sandbox
            </Badge>

            {/* Notifications popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                aria-label="Open notifications"
                className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-border-strong/70 bg-white text-ink-900 shadow-2xs transition-colors hover:bg-bg-subtle cursor-pointer"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-mint-500 px-1 text-caption font-bold text-white ring-2 ring-white leading-none">
                    {unreadCount}
                  </span>
                )}
              </button>

              <AnimatePresence>
                {notifOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-10"
                      onClick={() => setNotifOpen(false)}
                    />
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.98 }}
                      transition={{ duration: 0.15 }}
                      className="absolute right-0 z-20 mt-2 w-[calc(100vw-2rem)] max-w-96 sm:w-96 overflow-hidden rounded-2xl glass-floating"
                    >
                      <div className="flex items-center justify-between border-b border-border-subtle px-4 py-4">
                        <div>
                          <div className="text-body font-semibold text-ink-950">Notifications</div>
                          <div className="text-caption text-text-muted">
                            Simulated alerts · No external delivery
                          </div>
                        </div>
                        {unreadCount > 0 && user && (
                          <button
                            type="button"
                            onClick={() =>
                              dispatch(
                                markAllNotificationsRead({
                                  id: user.id,
                                  name: user.name,
                                  role: user.role,
                                  patientId: user.patientId,
                                })
                              )
                            }
                            className="text-caption font-semibold text-mint-700 hover:underline cursor-pointer"
                          >
                            Mark all read
                          </button>
                        )}
                      </div>
                      <div className="max-h-80 overflow-y-auto divide-y divide-border-subtle">
                        {userNotifications.slice(0, 6).map((n) => {
                          const isRead = isNotificationReadByUser(n, user?.id);
                          return (
                            <button
                              key={n.id}
                              type="button"
                              onClick={() =>
                                user &&
                                dispatch(markNotificationRead({ id: n.id, userId: user.id }))
                              }
                              className={cn(
                                'w-full px-4 py-4 text-left transition-colors hover:bg-bg-secondary cursor-pointer',
                                !isRead && 'bg-mint-50/80'
                              )}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-caption font-semibold text-ink-950">{n.title}</span>
                                {!isRead && (
                                  <span className="h-2 w-2 shrink-0 rounded-full bg-mint-500" />
                                )}
                              </div>
                              <p className="mt-1 text-caption text-text-secondary leading-relaxed">
                                {n.message}
                              </p>
                              <div className="mt-2 text-caption text-text-muted">
                                {formatDateTime(n.createdAt)} · Simulated
                              </div>
                            </button>
                          );
                        })}
                      </div>
                      <div className="border-t border-border-subtle px-4 py-2 text-center">
                        <Link
                          to="/notifications"
                          onClick={() => setNotifOpen(false)}
                          className="text-caption font-semibold text-ink-950 hover:text-mint-700"
                        >
                          View notification center →
                        </Link>
                      </div>
                    </motion.div>
                  </>
                )}
              </AnimatePresence>
            </div>
          </div>
        </header>

        {/* Guard / Domain Error Banner */}
        {lastError && (
          <div
            role="alert"
            className="mx-4 mt-4 sm:mx-6 lg:mx-8 flex items-center justify-between gap-4 rounded-2xl border border-status-danger/25 bg-status-danger-bg px-4 py-4 text-caption font-semibold text-status-danger no-print"
          >
            <span>{lastError}</span>
            <button
              type="button"
              onClick={() => dispatch(clearClinicError())}
              className="rounded-full p-1 hover:bg-white/60 cursor-pointer"
              aria-label="Dismiss error"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Page content */}
        <main id="main-content" className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            <Outlet />
          </motion.div>
        </main>
      </div>
    </div>
  );
};
