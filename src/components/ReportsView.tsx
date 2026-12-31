import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, MessageCircle, Printer } from 'lucide-react';
import { Firm, FirmSummary, Language, MemberSummary, MonthlyChartPoint, Transaction } from '../types';
import { TRANSLATIONS } from '../lib/i18n';
import { downloadCSV, formatDateDisplay, formatINR, formatMonthLabel, shiftMonth } from '../lib/format';
import { buildMonthlyWithdrawalsMessage } from '../lib/whatsapp';
import { WhatsAppBroadcastModal } from './WhatsAppBroadcastModal';

interface ReportsViewProps {
  firm: Firm;
  summary: FirmSummary;
  memberSummaries: MemberSummary[];
  monthlySeries: MonthlyChartPoint[];
  transactions: Transaction[];
  selectedMonth: string;
  onMonthChange: (m: string) => void;
  language: Language;
  onOpenPassbook: (memberId: string) => void;
}

export function ReportsView({
  firm,
  summary,
  memberSummaries,
  monthlySeries,
  transactions,
  selectedMonth,
  onMonthChange,
  language,
  onOpenPassbook,
}: ReportsViewProps) {
  const t = TRANSLATIONS[language];
  const [waModalOpen, setWaModalOpen] = useState(false);

  const monthWithdrawals = useMemo(
    () =>
      transactions
        .filter((tx) => tx.status === 'completed' && tx.month === selectedMonth && tx.type === 'withdrawal')
        .sort((a, b) => a.date.localeCompare(b.date)),
    [transactions, selectedMonth]
  );

  const monthlyReportMessage = useMemo(
    () =>
      buildMonthlyWithdrawalsMessage({
        firm,
        month: selectedMonth,
        transactions,
        availableBalance: summary.availableBalance,
      }),
    [firm, selectedMonth, transactions, summary.availableBalance]
  );

  const handleExportBalanceSheet = () => {
    downloadCSV(
      `${firm.name.replace(/\s+/g, '_')}_member_balance_sheet.csv`,
      [
        'Code',
        'Registered Member Name',
        'Role',
        'Total Deposited',
        'Total Withdrawn',
        'Total Returned',
        'Pending Due',
        'Payouts Received',
        'Net Balance',
      ],
      memberSummaries.map((ms) => [
        ms.member.memberCode,
        ms.member.name,
        ms.member.role,
        ms.totalSaved,
        ms.totalWithdrawn,
        ms.totalRepaid,
        ms.pendingDue,
        ms.totalDividends,
        ms.netBalance,
      ])
    );
  };

  const handleExportFullLedger = () => {
    downloadCSV(
      `${firm.name.replace(/\s+/g, '_')}_complete_ledger.csv`,
      ['Receipt No', 'Date', 'Month', 'Member Code', 'Registered Name', 'Type', 'Amount (INR)', 'Due Date', 'Guarantor / Witness', 'Approved By', 'Handled By', 'Mode', 'Reference', 'Status', 'Note'],
      transactions.map((tx) => [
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
    <div className="space-y-6 print-full">
      {/* Export Actions Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4 no-print">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            {language === 'mr' ? 'मासिक मीटिंग क्लोजिंग रिपोर्ट आणि ऑडिट' : 'Meeting Closing Report & Balance Sheet'}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {firm.name} · {memberSummaries.length} {t.memberCount.toLowerCase()} · {transactions.filter((tx) => tx.status === 'completed').length} active entries
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center border border-slate-200 rounded-lg overflow-hidden">
            <button
              type="button"
              onClick={() => onMonthChange(shiftMonth(selectedMonth, -1))}
              className="p-2 hover:bg-slate-50 text-slate-600"
              aria-label="Previous month"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="px-2.5 text-xs font-semibold text-slate-900 whitespace-nowrap">
              {formatMonthLabel(selectedMonth, true)}
            </span>
            <button
              type="button"
              onClick={() => onMonthChange(shiftMonth(selectedMonth, 1))}
              className="p-2 hover:bg-slate-50 text-slate-600"
              aria-label="Next month"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => setWaModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            {language === 'mr' ? 'WhatsApp अहवाल' : 'WhatsApp'}
          </button>
          <button
            type="button"
            onClick={handleExportBalanceSheet}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
          >
            <Download className="w-3.5 h-3.5" />
            Balance Sheet CSV
          </button>
          <button
            type="button"
            onClick={handleExportFullLedger}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
          >
            <Download className="w-3.5 h-3.5" />
            All Entries CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
          >
            <Printer className="w-3.5 h-3.5" />
            {language === 'mr' ? 'PDF प्रिंट करा' : 'Print / PDF'}
          </button>
        </div>
      </div>

      {/* Print-Only Official Report Header */}
      <div className="hidden print:block text-center border-b-2 border-slate-800 pb-4 mb-4">
        <h1 className="text-2xl font-bold text-slate-900">{firm.name}</h1>
        <p className="text-sm text-slate-700 mt-1">
          मासिक मीटिंग क्लोजिंग रिपोर्ट / Official Monthly Transparency Report — {formatMonthLabel(selectedMonth, true)}
        </p>
      </div>

      {/* Overall Pool Accounting Identity */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <h3 className="text-sm font-semibold text-slate-900 mb-4">
          {language === 'mr' ? 'संपूर्ण उपलब्ध शिल्लक हिशोब' : 'Overall Available Balance Summary'}
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-5">
          <div>
            <p className="text-xs text-slate-500">{t.totalSaved} (+)</p>
            <p className="font-mono text-base font-semibold text-emerald-700 tabular-nums mt-1">{formatINR(summary.totalSavings)}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">{t.totalRepaid} (+)</p>
            <p className="font-mono text-base font-semibold text-slate-900 tabular-nums mt-1">{formatINR(summary.totalRepaid)}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">{t.totalWithdrawn} (-)</p>
            <p className="font-mono text-base font-semibold text-red-700 tabular-nums mt-1">{formatINR(summary.totalWithdrawn)}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">{t.dividendsPaid} (-)</p>
            <p className="font-mono text-base font-semibold text-slate-900 tabular-nums mt-1">{formatINR(summary.totalDividends)}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">{t.availablePool} (=)</p>
            <p className="font-mono text-base font-semibold text-teal-800 tabular-nums mt-1">{formatINR(summary.availableBalance)}</p>
          </div>
        </div>
      </div>

      {/* Selected Month Withdrawals Transparency Table (with Approvals) */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-slate-900">
            {formatMonthLabel(selectedMonth, true)} —{' '}
            {language === 'mr'
              ? 'या महिन्यात कोणी-कोणी पैसे काढले (पारदर्शक यादी)'
              : 'Withdrawals This Month (Transparency Log)'}
          </h3>
          <span className="font-mono text-xs font-semibold text-red-700 tabular-nums">
            {formatINR(monthWithdrawals.reduce((s, tx) => s + tx.amount, 0))}
          </span>
        </div>
        {monthWithdrawals.length === 0 ? (
          <p className="px-6 py-5 text-xs text-slate-500">
            {language === 'mr'
              ? 'या महिन्यात कोणत्याही सदस्याने पैसे काढलेले नाहीत.'
              : 'No withdrawals recorded for this month.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                  <th className="text-left font-medium px-5 py-2.5">Date / Receipt</th>
                  <th className="text-left font-medium px-4 py-2.5">
                    {language === 'mr' ? 'नोंदणीकृत नाव' : 'Registered Name'}
                  </th>
                  <th className="text-left font-medium px-4 py-2.5">
                    {language === 'mr' ? 'मंजुरी (Approved By)' : 'Approved By'}
                  </th>
                  <th className="text-left font-medium px-4 py-2.5">
                    {language === 'mr' ? 'साक्षीदार / कारण' : 'Witness / Purpose'}
                  </th>
                  <th className="text-right font-medium px-5 py-2.5">
                    {language === 'mr' ? 'काढलेली रक्कम' : 'Amount'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {monthWithdrawals.map((tx) => (
                  <tr key={tx.id}>
                    <td className="px-5 py-2.5 font-mono whitespace-nowrap">
                      {formatDateDisplay(tx.date)}
                      {tx.receiptNo && <span className="text-slate-400 ml-2">{tx.receiptNo}</span>}
                    </td>
                    <td className="px-4 py-2.5 font-medium text-slate-900 whitespace-nowrap">
                      {tx.memberName}
                      {tx.memberCode && <span className="font-mono text-slate-400 ml-1.5">{tx.memberCode}</span>}
                    </td>
                    <td className="px-4 py-2.5 text-slate-700">{tx.approvedBy || '—'}</td>
                    <td className="px-4 py-2.5 text-slate-600">
                      {[tx.guarantorName ? `Witness: ${tx.guarantorName}` : '', tx.note || '']
                        .filter(Boolean)
                        .join(' · ') || '—'}
                    </td>
                    <td className="px-5 py-2.5 text-right font-mono font-semibold text-red-700 tabular-nums whitespace-nowrap">
                      {formatINR(tx.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Member-wise Complete Balance Sheet */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="text-sm font-semibold text-slate-900">
            {language === 'mr' ? 'सर्व सदस्यांचा संपूर्ण ताळेबंद' : 'Member-wise Lifetime Balance Sheet'}
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                <th className="text-left font-medium px-5 py-3">
                  {language === 'mr' ? 'नोंदणीकृत नाव' : 'Registered Name'}
                </th>
                <th className="text-right font-medium px-3 py-3">{t.totalSaved}</th>
                <th className="text-right font-medium px-3 py-3">{t.totalWithdrawn}</th>
                <th className="text-right font-medium px-3 py-3">{t.totalRepaid}</th>
                <th className="text-right font-medium px-3 py-3">{t.pendingDue}</th>
                <th className="text-right font-medium px-5 py-3">{t.netBalance}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {memberSummaries.map((ms) => (
                <tr key={ms.member.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-2.5 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onOpenPassbook(ms.member.id)}
                      className="font-medium text-slate-900 hover:text-teal-700"
                    >
                      <span className="font-mono text-xs text-slate-400 mr-2">{ms.member.memberCode}</span>
                      {ms.member.name}
                    </button>
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-emerald-700">{formatINR(ms.totalSaved)}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700">{formatINR(ms.totalWithdrawn)}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700">{formatINR(ms.totalRepaid)}</td>
                  <td className={`px-3 py-2.5 text-right font-mono font-medium tabular-nums ${ms.pendingDue > 0 ? 'text-red-700' : 'text-slate-400'}`}>
                    {formatINR(ms.pendingDue)}
                  </td>
                  <td className="px-5 py-2.5 text-right font-mono font-semibold tabular-nums text-slate-900">{formatINR(ms.netBalance)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-200 bg-slate-50 font-semibold text-xs">
                <td className="px-5 py-3 text-slate-900">Totals ({memberSummaries.length} members)</td>
                <td className="px-3 py-3 text-right font-mono tabular-nums text-emerald-700">{formatINR(summary.totalSavings)}</td>
                <td className="px-3 py-3 text-right font-mono tabular-nums">{formatINR(summary.totalWithdrawn)}</td>
                <td className="px-3 py-3 text-right font-mono tabular-nums">{formatINR(summary.totalRepaid)}</td>
                <td className="px-3 py-3 text-right font-mono tabular-nums text-red-700">{formatINR(summary.outstandingDue)}</td>
                <td className="px-5 py-3 text-right font-mono tabular-nums text-slate-900">{formatINR(summary.totalSavings - summary.outstandingDue)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Month-by-Month Summary */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="text-sm font-semibold text-slate-900">
            {language === 'mr' ? 'महिनानिहाय रोख प्रवाह' : 'Monthly Cashflow Summary'}
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                <th className="text-left font-medium px-5 py-3">Month</th>
                <th className="text-right font-medium px-4 py-3">{t.deposit}</th>
                <th className="text-right font-medium px-4 py-3">{t.repayment}</th>
                <th className="text-right font-medium px-4 py-3">{t.withdrawal}</th>
                <th className="text-right font-medium px-4 py-3">Net Change</th>
                <th className="text-right font-medium px-5 py-3">Closing Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {monthlySeries.map((row) => (
                <tr key={row.month} className="hover:bg-slate-50/70">
                  <td className="px-5 py-2.5 font-medium text-slate-900 whitespace-nowrap">{formatMonthLabel(row.month, true)}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-emerald-700">{formatINR(row.deposits)}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-700">{formatINR(row.repayments)}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-red-700">{formatINR(row.withdrawals)}</td>
                  <td className={`px-4 py-2.5 text-right font-mono tabular-nums font-medium ${row.netCashflow >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                    {row.netCashflow >= 0 ? '+' : ''}{formatINR(row.netCashflow)}
                  </td>
                  <td className="px-5 py-2.5 text-right font-mono font-semibold tabular-nums text-slate-900">{formatINR(row.runningBalance)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Print-Only Official 3-Officer Signature Footer */}
      <div className="hidden print:grid grid-cols-3 gap-8 pt-14 px-6 text-center text-xs text-slate-700">
        <div>
          <div className="border-t border-slate-500 pt-2 font-semibold">अध्यक्ष (President)</div>
        </div>
        <div>
          <div className="border-t border-slate-500 pt-2 font-semibold">सचिव (Secretary)</div>
        </div>
        <div>
          <div className="border-t border-slate-500 pt-2 font-semibold">खजिनदार (Treasurer)</div>
        </div>
      </div>

      <WhatsAppBroadcastModal
        open={waModalOpen}
        onClose={() => setWaModalOpen(false)}
        title={`${formatMonthLabel(selectedMonth, true)} — मासिक मीटिंग WhatsApp अहवाल`}
        subtitle="या महिन्यात कोणी-कोणी पैसे काढले व उपलब्ध शिल्लक सर्वांना पाठवा"
        message={monthlyReportMessage}
        members={memberSummaries.map((ms) => ms.member)}
        groupUrl={firm.whatsappGroupUrl}
      />
    </div>
  );
}
