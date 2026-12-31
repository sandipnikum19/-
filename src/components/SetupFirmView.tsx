import React, { useState } from 'react';
import { Plus, Trash2, Users } from 'lucide-react';
import { Language, MemberRole } from '../types';
import { TRANSLATIONS } from '../lib/i18n';
import { addMembersBatch, createFirm } from '../lib/firestoreService';
import { getTodayDate } from '../lib/format';

interface SetupFirmViewProps {
  ownerId: string;
  language: Language;
  onComplete: () => Promise<void>;
}

interface DraftMemberRow {
  key: string;
  code: string;
  name: string;
  phone: string;
  role: MemberRole;
}

const DEFAULT_QUICK_AMOUNTS = [500, 1000, 2000, 5000];

function buildInitialRows(count = 15): DraftMemberRow[] {
  return Array.from({ length: count }, (_, idx) => ({
    key: `row_${idx + 1}`,
    code: `M-${String(idx + 1).padStart(2, '0')}`,
    name: `Member ${idx + 1}`,
    phone: '',
    role: idx === 0 ? 'President' : idx === 1 ? 'Treasurer' : idx === 2 ? 'Secretary' : 'Member',
  }));
}

export function SetupFirmView({ ownerId, language, onComplete }: SetupFirmViewProps) {
  const t = TRANSLATIONS[language];
  const [firmName, setFirmName] = useState('जय माता दि सहायता निधी');
  const [fyStartMonth, setFyStartMonth] = useState('4');
  const [includeMembers, setIncludeMembers] = useState(true);
  const [rows, setRows] = useState<DraftMemberRow[]>(() => buildInitialRows(15));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const updateRow = (key: string, patch: Partial<DraftMemberRow>) => {
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  };

  const addRow = () => {
    const nextNum = rows.length + 1;
    setRows((prev) => [
      ...prev,
      {
        key: `row_${Date.now()}_${nextNum}`,
        code: `M-${String(nextNum).padStart(2, '0')}`,
        name: `Member ${nextNum}`,
        phone: '',
        role: 'Member',
      },
    ]);
  };

  const removeRow = (key: string) => {
    setRows((prev) => prev.filter((r) => r.key !== key));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmed = firmName.trim();
    if (!trimmed) {
      setError('Please enter your firm name.');
      return;
    }
    setSaving(true);
    try {
      const firm = await createFirm({
        name: trimmed,
        savingsTiers: DEFAULT_QUICK_AMOUNTS,
        defaultInterestRate: 0,
        fyStartMonth: Number(fyStartMonth) || 4,
        ownerId,
      });

      if (includeMembers) {
        const validRows = rows.filter((r) => r.name.trim().length > 0);
        if (validRows.length > 0) {
          const today = getTodayDate();
          await addMembersBatch(
            validRows.map((r, i) => ({
              firmId: firm.id,
              ownerId,
              memberCode: r.code || `M-${String(i + 1).padStart(2, '0')}`,
              name: r.name.trim(),
              phone: r.phone.trim(),
              role: r.role,
              // Stored only for schema compatibility; deposits are completely flexible
              monthlyCommitment: 500,
              joinedDate: today,
            }))
          );
        }
      }

      await onComplete();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create firm. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4 sm:px-6">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-teal-700">{t.appName}</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">{t.createFirmTitle}</h1>
          <p className="text-sm text-slate-600 max-w-2xl">{t.createFirmSubtitle}</p>
        </div>

        <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-6 border-b border-slate-200 grid sm:grid-cols-12 gap-5">
            <div className="sm:col-span-8">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">{t.firmName}</label>
              <input
                type="text"
                value={firmName}
                onChange={(e) => setFirmName(e.target.value)}
                maxLength={80}
                required
                placeholder="उदा. जय माता दि सहायता निधी"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/25 focus:border-teal-700"
              />
            </div>
            <div className="sm:col-span-4">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">{t.fyStart}</label>
              <select
                value={fyStartMonth}
                onChange={(e) => setFyStartMonth(e.target.value)}
                className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/25 focus:border-teal-700"
              >
                <option value="1">January</option>
                <option value="4">April (India FY)</option>
              </select>
            </div>
          </div>

          <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
            <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeMembers}
                onChange={(e) => setIncludeMembers(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
              />
              <Users className="w-4 h-4 text-slate-500" />
              <span className="text-sm font-medium text-slate-900">
                Add {rows.length} members right now (flexible deposits — no fixed amount)
              </span>
            </label>
          </div>

          {includeMembers && (
            <div className="max-h-[400px] overflow-y-auto divide-y divide-slate-100">
              {rows.map((row) => (
                <div
                  key={row.key}
                  className="px-6 py-2.5 grid grid-cols-12 gap-2.5 items-center hover:bg-slate-50/60"
                >
                  <div className="col-span-2 sm:col-span-2">
                    <input
                      type="text"
                      value={row.code}
                      onChange={(e) => updateRow(row.key, { code: e.target.value })}
                      maxLength={20}
                      className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-200 rounded-md focus:outline-none focus:border-teal-600"
                    />
                  </div>
                  <div className="col-span-5 sm:col-span-4">
                    <input
                      type="text"
                      value={row.name}
                      onChange={(e) => updateRow(row.key, { name: e.target.value })}
                      maxLength={80}
                      placeholder="Registered full name"
                      className="w-full px-2.5 py-1.5 text-sm border border-slate-200 rounded-md focus:outline-none focus:border-teal-600"
                    />
                  </div>
                  <div className="hidden sm:block sm:col-span-3">
                    <input
                      type="tel"
                      value={row.phone}
                      onChange={(e) => updateRow(row.key, { phone: e.target.value })}
                      maxLength={20}
                      placeholder="Mobile (optional)"
                      className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-200 rounded-md focus:outline-none focus:border-teal-600"
                    />
                  </div>
                  <div className="col-span-4 sm:col-span-2">
                    <select
                      value={row.role}
                      onChange={(e) => updateRow(row.key, { role: e.target.value as MemberRole })}
                      className="w-full px-2 py-1.5 text-xs border border-slate-200 rounded-md bg-white focus:outline-none focus:border-teal-600"
                    >
                      <option value="Member">Member</option>
                      <option value="President">President</option>
                      <option value="Treasurer">Treasurer</option>
                      <option value="Secretary">Secretary</option>
                    </select>
                  </div>
                  <div className="col-span-1 text-right">
                    <button
                      type="button"
                      onClick={() => removeRow(row.key)}
                      title="Remove row"
                      className="p-1.5 text-slate-400 hover:text-red-600 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="px-6 py-4 border-t border-slate-200 bg-white flex flex-wrap items-center justify-between gap-4">
            <div>
              {includeMembers && (
                <button
                  type="button"
                  onClick={addRow}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 hover:text-teal-800"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add another member row
                </button>
              )}
              {error && <p className="text-xs text-red-700 font-medium mt-1">{error}</p>}
            </div>

            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors"
            >
              {saving ? 'Creating Firm...' : t.createFirmBtn}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
