import { Select } from './ui/Select';
import React, { useState } from 'react';
import { Eye, EyeOff, Pencil, Plus, X } from 'lucide-react';
import { Category, CategoryColor, Transaction, TransactionType } from '../types';

interface CategoriesViewProps {
  categories: Category[];
  transactions: Transaction[];
  onSaveCategory: (cat: Omit<Category, 'id'>, id?: string) => Promise<string | null>;
  onToggleActive: (id: string) => void;
}

const COLORS: CategoryColor[] = ['volt', 'cyan', 'amber', 'vermilion'];

export const CategoriesView: React.FC<CategoriesViewProps> = ({
  categories,
  transactions,
  onSaveCategory,
  onToggleActive,
}) => {
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>();
  const [name, setName] = useState('');
  const [type, setType] = useState<TransactionType>('EXPENSE');
  const [color, setColor] = useState<CategoryColor>('volt');
  const [parent, setParent] = useState('');
  const [error, setError] = useState<string | null>(null);

  const usage = (catName: string) => transactions.filter((t) => t.category === catName).length;

  const openCreate = (t: TransactionType) => {
    setEditingId(undefined);
    setName('');
    setType(t);
    setColor('volt');
    setParent('');
    setError(null);
    setOpen(true);
  };

  const openEdit = (c: Category) => {
    setEditingId(c.id);
    setName(c.name);
    setType(c.type);
    setColor(c.color);
    setParent(c.parent ?? '');
    setError(null);
    setOpen(true);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const existing = categories.find((c) => c.id === editingId);
    const err = await onSaveCategory(
      {
        name: name.trim().toUpperCase(),
        type,
        color,
        active: existing?.active ?? true,
        custom: existing?.custom ?? true,
        parent: parent || undefined,
      },
      editingId
    );
    if (err) {
      setError(err);
      return;
    }
    setOpen(false);
  };

  const renderGroup = (groupType: TransactionType, title: string) => {
    const group = categories.filter((c) => c.type === groupType);
    const roots = group.filter((c) => !c.parent);
    const ordered = roots.flatMap((r) => [r, ...group.filter((c) => c.parent === r.name)]);
    const orphans = group.filter((c) => c.parent && !roots.some((r) => r.name === c.parent));
    return (
      <section className="panel">
        <div className="panel-header">
          <div className="panel-title">
            {title} ({group.filter((c) => c.active).length} ACTIVE)
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => openCreate(groupType)}>
            <Plus size={12} /> ADD
          </button>
        </div>
        <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {[...ordered, ...orphans].map((c) => (
            <div
              key={c.id}
              className="flex items-center gap-2.5 py-2.25 px-3 bg-surface-2 border border-border"
              style={{ opacity: c.active ? 1 : 0.45, marginLeft: c.parent ? 22 : 0 }}
            >
              <span className={`category-swatch swatch-${c.color}`} />
              <div style={{ minWidth: 0, flex: 1 }}>
                <div className="font-mono tabular-nums" style={{ fontSize: 12, fontWeight: 600 }}>
                  {c.name}
                </div>
                <div className="font-mono tabular-nums text-ink-3" style={{ fontSize: 10, marginTop: 2 }}>
                  {c.parent ? `SUB OF ${c.parent} • ` : ''}
                  {c.custom ? 'CUSTOM' : 'DEFAULT'} • {usage(c.name)} ENTRIES
                  {!c.active ? ' • DISABLED' : ''}
                </div>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" title="Edit category" onClick={() => openEdit(c)}>
                <Pencil size={12} />
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                title={c.active ? 'Disable (history is kept)' : 'Enable'}
                onClick={() => onToggleActive(c.id)}
              >
                {c.active ? <Eye size={12} /> : <EyeOff size={12} />}
              </button>
            </div>
          ))}
        </div>
      </section>
    );
  };

  const parentOptions = categories.filter(
    (c) => c.type === type && !c.parent && c.id !== editingId
  );

  return (
    <>
      <div className="notice font-mono tabular-nums" style={{ marginBottom: 16 }}>
        DISABLING A CATEGORY HIDES IT FROM NEW ENTRIES. EXISTING TRANSACTIONS KEEP THEIR CATEGORY.
      </div>
      <div className="grid-equal-2">
        {renderGroup('EXPENSE', 'EXPENSE CATEGORIES')}
        {renderGroup('INCOME', 'INCOME CATEGORIES')}
      </div>

      {open && (
        <div className="modal-backdrop" onClick={() => setOpen(false)}>
          <div className="drawer" onClick={(e) => e.stopPropagation()}>
            <div>
              <div className="drawer-head">
                <div>
                  <div className="font-mono tabular-nums" style={{ fontSize: 10, color: 'var(--volt)', letterSpacing: '0.14em' }}>
                    CATEGORIES // {editingId ? 'EDIT' : 'NEW'}
                  </div>
                  <div className="font-display uppercase tracking-[0.03em]" style={{ fontSize: 24, fontWeight: 800, marginTop: 2 }}>
                    {editingId ? 'EDIT CATEGORY' : 'CREATE CATEGORY'}
                  </div>
                </div>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(false)}>
                  <X size={14} />
                </button>
              </div>
              <form id="category-form" className="drawer-body" onSubmit={submit}>
                <div className="field">
                  <label className="field-label">CATEGORY NAME</label>
                  <input
                    className="input"
                    placeholder="e.g. Pets"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      setError(null);
                    }}
                    required
                    autoFocus
                  />
                </div>
                <div className="field-row">
                  <div className="field">
                    <label className="field-label">FLOW</label>
                    <Select
                      className="select input-mono"
                      value={type}
                      disabled={Boolean(editingId)}
                      onChange={(e) => {
                        setType(e.target.value as TransactionType);
                        setParent('');
                      }}
                    >
                      <option value="EXPENSE">EXPENSE</option>
                      <option value="INCOME">INCOME</option>
                    </Select>
                  </div>
                  <div className="field">
                    <label className="field-label">PARENT (OPTIONAL)</label>
                    <Select
                      className="select input-mono"
                      value={parent}
                      onChange={(e) => setParent(e.target.value)}
                    >
                      <option value="">NONE — TOP LEVEL</option>
                      {parentOptions.map((c) => (
                        <option key={c.id} value={c.name}>
                          {c.name}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>
                <div className="field">
                  <label className="field-label">MARKER COLOR</label>
                  <div style={{ display: 'flex', gap: 8 }}>
                    {COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        className={`swatch-btn ${color === c ? 'active' : ''}`}
                        onClick={() => setColor(c)}
                        aria-label={c}
                      >
                        <span className={`category-swatch swatch-${c}`} />
                        <span className="font-mono tabular-nums" style={{ fontSize: 10 }}>
                          {c.toUpperCase()}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
                {error && <div className="notice notice-vermilion font-mono tabular-nums">{error}</div>}
              </form>
            </div>
            <div className="drawer-foot">
              <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>
                CANCEL
              </button>
              <button type="submit" form="category-form" className="btn btn-primary">
                {editingId ? 'SAVE CATEGORY' : 'CREATE CATEGORY'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
