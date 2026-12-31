import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  Bell,
  CalendarCheck,
  CheckCircle2,
  FileText,
  Receipt,
  ShieldCheck,
  Stethoscope,
  Users,
} from 'lucide-react';
import { useAppDispatch } from '@/app/hooks';
import { loginByRole } from '@/features/auth/authSlice';
import { ROLE_CONFIG } from '@/permissions/permissions';
import type { UserRole } from '@/types/domain';
import { Badge, Button, Card } from '@/components/common';
import { BrandLogo } from '@/components/common/BrandLogo';

const SIMPLE_FEATURES = [
  {
    icon: <Users className="h-5 w-5" />,
    title: 'Patient Records',
    description: 'Keep contact details, allergies, visit history, and lab reports together in one folder.',
    points: ['Allergy warnings shown clearly', 'Past visits easy to find', 'Lab reports attached to patient'],
  },
  {
    icon: <CalendarCheck className="h-5 w-5" />,
    title: 'Appointments & Tokens',
    description: 'Book visits easily and give every walk-in patient a clear queue token number.',
    points: ['No double-booking time slots', 'Automatic token numbers', 'Live waiting room view'],
  },
  {
    icon: <FileText className="h-5 w-5" />,
    title: 'Easy Prescriptions',
    description: 'Write and print clean prescriptions with dosage, meal instructions, and full edit history.',
    points: ['Before / after meal guidance', 'Clean A4 printable format', 'Past changes always saved'],
  },
  {
    icon: <Receipt className="h-5 w-5" />,
    title: 'Billing & Receipts',
    description: 'Create itemized bills, record Cash, UPI, or Card payments, and handle refunds cleanly.',
    points: ['Partial & full payments', 'Clear pending balance tracking', 'Printable receipts with reasons'],
  },
  {
    icon: <Bell className="h-5 w-5" />,
    title: 'Medication Reminders',
    description: 'Help patients know when to take their medicines without ever auto-renewing prescriptions.',
    points: ['Morning, afternoon & night times', 'Follow-up reminders before run-out', 'No automatic prescription refills'],
  },
  {
    icon: <ShieldCheck className="h-5 w-5" />,
    title: 'Doctor-Only Control',
    description: 'Only doctors can edit signed prescriptions and clinical notes. Staff cannot change them.',
    points: ['Doctors own clinical decisions', 'Staff handle desk & billing only', 'Activity log tracks every action'],
  },
];

const EVERYDAY_BENEFITS = [
  {
    title: 'Less paperwork at the desk',
    before: 'Searching through old paper registers and WhatsApp chats for a patient’s phone number or last visit.',
    after: 'Type a name once and see their contact details, allergies, past prescriptions, and bills together.',
  },
  {
    title: 'Calm waiting room',
    before: 'Patients asking “How long until my turn?” and confusion over walk-ins vs. booked visits.',
    after: 'Everyone gets a clear token number, and the doctor sees the exact queue waiting outside.',
  },
  {
    title: 'Better follow-up care',
    before: 'Patients forgetting when to come back for a check-up or when their medicines are about to finish.',
    after: 'Simple reminders tell patients when to book a follow-up — while the doctor stays in control.',
  },
];

const VISIT_STEPS = [
  {
    step: '01',
    title: 'Register Patient',
    desc: 'Front desk saves the patient’s basic details in seconds.',
  },
  {
    step: '02',
    title: 'Queue & Consult',
    desc: 'Patient gets a token. Doctor sees allergies and records visit notes.',
  },
  {
    step: '03',
    title: 'Write Prescription',
    desc: 'Doctor creates a printable prescription with clear instructions.',
  },
  {
    step: '04',
    title: 'Bill & Follow Up',
    desc: 'Staff collects payment and patients get reminders for their next visit.',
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
    desc: 'See today’s waiting patients, write notes, and create prescriptions.',
    items: ['Call the next patient from the queue', 'Check allergies and record real vitals', 'Sign & print prescriptions in seconds'],
    icon: <Stethoscope className="h-5 w-5" />,
  },
  {
    role: 'admin',
    label: 'Clinic Staff / Admin',
    desc: 'Manage appointments, tokens, bills, follow-ups, and staff.',
    items: ['Register new patients & issue tokens', 'Collect Cash, UPI, or Card payments', 'Track follow-ups, reports & staff access'],
    icon: <ShieldCheck className="h-5 w-5" />,
  },
  {
    role: 'patient',
    label: 'Patient View',
    desc: 'Check prescriptions, medicine reminders, bills, and next visits.',
    items: ['View active prescriptions anytime', 'Get simple reminders to take doses', 'Request a follow-up visit easily'],
    icon: <Activity className="h-5 w-5" />,
  },
];

