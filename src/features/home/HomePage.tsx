import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  ClipboardList,
  FileText,
  Lock,
  MessageCircle,
  Package,
  Pill,
  Receipt,
  ShieldCheck,
  Star,
  Stethoscope,
  UserCheck,
  Users,
} from 'lucide-react';
import { useAppDispatch } from '@/app/hooks';
import { loginByRole } from '@/features/auth/authSlice';
import { ROLE_CONFIG } from '@/permissions/permissions';
import type { UserRole } from '@/types/domain';
import { Badge, Button, Card } from '@/components/common';
import { BrandLogo } from '@/components/common/BrandLogo';

const FEATURES = [
  {
    icon: <Users className="h-4 w-4" />,
    title: 'Patients & Complete Chart',
    description:
      'Unified registry with allergy alerts, chronic conditions, documents, visit history, prescriptions, and billing.',
  },
  {
    icon: <CalendarCheck className="h-4 w-4" />,
    title: 'Appointments & Live Queue',
    description:
      'Slot conflict checks, walk-in tokens, doctor-scoped queues, and single active consultation enforcement.',
  },
  {
    icon: <ClipboardList className="h-4 w-4" />,
    title: 'Consultations & EMR',
    description:
      'Vitals recorded with zero fabricated defaults, structured examination notes, diagnoses, and linked follow-ups.',
  },
  {
    icon: <FileText className="h-4 w-4" />,
    title: 'Prescriptions & Revisions',
    description:
      'Editable routes, meal notes, printable A4 Rx layouts, and full prior-item revision snapshots.',
  },
  {
    icon: <Pill className="h-4 w-4" />,
    title: 'Medication & Refill Engine',
    description:
      'Full-course dated schedules separating prescribed duration, dispensed supply, and patient-reported adherence.',
  },
  {
    icon: <Package className="h-4 w-4" />,
    title: 'FEFO Pharmacy Inventory',
    description:
      'First-Expiry-First-Out dispensing, expiry blocking, batch uniqueness checks, and idempotent fulfillment ledger.',
  },
  {
    icon: <Receipt className="h-4 w-4" />,
    title: 'Billing & Refund Ledger',
    description:
      'Centralized subtotal/discount/tax math, bounded payments, Cash/UPI/Card records, and itemized receipts.',
  },
  {
    icon: <MessageCircle className="h-4 w-4" />,
    title: 'WhatsApp & Automation Hub',
    description:
      'Toggleable rules for dose, refill, recall, and low-stock alerts with a live simulated WhatsApp studio.',
  },
];

const WORKFLOW_STEPS = [
  { step: '01', title: 'Register & Check In', desc: 'Compounder creates the patient record and issues a unique session token.' },
  { step: '02', title: 'Consult & Record EMR', desc: 'Doctor reviews allergies, enters real vitals, and signs the clinical note.' },
  { step: '03', title: 'Prescribe & Schedule', desc: 'Signed Rx generates full dated medication occurrences with zero auto-renewal.' },
  { step: '04', title: 'FEFO Dispense & Bill', desc: 'Pharmacy deducts non-expired batches once and settles itemized invoices.' },
  { step: '05', title: 'Track & Follow Up', desc: 'Patients confirm doses in their portal; clinic tracks recalls and reviews.' },
];

const REVIEWS = [
  {
    name: 'Dr. Raghavendra Rao',
    role: 'Medical Director · Outpatient Clinic',
    quote:
      'Having allergy flags, real unfabricated vitals, and full prescription revision history in one clean interface makes consultations noticeably faster and safer.',
    rating: 5,
  },
  {
    name: 'Meenakshi Iyer',
    role: 'Clinic Operations Lead',
    quote:
      'FEFO batch dispensing and the separate refund ledger eliminated stock mismatch headaches between reception and pharmacy.',
    rating: 5,
  },
  {
    name: 'Sandeep Kulkarni',
    role: 'Senior Compounder',
    quote:
      'Tokens, walk-in check-ins, and simulated WhatsApp reminders are clear enough that new front-desk staff pick up the flow in minutes.',
    rating: 5,
  },
];

const ROLES: { role: UserRole; label: string; desc: string; icon: React.ReactNode }[] = [
  {
    role: 'admin',
    label: 'Clinic Admin',
    desc: 'Revenue, staff RBAC, inventory watch, analytics & audit trail.',
    icon: <ShieldCheck className="h-4 w-4" />,
  },
  {
    role: 'doctor',
    label: 'Doctor',
    desc: 'Queue, EMR consultations, prescriptions & refill reviews.',
    icon: <Stethoscope className="h-4 w-4" />,
  },
  {
    role: 'compounder',
    label: 'Compounder',
    desc: 'Check-ins, billing, FEFO dispensing & pharmacy batches.',
    icon: <UserCheck className="h-4 w-4" />,
  },
  {
    role: 'patient',
    label: 'Patient Portal',
    desc: 'Own meds, dose logs, printable Rx, reports & receipts.',
    icon: <Activity className="h-4 w-4" />,
  },
];

