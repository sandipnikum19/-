import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { Firm, Language, Member, MemberRole, SCHEMA_LIMITS } from '../types';
import { getRoleLabel, TRANSLATIONS } from '../lib/i18n';
import { addMember, updateMemberDetails } from '../lib/firestoreService';
import { getTodayDate } from '../lib/format';

interface MemberModalProps {
  open: boolean;
  onClose: () => void;
  firm: Firm;
  ownerId: string;
  memberToEdit: Member | null;
  nextMemberIndex: number;
  language: Language;
  onSaved: (message: string) => void;
}

const ROLES: MemberRole[] = ['Member', 'President', 'Treasurer', 'Secretary'];

export function MemberModal({
  open,
  onClose,
  firm,
  ownerId,
  memberToEdit,
  nextMemberIndex,
  language,
  onSaved,
}: MemberModalProps) {
  const t = TRANSLATIONS[language];
  const [memberCode, setMemberCode] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<MemberRole>('Member');
  const [joinedDate, setJoinedDate] = useState(getTodayDate());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (memberToEdit) {
      setMemberCode(memberToEdit.memberCode);
      setName(memberToEdit.name);
      setPhone(memberToEdit.phone);
      setRole(memberToEdit.role);
      setJoinedDate(memberToEdit.joinedDate);
    } else {
      setMemberCode(`M-${String(nextMemberIndex).padStart(2, '0')}`);
      setName('');
      setPhone('');
      setRole('Member');
      setJoinedDate(getTodayDate());
    }
  }, [open, memberToEdit, nextMemberIndex]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Registered member name is required.');
      return;
    }

    setSaving(true);
    try {
      if (memberToEdit) {
        await updateMemberDetails(firm.id, memberToEdit.id, {
          memberCode,
          name: trimmedName,
          phone,
          role,
          monthlyCommitment: memberToEdit.monthlyCommitment || 500,
          joinedDate,
          ownerId,
        });
        onSaved(`Updated ${trimmedName}'s profile.`);
      } else {
        await addMember(
          {
            firmId: firm.id,
            ownerId,
            memberCode,
            name: trimmedName,
            phone,
            role,
            // Flexible deposit model — default placeholder satisfies schema
            monthlyCommitment: 500,
            joinedDate,
          },
          nextMemberIndex
        );
        onSaved(`Added ${trimmedName} to ${firm.name}.`);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save member.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-[1px]">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md bg-white border border-slate-200 rounded-xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">
            {memberToEdit ? `${t.edit} Member` : t.addMember}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md"
            aria-label={t.close}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Code</label>
              <input
                type="text"
                value={memberCode}
                onChange={(e) => setMemberCode(e.target.value)}
                maxLength={SCHEMA_LIMITS.MEMBER_CODE_MAX}
                required
                className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              />
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Registered Full Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={SCHEMA_LIMITS.MEMBER_NAME_MAX}
                required
                placeholder="e.g., Sandeep Nikum"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Mobile (optional)</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                maxLength={SCHEMA_LIMITS.PHONE_MAX}
                placeholder="98XXXXXXXX"
                className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as MemberRole)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {getRoleLabel(r, language)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Joined Date</label>
            <input
              type="date"
              value={joinedDate}
              onChange={(e) => setJoinedDate(e.target.value)}
              required
              className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
            />
          </div>

          <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2.5 leading-relaxed">
            {language === 'mr'
              ? 'फिक्स हप्ता नाही — सदस्य केव्हाही कितीही रुपये जमा करू शकतो. मोबाईल नंबर जोडल्यास तो सदस्य फक्त पाहण्यासाठी लॉगिन करू शकतो व WhatsApp अलर्ट पाठवता येतो.'
              : 'Flexible deposits (no fixed plan). Adding a mobile number enables direct WhatsApp alerts and read-only Member Login.'}
          </p>

          {error && <p className="text-xs text-red-700 font-medium">{error}</p>}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg disabled:opacity-60"
            >
              {saving ? 'Saving...' : t.save}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
