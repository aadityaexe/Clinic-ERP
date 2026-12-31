import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  Bell,
  CalendarCheck,
  CheckCircle2,
  ChevronDown,
  FileText,
  Lock,
  Receipt,
  ShieldCheck,
  Stethoscope,
  Users,
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { loginByRole } from '@/features/auth/authSlice';
import { ROLE_CONFIG } from '@/permissions/permissions';
import type { UserRole } from '@/types/domain';
import { Badge, Button, Card } from '@/components/common';
import { BrandLogo } from '@/components/common/BrandLogo';

const SIMPLE_FEATURES = [
  {
    icon: <Users className="h-5 w-5" />,
    title: 'Patient Records & Consent',
    description: 'Contact details, allergies, EMR notes, lab reports, and consent history together in one chart.',
    points: [
      'Allergy banners shown clearly',
      'Click any report, Rx, or bill to preview',
      'Consent & guardian records for minors',
    ],
  },
  {
    icon: <CalendarCheck className="h-5 w-5" />,
    title: 'Smart Queue & Tokens',
    description: 'Check in booked visits or add walk-ins in seconds with a predictable, validated token flow.',
    points: [
      'Walk-ins need no fake appointment',
      'Call Next Patient + Skip / No Show',
      'Full-page Active Consultation Desk',
    ],
  },
  {
    icon: <FileText className="h-5 w-5" />,
    title: 'Prescriptions & Safety',
    description: 'Write, template, repeat as draft, and print clean A4 prescriptions with full edit history.',
    points: [
      'Saved templates & Repeat as Draft',
      'Basic text-match allergy warnings',
      'Never auto-renews prescriptions',
    ],
  },
  {
    icon: <Receipt className="h-5 w-5" />,
    title: 'GST Billing & Daily Reports',
    description: 'Itemized bills, Cash/UPI/Card collections, audited refunds, and daily CSV collection reports.',
    points: [
      'Configurable GSTIN & tax %',
      'Printable tax invoices & receipts',
      'Revenue chart from real payments',
    ],
  },
  {
    icon: <Bell className="h-5 w-5" />,
    title: 'Medication Reminders',
    description: 'Clear dosing times and follow-up nudges while keeping course, supply, and adherence separate.',
    points: [
      'OD / BD / TDS / QID / SOS schedules',
      'Blocks confirming future doses early',
      'Doctor always reviews renewals',
    ],
  },
  {
    icon: <ShieldCheck className="h-5 w-5" />,
    title: 'Role Control & Data Rights',
    description: 'Doctors own clinical notes and prescriptions. Staff handle desk, billing, and data requests.',
    points: [
      'Doctor-only signed EMR & Rx edits',
      'Searchable patient & medicine pickers',
      'JSON export & reviewed deletion requests',
    ],
  },
];

const EVERYDAY_BENEFITS = [
  {
    title: 'Faster front-desk check-in',
    before: 'Flipping through paper registers and WhatsApp chats to find a patient’s phone number or last visit.',
    after: 'Type a name, phone, or ID inside any searchable form and pull up the patient in seconds.',
  },
  {
    title: 'Calm waiting room',
    before: 'Patients asking “How long until my turn?” and mix-ups between walk-ins and booked appointments.',
    after: 'Every patient gets a unique token, and the doctor sees the exact waiting list with wait times.',
  },
  {
    title: 'Focused consultations',
    before: 'Opening five tabs just to check old prescriptions, past reports, and allergies before prescribing.',
    after: 'Click an active token to open a full-page Consultation Desk with history, reports, and Rx shortcut.',
  },
];

const VISIT_STEPS = [
  {
    step: '01',
    title: 'Check In / Walk-in',
    desc: 'Search existing patient or register new. Assign a unique queue token immediately.',
  },
  {
    step: '02',
    title: 'Call & Consult',
    desc: 'Doctor clicks Call Next Patient, opens the full-page Consultation Desk, and records real vitals.',
  },
  {
    step: '03',
    title: 'Write Prescription',
    desc: 'Use templates or Repeat as Draft with basic text-match allergy checks and clean A4 print.',
  },
  {
    step: '04',
    title: 'Bill & Follow Up',
    desc: 'Collect Cash/UPI/Card, print the GST receipt, export daily CSV, and track follow-ups.',
  },
];

