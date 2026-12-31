import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, MessageCircle } from 'lucide-react';
import { Firm, Language, MemberSummary, Transaction, TransactionType } from '../types';
import { TRANSLATIONS } from '../lib/i18n';
import { buildMemberMonthMatrix } from '../lib/calculations';
import { buildMonthlyWithdrawalsMessage } from '../lib/whatsapp';
import { WhatsAppBroadcastModal } from './WhatsAppBroadcastModal';
import {
  downloadCSV,
  formatINR,
  formatMonthLabel,
  formatShortINR,
  getFinancialYearMonths,
  shiftMonth,
} from '../lib/format';

interface MonthlySheetViewProps {
  firm: Firm;
  ownerId: string;
  recordedBy: string;
  memberSummaries: MemberSummary[];
  transactions: Transaction[];
  availableBalance: number;
  selectedMonth: string;
  onMonthChange: (m: string) => void;
  language: Language;
  onQuickEntry: (memberId: string, type: TransactionType, amount?: number) => void;
  onOpenPassbook: (memberId: string) => void;
  onSaved: (message: string) => void;
}

export function MonthlySheetView({
  firm,
  memberSummaries,
  transactions,
  availableBalance,
  selectedMonth,
  onMonthChange,
  language,
  onQuickEntry,
  onOpenPassbook,
}: MonthlySheetViewProps) {
  const t = TRANSLATIONS[language];
  const [viewMode, setViewMode] = useState<'month' | 'fy'>('month');
  const [waModalOpen, setWaModalOpen] = useState(false);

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

  const activeSummaries = useMemo(
    () => memberSummaries.filter((ms) => ms.member.status === 'active'),
    [memberSummaries]
  );

  const monthCollected = activeSummaries.reduce((sum, ms) => sum + ms.selectedMonthSaved, 0);
  const monthWithdrawn = activeSummaries.reduce((sum, ms) => sum + ms.selectedMonthWithdrawn, 0);
  const monthRepaid = activeSummaries.reduce((sum, ms) => sum + ms.selectedMonthRepaid, 0);
  const depositedCount = activeSummaries.filter((ms) => ms.selectedMonthSaved > 0).length;

  const fyMonths = useMemo(
    () => getFinancialYearMonths(selectedMonth, firm.fyStartMonth),
    [selectedMonth, firm.fyStartMonth]
  );

  const matrix = useMemo(
    () => buildMemberMonthMatrix(transactions, fyMonths),
    [transactions, fyMonths]
  );

  const handleExportMonthCSV = () => {
    if (viewMode === 'month') {
      downloadCSV(
        `${firm.name.replace(/\s+/g, '_')}_${selectedMonth}_summary.csv`,
        ['Code', 'Registered Name', 'Deposited This Month', 'Withdrawn This Month', 'Returned This Month', 'Total Pending Due'],
        activeSummaries.map((ms) => [
          ms.member.memberCode,
          ms.member.name,
          ms.selectedMonthSaved,
          ms.selectedMonthWithdrawn,
          ms.selectedMonthRepaid,
          ms.pendingDue,
        ])
      );
    } else {
      downloadCSV(
        `${firm.name.replace(/\s+/g, '_')}_FY_matrix.csv`,
        ['Code', 'Registered Name', ...fyMonths, 'FY Total Deposited'],
        activeSummaries.map((ms) => {
          const rowMap = matrix.get(ms.member.id);
          let fySum = 0;
          const cols = fyMonths.map((m) => {
            const val = rowMap?.get(m)?.saved ?? 0;
            fySum += val;
            return val;
          });
          return [ms.member.memberCode, ms.member.name, ...cols, fySum];
        })
      );
    }
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          {/* Month Switcher */}
          <div className="flex items-center border border-slate-200 rounded-lg overflow-hidden">
            <button
              type="button"
              onClick={() => onMonthChange(shiftMonth(selectedMonth, -1))}
              className="p-2 hover:bg-slate-50 text-slate-600"
              aria-label="Previous month"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-3 text-sm font-semibold text-slate-900 min-w-[130px] text-center whitespace-nowrap">
              {formatMonthLabel(selectedMonth, true)}
            </span>
            <button
              type="button"
              onClick={() => onMonthChange(shiftMonth(selectedMonth, 1))}
              className="p-2 hover:bg-slate-50 text-slate-600"
              aria-label="Next month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Segmented View Switch */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setViewMode('month')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                viewMode === 'month' ? 'bg-white text-slate-900' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {language === 'mr' ? 'मासिक तक्ता' : 'Month Summary'}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('fy')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                viewMode === 'fy' ? 'bg-white text-slate-900' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {language === 'mr' ? '१२ महिने तक्ता' : '12-Month Matrix'}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setWaModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg whitespace-nowrap"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            {language === 'mr' ? 'मासिक WhatsApp मेसेज' : 'Monthly WhatsApp Report'}
          </button>
          <button
            type="button"
            onClick={handleExportMonthCSV}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            {t.exportCsv}
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-x divide-y lg:divide-y-0 divide-slate-200 overflow-hidden">
        <div className="px-5 py-3.5">
          <p className="text-xs text-slate-500">{t.monthCollection}</p>
          <p className="font-mono text-base font-semibold text-emerald-700 tabular-nums mt-0.5">{formatINR(monthCollected)}</p>
        </div>
        <div className="px-5 py-3.5">
          <p className="text-xs text-slate-500">{language === 'mr' ? 'जमा करणारे सदस्य' : 'Members Deposited'}</p>
          <p className="font-mono text-base font-semibold text-slate-900 tabular-nums mt-0.5">
            {depositedCount} / {activeSummaries.length}
          </p>
        </div>
        <div className="px-5 py-3.5">
          <p className="text-xs text-slate-500">{t.withdrawnThisMonth}</p>
          <p className="font-mono text-base font-semibold text-red-700 tabular-nums mt-0.5">{formatINR(monthWithdrawn)}</p>
        </div>
        <div className="px-5 py-3.5">
          <p className="text-xs text-slate-500">{t.totalRepaid}</p>
          <p className="font-mono text-base font-semibold text-slate-900 tabular-nums mt-0.5">{formatINR(monthRepaid)}</p>
        </div>
      </div>

      {/* Main Register Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {activeSummaries.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-slate-800">{t.noMembers}</p>
            <p className="text-xs text-slate-500 mt-1">{t.noMembersHint}</p>
          </div>
        ) : viewMode === 'month' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                  <th className="text-left font-medium px-5 py-3">Code</th>
                  <th className="text-left font-medium px-4 py-3">
                    {language === 'mr' ? 'नोंदणीकृत नाव' : 'Registered Name'}
                  </th>
                  <th className="text-right font-medium px-4 py-3">{t.deposit}</th>
                  <th className="text-right font-medium px-4 py-3">{t.withdrawal}</th>
                  <th className="text-right font-medium px-4 py-3">{t.totalRepaid}</th>
                  <th className="text-right font-medium px-4 py-3">{t.pendingDue}</th>
                  <th className="text-right font-medium px-5 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeSummaries.map((ms) => (
                  <tr key={ms.member.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 font-mono text-xs text-slate-500 whitespace-nowrap">
                      {ms.member.memberCode}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onOpenPassbook(ms.member.id)}
                        className="font-medium text-slate-900 hover:text-teal-700"
                      >
                        {ms.member.name}
                      </button>
                    </td>
                    <td className={`px-4 py-3 text-right font-mono font-medium tabular-nums whitespace-nowrap ${ms.selectedMonthSaved > 0 ? 'text-emerald-700' : 'text-slate-300'}`}>
                      {ms.selectedMonthSaved > 0 ? formatINR(ms.selectedMonthSaved) : '—'}
                    </td>
                    <td className={`px-4 py-3 text-right font-mono tabular-nums whitespace-nowrap ${ms.selectedMonthWithdrawn > 0 ? 'text-red-700' : 'text-slate-300'}`}>
                      {ms.selectedMonthWithdrawn > 0 ? formatINR(ms.selectedMonthWithdrawn) : '—'}
                    </td>
                    <td className={`px-4 py-3 text-right font-mono tabular-nums whitespace-nowrap ${ms.selectedMonthRepaid > 0 ? 'text-slate-700' : 'text-slate-300'}`}>
                      {ms.selectedMonthRepaid > 0 ? formatINR(ms.selectedMonthRepaid) : '—'}
                    </td>
                    <td className={`px-4 py-3 text-right font-mono font-medium tabular-nums whitespace-nowrap ${ms.pendingDue > 0 ? 'text-red-700' : 'text-slate-300'}`}>
                      {ms.pendingDue > 0 ? formatINR(ms.pendingDue) : '—'}
                    </td>
                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onQuickEntry(ms.member.id, 'deposit')}
                          className="px-2.5 py-1 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-md"
                        >
                          {t.markPaid}
                        </button>
                        <button
                          type="button"
                          onClick={() => onQuickEntry(ms.member.id, 'withdrawal')}
                          className="px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-red-700 border border-slate-200 hover:border-red-200 rounded-md"
                        >
                          {t.withdrawal}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                  <th className="sticky left-0 bg-slate-50 text-left font-medium px-4 py-3 min-w-[160px] z-10 border-r border-slate-200">
                    {language === 'mr' ? 'नोंदणीकृत नाव' : 'Registered Name'}
                  </th>
                  {fyMonths.map((m) => (
                    <th key={m} className="text-right font-mono font-medium px-2.5 py-3 whitespace-nowrap">
                      {formatMonthLabel(m).split(' ')[0]}
                    </th>
                  ))}
                  <th className="text-right font-medium px-4 py-3 bg-slate-100/70">FY Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeSummaries.map((ms) => {
                  const row = matrix.get(ms.member.id);
                  let fyTotal = 0;
                  return (
                    <tr key={ms.member.id} className="hover:bg-slate-50/70">
                      <td className="sticky left-0 bg-white px-4 py-2.5 font-medium text-slate-900 border-r border-slate-200 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onOpenPassbook(ms.member.id)}
                          className="hover:text-teal-700"
                        >
                          <span className="font-mono text-slate-400 mr-1.5">{ms.member.memberCode}</span>
                          {ms.member.name}
                        </button>
                      </td>
                      {fyMonths.map((m) => {
                        const cell = row?.get(m);
                        const saved = cell?.saved ?? 0;
                        fyTotal += saved;
                        return (
                          <td
                            key={m}
                            className={`px-2.5 py-2.5 text-right font-mono tabular-nums whitespace-nowrap ${
                              saved > 0 ? 'text-emerald-700 font-medium' : 'text-slate-300'
                            }`}
                            title={`${ms.member.name} · ${formatMonthLabel(m)}: Deposited ${formatINR(saved)}${cell?.withdrawn ? `, Withdrawn ${formatINR(cell.withdrawn)}` : ''}`}
                          >
                            {saved > 0 ? formatShortINR(saved) : '—'}
                          </td>
                        );
                      })}
                      <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums text-slate-900 bg-slate-50 whitespace-nowrap">
                        {formatINR(fyTotal)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <WhatsAppBroadcastModal
        open={waModalOpen}
        onClose={() => setWaModalOpen(false)}
        title={`${formatMonthLabel(selectedMonth, true)} — मासिक WhatsApp अहवाल`}
        subtitle="या महिन्यात कोणी-कोणी पैसे काढले याची यादी सर्व सदस्यांना पाठवा"
        message={monthlyReportMessage}
        members={memberSummaries.map((ms) => ms.member)}
        groupUrl={firm.whatsappGroupUrl}
      />
    </div>
  );
}