const FAQS = [
  {
    q: 'Is this using real patient information?',
    a: 'No. Everything in this demo uses fictional sample patients so you can click around safely without worrying.',
  },
  {
    q: 'Can clinic staff edit my prescriptions?',
    a: 'No. Only doctors can write or change signed prescriptions and medical notes.',
  },
  {
    q: 'Do prescriptions renew automatically?',
    a: 'Never. Patients can ask for a follow-up, and the doctor always decides before anything is renewed.',
  },
  {
    q: 'Does this include pharmacy stock tracking?',
    a: 'No. Nexmool is made for managing your clinic — not a pharmacy warehouse. Prescriptions stay simple, clean medical records.',
  },
  {
    q: 'Can I print prescriptions and bills?',
    a: 'Yes. Both prescriptions and itemized receipts are formatted cleanly so you can print them on A4 paper or save as PDF.',
  },
  {
    q: 'Who is Nexmool best suited for?',
    a: 'Independent 1–2 doctor outpatient clinics that want something clean, fast, and easy for staff to learn without hospital bloat.',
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
    <div className="min-h-screen ambient-background text-text-primary">
      {/* Simple Navbar */}
      <header className="sticky top-0 z-30 border-b border-border-subtle glass-surface">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2">
            <BrandLogo className="h-8 w-auto" />
            <span className="font-display text-body font-bold text-ink-950">Nexmool</span>
          </Link>

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-text-secondary">
            <a href="#features" className="hover:text-ink-950 transition-colors">
              What it does
            </a>
            <a href="#how-it-works" className="hover:text-ink-950 transition-colors">
              How it works
            </a>
            <a href="#faq" className="hover:text-ink-950 transition-colors">
              Questions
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
        <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-20">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              className="lg:col-span-6 space-y-6"
            >
              <Badge tone="mint" className="border border-mint-200/80">
                Made for Small & Independent Clinics
              </Badge>
              <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight leading-[1.1] text-ink-950">
                Run your clinic simply, from check-in to follow-up.
              </h1>
              <p className="max-w-lg text-base sm:text-lg text-text-secondary leading-relaxed">
                No more scattered registers or messy spreadsheets. Manage patients, queues,
                prescriptions, bills, and reminders in one calm, easy-to-use screen.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link to="/login">
                  <Button
                    variant="primary"
                    size="lg"
                    rightIcon={<ArrowRight className="h-4 w-4" />}
                  >
                    Try the Demo
                  </Button>
                </Link>
                <a href="#how-it-works">
                  <Button variant="outline" size="lg">
                    See How It Works
                  </Button>
                </a>
              </div>

              <div className="flex flex-wrap items-center gap-5 pt-2 text-sm text-text-secondary">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-mint-600" /> Easy to learn
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-mint-600" /> Built for 1–2 doctor clinics
                </span>
              </div>
            </motion.div>

            {/* Quick Workspace Picker */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
              className="lg:col-span-6"
            >
              <Card variant="glass" padding="lg" className="space-y-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-ink-950">
                    Click a view to try it now
                  </h2>
                  <p className="mt-1 text-sm text-text-secondary">
                    No login or password needed. Uses sample clinic data.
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

        {/* Simple Features Grid */}
        <section id="features" className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <div className="mb-8 max-w-2xl space-y-2">
            <h2 className="font-display text-3xl font-bold text-ink-950">
              Everything you need for daily clinic work
            </h2>
            <p className="text-base text-text-secondary">
              Simple tools designed so your whole team can understand them from day one.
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

        {/* Everyday Benefits */}
        <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <div className="mb-8 max-w-2xl space-y-2">
            <h2 className="font-display text-3xl font-bold text-ink-950">
              How it makes your day easier
            </h2>
            <p className="text-base text-text-secondary">
              Built to remove small daily headaches for doctors, receptionists, and patients.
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

        {/* Who Uses What */}
        <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <div className="mb-8 max-w-2xl space-y-2">
            <h2 className="font-display text-3xl font-bold text-ink-950">
              One system, three simple views
            </h2>
            <p className="text-base text-text-secondary">
              Each person only sees what they need — nothing confusing or cluttered.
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

        {/* How a Visit Works */}
        <section id="how-it-works" className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <Card variant="dark" padding="lg" className="space-y-8 p-6 sm:p-10">
            <div className="max-w-xl space-y-2">
              <div className="text-caption font-semibold uppercase tracking-[0.14em] text-mint-300">
                How It Works
              </div>
              <h2 className="font-display text-3xl font-bold text-white">
                One patient visit, in 4 simple steps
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

        {/* Simple FAQ */}
        <section id="faq" className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <div className="mb-8 space-y-2">
            <h2 className="font-display text-3xl font-bold text-ink-950">
              Common questions
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {FAQS.map((item) => (
              <Card key={item.q} padding="lg" className="space-y-2">
                <h3 className="font-display text-base font-bold text-ink-950">{item.q}</h3>
                <p className="text-sm text-text-secondary leading-relaxed">{item.a}</p>
              </Card>
            ))}
          </div>
        </section>

        {/* Friendly Bottom Call to Action */}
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
                Explore the clinic demo with sample patients — takes just a minute.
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

      {/* Clean Footer */}
      <footer className="border-t border-border-subtle bg-white">
        <div className="mx-auto flex max-w-6xl flex-col sm:flex-row items-center justify-between gap-3 px-4 py-6 sm:px-6 text-sm text-text-muted">
          <div className="flex items-center gap-2">
            <BrandLogo className="h-5 w-auto" />
            <span className="font-display font-bold text-ink-950">Nexmool</span>
            <span>· Demo version with sample data</span>
          </div>
          <Link to="/login" className="font-semibold text-ink-950 hover:text-mint-700">
            Open Demo →
          </Link>
        </div>
      </footer>
    </div>
  );
};
