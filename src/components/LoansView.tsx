import { useMemo, useState } from 'react';
import { Download, MessageCircle, Plus, Receipt, Send } from 'lucide-react';
import { Firm, Language, MemberSummary, Transaction, TransactionType } from '../types';
import { TRANSLATIONS } from '../lib/i18n';
import { downloadCSV, formatDateDisplay, formatINR, formatMonthLabel } from '../lib/format';
import {
  buildMonthlyWithdrawalsMessage,
  buildWithdrawalReminderMessage,
} from '../lib/whatsapp';
import { WhatsAppBroadcastModal } from './WhatsAppBroadcastModal';

interface LoansViewProps {
  firm: Firm;
  memberSummaries: MemberSummary[];
  transactions: Transaction[];
  selectedMonth: string;
  availableBalance: number;
  language: Language;
  onQuickEntry: (memberId?: string, type?: TransactionType, amount?: number) => void;
  onOpenPassbook: (memberId: string) => void;
  onViewReceipt: (tx: Transaction) => void;
}

export function LoansView({
  firm,
  memberSummaries,
  transactions,
  selectedMonth,
  availableBalance,
  language,
  onQuickEntry,
  onOpenPassbook,
  onViewReceipt,
}: LoansViewProps) {
  const t = TRANSLATIONS[language];
  const [filter, setFilter] = useState<'active' | 'all' | 'history'>('active');
  const [waModalOpen, setWaModalOpen] = useState(false);
  const [reminderTarget, setReminderTarget] = useState<MemberSummary | null>(null);

  const monthlyReportMessage = useMemo(
    () =>
      buildMonthlyWithdrawalsMessage({
        firm,
        month: selectedMonth,
        transactions,
        availableBalance,
      }),
    [firm, selectedMonth, transactions, availableBalance]
  );

  const reminderMessage = useMemo(
    () =>
      reminderTarget
        ? buildWithdrawalReminderMessage({ firm, memberSummary: reminderTarget })
        : '',
    [firm, reminderTarget]
  );

  const activeBorrowers = useMemo(
    () =>
      memberSummaries
        .filter((ms) => ms.pendingDue > 0)
        .sort((a, b) => b.pendingDue - a.pendingDue),
    [memberSummaries]
  );

  const settledBorrowers = useMemo(
    () => memberSummaries.filter((ms) => ms.totalWithdrawn > 0 && ms.pendingDue === 0),
    [memberSummaries]
  );

  const displayedBorrowers = filter === 'active' ? activeBorrowers : [...activeBorrowers, ...settledBorrowers];

  const withdrawalHistory = useMemo(
    () =>
      transactions
        .filter((tx) => tx.type === 'withdrawal')
        .sort((a, b) => (a.date === b.date ? b.id.localeCompare(a.id) : b.date.localeCompare(a.date))),
    [transactions]
  );

  const totals = useMemo(() => {
    const totalGiven = memberSummaries.reduce((s, m) => s + m.totalWithdrawn, 0);
    const totalRepaid = memberSummaries.reduce((s, m) => s + m.totalRepaid, 0);
    const pendingDue = activeBorrowers.reduce((s, m) => s + m.pendingDue, 0);
    const overdueCount = activeBorrowers.filter((m) => m.isOverdue).length;
    return { totalGiven, totalRepaid, pendingDue, overdueCount };
  }, [activeBorrowers, memberSummaries]);

  const handleExportCSV = () => {
    downloadCSV(
      `${firm.name.replace(/\s+/g, '_')}_withdrawals_register.csv`,
      [
        'Code',
        'Registered Member Name',
        'Total Withdrawn',
        'Repaid',
        'Pending Due',
        'Last Withdrawal Date',
        'Return Due Date',
        'Guarantor / Witness',
        'Last Purpose',
      ],
      displayedBorrowers.map((ms) => [
        ms.member.memberCode,
        ms.member.name,
        ms.totalWithdrawn,
        ms.totalRepaid,
        ms.pendingDue,
        ms.lastWithdrawalDate,
        ms.nextDueDate,
        ms.lastWithdrawalGuarantor,
        ms.lastWithdrawalNote,
      ])
    );
  };

  return (
    <div className="space-y-6">
      {/* KPI Summary (Interest-free) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">
            {language === 'mr' ? 'एकूण दिलेली उचल' : 'Total Withdrawn'}
          </p>
          <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums mt-2">
            {formatINR(totals.totalGiven)}
          </p>
          <p className="text-xs text-slate-500 mt-1.5">
            {withdrawalHistory.filter((w) => w.status === 'completed').length} entries recorded
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">
            {language === 'mr' ? 'एकूण परतफेड' : 'Total Repaid'}
          </p>
          <p className="font-mono text-2xl font-semibold text-emerald-700 tabular-nums mt-2">
            {formatINR(totals.totalRepaid)}
          </p>
          <p className="text-xs text-slate-500 mt-1.5">
            {settledBorrowers.length} {language === 'mr' ? 'सदस्य पूर्ण परतफेड' : 'fully settled'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">
            {language === 'mr' ? 'एकूण येणे बाकी' : 'Pending Due Balance'}
          </p>
          <p className={`font-mono text-2xl font-semibold tabular-nums mt-2 ${totals.pendingDue > 0 ? 'text-red-700' : 'text-slate-900'}`}>
            {formatINR(totals.pendingDue)}
          </p>
          <p className="text-xs text-slate-500 mt-1.5">
            {activeBorrowers.length} {language === 'mr' ? 'सदस्यांकडे बाकी' : 'members pending'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">
            {language === 'mr' ? 'मुदत संपलेल्या उचली' : 'Overdue Returns'}
          </p>
          <p className={`font-mono text-2xl font-semibold tabular-nums mt-2 ${totals.overdueCount > 0 ? 'text-amber-700' : 'text-slate-900'}`}>
            {totals.overdueCount}
          </p>
          <p className="text-xs text-slate-500 mt-1.5">Past target return date</p>
        </div>
      </div>

      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setFilter('active')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
              filter === 'active' ? 'bg-white text-slate-900' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Pending ({activeBorrowers.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
              filter === 'all' ? 'bg-white text-slate-900' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All Members ({activeBorrowers.length + settledBorrowers.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('history')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
              filter === 'history' ? 'bg-white text-slate-900' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Full Withdrawal Log ({withdrawalHistory.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setWaModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg whitespace-nowrap"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            {language === 'mr' ? 'WhatsApp अहवाल' : 'WhatsApp Report'}
          </button>
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
          >
            <Download className="w-3.5 h-3.5" />
            {t.exportCsv}
          </button>
          <button
            type="button"
            onClick={() => onQuickEntry(undefined, 'withdrawal')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg"
          >
            <Plus className="w-3.5 h-3.5" />
            {t.withdrawal}
          </button>
        </div>
      </div>

      {/* Main Content Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filter === 'history' ? (
          withdrawalHistory.length === 0 ? (
            <div className="p-12 text-center">
              <p className="text-sm font-medium text-slate-800">No withdrawals recorded yet</p>
              <p className="text-xs text-slate-500 mt-1">
                When any member withdraws money, their registered name, amount, return date, witness, and receipt appear here.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                    <th className="text-left font-medium px-5 py-3">Receipt / Date</th>
                    <th className="text-left font-medium px-4 py-3">Registered Member Name</th>
                    <th className="text-right font-medium px-4 py-3">Amount Taken</th>
                    <th className="text-left font-medium px-4 py-3">Return Date / Witness</th>
                    <th className="text-left font-medium px-4 py-3">Purpose / Handled By</th>
                    <th className="text-right font-medium px-5 py-3">Slip</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {withdrawalHistory.map((tx) => {
                    const isVoid = tx.status === 'voided';
                    return (
                      <tr key={tx.id} className={`hover:bg-slate-50/70 ${isVoid ? 'opacity-50 line-through' : ''}`}>
                        <td className="px-5 py-3 whitespace-nowrap">
                          <p className="font-mono text-xs font-medium text-slate-900">{tx.receiptNo || '—'}</p>
                          <p className="font-mono text-xs text-slate-500">{formatDateDisplay(tx.date)}</p>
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
                            <span className="font-mono text-xs text-slate-400 ml-1.5">{tx.memberCode}</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-red-700 whitespace-nowrap">
                          {formatINR(tx.amount)}
                        </td>
                        <td className="px-4 py-3 text-xs whitespace-nowrap">
                          <p className="font-mono text-slate-700">{tx.dueDate ? formatDateDisplay(tx.dueDate) : 'Open'}</p>
                          {tx.guarantorName && <p className="text-slate-500">Witness: {tx.guarantorName}</p>}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600 max-w-[240px]">
                          <p className="truncate">{tx.note || '—'}</p>
                          {(tx.approvedBy || tx.handledBy) && (
                            <p className="text-[11px] text-slate-400 truncate">
                              {tx.approvedBy ? `Approved: ${tx.approvedBy}` : ''}
                              {tx.approvedBy && tx.handledBy ? ' · ' : ''}
                              {tx.handledBy ? `By: ${tx.handledBy}` : ''}
                            </p>
                          )}
                        </td>
                        <td className="px-5 py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onViewReceipt(tx)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-900"
                          >
                            <Receipt className="w-3.5 h-3.5" />
                            {t.viewReceipt}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : displayedBorrowers.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-slate-800">
              {language === 'mr' ? 'सध्या कोणाकडेही उचल बाकी नाही' : 'No pending member withdrawals'}
            </p>
            <p className="text-xs text-slate-500 mt-1 mb-4">
              Record a withdrawal with the member&apos;s registered name, return date, and witness details when needed.
            </p>
            <button
              type="button"
              onClick={() => onQuickEntry(undefined, 'withdrawal')}
              className="px-4 py-2 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg"
            >
              Record First Withdrawal
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                  <th className="text-left font-medium px-5 py-3">Registered Name</th>
                  <th className="text-right font-medium px-4 py-3">Total Withdrawn</th>
                  <th className="text-right font-medium px-4 py-3">Repaid</th>
                  <th className="text-right font-medium px-4 py-3">Pending Due</th>
                  <th className="text-left font-medium px-4 py-3">Due Date / Witness</th>
                  <th className="text-left font-medium px-4 py-3">Last Purpose</th>
                  <th className="text-right font-medium px-5 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {displayedBorrowers.map((ms) => (
                  <tr key={ms.member.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onOpenPassbook(ms.member.id)}
                        className="text-left group"
                      >
                        <p className="font-medium text-slate-900 group-hover:text-teal-700">
                          {ms.member.name}
                        </p>
                        <p className="font-mono text-xs text-slate-400">
                          {ms.member.memberCode}
                          {ms.lastWithdrawalDate ? ` · Last: ${formatDateDisplay(ms.lastWithdrawalDate)}` : ''}
                        </p>
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {formatINR(ms.totalWithdrawn)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-emerald-700 whitespace-nowrap">
                      {ms.totalRepaid > 0 ? formatINR(ms.totalRepaid) : '—'}
                    </td>
                    <td className={`px-4 py-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${ms.pendingDue > 0 ? 'text-red-700' : 'text-emerald-700'}`}>
                      {ms.pendingDue > 0 ? formatINR(ms.pendingDue) : 'Settled'}
                    </td>
                    <td className="px-4 py-3 text-xs whitespace-nowrap">
                      {ms.nextDueDate ? (
                        <p className={`font-mono ${ms.isOverdue ? 'text-red-700 font-semibold' : 'text-slate-700'}`}>
                          {formatDateDisplay(ms.nextDueDate)}
                          {ms.isOverdue ? ' · Overdue' : ''}
                        </p>
                      ) : (
                        <p className="text-slate-400">—</p>
                      )}
                      {ms.lastWithdrawalGuarantor && (
                        <p className="text-slate-500">Witness: {ms.lastWithdrawalGuarantor}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500 truncate max-w-[180px]">
                      {ms.lastWithdrawalNote || '—'}
                    </td>
                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      {ms.pendingDue > 0 ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setReminderTarget(ms)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded-md"
                            title="Send WhatsApp return reminder"
                          >
                            <Send className="w-3 h-3" />
                            {language === 'mr' ? 'रिमाइंडर' : 'Remind'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onQuickEntry(ms.member.id, 'repayment', ms.pendingDue)}
                            className="px-3 py-1 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-md"
                          >
                            {language === 'mr' ? 'परत जमा' : 'Return'}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onOpenPassbook(ms.member.id)}
                          className="text-xs text-teal-700 hover:underline font-medium"
                        >
                          {t.passbook}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <WhatsAppBroadcastModal
        open={waModalOpen}
        onClose={() => setWaModalOpen(false)}
        title={`${formatMonthLabel(selectedMonth, true)} — काढलेल्या पैशांचा WhatsApp अहवाल`}
        subtitle="या महिन्यात कोणी-कोणी पैसे काढले याची माहिती सर्व सदस्यांना पाठवा"
        message={monthlyReportMessage}
        members={memberSummaries.map((ms) => ms.member)}
        groupUrl={firm.whatsappGroupUrl}
      />

      <WhatsAppBroadcastModal
        open={Boolean(reminderTarget)}
        onClose={() => setReminderTarget(null)}
        title={language === 'mr' ? 'परतफेड रिमाइंडर पाठवा' : 'Send Return Reminder'}
        subtitle={
          reminderTarget
            ? `${reminderTarget.member.name} (${reminderTarget.member.memberCode}) · ${formatINR(reminderTarget.pendingDue)}`
            : undefined
        }
        message={reminderMessage}
        members={reminderTarget ? [reminderTarget.member] : []}
        highlightMemberId={reminderTarget?.member.id}
        groupUrl={firm.whatsappGroupUrl}
      />
    </div>
  );
}
