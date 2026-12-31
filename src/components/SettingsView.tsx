import React, { useState } from 'react';
import { AlertTriangle, MessageCircle, ShieldAlert, Smartphone, Trash2, Users, X } from 'lucide-react';
import { Firm, Language, SCHEMA_LIMITS } from '../types';
import { TRANSLATIONS } from '../lib/i18n';
import {
  addMembersBatch,
  clearAllFirmData,
  clearFirmTransactions,
  updateFirmSettings,
} from '../lib/firestoreService';
import { getTodayDate } from '../lib/format';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsViewProps {
  firm: Firm;
  ownerId: string;
  currentMemberCount: number;
  language: Language;
  onLanguageChange: (lang: Language) => void;
  onFirmUpdated: (message: string) => void;
}

export function SettingsView({
  firm,
  ownerId,
  currentMemberCount,
  language,
  onLanguageChange,
  onFirmUpdated,
}: SettingsViewProps) {
  const t = TRANSLATIONS[language];
  const [name, setName] = useState(firm.name);
  const [tiersText, setTiersText] = useState(firm.savingsTiers.join(', '));
  const [fyStartMonth, setFyStartMonth] = useState(String(firm.fyStartMonth));
  const [whatsappGroupUrl, setWhatsappGroupUrl] = useState(firm.whatsappGroupUrl ?? '');
  const [maxWithdrawLimit, setMaxWithdrawLimit] = useState(
    firm.maxWithdrawLimit ? String(firm.maxWithdrawLimit) : ''
  );
  const [maxWithdrawPoolPercent, setMaxWithdrawPoolPercent] = useState(
    firm.maxWithdrawPoolPercent ? String(firm.maxWithdrawPoolPercent) : ''
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [batchText, setBatchText] = useState('');
  const [addingBatch, setAddingBatch] = useState(false);

  const [resetMode, setResetMode] = useState<'none' | 'transactions' | 'all'>('none');
  const [confirmWord, setConfirmWord] = useState('');
  const [clearing, setClearing] = useState(false);
  const [clearError, setClearError] = useState<string | null>(null);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsedTiers = tiersText
      .split(',')
      .map((s) => Math.round(Number(s.trim())))
      .filter((n) => Number.isFinite(n) && n > 0 && n <= 1000000);
    if (parsedTiers.length === 0) {
      setError('Enter valid comma-separated quick amount buttons (e.g., 500, 1000, 2000, 5000).');
      return;
    }

    setSaving(true);
    try {
      await updateFirmSettings(firm.id, {
        name,
        savingsTiers: parsedTiers,
        defaultInterestRate: 0,
        fyStartMonth: Number(fyStartMonth) || 4,
        whatsappGroupUrl,
        maxWithdrawLimit: maxWithdrawLimit ? Math.max(0, Math.round(Number(maxWithdrawLimit) || 0)) : 0,
        maxWithdrawPoolPercent: maxWithdrawPoolPercent
          ? Math.max(0, Math.min(100, Math.round(Number(maxWithdrawPoolPercent) || 0)))
          : 0,
      });
      onFirmUpdated(
        language === 'mr' ? 'फर्म सेटिंग्ज जतन झाल्या.' : 'Firm settings updated.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleBatchAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const lines = batchText
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0);
    if (lines.length === 0) return;

    setAddingBatch(true);
    try {
      const today = getTodayDate();
      const inputs = lines.map((line, idx) => {
        const [rawName, rawPhone] = line.split(',').map((s) => s.trim());
        return {
          firmId: firm.id,
          ownerId,
          memberCode: `M-${String(currentMemberCount + idx + 1).padStart(2, '0')}`,
          name: rawName,
          phone: rawPhone || '',
          role: 'Member' as const,
          monthlyCommitment: 500,
          joinedDate: today,
        };
      });
      await addMembersBatch(inputs);
      setBatchText('');
      onFirmUpdated(`Added ${inputs.length} members to ${firm.name}.`);
    } finally {
      setAddingBatch(false);
    }
  };

  const handleConfirmClear = async () => {
    if (confirmWord.trim().toUpperCase() !== 'CLEAR') return;
    setClearError(null);
    setClearing(true);
    try {
      if (resetMode === 'transactions') {
        const count = await clearFirmTransactions(firm.id, ownerId);
        onFirmUpdated(
          language === 'mr'
            ? `${count} नोंदी यशस्वीरीत्या क्लिअर झाल्या.`
            : `Cleared ${count} transaction entries.`
        );
      } else if (resetMode === 'all') {
        const { deletedTx, deletedMembers } = await clearAllFirmData(firm.id, ownerId);
        onFirmUpdated(
          language === 'mr'
            ? `सर्व डेटा क्लिअर झाला (${deletedMembers} सदस्य, ${deletedTx} नोंदी).`
            : `All data cleared (${deletedMembers} members, ${deletedTx} entries).`
        );
      }
      setResetMode('none');
      setConfirmWord('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.toLowerCase().includes('permission')) {
        setClearError(
          language === 'mr'
            ? 'फक्त Admin अकाउंटला सर्व नोंदी क्लिअर करण्याची परवानगी आहे.'
            : 'Only the Admin account is allowed to permanently delete ledger entries.'
        );
      } else {
        setClearError(
          language === 'mr'
            ? 'डेटा क्लिअर करताना अडचण आली. कृपया पुन्हा प्रयत्न करा.'
            : 'Failed to clear data. Please try again.'
        );
      }
    } finally {
      setClearing(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      {/* Firm Profile Form */}
      <form onSubmit={handleSaveSettings} className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <h2 className="text-base font-semibold text-slate-900">{t.firmSettings}</h2>
            <a
              href="#clear-data-section"
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-red-700 bg-red-50 border border-red-200 hover:bg-red-100 rounded-md whitespace-nowrap"
            >
              <Trash2 className="w-3 h-3" />
              {language === 'mr' ? 'डेटा क्लिअर' : 'Clear Data'}
            </a>
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => onLanguageChange('en')}
              className={`px-3 py-1 text-xs font-medium rounded-md ${language === 'en' ? 'bg-white text-slate-900' : 'text-slate-600'}`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => onLanguageChange('mr')}
              className={`px-3 py-1 text-xs font-medium rounded-md ${language === 'mr' ? 'bg-white text-slate-900' : 'text-slate-600'}`}
            >
              मराठी
            </button>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">{t.firmName}</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={80}
              required
              className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">{t.savingsTiers}</label>
            <input
              type="text"
              value={tiersText}
              onChange={(e) => setTiersText(e.target.value)}
              placeholder="500, 1000, 2000, 5000"
              className="w-full px-3.5 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">{t.fyStart}</label>
            <select
              value={fyStartMonth}
              onChange={(e) => setFyStartMonth(e.target.value)}
              className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
            >
              <option value="1">{language === 'mr' ? 'जानेवारी' : 'January'}</option>
              <option value="4">{language === 'mr' ? 'एप्रिल (भारत आर्थिक वर्ष)' : 'April (India FY)'}</option>
            </select>
          </div>
        </div>

        {/* WhatsApp Group Link */}
        <div className="pt-4 border-t border-slate-100 space-y-2">
          <div className="flex items-center gap-2">
            <MessageCircle className="w-4 h-4 text-emerald-700" />
            <label className="text-xs font-semibold text-slate-800">
              {language === 'mr' ? 'फर्म WhatsApp ग्रुप लिंक (ऐच्छिक)' : 'Firm WhatsApp Group Link (optional)'}
            </label>
          </div>
          <input
            type="url"
            value={whatsappGroupUrl}
            onChange={(e) => setWhatsappGroupUrl(e.target.value)}
            maxLength={SCHEMA_LIMITS.WHATSAPP_URL_MAX}
            placeholder="https://chat.whatsapp.com/..."
            className="w-full px-3.5 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
          />
          <p className="text-[11px] text-slate-500">
            {language === 'mr'
              ? 'सेव्ह केल्यावर WhatsApp अलर्ट मध्ये थेट ग्रुप उघडायचे बटण दिसेल.'
              : 'When saved, a direct Open Firm Group button appears inside every WhatsApp alert.'}
          </p>
        </div>

        {/* Withdraw Safety Limits */}
        <div className="pt-4 border-t border-slate-100 space-y-3">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-700" />
            <h3 className="text-xs font-semibold text-slate-800">
              {language === 'mr' ? 'पैसे काढण्याची मर्यादा / इशारा (ऐच्छिक)' : 'Withdrawal Limit Warnings (optional)'}
            </h3>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                {language === 'mr' ? 'एका वेळेची कमाल रक्कम (₹)' : 'Max single withdrawal (₹)'}
              </label>
              <input
                type="number"
                min="0"
                max={SCHEMA_LIMITS.MAX_AMOUNT}
                value={maxWithdrawLimit}
                onChange={(e) => setMaxWithdrawLimit(e.target.value)}
                placeholder="e.g., 10000 (0 = no limit)"
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                {language === 'mr' ? 'उपलब्ध शिल्लक रकमेच्या कमाल %' : 'Max % of available balance'}
              </label>
              <input
                type="number"
                min="0"
                max="100"
                value={maxWithdrawPoolPercent}
                onChange={(e) => setMaxWithdrawPoolPercent(e.target.value)}
                placeholder="e.g., 50 (0 = no limit)"
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              />
            </div>
          </div>
          <p className="text-[11px] text-slate-500">
            {language === 'mr'
              ? 'यापेक्षा जास्त रक्कम काढताना फक्त इशारा दिसेल — कमिटी मंजुरीने नोंद करता येईल.'
              : 'Shows a soft warning in Entry Modal when exceeded; does not block approved withdrawals.'}
          </p>
        </div>

        {error && <p className="text-xs text-red-700 font-medium">{error}</p>}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg disabled:opacity-60"
          >
            {saving ? 'Saving...' : t.save}
          </button>
        </div>
      </form>

      {/* Install Mobile App Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-teal-700" />
            <h2 className="text-sm font-semibold text-slate-900">
              {language === 'mr' ? 'मोबाईल अ‍ॅप म्हणून इन्स्टॉल करा' : 'Install as Mobile App (PWA)'}
            </h2>
          </div>
          <p className="text-xs text-slate-500">
            {language === 'mr'
              ? 'हे अ‍ॅप थेट तुमच्या फोनच्या होम स्क्रीनवर जोडा आणि ऑफलाइन कॅशसह जलद वापरा.'
              : 'Add this ledger directly to your phone home screen for one-tap access and offline viewing.'}
          </p>
        </div>
        <PWAInstallButton language={language} variant="settings" />
      </div>

      {/* Batch Add Members */}
      <form onSubmit={handleBatchAdd} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4 text-teal-700" />
          <h2 className="text-base font-semibold text-slate-900">{t.quickAddBatch}</h2>
        </div>
        <p className="text-xs text-slate-500">
          {language === 'mr'
            ? 'दर ओळीला एक नोंदणीकृत नाव व ऐच्छिक मोबाईल नंबर लिहा (उदा. '
            : 'Paste one registered member name per line, optionally followed by mobile (example: '}
          <span className="font-mono text-slate-700">Amit Pawar, 9876543210</span>).
        </p>

        <textarea
          rows={5}
          value={batchText}
          onChange={(e) => setBatchText(e.target.value)}
          placeholder={'Amit Pawar, 9876543210\nSneha More\nRohan Kale, 9123456789'}
          className="w-full px-3.5 py-2.5 text-sm font-mono bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:bg-white focus:border-teal-700"
        />

        <div className="flex flex-wrap items-center justify-end gap-3">
          <button
            type="submit"
            disabled={addingBatch || !batchText.trim()}
            className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg disabled:opacity-50"
          >
            {addingBatch ? 'Adding...' : t.addMember}
          </button>
        </div>
      </form>

      {/* Clear / Reset Data (Danger Zone) */}
      <div id="clear-data-section" className="bg-white border border-red-200 rounded-xl p-6 space-y-4">
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-red-900">
              {language === 'mr' ? 'डेटा क्लिअर / रीसेट (Clear Data)' : 'Clear / Reset Data'}
            </h2>
            <p className="text-xs text-slate-600">
              {language === 'mr'
                ? 'कायमस्वरूपी डेटा पुसण्यापूर्वी अहवाल टॅबमधून CSV/PDF बॅकअप घ्या. हा बदल परत आणता येणार नाही.'
                : 'Export a CSV/PDF backup from Reports before clearing. Deleted records cannot be recovered.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 pt-1">
          <button
            type="button"
            onClick={() => {
              setResetMode('transactions');
              setConfirmWord('');
              setClearError(null);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 hover:bg-red-100 rounded-lg"
          >
            <Trash2 className="w-3.5 h-3.5" />
            {language === 'mr' ? 'फक्त सर्व नोंदी क्लिअर करा' : 'Clear Transactions Only'}
          </button>
          <button
            type="button"
            onClick={() => {
              setResetMode('all');
              setConfirmWord('');
              setClearError(null);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg"
          >
            <Trash2 className="w-3.5 h-3.5" />
            {language === 'mr' ? 'सर्व डेटा क्लिअर करा (सदस्य + नोंदी)' : 'Clear All Data (Members + Entries)'}
          </button>
        </div>
      </div>

      {/* Confirmation Modal */}
      {resetMode !== 'none' && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[1px]">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-red-900">
                {resetMode === 'all'
                  ? language === 'mr'
                    ? 'सर्व डेटा कायमस्वरूपी क्लिअर करायचा का?'
                    : 'Clear all members & entries?'
                  : language === 'mr'
                  ? 'सर्व नोंदी कायमस्वरूपी क्लिअर करायच्या का?'
                  : 'Clear all transaction entries?'}
              </h3>
              <button
                type="button"
                onClick={() => setResetMode('none')}
                disabled={clearing}
                className="p-1 text-slate-400 hover:text-slate-700 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs text-slate-700">
              <p>
                {resetMode === 'all'
                  ? language === 'mr'
                    ? `यामुळे ${firm.name} मधील सर्व सदस्य (${currentMemberCount}) आणि सर्व जमा/काढले नोंदी कायमच्या पुसल्या जातील. फर्मचे नाव व सेटिंग्ज सुरक्षित राहतील.`
                    : `This permanently deletes all ${currentMemberCount} members and every deposit/withdrawal entry in ${firm.name}. Firm name and settings stay intact.`
                  : language === 'mr'
                  ? `यामुळे ${firm.name} मधील सर्व जमा/काढले नोंदी कायमच्या पुसल्या जातील. सदस्यांची यादी तशीच राहील.`
                  : `This permanently deletes every deposit/withdrawal entry in ${firm.name}. Your member list remains intact.`}
              </p>
              <div>
                <label className="block font-medium text-slate-800 mb-1.5">
                  {language === 'mr' ? (
                    <>
                      खात्री करण्यासाठी खाली <span className="font-mono font-bold text-red-700">CLEAR</span> टाईप करा:
                    </>
                  ) : (
                    <>
                      Type <span className="font-mono font-bold text-red-700">CLEAR</span> to confirm:
                    </>
                  )}
                </label>
                <input
                  type="text"
                  value={confirmWord}
                  onChange={(e) => setConfirmWord(e.target.value)}
                  placeholder="CLEAR"
                  autoComplete="off"
                  className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-red-600"
                />
              </div>
              {clearError && <p className="text-red-700 font-medium">{clearError}</p>}
            </div>
            <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setResetMode('none')}
                disabled={clearing}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                onClick={handleConfirmClear}
                disabled={clearing || confirmWord.trim().toUpperCase() !== 'CLEAR'}
                className="px-4 py-2 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg disabled:opacity-50"
              >
                {clearing
                  ? language === 'mr'
                    ? 'क्लिअर होत आहे...'
                    : 'Clearing...'
                  : language === 'mr'
                  ? 'हो, कायमचे क्लिअर करा'
                  : 'Yes, Clear Permanently'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