const ROLES: {
  role: UserRole;
  label: string;
  desc: string;
  items: string[];
  icon: React.ReactNode;
}[] = [
  {
    role: 'doctor',
    label: 'Doctor View',
    desc: 'Call next patient, open the Consultation Desk, and write prescriptions.',
    items: [
      'Scoped waiting queue & Call Next Patient',
      'Full-page desk with old Rx, EMR & reports',
      'Templates, Repeat as Draft & allergy warning',
    ],
    icon: <Stethoscope className="h-5 w-5" />,
  },
  {
    role: 'admin',
    label: 'Clinic Staff / Admin',
    desc: 'Manage check-ins, walk-ins, GST billing, staff, and daily collections.',
    items: [
      'Appointment check-in & walk-in tokens',
      'Printable invoices, refunds & daily CSV',
      'Staff accounts, consent & data-rights review',
    ],
    icon: <ShieldCheck className="h-5 w-5" />,
  },
  {
    role: 'patient',
    label: 'Patient View',
    desc: 'See prescriptions, reminders, bills, consent history, and data export.',
    items: [
      'View & print active prescriptions',
      'Confirm doses only on or after due date',
      'Export JSON data & manage consent',
    ],
    icon: <Activity className="h-5 w-5" />,
  },
];

const FAQS = [
  {
    q: 'Is this using real patient information?',
    a: 'No. Everything in this frontend demo runs on fictional sample data in memory. Reloading resets the demo cleanly.',
  },
  {
    q: 'Can clinic staff or patients edit prescriptions?',
    a: 'No. Only doctors can write or revise signed prescriptions and consultation notes. Staff actions are restricted and logged.',
  },
  {
    q: 'How does the allergy warning work?',
    a: 'It runs a basic case-insensitive text match between the prescribed brand/generic name and recorded allergies, requiring a logged override reason. It is labeled as a basic text match — not a full drug-safety or cross-reactivity check.',
  },
  {
    q: 'Do prescriptions renew automatically?',
    a: 'Never. Patients can request a medication follow-up, and "Repeat as Draft" always opens an editable draft for doctor review.',
  },
  {
    q: 'Does this include pharmacy stock tracking?',
    a: 'No. Nexmool is an outpatient clinic system — not a pharmacy or warehouse inventory tool. Prescriptions stay clean clinical records.',
  },
  {
    q: 'Who is Nexmool best suited for?',
    a: 'Independent 1–2 doctor outpatient clinics in India that want a calm, fast, easy-to-learn workflow without hospital bloat.',
  },
];

