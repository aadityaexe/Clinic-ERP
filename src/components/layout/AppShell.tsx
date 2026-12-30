import React, { useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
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
    navigate(ROLE_CONFIG[nextRole].defaultRoute);
    setMobileMenuOpen(false);
  };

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
      <div className="flex items-center justify-between px-4 py-3.5">
        <Link
          to={user ? ROLE_CONFIG[user.role].defaultRoute : '/'}
          className="flex items-center gap-3 group"
        >
          <BrandLogo className="h-7 w-auto transition-transform group-hover:scale-105" />
          <div>
            <div className="font-display text-base font-bold tracking-tight text-ink-950 leading-none">
              Nexmool
            </div>
            <div className="mt-1 text-[11px] font-medium uppercase tracking-[0.14em] text-mint-700">
              Clinic ERP
            </div>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden rounded-full p-1.5 text-text-secondary hover:bg-ink-100 cursor-pointer"
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Role indicator card */}
      {user && (
        <div className="mx-3 mb-3 rounded-xl bg-ink-950 p-2.5 text-white">
          <div className="flex items-center gap-2.5">
            <div
              className={cn(
                'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold',
                user.avatarColor
              )}
            >
              {getInitials(user.name)}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold">{user.name}</div>
              <div className="truncate text-[11px] text-mint-300">
                {ROLE_CONFIG[user.role].label}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Navigation links */}
      <nav className="flex-1 overflow-y-auto px-2.5 pb-3 space-y-3.5" aria-label="Main navigation">
        {groupedNav.map(([group, items]) => (
          <div key={group}>
            <div className="px-2.5 mb-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-text-muted">
              {group}
            </div>
            <div className="space-y-0.5">
              {items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/portal'}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-2 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-all duration-150',
                      isActive
                        ? 'bg-mint-100 text-ink-950 font-semibold shadow-2xs'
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
                        <span className="ml-auto rounded-full bg-ink-950 px-1.5 py-0.5 text-[10px] font-semibold text-mint-300">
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
        <div className="border-t border-border-subtle p-3 space-y-2 bg-bg-primary/50">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-text-muted">
            <span className="flex items-center gap-1">
              <RefreshCw className="h-3 w-3" /> Demo Role Switch
            </span>
            <button
              type="button"
              onClick={() => dispatch(resetDemoData())}
              className="inline-flex items-center gap-1 text-text-secondary hover:text-ink-950 cursor-pointer"
              title="Reset fictional demo data"
            >
              <RotateCcw className="h-3 w-3" /> Reset
            </button>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {(['admin', 'doctor', 'compounder', 'patient'] as UserRole[]).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => handleRoleSwitch(r)}
                className={cn(
                  'rounded-lg px-2 py-1.5 text-[11px] font-medium capitalize transition-colors cursor-pointer',
                  user.role === r
                    ? 'bg-ink-950 text-mint-300'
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
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-border-subtle bg-white py-2 text-xs font-medium text-text-secondary hover:text-status-danger hover:border-status-danger/30 transition-colors cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="flex min-h-screen overflow-x-hidden bg-bg-primary text-text-primary">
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
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-border-subtle bg-white/85 px-4 sm:px-5 lg:px-6 backdrop-blur-md no-print">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden inline-flex h-10 w-10 items-center justify-center rounded-full border border-border-subtle bg-white text-ink-900 cursor-pointer"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            <nav aria-label="Breadcrumb" className="hidden sm:flex items-center gap-1.5 text-[13px] text-text-muted">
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

          <div className="flex items-center gap-2.5 sm:gap-3">
            {user?.role !== 'patient' && (
              <div className="relative hidden lg:block w-56 xl:w-72">
                <form onSubmit={handleGlobalSearch}>
                  <SearchField
                    className="h-9 bg-bg-subtle/70 text-[13px]"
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
                  <div className="absolute right-0 left-0 top-11 z-40 overflow-hidden rounded-2xl border border-border-subtle bg-white shadow-[var(--shadow-float)]">
                    {searchResults.length === 0 ? (
                      <div className="px-4 py-3 text-xs text-text-muted">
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
                            className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left hover:bg-bg-primary transition-colors cursor-pointer"
                          >
                            <div className="min-w-0">
                              <div className="truncate text-xs font-semibold text-ink-950">{res.label}</div>
                              <div className="truncate text-[11px] text-text-muted">{res.sub}</div>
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
              className="hidden sm:inline-flex h-9 px-3.5 gap-1.5 border border-mint-200/80 text-xs font-semibold"
            >
              <ShieldCheck className="h-3.5 w-3.5" /> Demo Sandbox
            </Badge>

            {/* Notifications popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                aria-label="Open notifications"
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-border-strong/70 bg-white text-ink-900 shadow-2xs transition-colors hover:bg-bg-subtle cursor-pointer"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-mint-500 px-1 text-[10px] font-bold text-white ring-2 ring-white">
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
                      className="absolute right-0 z-20 mt-2 w-[calc(100vw-2rem)] max-w-[384px] sm:w-96 overflow-hidden rounded-2xl border border-border-subtle bg-white shadow-[var(--shadow-float)]"
                    >
                      <div className="flex items-center justify-between border-b border-border-subtle px-4 py-3">
                        <div>
                          <div className="text-sm font-semibold text-ink-950">Notifications</div>
                          <div className="text-[11px] text-text-muted">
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
                            className="text-xs font-medium text-mint-700 hover:underline cursor-pointer"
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
                                'w-full px-4 py-3 text-left transition-colors hover:bg-bg-primary cursor-pointer',
                                !isRead && 'bg-mint-50/70'
                              )}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-ink-950">{n.title}</span>
                                {!isRead && (
                                  <span className="h-2 w-2 shrink-0 rounded-full bg-mint-500" />
                                )}
                              </div>
                              <p className="mt-1 text-xs text-text-secondary leading-relaxed">
                                {n.message}
                              </p>
                              <div className="mt-1.5 text-[10px] text-text-muted">
                                {formatDateTime(n.createdAt)} · Simulated
                              </div>
                            </button>
                          );
                        })}
                      </div>
                      <div className="border-t border-border-subtle px-4 py-2.5 text-center">
                        <Link
                          to="/notifications"
                          onClick={() => setNotifOpen(false)}
                          className="text-xs font-semibold text-ink-950 hover:text-mint-700"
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
            className="mx-4 mt-4 sm:mx-6 lg:mx-8 flex items-center justify-between gap-3 rounded-2xl border border-status-danger/25 bg-status-danger-bg px-4 py-3 text-xs font-medium text-status-danger no-print"
          >
            <span>{lastError}</span>
            <button
              type="button"
              onClick={() => dispatch(clearClinicError())}
              className="rounded-full p-1 hover:bg-white/60 cursor-pointer"
              aria-label="Dismiss error"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Page content */}
        <main id="main-content" className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-4 sm:px-5 lg:px-6 lg:py-5">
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
