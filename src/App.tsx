import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { collection, doc, limit, onSnapshot, query, where } from 'firebase/firestore';
import {
  BarChart3,
  CalendarRange,
  CheckCircle2,
  HandCoins,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  ReceiptText,
  Settings,
  Users,
  X,
} from 'lucide-react';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testConnection,
} from './firebase';
import {
  Firm,
  Language,
  Member,
  NavTab,
  Transaction,
  TransactionType,
} from './types';
import { TRANSLATIONS } from './lib/i18n';
import { formatMonthLabel, getCurrentMonth } from './lib/format';
import {
  computeFirmSummary,
  computeMemberSummaries,
  computeMonthlySeries,
} from './lib/calculations';
import { fetchMemberFirms, fetchUserFirms } from './lib/firestoreService';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingView } from './components/LandingView';
import { SetupFirmView } from './components/SetupFirmView';
import { OverviewView } from './components/OverviewView';
import { MonthlySheetView } from './components/MonthlySheetView';
import { LoansView } from './components/LoansView';
import { MembersView } from './components/MembersView';
import { EntriesView } from './components/EntriesView';
import { ReportsView } from './components/ReportsView';
import { SettingsView } from './components/SettingsView';
import { EntryModal } from './components/EntryModal';
import { MemberModal } from './components/MemberModal';
import { PassbookDrawer } from './components/PassbookDrawer';
import { ReceiptModal } from './components/ReceiptModal';
import { MemberPortalView } from './components/MemberPortalView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';

const NAV_ITEMS: { id: NavTab; icon: typeof LayoutDashboard; key: keyof typeof TRANSLATIONS.en }[] = [
  { id: 'overview', icon: LayoutDashboard, key: 'navOverview' },
  { id: 'monthly', icon: CalendarRange, key: 'navMonthly' },
  { id: 'loans', icon: HandCoins, key: 'navLoans' },
  { id: 'members', icon: Users, key: 'navMembers' },
  { id: 'entries', icon: ReceiptText, key: 'navEntries' },
  { id: 'reports', icon: BarChart3, key: 'navReports' },
  { id: 'settings', icon: Settings, key: 'navSettings' },
];

function BachatFirmApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [language, setLanguage] = useState<Language>(() => {
    try {
      return localStorage.getItem('bachatfirm_lang') === 'mr' ? 'mr' : 'en';
    } catch {
      return 'en';
    }
  });

  const [firmsLoading, setFirmsLoading] = useState(false);
  const [firm, setFirm] = useState<Firm | null>(null);
  const [isReadOnlyMember, setIsReadOnlyMember] = useState(false);
  const [members, setMembers] = useState<Member[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [dataReady, setDataReady] = useState(false);

  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonth());
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Modals & Drawers
  const [entryModalState, setEntryModalState] = useState<{
    open: boolean;
    memberId?: string;
    type?: TransactionType;
    amount?: number;
  }>({ open: false });

  const [memberModalState, setMemberModalState] = useState<{
    open: boolean;
    member: Member | null;
  }>({ open: false, member: null });

  const [passbookMemberId, setPassbookMemberId] = useState<string | null>(null);
  const [receiptTx, setReceiptTx] = useState<Transaction | null>(null);

  const t = TRANSLATIONS[language];

  const handleLanguageChange = useCallback((next: Language) => {
    setLanguage(next);
    try {
      localStorage.setItem('bachatfirm_lang', next);
    } catch {
      // ignore storage errors
    }
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(id);
  }, [toast]);

  // Startup connection check & Auth listener
  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const loadFirm = useCallback(async (uid: string, phoneNumber?: string | null) => {
    setFirmsLoading(true);
    setDataReady(false);
    try {
      const ownedList = await fetchUserFirms(uid);
      if (ownedList.length > 0) {
        setFirm(ownedList[0]);
        setIsReadOnlyMember(false);
        return;
      }
      if (phoneNumber) {
        const memberList = await fetchMemberFirms(phoneNumber);
        if (memberList.length > 0) {
          setFirm(memberList[0]);
          setIsReadOnlyMember(true);
          return;
        }
      }
      setFirm(null);
      setIsReadOnlyMember(false);
    } finally {
      setFirmsLoading(false);
    }
  }, []);

  // Load firms after auth is ready
  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setFirm(null);
      setIsReadOnlyMember(false);
      setMembers([]);
      setTransactions([]);
      setDataReady(false);
      return;
    }
    loadFirm(user.uid, user.phoneNumber);
  }, [authReady, user, loadFirm]);

  // Live listeners for active firm, members, and transactions (strictly scoped & bounded)
  const firmId = firm?.id ?? null;
  const uid = user?.uid ?? null;
  const userPhone = user?.phoneNumber ?? null;
  const firmOwnerId = firm?.ownerId ?? uid;

  useEffect(() => {
    if (!authReady || !uid || !firmId) return;

    let membersLoaded = false;
    let txLoaded = false;

    const checkReady = () => {
      if (membersLoaded && txLoaded) setDataReady(true);
    };

    const unsubFirm = onSnapshot(
      doc(db, 'firms', firmId),
      (snap) => {
        if (snap.exists()) {
          setFirm({ id: snap.id, ...(snap.data() as Omit<Firm, 'id'>) });
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `firms/${firmId}`)
    );

    const membersPath = `firms/${firmId}/members`;
    // Read-only members can only read their own doc (private phone numbers of others are protected by rules).
    const membersQuery = isReadOnlyMember
      ? query(collection(db, membersPath), where('phoneE164', '==', userPhone || '__none__'), limit(5))
      : query(collection(db, membersPath), where('ownerId', '==', uid), limit(100));

    const unsubMembers = onSnapshot(
      membersQuery,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Member, 'id'>) }));
        setMembers(list);
        membersLoaded = true;
        checkReady();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, membersPath)
    );

    const txPath = `firms/${firmId}/transactions`;
    const txQuery = isReadOnlyMember
      ? query(collection(db, txPath), limit(500))
      : query(collection(db, txPath), where('ownerId', '==', uid), limit(500));

    const unsubTx = onSnapshot(
      txQuery,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Transaction, 'id'>) }))
          .sort((a, b) => (a.date === b.date ? b.id.localeCompare(a.id) : b.date.localeCompare(a.date)));
        setTransactions(list);
        txLoaded = true;
        checkReady();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, txPath)
    );

    return () => {
      unsubFirm();
      unsubMembers();
      unsubTx();
    };
  }, [authReady, uid, firmId, isReadOnlyMember, userPhone]);

  const handleSignIn = async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in failed.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(msg);
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const memberSummaries = useMemo(
    () => computeMemberSummaries(members, transactions, selectedMonth, firm?.defaultInterestRate ?? 0),
    [members, transactions, selectedMonth, firm?.defaultInterestRate]
  );

  const firmSummary = useMemo(
    () => computeFirmSummary(memberSummaries, transactions, selectedMonth),
    [memberSummaries, transactions, selectedMonth]
  );

  const monthlySeries = useMemo(
    () => computeMonthlySeries(transactions, selectedMonth, 6),
    [transactions, selectedMonth]
  );

  const activePassbookSummary = useMemo(
    () => (passbookMemberId ? memberSummaries.find((m) => m.member.id === passbookMemberId) ?? null : null),
    [passbookMemberId, memberSummaries]
  );

  const openQuickEntry = useCallback((memberId?: string, type?: TransactionType, amount?: number) => {
    setEntryModalState({ open: true, memberId, type, amount });
  }, []);

  if (!authReady || (user && firmsLoading)) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <p className="font-display text-lg font-bold text-slate-900">जय माता दि सहायता निधी</p>
          <p className="text-xs text-slate-500">Loading your savings ledger...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <LandingView
        language={language}
        onLanguageChange={handleLanguageChange}
        onSignIn={handleSignIn}
        signingIn={signingIn}
        authError={authError}
      />
    );
  }

  if (!firm) {
    return (
      <SetupFirmView
        ownerId={user.uid}
        language={language}
        onComplete={() => loadFirm(user.uid, user.phoneNumber)}
      />
    );
  }

  if (isReadOnlyMember) {
    if (!dataReady) {
      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
          <div className="text-center space-y-2">
            <p className="font-display text-lg font-bold text-slate-900">{firm.name}</p>
            <p className="text-xs text-slate-500">
              {language === 'mr' ? 'तुमचा पासबुक व पारदर्शक अहवाल उघडत आहे...' : 'Loading your passbook and firm report...'}
            </p>
          </div>
        </div>
      );
    }

    const ownMember = members[0] ?? null;
    const ownMemberSummary = ownMember
      ? memberSummaries.find((m) => m.member.id === ownMember.id)
      : undefined;

    return (
      <>
        <MemberPortalView
          firm={firm}
          ownMember={ownMember}
          transactions={transactions}
          language={language}
          onLanguageChange={handleLanguageChange}
          onSignOut={handleSignOut}
          onViewReceipt={(tx) => setReceiptTx(tx)}
          userPhone={user.phoneNumber}
        />
        <ReceiptModal
          transaction={receiptTx}
          firm={firm}
          members={[]}
          memberSummary={
            receiptTx && ownMember && receiptTx.memberId === ownMember.id
              ? ownMemberSummary
              : undefined
          }
          availableBalance={firmSummary.availableBalance}
          language={language}
          onClose={() => setReceiptTx(null)}
        />
        <OfflineIndicator language={language} />
      </>
    );
  }

  const activeNavMeta = NAV_ITEMS.find((item) => item.id === activeTab)!;

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Mobile Drawer Overlay */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* Sidebar Navigation (248px) */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-[248px] bg-white border-r border-slate-200 flex flex-col transition-transform duration-200 lg:translate-x-0 lg:sticky lg:top-0 lg:h-screen no-print ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-6 flex items-center justify-between border-b border-slate-200 shrink-0">
          <span className="font-display text-[15px] font-bold tracking-tight text-slate-900 whitespace-nowrap truncate">
            {t.appName}
          </span>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="p-1.5 text-slate-400 hover:text-slate-700 lg:hidden"
            aria-label="Close navigation"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-4 border-b border-slate-100">
          <p className="text-xs text-slate-500 truncate">{firm.name}</p>
          <p className="text-xs font-mono text-slate-400 mt-0.5 tabular-nums">
            {members.length} {t.memberCount.toLowerCase()}
          </p>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map(({ id, icon: Icon, key }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setActiveTab(id);
                  setMobileNavOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-teal-50 text-teal-800'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-teal-700' : 'text-slate-400'}`} />
                <span>{t[key]}</span>
              </button>
            );
          })}
        </nav>

        {/* Sidebar Footer: Install App + Language Toggle + Account */}
        <div className="p-4 border-t border-slate-200 space-y-3">
          <PWAInstallButton language={language} variant="sidebar" />
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => handleLanguageChange('en')}
              className={`flex-1 py-1 text-xs font-medium rounded-md transition-colors ${
                language === 'en' ? 'bg-white text-slate-900' : 'text-slate-600'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => handleLanguageChange('mr')}
              className={`flex-1 py-1 text-xs font-medium rounded-md transition-colors ${
                language === 'mr' ? 'bg-white text-slate-900' : 'text-slate-600'
              }`}
            >
              मराठी
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 px-1">
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-800 truncate">
                {user.displayName || user.phoneNumber || user.email}
              </p>
              <p className="text-[11px] text-slate-400 truncate">
                {user.phoneNumber || user.email}
              </p>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              title={t.signOut}
              className="p-1.5 text-slate-400 hover:text-red-700 rounded-md shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Header */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="p-2 -ml-2 text-slate-600 hover:text-slate-900 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-400 truncate max-w-[180px]">{firm.name}</span>
              <span className="hidden sm:inline text-slate-300">/</span>
              <h1 className="font-semibold text-slate-900 whitespace-nowrap truncate">
                {t[activeNavMeta.key]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden md:inline text-xs text-slate-500 whitespace-nowrap">
              {formatMonthLabel(selectedMonth, true)}
            </span>
            <button
              type="button"
              onClick={() => openQuickEntry(undefined, 'deposit')}
              disabled={members.length === 0}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              {t.newEntry}
            </button>
          </div>
        </header>

        {/* Viewport Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1360px] w-full mx-auto">
          {!dataReady ? (
            <div className="space-y-5 animate-pulse">
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-28 bg-white border border-slate-200 rounded-xl p-5" />
                ))}
              </div>
              <div className="h-80 bg-white border border-slate-200 rounded-xl" />
            </div>
          ) : (
            <>
              {activeTab === 'overview' && (
                <OverviewView
                  summary={firmSummary}
                  memberSummaries={memberSummaries}
                  transactions={transactions}
                  chartData={monthlySeries}
                  selectedMonth={selectedMonth}
                  language={language}
                  onNavigate={setActiveTab}
                  onQuickEntry={openQuickEntry}
                  onOpenPassbook={(id) => setPassbookMemberId(id)}
                  onViewReceipt={(tx) => setReceiptTx(tx)}
                />
              )}

              {activeTab === 'monthly' && (
                <MonthlySheetView
                  firm={firm}
                  ownerId={firmOwnerId!}
                  recordedBy={user.uid}
                  memberSummaries={memberSummaries}
                  transactions={transactions}
                  availableBalance={firmSummary.availableBalance}
                  selectedMonth={selectedMonth}
                  onMonthChange={setSelectedMonth}
                  language={language}
                  onQuickEntry={openQuickEntry}
                  onOpenPassbook={(id) => setPassbookMemberId(id)}
                  onSaved={showToast}
                />
              )}

              {activeTab === 'loans' && (
                <LoansView
                  firm={firm}
                  memberSummaries={memberSummaries}
                  transactions={transactions}
                  selectedMonth={selectedMonth}
                  availableBalance={firmSummary.availableBalance}
                  language={language}
                  onQuickEntry={openQuickEntry}
                  onOpenPassbook={(id) => setPassbookMemberId(id)}
                  onViewReceipt={(tx) => setReceiptTx(tx)}
                />
              )}

              {activeTab === 'members' && (
                <MembersView
                  firm={firm}
                  memberSummaries={memberSummaries}
                  language={language}
                  onAddMember={() => setMemberModalState({ open: true, member: null })}
                  onEditMember={(m) => setMemberModalState({ open: true, member: m })}
                  onOpenPassbook={(id) => setPassbookMemberId(id)}
                  onQuickEntry={openQuickEntry}
                  onSaved={showToast}
                />
              )}

              {activeTab === 'entries' && (
                <EntriesView
                  firm={firm}
                  transactions={transactions}
                  memberSummaries={memberSummaries}
                  language={language}
                  onNewEntry={openQuickEntry}
                  onOpenPassbook={(id) => setPassbookMemberId(id)}
                  onViewReceipt={(tx) => setReceiptTx(tx)}
                  onSaved={showToast}
                />
              )}

              {activeTab === 'reports' && (
                <ReportsView
                  firm={firm}
                  summary={firmSummary}
                  memberSummaries={memberSummaries}
                  monthlySeries={monthlySeries}
                  transactions={transactions}
                  selectedMonth={selectedMonth}
                  onMonthChange={setSelectedMonth}
                  language={language}
                  onOpenPassbook={(id) => setPassbookMemberId(id)}
                />
              )}

              {activeTab === 'settings' && (
                <SettingsView
                  firm={firm}
                  ownerId={firmOwnerId!}
                  currentMemberCount={members.length}
                  language={language}
                  onLanguageChange={handleLanguageChange}
                  onFirmUpdated={showToast}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Modals & Drawers */}
      <EntryModal
        open={entryModalState.open}
        onClose={() => setEntryModalState({ open: false })}
        firm={firm}
        ownerId={firmOwnerId!}
        recordedBy={user.uid}
        defaultHandledBy={user.displayName || user.phoneNumber || ''}
        memberSummaries={memberSummaries}
        availableBalance={firmSummary.availableBalance}
        selectedMonth={selectedMonth}
        language={language}
        initialMemberId={entryModalState.memberId}
        initialType={entryModalState.type}
        initialAmount={entryModalState.amount}
        onSaved={(msg, savedTx) => {
          showToast(msg);
          if (savedTx) setReceiptTx(savedTx);
        }}
      />

      <MemberModal
        open={memberModalState.open}
        onClose={() => setMemberModalState({ open: false, member: null })}
        firm={firm}
        ownerId={firmOwnerId!}
        memberToEdit={memberModalState.member}
        nextMemberIndex={members.length + 1}
        language={language}
        onSaved={showToast}
      />

      <PassbookDrawer
        memberSummary={activePassbookSummary}
        firm={firm}
        transactions={transactions}
        language={language}
        onClose={() => setPassbookMemberId(null)}
        onQuickEntry={(memberId, type, amount) => {
          openQuickEntry(memberId, type, amount);
        }}
        onViewReceipt={(tx) => setReceiptTx(tx)}
        onEditMember={() => {
          if (activePassbookSummary) {
            setMemberModalState({ open: true, member: activePassbookSummary.member });
          }
        }}
      />

      <ReceiptModal
        transaction={receiptTx}
        firm={firm}
        members={members}
        memberSummary={receiptTx ? memberSummaries.find((m) => m.member.id === receiptTx.memberId) : undefined}
        availableBalance={firmSummary.availableBalance}
        language={language}
        onClose={() => setReceiptTx(null)}
      />

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 bg-slate-900 text-white text-xs font-medium rounded-lg border border-slate-800 no-print"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      <OfflineIndicator language={language} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BachatFirmApp />
    </ErrorBoundary>
  );
}
