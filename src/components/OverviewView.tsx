import { ArrowRight, Plus, Receipt } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  FirmSummary,
  Language,
  MemberSummary,
  MonthlyChartPoint,
  NavTab,
  Transaction,
  TransactionType,
} from '../types';
import { getTypeLabel, TRANSLATIONS } from '../lib/i18n';
import { formatDateDisplay, formatINR, formatMonthLabel, formatShortINR } from '../lib/format';

interface OverviewViewProps {
  summary: FirmSummary;
  memberSummaries: MemberSummary[];
  transactions: Transaction[];
  chartData: MonthlyChartPoint[];
  selectedMonth: string;
  language: Language;
  onNavigate: (tab: NavTab) => void;
  onQuickEntry: (memberId?: string, type?: TransactionType, amount?: number) => void;
  onOpenPassbook: (memberId: string) => void;
  onViewReceipt: (tx: Transaction) => void;
}

export function OverviewView({
  summary,
  memberSummaries,
  transactions,
  chartData,
  selectedMonth,
  language,
  onNavigate,
  onQuickEntry,
  onOpenPassbook,
  onViewReceipt,
}: OverviewViewProps) {
  const t = TRANSLATIONS[language];

  const monthMembers = memberSummaries
    .filter((ms) => ms.member.status === 'active')
    .slice(0, 8);

  const depositedThisMonthCount = memberSummaries.filter(
    (ms) => ms.member.status === 'active' && ms.selectedMonthSaved > 0
  ).length;

  const activeBorrowers = memberSummaries
    .filter((ms) => ms.pendingDue > 0)
    .sort((a, b) => b.pendingDue - a.pendingDue)
    .slice(0, 6);

  const recentEntries = transactions.slice(0, 8);

  return (
    <div className="space-y-6">
      {/* 4 Flat Single-Elevation KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">{t.availablePool}</p>
          <p className={`font-mono text-2xl font-semibold tabular-nums mt-2 ${summary.availableBalance < 0 ? 'text-red-700' : 'text-teal-800'}`}>
            {formatINR(summary.availableBalance)}
          </p>
          <p className="text-xs text-slate-500 mt-2">
            {summary.activeMemberCount} {t.active.toLowerCase()} {t.memberCount.toLowerCase()}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">{t.totalSavings}</p>
          <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums mt-2">
            {formatINR(summary.totalSavings)}
          </p>
          <p className="text-xs text-slate-500 mt-2">
            {language === 'mr' ? 'सर्व लवचिक जमा रक्कम' : 'All-time flexible deposits'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">{t.outstandingDue}</p>
          <p className={`font-mono text-2xl font-semibold tabular-nums mt-2 ${summary.outstandingDue > 0 ? 'text-red-700' : 'text-slate-900'}`}>
            {formatINR(summary.outstandingDue)}
          </p>
          <p className="text-xs text-slate-500 mt-2">
            {summary.activeBorrowerCount} {t.memberCount.toLowerCase()} · {t.totalRepaid}{' '}
            <span className="font-mono tabular-nums">{formatShortINR(summary.totalRepaid)}</span>
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">
            {t.monthCollection} · {formatMonthLabel(selectedMonth)}
          </p>
          <p className="font-mono text-2xl font-semibold text-emerald-700 tabular-nums mt-2">
            {formatINR(summary.selectedMonthCollected)}
          </p>
          <p className="text-xs text-slate-500 mt-2">
            {depositedThisMonthCount}/{summary.activeMemberCount} {t.paid.toLowerCase()} · {t.withdrawnThisMonth}{' '}
            <span className="font-mono tabular-nums text-red-700">
              {formatShortINR(summary.selectedMonthWithdrawn)}
            </span>
          </p>
        </div>
      </div>

      {/* Main Split: Chart + Member Deposits This Month */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">{t.monthlyCashflow}</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {language === 'mr'
                  ? 'मागील ६ महिने · जमा विरुद्ध काढले व परत जमा'
                  : 'Last 6 months · Deposits vs Withdrawals & Returns'}
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-teal-700 inline-block" />
                {t.deposit}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-red-600 inline-block" />
                {t.withdrawal}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-slate-400 inline-block" />
                {t.repayment}
              </span>
            </div>
          </div>

          <div className="flex-1 min-h-[260px]">
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={chartData} barGap={4}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#64748b', fontSize: 12 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => formatShortINR(Number(v))}
                  tick={{ fill: '#64748b', fontSize: 11 }}
                  width={56}
                />
                <Tooltip
                  formatter={(value) => formatINR(Number(value ?? 0))}
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    border: '1px solid #e2e8f0',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="deposits" name={t.deposit} fill="#0f766e" radius={[4, 4, 0, 0]} maxBarSize={28} />
                <Bar dataKey="withdrawals" name={t.withdrawal} fill="#dc2626" radius={[4, 4, 0, 0]} maxBarSize={28} />
                <Bar dataKey="repayments" name={t.repayment} fill="#94a3b8" radius={[4, 4, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Flexible Member Deposits This Month */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl flex flex-col overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">{t.pendingMembers}</h2>
              <p className="text-xs text-slate-500 mt-0.5">{formatMonthLabel(selectedMonth)}</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('monthly')}
              className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap"
            >
              {t.viewAll}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex-1 divide-y divide-slate-100">
            {memberSummaries.length === 0 ? (
              <div className="p-8 text-center">
                <p className="text-sm font-medium text-slate-700">{t.noMembers}</p>
                <p className="text-xs text-slate-500 mt-1 mb-4">{t.noMembersHint}</p>
                <button
                  type="button"
                  onClick={() => onNavigate('members')}
                  className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
                >
                  {t.addMember}
                </button>
              </div>
            ) : (
              monthMembers.map((ms) => (
                <div key={ms.member.id} className="px-6 py-3 flex items-center justify-between gap-3 hover:bg-slate-50/70">
                  <button
                    type="button"
                    onClick={() => onOpenPassbook(ms.member.id)}
                    className="text-left min-w-0"
                  >
                    <p className="text-sm font-medium text-slate-900 truncate">{ms.member.name}</p>
                    <p className="text-xs font-mono text-slate-500">
                      {ms.member.memberCode} ·{' '}
                      {ms.selectedMonthSaved > 0 ? (
                        <span className="text-emerald-700 font-medium">{formatINR(ms.selectedMonthSaved)}</span>
                      ) : (
                        <span className="text-slate-400">{t.pendingThisMonth}</span>
                      )}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => onQuickEntry(ms.member.id, 'deposit')}
                    className="px-3 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-md whitespace-nowrap shrink-0 transition-colors"
                  >
                    {t.markPaid}
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Active Withdrawals Snapshot (By Registered Name) */}
      {activeBorrowers.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">{t.activeBorrowers}</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Registered names with pending withdrawn amount
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('loans')}
              className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap"
            >
              {t.viewAll}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500 bg-slate-50/50">
                  <th className="text-left font-medium px-6 py-2.5">Registered Name</th>
                  <th className="text-right font-medium px-4 py-2.5">Total Withdrawn</th>
                  <th className="text-right font-medium px-4 py-2.5">Repaid</th>
                  <th className="text-right font-medium px-4 py-2.5">Pending Due</th>
                  <th className="text-right font-medium px-6 py-2.5">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeBorrowers.map((ms) => (
                  <tr key={ms.member.id} className="hover:bg-slate-50/60">
                    <td className="px-6 py-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onOpenPassbook(ms.member.id)}
                        className="font-medium text-slate-900 hover:text-teal-700"
                      >
                        {ms.member.name}
                      </button>
                      <span className="font-mono text-xs text-slate-400 ml-2">{ms.member.memberCode}</span>
                      {ms.isOverdue && (
                        <span className="text-xs font-medium text-red-700 ml-2">· Overdue</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-slate-700 tabular-nums whitespace-nowrap">
                      {formatINR(ms.totalWithdrawn)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-emerald-700 tabular-nums whitespace-nowrap">
                      {ms.totalRepaid > 0 ? formatINR(ms.totalRepaid) : '—'}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-red-700 tabular-nums whitespace-nowrap">
                      {formatINR(ms.pendingDue)}
                    </td>
                    <td className="px-6 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onQuickEntry(ms.member.id, 'repayment', ms.pendingDue)}
                        className="px-3 py-1 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-md"
                      >
                        Repay
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Recent Ledger Activity */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-slate-900">{t.recentEntries}</h2>
          <button
            type="button"
            onClick={() => onNavigate('entries')}
            className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800"
          >
            {t.viewAll}
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {recentEntries.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-800">{t.noEntries}</p>
            <p className="text-xs text-slate-500 mt-1 mb-4">{t.noEntriesHint}</p>
            <button
              type="button"
              onClick={() => onQuickEntry(undefined, 'deposit')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
            >
              <Plus className="w-3.5 h-3.5" />
              {t.newEntry}
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500 bg-slate-50/50">
                  <th className="text-left font-medium px-6 py-2.5">Date / Receipt</th>
                  <th className="text-left font-medium px-4 py-2.5">Registered Name</th>
                  <th className="text-left font-medium px-4 py-2.5">Type / Terms</th>
                  <th className="text-right font-medium px-4 py-2.5">Amount</th>
                  <th className="text-right font-medium px-6 py-2.5">Slip</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentEntries.map((tx) => {
                  const isOut = tx.type === 'withdrawal' || tx.type === 'dividend';
                  const isVoid = tx.status === 'voided';
                  return (
                    <tr key={tx.id} className={`hover:bg-slate-50/60 ${isVoid ? 'opacity-50 line-through' : ''}`}>
                      <td className="px-6 py-3 whitespace-nowrap">
                        <p className="font-mono text-xs text-slate-900">{formatDateDisplay(tx.date)}</p>
                        {tx.receiptNo && <p className="font-mono text-[11px] text-slate-400">{tx.receiptNo}</p>}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onOpenPassbook(tx.memberId)}
                          className="font-medium text-slate-900 hover:text-teal-700 transition-colors"
                        >
                          {tx.memberName}
                        </button>
                        {tx.memberCode && <span className="font-mono text-xs text-slate-400 ml-1.5">{tx.memberCode}</span>}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700 whitespace-nowrap">
                        {getTypeLabel(tx.type, language)} · {tx.paymentMode}
                      </td>
                      <td className={`px-4 py-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${isVoid ? 'text-slate-400' : isOut ? 'text-red-700' : 'text-emerald-700'}`}>
                        {isOut ? '-' : '+'}{formatINR(tx.amount)}
                      </td>
                      <td className="px-6 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onViewReceipt(tx)}
                          className="inline-flex items-center gap-1 text-xs text-teal-700 hover:text-teal-900 font-medium"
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
        )}
      </div>
    </div>
  );
}