export const HomePage: React.FC = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  const launchRole = (role: UserRole) => {
    dispatch(loginByRole(role));
    navigate(ROLE_CONFIG[role].defaultRoute);
  };

  return (
    <div className="min-h-screen bg-bg-primary text-text-primary">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-border-subtle bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <BrandLogo className="h-7 w-auto" />
            <div>
              <span className="font-display text-sm font-bold text-ink-950">Nexmool</span>
              <span className="ml-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-mint-700">
                Clinic ERP
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-text-secondary">
            <a href="#features" className="hover:text-ink-950 transition-colors">
              Features
            </a>
            <a href="#workflow" className="hover:text-ink-950 transition-colors">
              Workflow
            </a>
            <a href="#roles" className="hover:text-ink-950 transition-colors">
              Workspaces
            </a>
            <a href="#reviews" className="hover:text-ink-950 transition-colors">
              Reviews
            </a>
            <a href="#readiness" className="hover:text-ink-950 transition-colors">
              Readiness
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <Link to="/login">
              <Button variant="primary" size="sm" rightIcon={<ArrowRight className="h-3.5 w-3.5" />}>
                Open Demo
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
          <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              className="lg:col-span-7 space-y-4"
            >
              <Badge tone="mint" className="border border-mint-200/80">
                Healthcare Operations Platform · Demo v1.0
              </Badge>
              <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight leading-[1.06] text-ink-950">
                Modern clinic operations, connected from check-in to refill.
              </h1>
              <p className="max-w-xl text-sm sm:text-base text-text-secondary leading-relaxed">
                A unified outpatient ERP for small clinics — combining RBAC role workspaces,
                signed EMR consultations, FEFO pharmacy dispensing, medication adherence tracking,
                audited billing, and simulated WhatsApp reminders.
              </p>
              <div className="flex flex-wrap items-center gap-2.5 pt-2">
                <Link to="/login">
                  <Button
                    variant="primary"
                    size="lg"
                    rightIcon={<ArrowRight className="h-4 w-4" />}
                  >
                    Launch Interactive Demo
                  </Button>
                </Link>
                <a href="#features">
                  <Button variant="outline" size="lg">
                    Explore Features
                  </Button>
                </a>
              </div>
              <div className="flex flex-wrap items-center gap-4 pt-2 text-xs text-text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5 text-mint-700" /> Granular RBAC
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-mint-700" /> Zero auto-renewals
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-mint-700" /> Fictional demo dataset
                </span>
              </div>
            </motion.div>

            {/* Dark Editorial Snapshot Card */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
              className="lg:col-span-5"
            >
              <Card variant="dark" padding="lg" className="relative overflow-hidden space-y-4">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-mint-300/20 blur-3xl"
                />
                <div className="relative z-10 flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-mint-300">
                    Live ERP Snapshot
                  </span>
                  <Badge tone="dark">4 Roles</Badge>
                </div>
                <div className="relative z-10 grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                    <div className="text-[11px] text-white/60">Modules</div>
                    <div className="mt-1 font-display text-2xl font-bold text-white">24</div>
                    <div className="text-[11px] text-mint-300">Connected Redux state</div>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                    <div className="text-[11px] text-white/60">Regression Tests</div>
                    <div className="mt-1 font-display text-2xl font-bold text-white">17/17</div>
                    <div className="text-[11px] text-mint-300">Passing Vitest suite</div>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                    <div className="text-[11px] text-white/60">Dispensing Safety</div>
                    <div className="mt-1 font-display text-base font-bold text-white">FEFO Ledger</div>
                    <div className="text-[11px] text-white/60">Blocks expired batches</div>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                    <div className="text-[11px] text-white/60">Billing Control</div>
                    <div className="mt-1 font-display text-base font-bold text-white">Audit Ledger</div>
                    <div className="text-[11px] text-white/60">Refund & tax safe</div>
                  </div>
                </div>
              </Card>
            </motion.div>
          </div>
        </section>

        {/* Features Grid */}
        <section id="features" className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
          <div className="mb-5 space-y-1">
            <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-mint-700">
              Core Capabilities
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-ink-950">
              Everything a modern clinic needs in one system.
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((f) => (
              <Card key={f.title} padding="md" className="space-y-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-mint-100 text-mint-700">
                  {f.icon}
                </div>
                <h3 className="font-display text-sm font-bold text-ink-950">{f.title}</h3>
                <p className="text-xs text-text-secondary leading-relaxed">{f.description}</p>
              </Card>
            ))}
          </div>
        </section>

        {/* Workflow Dark Band */}
        <section id="workflow" className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
          <Card variant="dark" padding="lg" className="space-y-5">
            <div className="space-y-1">
              <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-mint-300">
                End-to-End Journey
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                One connected flow across every team member.
              </h2>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {WORKFLOW_STEPS.map((w) => (
                <div
                  key={w.step}
                  className="rounded-xl border border-white/10 bg-white/5 p-3.5 space-y-1.5"
                >
                  <div className="font-mono text-xs font-bold text-mint-300">{w.step}</div>
                  <div className="font-display text-sm font-bold text-white">{w.title}</div>
                  <p className="text-xs text-white/65 leading-snug">{w.desc}</p>
                </div>
              ))}
            </div>
          </Card>
        </section>

        {/* Role Workspaces */}
        <section id="roles" className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
          <div className="mb-5 space-y-1">
            <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-mint-700">
              Try It Live
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-ink-950">
              Purpose-built workspaces for every role.
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            {ROLES.map((r) => (
              <button
                key={r.role}
                type="button"
                onClick={() => launchRole(r.role)}
                className="group rounded-2xl border border-border-subtle bg-white p-4 text-left shadow-[var(--shadow-card)] transition-all hover:border-ink-950 hover:-translate-y-0.5 cursor-pointer"
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-ink-950 text-mint-300">
                    {r.icon}
                  </div>
                  <ArrowRight className="h-4 w-4 text-text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-ink-950" />
                </div>
                <div className="mt-3 font-display text-sm font-bold text-ink-950">{r.label}</div>
                <p className="mt-1 text-xs text-text-secondary leading-snug">{r.desc}</p>
              </button>
            ))}
          </div>
        </section>

        {/* Reviews */}
        <section id="reviews" className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
            <div className="space-y-1">
              <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-mint-700">
                Feedback
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-ink-950">
                Designed around real clinic feedback.
              </h2>
            </div>
            <Badge tone="neutral">Illustrative demo testimonials</Badge>
          </div>
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
            {REVIEWS.map((rev) => (
              <Card key={rev.name} padding="md" className="flex flex-col justify-between gap-3">
                <div className="space-y-2">
                  <div className="flex items-center gap-0.5 text-mint-600" aria-label={`${rev.rating} out of 5 stars`}>
                    {Array.from({ length: rev.rating }).map((_, i) => (
                      <Star key={i} className="h-3.5 w-3.5 fill-current" />
                    ))}
                  </div>
                  <p className="text-xs sm:text-[13px] text-ink-900 leading-relaxed">
                    “{rev.quote}”
                  </p>
                </div>
                <div className="border-t border-border-subtle pt-2.5">
                  <div className="text-xs font-bold text-ink-950">{rev.name}</div>
                  <div className="text-[11px] text-text-muted">{rev.role}</div>
                </div>
              </Card>
            ))}
          </div>
        </section>

        {/* What's Included vs Production Needs */}
        <section id="readiness" className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Card variant="mint" padding="md" className="space-y-2.5">
              <h3 className="font-display text-base font-bold text-ink-950">
                Included in This Frontend Demo
              </h3>
              <ul className="space-y-1.5 text-xs text-ink-900">
                <li className="flex items-center gap-2"><CheckCircle2 className="h-3.5 w-3.5 text-mint-700 shrink-0" /> Full TypeScript + React 19 + Redux Toolkit architecture</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="h-3.5 w-3.5 text-mint-700 shrink-0" /> Role-scoped RBAC, guardrails & session audit logs</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="h-3.5 w-3.5 text-mint-700 shrink-0" /> FEFO expiry-aware dispensing & refund/invoice ledgers</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="h-3.5 w-3.5 text-mint-700 shrink-0" /> Simulated WhatsApp reminders & A4 print layouts</li>
              </ul>
            </Card>
            <Card padding="md" className="space-y-2.5">
              <h3 className="font-display text-base font-bold text-ink-950">
                Required Before Live Patient Deployment
              </h3>
              <ul className="space-y-1.5 text-xs text-text-secondary">
                <li className="flex items-center gap-2"><Lock className="h-3.5 w-3.5 text-ink-700 shrink-0" /> Production backend API, auth sessions & PostgreSQL database</li>
                <li className="flex items-center gap-2"><Lock className="h-3.5 w-3.5 text-ink-700 shrink-0" /> Encrypted object storage for real PDF/imaging uploads</li>
                <li className="flex items-center gap-2"><Lock className="h-3.5 w-3.5 text-ink-700 shrink-0" /> Verified WhatsApp Business API & SMS gateway integration</li>
                <li className="flex items-center gap-2"><Lock className="h-3.5 w-3.5 text-ink-700 shrink-0" /> Payment gateway webhooks, backups & legal/compliance review</li>
              </ul>
            </Card>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="mt-8 border-t border-border-subtle bg-white">
        <div className="mx-auto flex max-w-6xl flex-col sm:flex-row items-center justify-between gap-3 px-4 py-5 sm:px-6 text-xs text-text-muted">
          <div className="flex items-center gap-2">
            <span className="font-display font-bold text-ink-950">Nexmool Clinic ERP</span>
            <span>· Fictional frontend demo build</span>
          </div>
          <Link to="/login" className="font-semibold text-ink-950 hover:text-mint-700">
            Open Demo Workspaces →
          </Link>
        </div>
      </footer>
    </div>
  );
};
