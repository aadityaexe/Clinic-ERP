import React from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  CalendarDays,
  ClipboardList,
  Clock,
  FileText,
  LayoutDashboard,
  Package,
  Pill,
  Receipt,
  Settings,
  ShieldCheck,
  Stethoscope,
  UserCheck,
  Users,
} from 'lucide-react';
import type { Permission } from '@/permissions/permissions';

export interface NavItem {
  label: string;
  to: string;
  icon: React.ReactNode;
  permission?: Permission;
  roles?: ('admin' | 'doctor' | 'compounder' | 'patient' | 'super_admin')[];
  group: 'Workspace' | 'Clinical' | 'Operations' | 'Governance';
}

export const NAV_ITEMS: NavItem[] = [
  // Role dashboards
  {
    label: 'Admin Overview',
    to: '/admin',
    icon: <LayoutDashboard className="h-4 w-4" />,
    roles: ['admin', 'super_admin'],
    group: 'Workspace',
  },
  {
    label: 'Doctor Workspace',
    to: '/doctor',
    icon: <Stethoscope className="h-4 w-4" />,
    roles: ['doctor'],
    group: 'Workspace',
  },
  {
    label: 'Front Desk',
    to: '/compounder',
    icon: <UserCheck className="h-4 w-4" />,
    roles: ['compounder'],
    group: 'Workspace',
  },
  {
    label: 'Patient Portal',
    to: '/portal',
    icon: <Activity className="h-4 w-4" />,
    roles: ['patient'],
    group: 'Workspace',
  },
  {
    label: 'My Medications',
    to: '/portal/medications',
    icon: <Pill className="h-4 w-4" />,
    roles: ['patient'],
    group: 'Workspace',
  },
  {
    label: 'Visits & Requests',
    to: '/portal/visits',
    icon: <CalendarDays className="h-4 w-4" />,
    roles: ['patient'],
    group: 'Workspace',
  },
  {
    label: 'My Prescriptions',
    to: '/portal/prescriptions',
    icon: <FileText className="h-4 w-4" />,
    roles: ['patient'],
    group: 'Workspace',
  },
  {
    label: 'Reports & Docs',
    to: '/portal/reports',
    icon: <ClipboardList className="h-4 w-4" />,
    roles: ['patient'],
    group: 'Workspace',
  },
  {
    label: 'Bills & Receipts',
    to: '/portal/billing',
    icon: <Receipt className="h-4 w-4" />,
    roles: ['patient'],
    group: 'Workspace',
  },

  // Clinical
  {
    label: 'Patients',
    to: '/patients',
    icon: <Users className="h-4 w-4" />,
    permission: 'patients:read:clinic',
    group: 'Clinical',
  },
  {
    label: 'Appointments',
    to: '/appointments',
    icon: <CalendarDays className="h-4 w-4" />,
    permission: 'appointments:read:clinic',
    group: 'Clinical',
  },
  {
    label: 'Queue & Tokens',
    to: '/queue',
    icon: <Clock className="h-4 w-4" />,
    permission: 'queue:read:clinic',
    group: 'Clinical',
  },
  {
    label: 'Consultations & EMR',
    to: '/consultations',
    icon: <ClipboardList className="h-4 w-4" />,
    permission: 'consultations:read:clinic',
    group: 'Clinical',
  },
  {
    label: 'Prescriptions',
    to: '/prescriptions',
    icon: <FileText className="h-4 w-4" />,
    permission: 'prescriptions:read:clinic',
    group: 'Clinical',
  },
  {
    label: 'Medication Tracker',
    to: '/medications',
    icon: <Pill className="h-4 w-4" />,
    permission: 'medications:read:clinic',
    group: 'Clinical',
  },

  // Operations
  {
    label: 'Billing & Payments',
    to: '/billing',
    icon: <Receipt className="h-4 w-4" />,
    permission: 'billing:read:clinic',
    group: 'Operations',
  },
  {
    label: 'Pharmacy Inventory',
    to: '/inventory',
    icon: <Package className="h-4 w-4" />,
    permission: 'inventory:read:clinic',
    group: 'Operations',
  },
  {
    label: 'Follow-ups',
    to: '/followups',
    icon: <CalendarDays className="h-4 w-4" />,
    permission: 'followups:read:clinic',
    group: 'Operations',
  },
  {
    label: 'Notifications',
    to: '/notifications',
    icon: <Bell className="h-4 w-4" />,
    permission: 'notifications:read:own',
    group: 'Operations',
  },

  // Governance
  {
    label: 'Reports & Analytics',
    to: '/reports',
    icon: <BarChart3 className="h-4 w-4" />,
    permission: 'reports:read:clinic',
    group: 'Governance',
  },
  {
    label: 'Staff & RBAC',
    to: '/staff',
    icon: <Users className="h-4 w-4" />,
    permission: 'staff:read:clinic',
    group: 'Governance',
  },
  {
    label: 'Audit Logs',
    to: '/audit',
    icon: <ShieldCheck className="h-4 w-4" />,
    permission: 'audit:read:clinic',
    group: 'Governance',
  },
  {
    label: 'Clinic Settings',
    to: '/settings',
    icon: <Settings className="h-4 w-4" />,
    permission: 'settings:read:clinic',
    group: 'Governance',
  },
];