export const HomePage: React.FC = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { patients, queue, prescriptions, invoices } = useAppSelector((s) => s.clinic);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const launchRole = (role: UserRole) => {
    dispatch(loginByRole(role));
    navigate(ROLE_CONFIG[role].defaultRoute);
  };

  const scrollToSection = (e: React.MouseEvent<HTMLAnchorElement>, sectionId: string) => {
    e.preventDefault();
    const target = document.getElementById(sectionId);
    if (!target) return;

    const headerOffset = 80;
    const startY = window.scrollY;
    const endY = target.getBoundingClientRect().top + startY - headerOffset;
    const distance = endY - startY;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || Math.abs(distance) < 4) {
      window.scrollTo({ top: endY, behavior: 'auto' });
      return;
    }

    const duration = 900; // ms — smooth, deliberate glide
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      // easeInOutCubic
      const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      window.scrollTo({ top: startY + distance * eased, behavior: 'auto' });
      if (t < 1) {
        requestAnimationFrame(step);
      } else {
        window.history.replaceState(null, '', `#${sectionId}`);
      }
    };

    requestAnimationFrame(step);
  };

  const activeTokens = queue.filter(
    (q) => q.status === 'Waiting' || q.status === 'Called' || q.status === 'In Consultation'
  ).length;

  return (
    <div className="min-h-screen ambient-background text-text-primary">
      {/* Sticky Glass Navbar */}
      <header className="sticky top-0 z-30 border-b border-border-subtle glass-surface">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2">
            <BrandLogo className="h-8 w-auto" />
            <span className="font-display text-body font-bold text-ink-950">Nexmool</span>
          </Link>

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-text-secondary">
            <a href="#features" onClick={(e) => scrollToSection(e, 'features')} className="hover:text-ink-950 transition-colors">
              What it does
            </a>
            <a href="#how-it-works" onClick={(e) => scrollToSection(e, 'how-it-works')} className="hover:text-ink-950 transition-colors">
              How it works
            </a>
            <a href="#roles" onClick={(e) => scrollToSection(e, 'roles')} className="hover:text-ink-950 transition-colors">
              Views
            </a>
            <a href="#faq" onClick={(e) => scrollToSection(e, 'faq')} className="hover:text-ink-950 transition-colors">
              FAQ
            </a>
          </nav>

          <Link to="/login">
            <Button variant="primary" size="sm" rightIcon={<ArrowRight className="h-3.5 w-3.5" />}>
              Open Demo
            </Button>
          </Link>
        </div>
      </header>

      <main>
        {/* Hero Section */}
        <section className="mx-auto max-w-6xl px-4 pb-10 pt-12 sm:px-6 sm:pb-14 sm:pt-20">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              className="lg:col-span-6 space-y-6"
            >
              <Badge tone="mint" className="border border-mint-200/80">
                Built for 1–2 Doctor Outpatient Clinics
              </Badge>
              <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight leading-[1.08] text-ink-950">
                Run your clinic calmly, from token to follow-up.
              </h1>
              <p className="max-w-lg text-base sm:text-lg text-text-secondary leading-relaxed">
                Patients, walk-in queues, a full-page consultation desk, printable prescriptions,
                GST receipts, and consent records — in one fast, clean workspace.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link to="/login">
                  <Button
                    variant="primary"
                    size="lg"
                    rightIcon={<ArrowRight className="h-4 w-4" />}
                  >
                    Try Interactive Demo
                  </Button>
                </Link>
                <a href="#how-it-works" onClick={(e) => scrollToSection(e, 'how-it-works')}>
                  <Button variant="outline" size="lg">
                    See How It Works
                  </Button>
                </a>
              </div>

              <div className="flex flex-wrap items-center gap-5 pt-1 text-xs sm:text-sm text-text-secondary">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-mint-600" /> Fictional sample data
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="h-4 w-4 text-mint-600" /> Doctor-only clinical edits
                </span>
              </div>
            </motion.div>

            {/* Quick Workspace Launcher */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
              className="lg:col-span-6"
            >
              <Card variant="glass" padding="lg" className="space-y-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-ink-950">
                    Launch a role in one click
                  </h2>
                  <p className="mt-1 text-sm text-text-secondary">
                    No signup or password needed. Switch views anytime inside the app.
                  </p>
                </div>

                <div className="space-y-3">
                  {ROLES.map((r) => (
                    <button
                      key={r.role}
                      type="button"
                      onClick={() => launchRole(r.role)}
                      className="group flex w-full items-center gap-4 rounded-2xl border border-border-subtle bg-white p-4 text-left shadow-[var(--shadow-card)] transition-all hover:border-ink-950 hover:-translate-y-0.5 cursor-pointer"
                    >
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-ink-950 text-mint-300">
                        {r.icon}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-display text-base font-bold text-ink-950">
                          {r.label}
                        </div>
                        <p className="mt-0.5 text-sm text-text-secondary leading-snug">
                          {r.desc}
                        </p>
                      </div>
                      <ArrowRight className="h-5 w-5 shrink-0 text-text-muted transition-transform group-hover:translate-x-1 group-hover:text-ink-950" />
                    </button>
                  ))}
                </div>
              </Card>
            </motion.div>
          </div>
        </section>

        {/* Live Demo Snapshot Strip */}
        <section className="mx-auto max-w-6xl px-4 pb-12 sm:px-6">
          <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
            <Card variant="dark" padding="md" className="space-y-1">
              <div className="text-caption uppercase tracking-wider text-mint-300">Sample Patients</div>
              <div className="font-display text-2xl font-bold text-white">{patients.length}</div>
              <div className="text-caption text-white/65">Ready to explore</div>
            </Card>
            <Card variant="mint" padding="md" className="space-y-1">
              <div className="text-caption uppercase tracking-wider text-mint-800">Active Queue</div>
              <div className="font-display text-2xl font-bold text-ink-950">{activeTokens}</div>
              <div className="text-caption text-ink-900/75">Live token board</div>
            </Card>
            <Card padding="md" className="space-y-1">
              <div className="text-caption uppercase tracking-wider text-text-muted">Prescriptions</div>
              <div className="font-display text-2xl font-bold text-ink-950">{prescriptions.length}</div>
              <div className="text-caption text-text-secondary">Templates & drafts</div>
            </Card>
            <Card padding="md" className="space-y-1">
              <div className="text-caption uppercase tracking-wider text-text-muted">Invoices</div>
              <div className="font-display text-2xl font-bold text-ink-950">{invoices.length}</div>
              <div className="text-caption text-text-secondary">Printable GST ledger</div>
            </Card>
          </div>
        </section>

        {/* Features Grid */}
        <section id="features" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-12 sm:px-6">
          <div className="mb-8 max-w-2xl space-y-2">
            <h2 className="font-display text-3xl font-bold text-ink-950">
              Everything you need for daily clinic work
            </h2>
            <p className="text-base text-text-secondary">
              Simple, focused tools your whole team can understand on day one.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {SIMPLE_FEATURES.map((f) => (
              <Card key={f.title} padding="lg" className="flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-mint-100 text-mint-700">
                    {f.icon}
                  </div>
                  <h3 className="font-display text-lg font-bold text-ink-950">{f.title}</h3>
                  <p className="text-sm text-text-secondary leading-relaxed">{f.description}</p>
                </div>
                <ul className="space-y-2 border-t border-border-subtle pt-4 text-sm text-ink-900">
                  {f.points.map((pt) => (
                    <li key={pt} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-mint-600" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            ))}
          </div>
        </section>

        {/* Before / After Benefits */}
        <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <div className="mb-8 max-w-2xl space-y-2">
            <h2 className="font-display text-3xl font-bold text-ink-950">
              How it makes your day easier
            </h2>
            <p className="text-base text-text-secondary">
              Built to cut small daily headaches for doctors, receptionists, and patients.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {EVERYDAY_BENEFITS.map((b) => (
              <Card key={b.title} padding="lg" className="space-y-4">
                <h3 className="font-display text-lg font-bold text-ink-950">{b.title}</h3>
                <div className="space-y-1">
                  <div className="text-caption font-semibold uppercase tracking-wider text-text-muted">
                    Before
                  </div>
                  <p className="text-sm text-text-secondary leading-relaxed">{b.before}</p>
                </div>
                <div className="space-y-1 rounded-xl bg-mint-50 p-3.5 border border-mint-200/70">
                  <div className="text-caption font-semibold uppercase tracking-wider text-mint-700">
                    With Nexmool
                  </div>
                  <p className="text-sm text-ink-900 leading-relaxed">{b.after}</p>
                </div>
              </Card>
            ))}
          </div>
        </section>

        {/* How a Visit Works */}
        <section id="how-it-works" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-12 sm:px-6">
          <Card variant="dark" padding="lg" className="space-y-8 p-6 sm:p-10">
            <div className="max-w-xl space-y-2">
              <div className="text-caption font-semibold uppercase tracking-[0.14em] text-mint-300">
                How It Works
              </div>
              <h2 className="font-display text-3xl font-bold text-white">
                One patient visit, in 4 clear steps
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {VISIT_STEPS.map((w) => (
                <div
                  key={w.step}
                  className="rounded-2xl border border-white/10 bg-white/5 p-5 space-y-2"
                >
                  <div className="font-mono text-sm font-bold text-mint-300">{w.step}</div>
                  <div className="font-display text-lg font-bold text-white">{w.title}</div>
                  <p className="text-sm text-white/70 leading-relaxed">{w.desc}</p>
                </div>
              ))}
            </div>
          </Card>
        </section>

        {/* Role Comparison */}
        <section id="roles" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-12 sm:px-6">
          <div className="mb-8 max-w-2xl space-y-2">
            <h2 className="font-display text-3xl font-bold text-ink-950">
              One system, three focused views
            </h2>
            <p className="text-base text-text-secondary">
              Each role only sees what it needs — nothing cluttered or unsafe.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {ROLES.map((r) => (
              <Card key={r.role} padding="lg" className="flex flex-col justify-between gap-5">
                <div className="space-y-4">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-ink-950 text-mint-300">
                    {r.icon}
                  </div>
                  <div>
                    <h3 className="font-display text-lg font-bold text-ink-950">{r.label}</h3>
                    <p className="mt-1 text-sm text-text-secondary leading-relaxed">{r.desc}</p>
                  </div>
                  <ul className="space-y-2 text-sm text-ink-900">
                    {r.items.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-mint-600" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full"
                  rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                  onClick={() => launchRole(r.role)}
                >
                  Open {r.label}
                </Button>
              </Card>
            ))}
          </div>
        </section>

        {/* Interactive FAQ Accordion */}
        <section id="faq" className="mx-auto max-w-4xl scroll-mt-20 px-4 py-12 sm:px-6">
          <div className="mb-8 text-center space-y-2">
            <h2 className="font-display text-3xl font-bold text-ink-950">
              Common questions
            </h2>
            <p className="text-sm sm:text-base text-text-secondary">
              Clear answers about scope, safety, and how the demo works.
            </p>
          </div>

          <div className="space-y-3">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <Card key={item.q} padding="none" className="overflow-hidden">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 px-6 py-4 text-left cursor-pointer hover:bg-bg-primary/40 transition-colors"
                  >
                    <span className="font-display text-base font-bold text-ink-950">{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-text-muted transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-ink-950' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="border-t border-border-subtle px-6 py-4 text-sm text-text-secondary leading-relaxed">
                      {item.a}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        </section>

        {/* Bottom Call to Action */}
        <section className="mx-auto max-w-6xl px-4 pb-16 pt-4 sm:px-6">
          <Card
            variant="mint"
            padding="lg"
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 p-8"
          >
            <div className="space-y-1.5">
              <h2 className="font-display text-2xl font-bold text-ink-950">
                Ready to see it in action?
              </h2>
              <p className="text-sm sm:text-base text-ink-900/80">
                Explore the full outpatient workflow with fictional sample patients.
              </p>
            </div>
            <Link to="/login" className="shrink-0">
              <Button variant="primary" size="lg" rightIcon={<ArrowRight className="h-4 w-4" />}>
                Open Demo
              </Button>
            </Link>
          </Card>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border-subtle bg-white">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
            {/* Brand & Powered By */}
            <div className="md:col-span-5 space-y-4">
              <Link to="/" className="inline-flex items-center gap-2">
                <BrandLogo className="h-7 w-auto" />
                <span className="font-display text-lg font-bold text-ink-950">Nexmool</span>
              </Link>
              <p className="max-w-sm text-sm text-text-secondary leading-relaxed">
                Calm outpatient clinic software built for 1–2 doctor practices — from queue tokens
                and consultations to printable prescriptions and GST receipts.
              </p>
              <a
                href="https://services.rozanaupdates.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="group inline-flex items-center gap-2 rounded-full border border-mint-200 bg-mint-50/80 px-4 py-1.5 text-xs transition-all hover:border-mint-300 hover:bg-mint-100/80"
              >
                <span className="font-mono text-caption font-medium uppercase tracking-[0.14em] text-text-muted">
                  Powered by
                </span>
                <span className="font-display text-sm font-bold text-ink-950">
                  Rozanaupdates
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-mint-700 transition-transform group-hover:translate-x-0.5" />
              </a>
            </div>

            {/* Explore Links */}
            <div className="md:col-span-3 space-y-3">
              <div className="text-caption font-semibold uppercase tracking-[0.12em] text-text-muted">
                Explore
              </div>
              <ul className="space-y-2.5 text-sm text-text-secondary">
                <li>
                  <a href="#features" onClick={(e) => scrollToSection(e, 'features')} className="hover:text-ink-950 transition-colors">
                    What it does
                  </a>
                </li>
                <li>
                  <a href="#how-it-works" onClick={(e) => scrollToSection(e, 'how-it-works')} className="hover:text-ink-950 transition-colors">
                    How it works
                  </a>
                </li>
                <li>
                  <a href="#roles" onClick={(e) => scrollToSection(e, 'roles')} className="hover:text-ink-950 transition-colors">
                    Clinic views
                  </a>
                </li>
                <li>
                  <a href="#faq" onClick={(e) => scrollToSection(e, 'faq')} className="hover:text-ink-950 transition-colors">
                    Common questions
                  </a>
                </li>
              </ul>
            </div>

            {/* Quick Demo Access */}
            <div className="md:col-span-4 space-y-3">
              <div className="text-caption font-semibold uppercase tracking-[0.12em] text-text-muted">
                Try the Demo
              </div>
              <div className="grid grid-cols-1 gap-2">
                {ROLES.map((r) => (
                  <button
                    key={r.role}
                    type="button"
                    onClick={() => launchRole(r.role)}
                    className="group flex items-center justify-between rounded-xl border border-border-subtle bg-bg-primary/60 px-3.5 py-2 text-left text-sm font-medium text-ink-950 transition-colors hover:border-mint-300 hover:bg-mint-50 cursor-pointer"
                  >
                    <span>{r.label}</span>
                    <ArrowRight className="h-3.5 w-3.5 text-text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-mint-700" />
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-10 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-border-subtle pt-6 text-xs text-text-muted">
            <span>© {new Date().getFullYear()} Nexmool Clinic ERP · Frontend demo with fictional sample data.</span>
            <span>No real patient records · Zero pharmacy inventory</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
