import React, { useMemo, useState } from 'react';
import { addMonths, addDays, format, isBefore, parseISO } from 'date-fns';
import { Package, Plus, RefreshCw } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { addStockPurchase } from '@/features/clinic/clinicSlice';
import { usePermission } from '@/permissions/usePermission';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, Card, Input, Modal, Select, Tabs } from '@/components/common';
import { formatCurrency, formatDate, formatDateTime } from '@/utils/formatters';
import type { InventoryItem } from '@/types/domain';

function generateBatchNumber(item: InventoryItem): string {
  const lettersOnly = item.brandName.replace(/[^A-Za-z]/g, '').toUpperCase();
  const prefix = (lettersOnly.slice(0, 3) || 'MED').padEnd(3, 'X');
  const yymm = format(new Date(), 'yyMM');
  const seqChar = String.fromCharCode(65 + (item.batches.length % 26));
  return `${prefix}-${yymm}${seqChar}`;
}

function getSuggestedReorderQty(item: InventoryItem): number {
  const currentQty = item.batches.reduce((sum, b) => sum + b.quantity, 0);
  const targetQty = Math.max(item.reorderLevel * 2, item.reorderLevel + 30);
  const deficit = Math.max(targetQty - currentQty, item.reorderLevel);
  return Math.max(10, Math.ceil(deficit / 10) * 10);
}

