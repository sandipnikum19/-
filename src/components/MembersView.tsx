import { useMemo, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { Firm, Language, Member, MemberSummary, TransactionType } from '../types';
import { getRoleLabel, TRANSLATIONS } from '../lib/i18n';
import { toggleMemberStatus } from '../lib/firestoreService';
import { formatINR } from '../lib/format';

interface MembersViewProps {
  firm: Firm;
  memberSummaries: MemberSummary[];
  language: Language;
  onAddMember: () => void;
  onEditMember: (member: Member) => void;
  onOpenPassbook: (memberId: string) => void;
  onQuickEntry: (memberId: string, type: TransactionType, amount?: number) => void;
  onSaved: (message: string) => void;
}

export function MembersView({
  firm,
  memberSummaries,
  language,
  onAddMember,
  onEditMember,
  onOpenPassbook,
  onQuickEntry,
  onSaved,
}: MembersViewProps) {
  const t = TRANSLATIONS[language];
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'due' | 'inactive'>('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return memberSummaries.filter((ms) => {
      if (q) {
        const hit =
          ms.member.name.toLowerCase().includes(q) ||
          ms.member.memberCode.toLowerCase().includes(q) ||
          ms.member.phone.includes(q);
        if (!hit) return false;
      }
      if (statusFilter === 'due') return ms.pendingDue > 0;
      if (statusFilter === 'inactive') return ms.member.status === 'inactive';
      return true;
    });
  }, [memberSummaries, search, statusFilter]);

  const handleToggleStatus = async (ms: MemberSummary) => {
    const next = ms.member.status === 'active' ? 'inactive' : 'active';
    await toggleMemberStatus(firm.id, ms.member.id, next, firm.ownerId);
    onSaved(`${ms.member.name} marked as ${next}.`);
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[240px]">
          <div className="relative flex-1 max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.searchMembers}
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-teal-700"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap ${statusFilter === 'all' ? 'bg-white text-slate-900' : 'text-slate-600 hover:text-slate-900'}`}
            >
              {t.all} ({memberSummaries.length})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('due')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap ${statusFilter === 'due' ? 'bg-white text-red-700' : 'text-slate-600 hover:text-slate-900'}`}
            >
              {t.hasDue}
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('inactive')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap ${statusFilter === 'inactive' ? 'bg-white text-slate-900' : 'text-slate-600 hover:text-slate-900'}`}
            >
              {t.inactive}
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={onAddMember}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" />
          {t.addMember}
        </button>
      </div>

      {/* Members Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-slate-800">
              {memberSummaries.length === 0 ? t.noMembers : 'No matching members found'}
            </p>
            <p className="text-xs text-slate-500 mt-1 mb-4">
              {memberSummaries.length === 0 ? t.noMembersHint : 'Try clearing the search or filter.'}
            </p>
            {memberSummaries.length === 0 && (
              <button
                type="button"
                onClick={onAddMember}
                className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
              >
                {t.addMember}
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                  <th className="text-left font-medium px-5 py-3">
                    {language === 'mr' ? 'नोंदणीकृत नाव' : 'Registered Name'}
                  </th>
                  <th className="text-left font-medium px-4 py-3">Role / Phone</th>
                  <th className="text-right font-medium px-4 py-3">{t.totalSaved}</th>
                  <th className="text-right font-medium px-4 py-3">{t.totalWithdrawn}</th>
                  <th className="text-right font-medium px-4 py-3">{t.totalRepaid}</th>
                  <th className="text-right font-medium px-4 py-3">{t.pendingDue}</th>
                  <th className="text-right font-medium px-4 py-3">{t.netBalance}</th>
                  <th className="text-right font-medium px-5 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((ms) => (
                  <tr
                    key={ms.member.id}
                    className={`hover:bg-slate-50/70 ${ms.member.status === 'inactive' ? 'opacity-60' : ''}`}
                  >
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
                          {ms.member.status === 'inactive' ? ` · ${t.inactive}` : ''}
                        </p>
                      </button>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <p className="text-xs text-slate-700">{getRoleLabel(ms.member.role, language)}</p>
                      {ms.member.phone && (
                        <p className="font-mono text-xs text-slate-400">{ms.member.phone}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums font-medium text-emerald-700 whitespace-nowrap">
                      {formatINR(ms.totalSaved)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {ms.totalWithdrawn > 0 ? formatINR(ms.totalWithdrawn) : '—'}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {ms.totalRepaid > 0 ? formatINR(ms.totalRepaid) : '—'}
                    </td>
                    <td className={`px-4 py-3 text-right font-mono tabular-nums font-medium whitespace-nowrap ${ms.pendingDue > 0 ? 'text-red-700' : 'text-slate-400'}`}>
                      {ms.pendingDue > 0 ? formatINR(ms.pendingDue) : '—'}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                      {formatINR(ms.netBalance)}
                    </td>
                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2 text-xs">
                        <button
                          type="button"
                          onClick={() => onOpenPassbook(ms.member.id)}
                          className="text-teal-700 hover:text-teal-900 font-medium"
                        >
                          {t.passbook}
                        </button>
                        <button
                          type="button"
                          onClick={() => onQuickEntry(ms.member.id, 'deposit')}
                          className="text-emerald-700 hover:text-emerald-900 font-medium"
                        >
                          {t.markPaid}
                        </button>
                        <button
                          type="button"
                          onClick={() => onQuickEntry(ms.member.id, 'withdrawal')}
                          className="text-slate-600 hover:text-red-700"
                        >
                          {t.withdrawal}
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditMember(ms.member)}
                          className="text-slate-600 hover:text-slate-900"
                        >
                          {t.edit}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(ms)}
                          className="text-slate-400 hover:text-slate-700"
                        >
                          {ms.member.status === 'active' ? 'Pause' : 'Activate'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
