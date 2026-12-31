import { Download, Edit2, Plus, Printer, Receipt, X } from 'lucide-react';
import { Firm, Language, MemberSummary, Transaction, TransactionType } from '../types';
import { getPaymentModeLabel, getRoleLabel, getTypeLabel, TRANSLATIONS } from '../lib/i18n';
import { downloadCSV, formatDateDisplay, formatINR, formatMonthLabel } from '../lib/format';

interface PassbookDrawerProps {
  memberSummary: MemberSummary | null;
  firm: Firm;
  transactions: Transaction[];
  language: Language;
  onClose: () => void;
  onQuickEntry: (memberId: string, type: TransactionType, amount?: number) => void;
  onViewReceipt: (tx: Transaction) => void;
  onEditMember: () => void;
}

export function PassbookDrawer({
  memberSummary,
  firm,
  transactions,
  language,
  onClose,
  onQuickEntry,
  onViewReceipt,
  onEditMember,
}: PassbookDrawerProps) {
  if (!memberSummary) return null;
  const t = TRANSLATIONS[language];
  const { member } = memberSummary;

  const memberTx = transactions
    .filter((tx) => tx.memberId === member.id)
    .sort((a, b) => (a.date === b.date ? b.id.localeCompare(a.id) : b.date.localeCompare(a.date)));

  const handleExport = () => {
    downloadCSV(
      `${firm.name.replace(/\s+/g, '_')}_${member.memberCode}_passbook.csv`,
      ['Receipt No', 'Date', 'Month', 'Type', 'Amount (INR)', 'Mode', 'Reference', 'Witness', 'Status', 'Note'],
      memberTx.map((tx) => [
        tx.receiptNo ?? '',
        tx.date,
        tx.month,
        tx.type,
        tx.amount,
        tx.paymentMode,
        tx.referenceNo,
        tx.guarantorName ?? '',
        tx.status,
        tx.note,
      ])
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[1px]">
      <div className="w-full max-w-xl bg-white h-full border-l border-slate-200 flex flex-col print-full">
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-200 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs text-slate-500 font-mono">
              {member.memberCode} · {getRoleLabel(member.role, language)}
              {member.phone ? ` · ${member.phone}` : ''}
            </p>
            <h2 className="text-xl font-bold text-slate-900 truncate mt-0.5">{member.name}</h2>
            <p className="text-xs text-slate-500 mt-1">
              Joined {formatDateDisplay(member.joinedDate)}
            </p>
          </div>
          <div className="flex items-center gap-1 shrink-0 no-print">
            <button
              type="button"
              onClick={onEditMember}
              className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg"
              title={t.edit}
            >
              <Edit2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg"
              aria-label={t.close}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-y sm:divide-y-0 divide-slate-200 border-b border-slate-200 bg-slate-50/70">
          <div className="px-4 py-3.5">
            <p className="text-xs text-slate-500">{t.totalSaved}</p>
            <p className="font-mono text-sm font-semibold text-emerald-700 tabular-nums mt-0.5">
              {formatINR(memberSummary.totalSaved)}
            </p>
          </div>
          <div className="px-4 py-3.5">
            <p className="text-xs text-slate-500">{t.totalWithdrawn}</p>
            <p className="font-mono text-sm font-semibold text-slate-900 tabular-nums mt-0.5">
              {formatINR(memberSummary.totalWithdrawn)}
            </p>
          </div>
          <div className="px-4 py-3.5">
            <p className="text-xs text-slate-500">{t.pendingDue}</p>
            <p className={`font-mono text-sm font-semibold tabular-nums mt-0.5 ${memberSummary.pendingDue > 0 ? 'text-red-700' : 'text-slate-500'}`}>
              {formatINR(memberSummary.pendingDue)}
            </p>
          </div>
          <div className="px-4 py-3.5">
            <p className="text-xs text-slate-500">{t.netBalance}</p>
            <p className="font-mono text-sm font-semibold text-teal-800 tabular-nums mt-0.5">
              {formatINR(memberSummary.netBalance)}
            </p>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="px-6 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 no-print">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onQuickEntry(member.id, 'deposit')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
            >
              <Plus className="w-3.5 h-3.5" />
              {t.deposit}
            </button>
            <button
              type="button"
              onClick={() => onQuickEntry(member.id, 'withdrawal')}
              className="px-3 py-1.5 text-xs font-medium text-red-700 bg-white border border-red-200 hover:bg-red-50 rounded-lg"
            >
              {t.withdrawal}
            </button>
            {memberSummary.pendingDue > 0 && (
              <button
                type="button"
                onClick={() => onQuickEntry(member.id, 'repayment', memberSummary.pendingDue)}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg"
              >
                {t.repayment}
              </button>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-200 rounded-lg"
            >
              <Download className="w-3.5 h-3.5" />
              CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-200 rounded-lg"
            >
              <Printer className="w-3.5 h-3.5" />
              Print
            </button>
          </div>
        </div>

        {/* Passbook Entries */}
        <div className="flex-1 overflow-y-auto">
          {memberTx.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm font-medium text-slate-700">{t.noEntries}</p>
              <p className="text-xs text-slate-500 mt-1">Record a deposit or withdrawal for {member.name}.</p>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-white border-b border-slate-200 text-xs text-slate-500">
                <tr>
                  <th className="text-left font-medium px-6 py-2.5">Date / Month</th>
                  <th className="text-left font-medium px-3 py-2.5">Type / Note</th>
                  <th className="text-right font-medium px-4 py-2.5">Amount</th>
                  <th className="text-right font-medium px-5 py-2.5 no-print">Slip</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {memberTx.map((tx) => {
                  const isOut = tx.type === 'withdrawal' || tx.type === 'dividend';
                  const isVoid = tx.status === 'voided';
                  return (
                    <tr key={tx.id} className={isVoid ? 'opacity-50 line-through' : 'hover:bg-slate-50/60'}>
                      <td className="px-6 py-3 whitespace-nowrap">
                        <p className="font-mono text-xs text-slate-900">{formatDateDisplay(tx.date)}</p>
                        <p className="text-xs text-slate-500">{formatMonthLabel(tx.month)}</p>
                      </td>
                      <td className="px-3 py-3">
                        <p className="text-xs font-medium text-slate-900">
                          {getTypeLabel(tx.type, language)}
                          <span className="text-slate-400 font-normal"> · {getPaymentModeLabel(tx.paymentMode, language)}</span>
                        </p>
                        {(tx.note || tx.referenceNo || tx.guarantorName) && (
                          <p className="text-xs text-slate-500 mt-0.5 truncate max-w-[180px]">
                            {tx.note || tx.referenceNo || `Witness: ${tx.guarantorName}`}
                          </p>
                        )}
                      </td>
                      <td className={`px-4 py-3 text-right font-mono text-sm font-semibold tabular-nums whitespace-nowrap ${isVoid ? 'text-slate-400' : isOut ? 'text-red-700' : 'text-emerald-700'}`}>
                        {isOut ? '-' : '+'}{formatINR(tx.amount)}
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap no-print">
                        <button
                          type="button"
                          onClick={() => onViewReceipt(tx)}
                          className="p-1 text-teal-700 hover:bg-teal-50 rounded"
                          title={t.viewReceipt}
                        >
                          <Receipt className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
