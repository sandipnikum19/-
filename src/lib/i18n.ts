import { Language, MemberRole, PaymentMode, TransactionType } from '../types';

export const TRANSLATIONS = {
  en: {
    appName: 'जय माता दि सहायता निधी',
    navOverview: 'Overview',
    navMonthly: 'Monthly Summary',
    navLoans: 'Withdrawals',
    navMembers: 'Members',
    navEntries: 'All Entries',
    navReports: 'Reports',
    navSettings: 'Settings',
    newEntry: 'New Entry',
    signOut: 'Sign Out',
    signInWithGoogle: 'Continue with Google',
    landingHeadline: 'Simple flexible savings & withdrawal ledger',
    landingSubtext:
      'Members can deposit any amount anytime — ₹500, ₹1,000, ₹2,000, ₹5,000, or custom. Track every Deposit (जमा) and Withdraw (काढले) clearly by registered member name.',
    landingPoint1: 'Flexible deposits (जमा) — no fixed monthly amount',
    landingPoint2: 'Withdrawals (काढले) tracked clearly by registered name',
    landingPoint3: 'Personal passbooks, receipts, WhatsApp slip & CSV export',
    availablePool: 'Available Balance',
    totalSavings: 'Total Deposited (जमा)',
    outstandingDue: 'Pending Withdrawals',
    monthCollection: 'Deposited This Month',
    withdrawnThisMonth: 'Withdrawn this month',
    pendingThisMonth: 'No deposit yet',
    markPaid: '+ Deposit',
    recordEntry: 'Record',
    addMember: 'Add Member',
    bulkMarkPaid: 'Collect All Pending',
    searchMembers: 'Search members by name or code...',
    searchEntries: 'Search registered name, receipt, note...',
    all: 'All',
    active: 'Active',
    inactive: 'Inactive',
    paid: 'Deposited',
    partial: 'Deposited',
    pending: 'No deposit',
    hasDue: 'With Withdrawals',
    completed: 'Completed',
    voided: 'Voided',
    voidEntry: 'Void Entry',
    exportCsv: 'Export CSV',
    printRegister: 'Print Register',
    save: 'Save',
    cancel: 'Cancel',
    edit: 'Edit',
    close: 'Close',
    passbook: 'Passbook',
    monthlyCashflow: 'Monthly Deposits & Withdrawals',
    recentEntries: 'Recent Entries',
    pendingMembers: 'Member Deposits This Month',
    viewAll: 'View all',
    noEntries: 'No entries recorded yet',
    noEntriesHint: 'Add your first Deposit (जमा) or Withdraw (काढले) entry to start the register.',
    noMembers: 'No members added yet',
    noMembersHint: 'Add your 15 firm members by registered name to start recording deposits and withdrawals.',
    memberCount: 'Members',
    commitment: 'Suggested Amount',
    totalSaved: 'Total Deposited',
    totalWithdrawn: 'Total Withdrawn',
    totalRepaid: 'Returned',
    pendingDue: 'Pending Due',
    netBalance: 'Net Balance',
    interestEarned: 'Other Income',
    dividendsPaid: 'Payouts',
    firmSettings: 'Firm Settings',
    firmName: 'Firm Name',
    savingsTiers: 'Quick Amount Buttons (₹)',
    interestRate: 'Default Rate',
    fyStart: 'Financial Year Start Month',
    quickAddBatch: 'Quick Add Members (Batch)',
    language: 'Language',
    createFirmTitle: 'Set up your savings firm',
    createFirmSubtitle: 'Enter your firm name and add your 15 members by registered name. Members can deposit any amount anytime — no fixed plan required.',
    createFirmBtn: 'Create Firm & Open Ledger',
    deposit: 'Deposit',
    withdrawal: 'Withdraw',
    repayment: 'Return / Repay',
    interest: 'Other',
    dividend: 'Payout',
    activeBorrowers: 'Members With Withdrawals',
    monthlyInterestDue: 'Pending Due',
    interestRateShort: 'Status',
    collectInterest: 'Collect',
    repayPrincipal: 'Return Amount',
    viewReceipt: 'Receipt',
  },
  mr: {
    appName: 'जय माता दि सहायता निधी',
    navOverview: 'सारांश',
    navMonthly: 'मासिक तक्ता',
    navLoans: 'काढलेले पैसे',
    navMembers: 'सदस्य (१५)',
    navEntries: 'सर्व नोंदी',
    navReports: 'अहवाल / रिपोर्ट',
    navSettings: 'सेटिंग्ज',
    newEntry: 'नवीन नोंद',
    signOut: 'बाहेर पडा',
    signInWithGoogle: 'Google ने लॉगिन करा',
    landingHeadline: 'तुमच्या फर्मचे सोपे व लवचिक जमा-खर्च अ‍ॅप',
    landingSubtext:
      'कोणताही फिक्स हप्ता नाही — ज्याला जमेल तसे ₹५००, ₹१,०००, ₹२,००० किंवा कितीही रुपये जमा (Deposit) करू शकतो आणि गरजेनुसार पैसे काढू (Withdraw) शकतो.',
    landingPoint1: 'फिक्स रक्कम नाही — कितीही रुपये केव्हाही जमा (Deposit)',
    landingPoint2: 'काढलेले पैसे (Withdraw) नोंदणीकृत नावानुसार स्पष्ट हिशोब',
    landingPoint3: 'प्रत्येक सदस्याचे पासबुक, पावती, WhatsApp स्लिप व CSV',
    availablePool: 'उपलब्ध शिल्लक रक्कम',
    totalSavings: 'एकूण जमा (Deposit)',
    outstandingDue: 'काढलेली बाकी रक्कम',
    monthCollection: 'या महिन्यात जमा',
    withdrawnThisMonth: 'या महिन्यात काढले',
    pendingThisMonth: 'अजून जमा नाही',
    markPaid: '+ जमा',
    recordEntry: 'नोंदवा',
    addMember: 'सदस्य जोडा',
    bulkMarkPaid: 'सर्व बाकी जमा करा',
    searchMembers: 'नाव किंवा कोडने सदस्य शोधा...',
    searchEntries: 'सदस्य नाव, पावती किंवा कारण शोधा...',
    all: 'सर्व',
    active: 'सक्रिय',
    inactive: 'निष्क्रिय',
    paid: 'जमा झाले',
    partial: 'जमा झाले',
    pending: 'जमा नाही',
    hasDue: 'काढलेले पैसे बाकी',
    completed: 'पूर्ण',
    voided: 'रद्द',
    voidEntry: 'नोंद रद्द करा',
    exportCsv: 'CSV डाउनलोड',
    printRegister: 'प्रिंट करा',
    save: 'जतन करा',
    cancel: 'रद्द करा',
    edit: 'बदला',
    close: 'बंद करा',
    passbook: 'पासबुक',
    monthlyCashflow: 'मासिक जमा व काढलेले पैसे',
    recentEntries: 'नुकत्याच केलेल्या नोंदी',
    pendingMembers: 'या महिन्यात सदस्यांची जमा',
    viewAll: 'सर्व पहा',
    noEntries: 'अजून कोणतीही नोंद नाही',
    noEntriesHint: 'सुरुवात करण्यासाठी पहिली जमा (Deposit) किंवा काढले (Withdraw) नोंद करा.',
    noMembers: 'अजून सदस्य जोडलेले नाहीत',
    noMembersHint: 'नोंदी सुरू करण्यासाठी तुमच्या फर्मचे १५ सदस्य नावानुसार जोडा.',
    memberCount: 'सदस्य',
    commitment: 'अंदाजे रक्कम',
    totalSaved: 'एकूण जमा',
    totalWithdrawn: 'एकूण काढले',
    totalRepaid: 'परत जमा',
    pendingDue: 'येणे बाकी',
    netBalance: 'निव्वळ शिल्लक',
    interestEarned: 'इतर जमा',
    dividendsPaid: 'वाटप रक्कम',
    firmSettings: 'फर्म सेटिंग्ज',
    firmName: 'फर्मचे नाव',
    savingsTiers: 'त्वरित रक्कम बटणे (₹)',
    interestRate: 'दर',
    fyStart: 'आर्थिक वर्ष सुरू होण्याचा महिना',
    quickAddBatch: 'एकत्र सदस्य जोडा',
    language: 'भाषा',
    createFirmTitle: 'तुमची सहायता निधी फर्म तयार करा',
    createFirmSubtitle: 'फर्मचे नाव तपासा आणि १५ सदस्यांची नोंदणीकृत नावे जोडा. कोणताही फिक्स हप्ता नाही — सदस्य केव्हाही कितीही जमा करू शकतात.',
    createFirmBtn: 'फर्म तयार करा आणि सुरू करा',
    deposit: 'जमा (Deposit)',
    withdrawal: 'काढले (Withdraw)',
    repayment: 'परत जमा',
    interest: 'इतर',
    dividend: 'वाटप',
    activeBorrowers: 'पैसे काढलेले सदस्य',
    monthlyInterestDue: 'येणे बाकी',
    interestRateShort: 'स्थिती',
    collectInterest: 'जमा करा',
    repayPrincipal: 'परत जमा',
    viewReceipt: 'पावती',
  },
} as const;

export function getTypeLabel(type: TransactionType, lang: Language): string {
  const t = TRANSLATIONS[lang];
  switch (type) {
    case 'deposit':
      return t.deposit;
    case 'withdrawal':
      return t.withdrawal;
    case 'repayment':
      return t.repayment;
    case 'interest':
      return t.interest;
    case 'dividend':
      return t.dividend;
  }
}

export function getRoleLabel(role: MemberRole, lang: Language): string {
  if (lang === 'en') return role;
  switch (role) {
    case 'President':
      return 'अध्यक्ष';
    case 'Treasurer':
      return 'खजिनदार';
    case 'Secretary':
      return 'सचिव';
    default:
      return 'सदस्य';
  }
}

export function getPaymentModeLabel(mode: PaymentMode, lang: Language): string {
  if (lang === 'en') return mode;
  switch (mode) {
    case 'Cash':
      return 'रोख';
    case 'UPI':
      return 'UPI';
    case 'Bank Transfer':
      return 'बँक ट्रान्सफर';
  }
}
