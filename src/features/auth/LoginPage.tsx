import React from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Lock,
  Pill,
  ShieldCheck,
  Stethoscope,
  UserCheck,
  Users,
  Activity,
} from 'lucide-react';
import { useAppDispatch } from '@/app/hooks';
import { loginByRole } from '@/features/auth/authSlice';
import { ROLE_CONFIG } from '@/permissions/permissions';
import type { UserRole } from '@/types/domain';
import { Badge } from '@/components/common';
import { BrandLogo } from '@/components/common/BrandLogo';

const DEMO_CARDS: {
  role: UserRole;
  name: string;
  email: string;
  subtitle: string;
  icon: React.ReactNode;
  accent: string;
}[] = [
  {
    role: 'admin',
    name: 'Ananya Kulkarni',
    email: 'admin@nexmool.demo',
    subtitle: 'Full clinic overview, revenue, inventory, staff RBAC & audit trail',
    icon: <ShieldCheck className="h-5 w-5" />,
    accent: 'bg-ink-950 text-mint-300',
  },
  {
    role: 'doctor',
    name: 'Dr. Arjun Mehta',
    email: 'doctor@nexmool.demo',
    subtitle: 'Waiting queue, EMR consultations, prescriptions, revisions & adherence',
    icon: <Stethoscope className="h-5 w-5" />,
    accent: 'bg-mint-300 text-ink-950',
  },
  {
    role: 'compounder',
    name: 'Suresh Verma',
    email: 'compounder@nexmool.demo',
    subtitle: 'Registration, tokens, check-in, billing, dispensing & pharmacy stock',
    icon: <UserCheck className="h-5 w-5" />,
    accent: 'bg-ink-800 text-white',
  },
  {
    role: 'patient',
    name: 'Rahul Sharma',
    email: 'patient@nexmool.demo',
    subtitle: 'Patient portal: upcoming doses, reminders, Rx history & invoices',
    icon: <Users className="h-5 w-5" />,
    accent: 'bg-mint-100 text-mint-700',
  },
];

export const LoginPage: React.FC = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  const handleSelectRole = (role: UserRole) => {
    dispatch(loginByRole(role));
    navigate(ROLE_CONFIG[role].defaultRoute);
  };

  return (
    <div className="min-h-screen bg-bg-primary p-4 sm:p-6 lg:p-8 flex items-center justify-center">
      <div className="mx-auto grid w-full max-w-6xl gap-4 lg:grid-cols-12 items-stretch">
        {/* Editorial Dark Hero Panel */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="relative flex flex-col justify-between overflow-hidden rounded-[2rem] bg-ink-950 p-8 sm:p-10 lg:col-span-7 text-white shadow-[var(--shadow-float)]"
        >
          {/* Subtle Mint Radial Glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-mint-300/20 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 left-12 h-64 w-64 rounded-full bg-mint-400/10 blur-3xl"
          />

          <div className="relative z-10 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white p-1.5 shadow-sm">
                <BrandLogo className="h-full w-full" />
              </div>
              <div>
                <div className="font-display text-lg font-bold leading-none">Nexmool</div>
                <div className="mt-1 text-[11px] uppercase tracking-[0.18em] text-mint-300">
                  Clinic Operations ERP
                </div>
              </div>
            </div>
            <Badge tone="dark" dot>
              v1.0 Demo Build
            </Badge>
          </div>

          <div className="relative z-10 my-10 sm:my-14 space-y-5">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-mint-300">
              Precision Healthcare Operations
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-bold leading-[1.06] tracking-tight text-white">
              One connected system for every clinical moment.
            </h1>
            <p className="max-w-xl text-base text-white/70 leading-relaxed">
              From front-desk token check-in and signed EMR consultations to prescription
              revisions, dose adherence tracking, pharmacy batch dispensing, and audited billing.
            </p>
          </div>

          {/* Floating Highlights */}
          <div className="relative z-10 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-xs">
              <Activity className="h-4 w-4 text-mint-300 mb-2" />
              <div className="font-display text-lg font-bold">24 Modules</div>
              <div className="text-xs text-white/60">Shared live state</div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-xs">
              <Lock className="h-4 w-4 text-mint-300 mb-2" />
              <div className="font-display text-lg font-bold">Granular RBAC</div>
              <div className="text-xs text-white/60">Resource · Action · Scope</div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-xs">
              <Pill className="h-4 w-4 text-mint-300 mb-2" />
              <div className="font-display text-lg font-bold">Refill Engine</div>
              <div className="text-xs text-white/60">Zero auto-renewals</div>
            </div>
          </div>
        </motion.section>

        {/* Role Selector Panel */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col justify-between rounded-[2rem] bg-white p-7 sm:p-9 lg:col-span-5 border border-border-subtle shadow-[var(--shadow-card)]"
        >
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-mint-50 px-3 py-1 text-xs font-semibold text-mint-700 border border-mint-200/60">
              Interactive Frontend Demo
            </div>
            <h2 className="mt-4 font-display text-2xl sm:text-3xl font-bold text-ink-950">
              Choose a workspace
            </h2>
            <p className="mt-2 text-sm text-text-secondary">
              Sign in as any role to experience permissions, workflows, and the Rahul Sharma
              end-to-end clinical journey using fictional data.
            </p>

            <div className="mt-6 space-y-3">
              {DEMO_CARDS.map((card) => (
                <button
                  key={card.role}
                  type="button"
                  onClick={() => handleSelectRole(card.role)}
                  className="group flex w-full items-start gap-3.5 rounded-2xl border border-border-subtle bg-bg-primary/60 p-4 text-left transition-all duration-150 hover:border-ink-950 hover:bg-white hover:shadow-[var(--shadow-card)] cursor-pointer"
                >
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${card.accent}`}
                  >
                    {card.icon}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-bold text-ink-950">
                        {ROLE_CONFIG[card.role].label}
                      </span>
                      <ArrowRight className="h-4 w-4 text-text-muted transition-transform group-hover:translate-x-1 group-hover:text-ink-950" />
                    </div>
                    <div className="mt-0.5 text-xs font-medium text-mint-700">
                      {card.name} · <span className="text-text-muted font-normal">{card.email}</span>
                    </div>
                    <p className="mt-1 text-xs text-text-secondary leading-relaxed">
                      {card.subtitle}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <p className="mt-6 text-[11px] text-text-muted leading-relaxed border-t border-border-subtle pt-4">
            Disclaimer: This frontend build runs strictly on fictional in-memory dummy data. All
            notifications are simulated and never reach real patients.
          </p>
        </motion.section>
      </div>
    </div>
  );
};