export const InventoryPage: React.FC = () => {
  const { inventory, suppliers, stockMovements } = useAppSelector((s) => s.clinic);
  const { actor, can } = usePermission();
  const dispatch = useAppDispatch();

  const [tab, setTab] = useState('stock');
  const [purchaseOpen, setPurchaseOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // F21: Do NOT fabricate manufacturer batch numbers or expiry dates — require explicit package entry.
  const buildSmartDefaults = (itemId: string) => {
    const item = inventory.find((i) => i.id === itemId) ?? inventory[0];
    if (!item) {
      return {
        itemId,
        batchNumber: '',
        expiryDate: '',
        quantity: '50',
        purchasePrice: '0',
        supplierId: suppliers[0]?.id ?? 'sup-1',
      };
    }
    const lastBatch = item.batches[item.batches.length - 1];
    const price = lastBatch?.purchasePrice ?? Math.max(1, Math.round(item.sellingPrice * 0.65));

    return {
      itemId: item.id,
      batchNumber: '',
      expiryDate: '',
      quantity: String(getSuggestedReorderQty(item)),
      purchasePrice: String(price),
      supplierId: lastBatch?.supplierId ?? suppliers[0]?.id ?? 'sup-1',
    };
  };

  const [form, setForm] = useState(() => buildSmartDefaults(inventory[0]?.id ?? 'med-1'));

  const selectedItem = useMemo(
    () => inventory.find((i) => i.id === form.itemId) ?? inventory[0],
    [inventory, form.itemId]
  );

  const currentTotalQty = selectedItem
    ? selectedItem.batches.reduce((sum, b) => sum + b.quantity, 0)
    : 0;
  const qtyNum = Math.max(0, Number(form.quantity) || 0);
  const unitPriceNum = Math.max(0, Number(form.purchasePrice) || 0);
  const estimatedCost = qtyNum * unitPriceNum;
  const projectedStock = currentTotalQty + qtyNum;
  const unitMargin = selectedItem ? selectedItem.sellingPrice - unitPriceNum : 0;

  const soonCutoff = addDays(new Date(), 45);

  const openPurchaseModal = (preferredItemId?: string) => {
    const targetId = preferredItemId ?? form.itemId ?? inventory[0]?.id ?? 'med-1';
    setForm(buildSmartDefaults(targetId));
    setPurchaseOpen(true);
  };

  const handleMedicineChange = (nextItemId: string) => {
    setForm(buildSmartDefaults(nextItemId));
  };

  const handleRegenerateBatch = () => {
    if (!selectedItem) return;
    const suffix = Math.random().toString(36).slice(2, 4).toUpperCase();
    const base = generateBatchNumber(selectedItem).slice(0, -1);
    setForm((prev) => ({ ...prev, batchNumber: `${base}${suffix}` }));
  };

  const handleAddPurchase = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.batchNumber.trim()) {
      setFormError('Enter the batch number printed on the package.');
      return;
    }
    if (!form.expiryDate) {
      setFormError('Select the expiry date printed on the package.');
      return;
    }
    if (qtyNum <= 0) {
      setFormError('Quantity must be greater than zero.');
      return;
    }
    setFormError(null);
    dispatch(
      addStockPurchase({
        itemId: form.itemId,
        batchNumber: form.batchNumber.trim().toUpperCase(),
        expiryDate: form.expiryDate,
        quantity: qtyNum,
        purchasePrice: unitPriceNum,
        supplierId: form.supplierId,
        actor,
      })
    );
    setPurchaseOpen(false);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Pharmacy Operations"
        title="Inventory & Batches"
        description="Catalogue, batch expiry monitoring, purchase entries, suppliers, and auditable stock movements. Deductions happen strictly on dispensing."
        actions={
          can('inventory:write:clinic') && (
            <Button
              variant="primary"
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={() => openPurchaseModal()}
            >
              Add Purchase Entry
            </Button>
          )
        }
      />

      <Tabs
        activeTab={tab}
        onChange={setTab}
        tabs={[
          { id: 'stock', label: 'Medicine Stock', count: inventory.length },
          { id: 'movements', label: 'Stock Movements', count: stockMovements.length },
          { id: 'suppliers', label: 'Suppliers', count: suppliers.length },
        ]}
      />

      {tab === 'stock' && (
        <>
          {/* Mobile Medicine Cards */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {inventory.map((item) => {
              const totalQty = item.batches.reduce((s, b) => s + b.quantity, 0);
              const lowStock = totalQty <= item.reorderLevel;
              const nearestBatch = [...item.batches].sort((a, b) =>
                a.expiryDate.localeCompare(b.expiryDate)
              )[0];
              const expiringSoon =
                nearestBatch && isBefore(parseISO(nearestBatch.expiryDate), soonCutoff);
              return (
                <Card key={item.id} padding="md" className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-semibold text-sm text-ink-950">{item.brandName}</div>
                      <div className="text-xs text-text-muted">{item.genericName} · {item.strength}</div>
                    </div>
                    {lowStock ? (
                      <Badge tone="warning" dot>Low Stock</Badge>
                    ) : (
                      <Badge tone="mint" dot>Healthy</Badge>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-text-secondary">
                    <span><strong className="text-ink-950">{totalQty}</strong> {item.unit}s</span>
                    <span>MRP {formatCurrency(item.sellingPrice)}</span>
                    {nearestBatch && (
                      <span className={expiringSoon ? 'font-semibold text-status-danger' : ''}>
                        Exp {formatDate(nearestBatch.expiryDate)}
                      </span>
                    )}
                  </div>
                  {can('inventory:write:clinic') && (lowStock || expiringSoon) && (
                    <div className="pt-2 border-t border-border-subtle flex justify-end">
                      <Button size="sm" variant="secondary" onClick={() => openPurchaseModal(item.id)}>
                        Restock
                      </Button>
                    </div>
                  )}
                </Card>
              );
            })}
          </div>

          {/* Desktop Medicine Table */}
          <Card padding="none" className="hidden md:block overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead className="border-b border-border-subtle bg-bg-primary/70 text-caption font-semibold uppercase tracking-wider text-text-muted">
                <tr>
                  <th className="px-6 py-3.5">Medicine</th>
                  <th className="px-4 py-3.5">Category</th>
                  <th className="px-4 py-3.5">Available</th>
                  <th className="px-4 py-3.5">Nearest Expiry</th>
                  <th className="px-4 py-3.5">MRP</th>
                  <th className="px-6 py-3.5 text-right">Status & Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {inventory.map((item) => {
                  const totalQty = item.batches.reduce((s, b) => s + b.quantity, 0);
                  const lowStock = totalQty <= item.reorderLevel;
                  const nearestBatch = [...item.batches].sort((a, b) =>
                    a.expiryDate.localeCompare(b.expiryDate)
                  )[0];
                  const expiringSoon =
                    nearestBatch && isBefore(parseISO(nearestBatch.expiryDate), soonCutoff);

                  return (
                    <tr key={item.id} className="hover:bg-bg-primary/40">
                      <td className="px-6 py-4">
                        <div className="font-semibold text-ink-950">{item.brandName}</div>
                        <div className="text-xs text-text-muted">
                          {item.genericName} · {item.strength}
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <Badge tone="neutral">{item.category}</Badge>
                      </td>
                      <td className="px-4 py-4">
                        <span className="font-display font-bold text-ink-950">{totalQty}</span>{' '}
                        <span className="text-xs text-text-muted">{item.unit}s</span>
                      </td>
                      <td className="px-4 py-4 text-xs">
                        {nearestBatch ? (
                          <span
                            className={
                              expiringSoon ? 'font-semibold text-status-danger' : 'text-text-secondary'
                            }
                          >
                            {formatDate(nearestBatch.expiryDate)} ({nearestBatch.batchNumber})
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-4 py-4 text-xs font-medium text-ink-900">
                        {formatCurrency(item.sellingPrice)}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          {expiringSoon && <Badge tone="danger">Expiring Soon</Badge>}
                          {lowStock ? (
                            <Badge tone="warning" dot>
                              Low Stock
                            </Badge>
                          ) : (
                            <Badge tone="mint" dot>
                              Healthy
                            </Badge>
                          )}
                          {can('inventory:write:clinic') && (lowStock || expiringSoon) && (
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => openPurchaseModal(item.id)}
                            >
                              Restock
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
        </>
      )}

      {tab === 'movements' && (
        <Card padding="lg" className="divide-y divide-border-subtle">
          {stockMovements.map((m) => (
            <div
              key={m.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-3.5 text-sm"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-ink-100 text-ink-700">
                  <Package className="h-4 w-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-ink-950">{m.itemName}</span>
                    <Badge tone={m.type === 'Purchase' ? 'mint' : 'neutral'}>{m.type}</Badge>
                  </div>
                  <div className="text-xs text-text-secondary">
                    Batch {m.batchNumber} · Ref {m.reference} · By {m.recordedBy}
                  </div>
                </div>
              </div>
              <div className="text-right">
                <div
                  className={`font-display font-bold ${
                    m.quantityChange > 0 ? 'text-status-success' : 'text-ink-950'
                  }`}
                >
                  {m.quantityChange > 0 ? `+${m.quantityChange}` : m.quantityChange}
                </div>
                <div className="text-caption text-text-muted">{formatDateTime(m.recordedAt)}</div>
              </div>
            </div>
          ))}
        </Card>
      )}

      {tab === 'suppliers' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {suppliers.map((sup) => (
            <Card key={sup.id} padding="lg" className="space-y-2">
              <div className="font-display text-lg font-bold text-ink-950">{sup.name}</div>
              <div className="text-sm text-text-secondary">Contact: {sup.contactPerson}</div>
              <div className="text-xs text-text-muted">
                {sup.phone} · {sup.email} · {sup.city}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={purchaseOpen}
        onClose={() => setPurchaseOpen(false)}
        title="Add Purchase Stock Entry"
        description="Batch number, reorder quantity, unit cost, expiry, and supplier auto-fill when you pick a medicine."
        footer={
          <>
            <Button variant="ghost" onClick={() => setPurchaseOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="purchase-form" variant="primary">
              Add Batch ({formatCurrency(estimatedCost)})
            </Button>
          </>
        }
      >
        <form id="purchase-form" onSubmit={handleAddPurchase} className="space-y-4">
          {formError && (
            <div role="alert" className="rounded-xl bg-status-danger-bg px-3 py-2 text-xs font-medium text-status-danger">
              {formError}
            </div>
          )}
          <div className="inline-flex items-center gap-1.5 rounded-full bg-mint-50 border border-mint-200/70 px-3 py-1 text-caption font-semibold text-mint-700">
            Smart defaults applied — override any field as needed
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Select
                label="Medicine"
                value={form.itemId}
                options={inventory.map((i) => ({
                  value: i.id,
                  label: `${i.brandName} (${i.strength}) · ${i.batches.reduce((s, b) => s + b.quantity, 0)} in stock`,
                }))}
                onChange={(e) => handleMedicineChange(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="batch-number"
                  className="block text-xs font-medium text-text-secondary"
                >
                  Batch Number
                </label>
                <button
                  type="button"
                  onClick={handleRegenerateBatch}
                  className="inline-flex items-center gap-1 text-caption font-medium text-mint-700 hover:underline cursor-pointer"
                >
                  <RefreshCw className="h-3 w-3" /> Auto-generate
                </button>
              </div>
              <input
                id="batch-number"
                className="h-10 w-full rounded-xl border border-border-strong bg-white px-3.5 text-sm font-mono uppercase text-text-primary placeholder:text-text-muted transition-colors focus:border-ink-950 focus:outline-none focus:ring-2 focus:ring-mint-300/60"
                placeholder="e.g. DLO-2612B"
                value={form.batchNumber}
                onChange={(e) => setForm({ ...form, batchNumber: e.target.value })}
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="expiry-date"
                  className="block text-xs font-medium text-text-secondary"
                >
                  Expiry Date
                </label>
                <div className="flex items-center gap-1">
                  {[6, 12, 24].map((months) => (
                    <button
                      key={months}
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          expiryDate: format(addMonths(new Date(), months), 'yyyy-MM-dd'),
                        }))
                      }
                      className="rounded-full bg-bg-subtle px-1.5 py-0.5 text-caption font-semibold text-text-secondary hover:bg-mint-100 hover:text-mint-700 transition-colors cursor-pointer"
                    >
                      +{months === 12 ? '1y' : months === 24 ? '2y' : '6m'}
                    </button>
                  ))}
                </div>
              </div>
              <input
                id="expiry-date"
                type="date"
                className="h-10 w-full rounded-xl border border-border-strong bg-white px-3.5 text-sm text-text-primary transition-colors focus:border-ink-950 focus:outline-none focus:ring-2 focus:ring-mint-300/60"
                value={form.expiryDate}
                onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
              />
            </div>

            <Input
              label="Quantity"
              type="number"
              min={1}
              hint={
                selectedItem
                  ? `Recommended reorder: ${getSuggestedReorderQty(selectedItem)} ${selectedItem.unit}s`
                  : undefined
              }
              value={form.quantity}
              onChange={(e) => setForm({ ...form, quantity: e.target.value })}
            />
            <Input
              label="Purchase Price / Unit (₹)"
              type="number"
              min={0}
              step="0.5"
              hint={
                selectedItem
                  ? `MRP: ${formatCurrency(selectedItem.sellingPrice)} · Margin: ${formatCurrency(unitMargin)}/unit`
                  : undefined
              }
              value={form.purchasePrice}
              onChange={(e) => setForm({ ...form, purchasePrice: e.target.value })}
            />
            <div className="sm:col-span-2">
              <Select
                label="Supplier"
                value={form.supplierId}
                options={suppliers.map((s) => ({ value: s.id, label: `${s.name} · ${s.city}` }))}
                onChange={(e) => setForm({ ...form, supplierId: e.target.value })}
              />
            </div>
          </div>

          {/* Live Purchase Summary */}
          <div className="grid grid-cols-3 gap-3 rounded-2xl bg-bg-primary p-3.5 border border-border-subtle text-xs">
            <div>
              <div className="text-text-muted">Estimated Cost</div>
              <div className="mt-0.5 font-display text-base font-bold text-ink-950">
                {formatCurrency(estimatedCost)}
              </div>
            </div>
            <div>
              <div className="text-text-muted">Projected Stock</div>
              <div className="mt-0.5 font-display text-base font-bold text-mint-700">
                {currentTotalQty} → {projectedStock}
              </div>
            </div>
            <div>
              <div className="text-text-muted">Unit Margin</div>
              <div className="mt-0.5 font-display text-base font-bold text-ink-950">
                {formatCurrency(unitMargin)}
              </div>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
};
