import React, { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus, User, ArrowRight, AlertCircle } from 'lucide-react';
import { z } from 'zod';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { addPatient } from '@/features/clinic/clinicSlice';
import { usePermission } from '@/permissions/usePermission';
import { PageHeader } from '@/components/layout/PageHeader';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  SearchField,
  Select,
} from '@/components/common';
import { calculateAge, formatDate, generateId } from '@/utils/formatters';

const patientSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter full name'),
  dob: z
    .string()
    .refine((val) => !val || val <= new Date().toISOString().slice(0, 10), 'Date of birth cannot be in the future'),
  gender: z.enum(['Male', 'Female', 'Other']),
  bloodGroup: z.string().min(1, 'Select blood group'),
  phone: z.string().trim().min(8, 'Enter valid phone number'),
  email: z.string().trim().email('Enter valid email').or(z.literal('')),
  address: z.string().trim().min(3, 'Enter address'),
});

export const PatientsPage: React.FC = () => {
  const { patients, staff } = useAppSelector((s) => s.clinic);
  const { actor, can } = usePermission();
  const dispatch = useAppDispatch();
  const [searchParams, setSearchParams] = useSearchParams();

  // F25: Use URL searchParams as the single source of truth so repeated global searches stay in sync.
  const query = searchParams.get('q') ?? '';
  const setQuery = (val: string) => {
    const next = new URLSearchParams(searchParams);
    if (val.trim()) next.set('q', val);
    else next.delete('q');
    setSearchParams(next, { replace: true });
  };
  const [statusFilter, setStatusFilter] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);

  const doctors = staff.filter((u) => u.role === 'doctor');
  const [form, setForm] = useState({
    fullName: '',
    dob: '',
    gender: 'Male' as 'Male' | 'Female' | 'Other',
    bloodGroup: 'Unknown',
    phone: '',
    email: '',
    address: '',
    emergencyContact: '',
    allergies: '',
    chronicConditions: '',
    assignedDoctorId: doctors[0]?.id ?? 'usr-doc-1',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const filtered = useMemo(() => {
    return patients.filter((p) => {
      const matchesStatus = statusFilter === 'All' || p.status === statusFilter;
      const q = query.trim().toLowerCase();
      const matchesQuery =
        !q ||
        p.fullName.toLowerCase().includes(q) ||
        p.patientCode.toLowerCase().includes(q) ||
        p.phone.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [patients, query, statusFilter]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = patientSchema.safeParse(form);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      parsed.error.issues.forEach((iss) => {
        const key = String(iss.path[0] ?? '');
        if (key) fieldErrors[key] = iss.message;
      });
      setErrors(fieldErrors);
      return;
    }
    setErrors({});
    dispatch(
      addPatient({
        actor,
        patient: {
          id: generateId('pat').toLowerCase(),
          patientCode: `NXM-2026-0${patients.length + 101}`,
          fullName: form.fullName.trim(),
          dob: form.dob,
          gender: form.gender,
          bloodGroup: form.bloodGroup,
          phone: form.phone.trim(),
          email: form.email.trim(),
          address: form.address.trim(),
          emergencyContact: form.emergencyContact.trim() || 'Not specified',
          allergies: form.allergies
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          chronicConditions: form.chronicConditions
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          registeredAt: new Date().toISOString().slice(0, 10),
          assignedDoctorId: form.assignedDoctorId,
          documents: [],
          status: 'Active',
        },
      })
    );
    setModalOpen(false);
    setForm({
      ...form,
      fullName: '',
      phone: '',
      email: '',
      address: '',
      emergencyContact: '',
      allergies: '',
      chronicConditions: '',
    });
  };

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Patient Directory"
        title="Patients"
        description="Searchable clinic patient registry with allergy flags, visit history, prescriptions, documents, and billing profiles."
        actions={
          can('patients:write:clinic') && (
            <Button variant="primary" leftIcon={<Plus className="h-4 w-4" />} onClick={() => setModalOpen(true)}>
              Register Patient
            </Button>
          )
        }
      />

      {/* Filter Bar */}
      <Card padding="sm" className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SearchField
          containerClassName="w-full sm:max-w-md"
          placeholder="Search by name, patient ID, phone or email..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="flex flex-wrap items-center gap-1.5">
          {['All', 'Active', 'Follow-up Due', 'Inactive'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                statusFilter === st
                  ? 'bg-ink-950 text-white'
                  : 'bg-bg-subtle text-text-secondary hover:text-ink-950'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </Card>

      {/* Responsive Table / Cards */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<User className="h-5 w-5" />}
          title="No patients match your search"
          description="Try clearing filters or register a new patient record."
        />
      ) : (
        <>
          {/* Mobile Patient Cards */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {filtered.map((p) => (
              <Card key={p.id} padding="md" className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link
                      to={`/patients/${p.id}`}
                      className="font-semibold text-sm text-ink-950 hover:text-mint-700"
                    >
                      {p.fullName}
                    </Link>
                    <div className="text-xs text-text-secondary">
                      {calculateAge(p.dob)} yrs · {p.gender} · Group {p.bloodGroup}
                    </div>
                  </div>
                  <Badge
                    tone={
                      p.status === 'Active'
                        ? 'mint'
                        : p.status === 'Follow-up Due'
                          ? 'warning'
                          : 'neutral'
                    }
                    dot
                  >
                    {p.status}
                  </Badge>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-muted">
                  <span className="font-mono text-ink-900">{p.patientCode}</span>
                  <span>{p.phone}</span>
                </div>
                {p.allergies.length > 0 && (
                  <Badge tone="danger" dot>
                    <AlertCircle className="h-3 w-3" /> {p.allergies.join(', ')}
                  </Badge>
                )}
                <div className="flex items-center justify-between pt-2 border-t border-border-subtle">
                  <span className="text-caption text-text-muted">
                    Last visit: {formatDate(p.lastVisitAt)}
                  </span>
                  <Link to={`/patients/${p.id}`}>
                    <Button variant="secondary" size="sm" rightIcon={<ArrowRight className="h-3.5 w-3.5" />}>
                      Open Chart
                    </Button>
                  </Link>
                </div>
              </Card>
            ))}
          </div>

          {/* Desktop Patient Table */}
          <Card padding="none" className="hidden md:block overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-border-subtle bg-bg-primary/70 text-caption font-semibold uppercase tracking-wider text-text-muted">
                <tr>
                  <th className="px-6 py-3.5">Patient</th>
                  <th className="px-4 py-3.5">ID / Blood</th>
                  <th className="px-4 py-3.5">Contact</th>
                  <th className="px-4 py-3.5">Allergies</th>
                  <th className="px-4 py-3.5">Last Visit</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-6 py-3.5 text-right">Chart</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {filtered.map((p) => (
                  <tr key={p.id} className="transition-colors hover:bg-bg-primary/40">
                    <td className="px-6 py-4">
                      <Link
                        to={`/patients/${p.id}`}
                        className="font-semibold text-ink-950 hover:text-mint-700"
                      >
                        {p.fullName}
                      </Link>
                      <div className="text-xs text-text-secondary">
                        {calculateAge(p.dob)} yrs · {p.gender}
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <div className="font-mono text-xs font-medium text-ink-900">{p.patientCode}</div>
                      <div className="text-xs text-text-muted">Group {p.bloodGroup}</div>
                    </td>
                    <td className="px-4 py-4">
                      <div className="text-xs text-ink-900">{p.phone}</div>
                      <div className="text-xs text-text-muted truncate max-w-[180px]">{p.email}</div>
                    </td>
                    <td className="px-4 py-4">
                      {p.allergies.length > 0 ? (
                        <Badge tone="danger" dot>
                          <AlertCircle className="h-3 w-3" /> {p.allergies.join(', ')}
                        </Badge>
                      ) : (
                        <span className="text-xs text-text-muted">None</span>
                      )}
                    </td>
                    <td className="px-4 py-4 text-xs text-text-secondary">
                      {formatDate(p.lastVisitAt)}
                    </td>
                    <td className="px-4 py-4">
                      <Badge
                        tone={
                          p.status === 'Active'
                            ? 'mint'
                            : p.status === 'Follow-up Due'
                              ? 'warning'
                              : 'neutral'
                        }
                        dot
                      >
                        {p.status}
                      </Badge>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <Link to={`/patients/${p.id}`}>
                        <Button variant="ghost" size="sm" rightIcon={<ArrowRight className="h-3.5 w-3.5" />}>
                          Open
                        </Button>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        </>
      )}

      {/* Registration Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Register New Patient"
        description="Creates a unique Nexmool patient ID and records demographic & allergy alerts."
        size="lg"
        footer={
          <>
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="patient-form" variant="primary">
              Save Patient
            </Button>
          </>
        }
      >
        <form id="patient-form" onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Full Name"
            placeholder="e.g. Rohan Sharma"
            value={form.fullName}
            error={errors.fullName}
            onChange={(e) => setForm({ ...form, fullName: e.target.value })}
          />
          <Input
            label="Date of Birth"
            type="date"
            value={form.dob}
            error={errors.dob}
            onChange={(e) => setForm({ ...form, dob: e.target.value })}
          />
          <Select
            label="Gender"
            value={form.gender}
            options={[
              { value: 'Male', label: 'Male' },
              { value: 'Female', label: 'Female' },
              { value: 'Other', label: 'Other' },
            ]}
            onChange={(e) => setForm({ ...form, gender: e.target.value as 'Male' | 'Female' | 'Other' })}
          />
          <Select
            label="Blood Group"
            value={form.bloodGroup}
            options={['Unknown', 'O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map((b) => ({
              value: b,
              label: b,
            }))}
            onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })}
          />
          <Input
            label="Phone"
            placeholder="+91 98XXXXXXXX"
            value={form.phone}
            error={errors.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
          />
          <Input
            label="Email"
            type="email"
            placeholder="patient@example.com"
            value={form.email}
            error={errors.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
          <div className="sm:col-span-2">
            <Input
              label="Address"
              placeholder="Street, locality, city"
              value={form.address}
              error={errors.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
          </div>
          <Input
            label="Allergies (comma separated)"
            placeholder="Penicillin, Sulfa drugs"
            value={form.allergies}
            onChange={(e) => setForm({ ...form, allergies: e.target.value })}
          />
          <Input
            label="Chronic Conditions (comma separated)"
            placeholder="Hypertension, Asthma"
            value={form.chronicConditions}
            onChange={(e) => setForm({ ...form, chronicConditions: e.target.value })}
          />
          <Input
            label="Emergency Contact"
            placeholder="Name & phone"
            value={form.emergencyContact}
            onChange={(e) => setForm({ ...form, emergencyContact: e.target.value })}
          />
          <Select
            label="Assigned Doctor"
            value={form.assignedDoctorId}
            options={doctors.map((d) => ({ value: d.id, label: d.name }))}
            onChange={(e) => setForm({ ...form, assignedDoctorId: e.target.value })}
          />
        </form>
      </Modal>
    </div>
  );
};
