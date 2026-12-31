import { useMemo, useState } from 'react';
import { Ban, Download, Image as ImageIcon, Plus, Receipt, Search } from 'lucide-react';
import { Firm, Language, MemberSummary, Transaction, TransactionType } from '../types';
import { getPaymentModeLabel, getTypeLabel, TRANSLATIONS } from '../lib/i18n';
import { voidTransaction } from '../lib/firestoreService';
import { downloadCSV, formatDateDisplay, formatINR, formatMonthLabel } from '../lib/format';

interface EntriesViewProps {
  firm: Firm;
  transactions: Transaction[];
  memberSummaries: MemberSummary[];
  language: Language;
  onNewEntry: (memberId?: string, type?: TransactionType) => void;
  onOpenPassbook: (memberId: string) => void;
  onViewReceipt: (tx: Transaction) => void;
  onSaved: (message: string) => void;
}

export function EntriesView({
  firm,
  transactions,
  memberSummaries,
  language,
  onNewEntry,
  onOpenPassbook,
  onViewReceipt,
  onSaved,
}: EntriesViewProps) {
  const t = TRANSLATIONS[language];
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [memberFilter, setMemberFilter] = useState<string>('all');
  const [monthFilter, setMonthFilter] = useState<string>('');
  const [voidTarget, setVoidTarget] = useState<Transaction | null>(null);
  const [voidReason, setVoidReason] = useState('');
  const [voiding, setVoiding] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      if (memberFilter !== 'all' && tx.memberId !== memberFilter) return false;
      if (monthFilter && tx.month !== monthFilter) return false;
      if (q) {
        const hit =
          tx.memberName.toLowerCase().includes(q) ||
          (tx.memberCode ?? '').toLowerCase().includes(q) ||
          (tx.receiptNo ?? '').toLowerCase().includes(q) ||
          (tx.guarantorName ?? '').toLowerCase().includes(q) ||
          (tx.approvedBy ?? '').toLowerCase().includes(q) ||
          (tx.handledBy ?? '').toLowerCase().includes(q) ||
          tx.note.toLowerCase().includes(q) ||
          tx.referenceNo.toLowerCase().includes(q) ||
          tx.paymentMode.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [transactions, search, typeFilter, memberFilter, monthFilter]);

  const filteredTotals = useMemo(() => {
    let inflow = 0;
    let outflow = 0;
    for (const tx of filtered) {
      if (tx.status !== 'completed') continue;
      if (tx.type === 'withdrawal' || tx.type === 'dividend') outflow += tx.amount;
      else inflow += tx.amount;
    }
    return { inflow, outflow };
  }, [filtered]);

  const handleConfirmVoid = async () => {
    if (!voidTarget) return;
    setVoiding(true);
    try {
      const note = voidReason.trim() || `Voided: ${voidTarget.note || 'correction'}`;
      await voidTransaction(firm.id, voidTarget.id, note);
      setVoidTarget(null);
      setVoidReason('');
      onSaved('Entry voided and excluded from balance totals.');
    } finally {
      setVoiding(false);
    }
  };

  const handleExport = () => {
    downloadCSV(
      `${firm.name.replace(/\s+/g, '_')}_ledger_entries.csv`,
      [
        'Receipt No',
        'Date',
        'Month',
        'Member Code',
        'Registered Name',
        'Type',
        'Amount (INR)',
        'Due Date',
        'Guarantor / Witness',
        'Approved By',
        'Handled By',
        'Payment Mode',
        'Reference',
        'Status',
        'Note',
      ],
      filtered.map((tx) => [
        tx.receiptNo ?? '',
        tx.date,
        tx.month,
        tx.memberCode ?? '',
        tx.memberName,
        tx.type,
        tx.amount,
        tx.dueDate ?? '',
        tx.guarantorName ?? '',
        tx.approvedBy ?? '',
        tx.handledBy ?? '',
        tx.paymentMode,
        tx.referenceNo,
        tx.status,
        tx.note,
      ])
    );
  };

  return (
    <div className="space-y-5">
      {/* Filter Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.searchEntries}
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-teal-700"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={memberFilter}
              onChange={(e) => setMemberFilter(e.target.value)}
              className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
            >
              <option value="all">All Members</option>
              {memberSummaries.map((ms) => (
                <option key={ms.member.id} value={ms.member.id}>
                  {ms.member.memberCode} · {ms.member.name}
                </option>
              ))}
            </select>

            <input
              type="month"
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              className="px-3 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-lg"
            />
            {monthFilter && (
              <button
                type="button"
                onClick={() => setMonthFilter('')}
                className="text-xs text-slate-500 hover:text-slate-800 px-1"
              >
                Clear
              </button>
            )}

            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              <Download className="w-3.5 h-3.5" />
              {t.exportCsv}
            </button>
            <button
              type="button"
              onClick={() => onNewEntry()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
            >
              <Plus className="w-3.5 h-3.5" />
              {t.newEntry}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['all', 'deposit', 'withdrawal', 'repayment', 'dividend'] as const).map((typeKey) => (
              <button
                key={typeKey}
                type="button"
                onClick={() => setTypeFilter(typeKey)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap ${
                  typeFilter === typeKey ? 'bg-white text-slate-900' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {typeKey === 'all' ? t.all : getTypeLabel(typeKey, language)}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-4 text-xs text-slate-600">
            <span>
              Inflow: <strong className="font-mono text-emerald-700 tabular-nums">+{formatINR(filteredTotals.inflow)}</strong>
            </span>
            <span>
              Outflow: <strong className="font-mono text-red-700 tabular-nums">-{formatINR(filteredTotals.outflow)}</strong>
            </span>
          </div>
        </div>
      </div>

      {/* Inline Void Confirmation */}
      {voidTarget && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1 flex-1 min-w-[240px]">
            <p className="text-sm font-medium text-red-900">
              Void {getTypeLabel(voidTarget.type, language)} of{' '}
              <span className="font-mono">{formatINR(voidTarget.amount)}</span> for {voidTarget.memberName}?
            </p>
            <input
              type="text"
              value={voidReason}
              onChange={(e) => setVoidReason(e.target.value)}
              maxLength={200}
              placeholder="Reason for voiding (optional)"
              className="w-full max-w-md px-3 py-1.5 text-xs bg-white border border-red-200 rounded-lg"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setVoidTarget(null)}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg"
            >
              {t.cancel}
            </button>
            <button
              type="button"
              disabled={voiding}
              onClick={handleConfirmVoid}
              className="px-4 py-1.5 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg disabled:opacity-60"
            >
              {voiding ? 'Voiding...' : t.voidEntry}
            </button>
          </div>
        </div>
      )}

      {/* Entries Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-slate-800">{t.noEntries}</p>
            <p className="text-xs text-slate-500 mt-1 mb-4">{t.noEntriesHint}</p>
            <button
              type="button"
              onClick={() => onNewEntry()}
              className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
            >
              {t.newEntry}
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                  <th className="text-left font-medium px-5 py-3">Date / Receipt</th>
                  <th className="text-left font-medium px-4 py-3">Registered Name</th>
                  <th className="text-left font-medium px-4 py-3">Type / Terms</th>
                  <th className="text-left font-medium px-4 py-3">Mode / Handled By</th>
                  <th className="text-left font-medium px-4 py-3">Note / Witness</th>
                  <th className="text-right font-medium px-4 py-3">Amount</th>
                  <th className="text-right font-medium px-5 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((tx) => {
                  const isOut = tx.type === 'withdrawal' || tx.type === 'dividend';
                  const isVoid = tx.status === 'voided';
                  return (
                    <tr key={tx.id} className={`hover:bg-slate-50/70 ${isVoid ? 'opacity-50' : ''}`}>
                      <td className="px-5 py-3 whitespace-nowrap">
                        <p className={`font-mono text-xs text-slate-900 ${isVoid ? 'line-through' : ''}`}>
                          {formatDateDisplay(tx.date)}
                        </p>
                        <p className="font-mono text-[11px] text-slate-400">
                          {tx.receiptNo || formatMonthLabel(tx.month)}
                        </p>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onOpenPassbook(tx.memberId)}
                          className="font-medium text-slate-900 hover:text-teal-700"
                        >
                          {tx.memberName}
                        </button>
                        {tx.memberCode && (
                          <p className="font-mono text-[11px] text-slate-400">{tx.memberCode}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className={`text-xs font-medium ${isVoid ? 'text-slate-400' : isOut ? 'text-red-700' : 'text-emerald-700'}`}>
                          {getTypeLabel(tx.type, language)}
                        </span>
                        {isVoid && <span className="text-xs text-slate-500 ml-1.5">· {t.voided}</span>}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-xs text-slate-600">
                        <p>{getPaymentModeLabel(tx.paymentMode, language)}{tx.referenceNo ? ` · ${tx.referenceNo}` : ''}</p>
                        {tx.handledBy && <p className="text-[11px] text-slate-400">By: {tx.handledBy}</p>}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500 max-w-[220px]">
                        <p className="truncate">{tx.note || '—'}</p>
                        {(tx.guarantorName || tx.approvedBy) && (
                          <p className="text-[11px] text-slate-400 truncate">
                            {tx.approvedBy ? `Approved: ${tx.approvedBy}` : ''}
                            {tx.approvedBy && tx.guarantorName ? ' · ' : ''}
                            {tx.guarantorName ? `Witness: ${tx.guarantorName}` : ''}
                          </p>
                        )}
                      </td>
                      <td className={`px-4 py-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${isVoid ? 'line-through text-slate-400' : isOut ? 'text-red-700' : 'text-emerald-700'}`}>
                        {isOut ? '-' : '+'}{formatINR(tx.amount)}
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => onViewReceipt(tx)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-900"
                          >
                            {tx.proofImage ? <ImageIcon className="w-3.5 h-3.5" /> : <Receipt className="w-3.5 h-3.5" />}
                            {tx.proofImage ? (language === 'mr' ? 'पावती/फोटो' : 'Slip/Proof') : t.viewReceipt}
                          </button>
                          {!isVoid && (
                            <button
                              type="button"
                              onClick={() => {
                                setVoidTarget(tx);
                                setVoidReason('');
                              }}
                              className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-red-700"
                              title={t.voidEntry}
                            >
                              <Ban className="w-3.5 h-3.5" />
                              Void
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
