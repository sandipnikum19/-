import React, { useEffect, useRef, useState } from 'react';
import {
  ConfirmationResult,
  RecaptchaVerifier,
  signInWithPhoneNumber,
} from 'firebase/auth';
import { ArrowRight, BookOpen, FileSpreadsheet, Phone, ShieldCheck, Wallet } from 'lucide-react';
import { auth } from '../firebase';
import { Language } from '../types';
import { TRANSLATIONS } from '../lib/i18n';
import { formatINR } from '../lib/format';

interface LandingViewProps {
  language: Language;
  onLanguageChange: (lang: Language) => void;
  onSignIn: () => void;
  signingIn: boolean;
  authError: string | null;
}

const PREVIEW_ROWS = [
  { code: 'M-01', name: 'Sandeep Nikum', deposited: 8500, withdrawn: 2000 },
  { code: 'M-02', name: 'Sunita Deshmukh', deposited: 4000, withdrawn: 0 },
  { code: 'M-03', name: 'Mahesh Kulkarni', deposited: 1500, withdrawn: 0 },
  { code: 'M-04', name: 'Priya Jadhav', deposited: 12000, withdrawn: 5000 },
  { code: 'M-05', name: 'Rajesh Patil', deposited: 2500, withdrawn: 0 },
];

export function LandingView({
  language,
  onLanguageChange,
  onSignIn,
  signingIn,
  authError,
}: LandingViewProps) {
  const t = TRANSLATIONS[language];
  const [authMode, setAuthMode] = useState<'phone' | 'google'>('phone');
  const [phoneInput, setPhoneInput] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [phoneLoading, setPhoneLoading] = useState(false);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<ConfirmationResult | null>(null);
  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);

  useEffect(() => {
    return () => {
      if (recaptchaRef.current) {
        recaptchaRef.current.clear();
        recaptchaRef.current = null;
      }
    };
  }, []);

  const getOrCreateVerifier = () => {
    if (recaptchaRef.current) {
      recaptchaRef.current.clear();
      recaptchaRef.current = null;
    }
    const verifier = new RecaptchaVerifier(auth, 'recaptcha-container', {
      size: 'invisible',
    });
    recaptchaRef.current = verifier;
    return verifier;
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setPhoneError(null);
    const digits = phoneInput.replace(/\D/g, '');
    if (digits.length !== 10) {
      setPhoneError(
        language === 'mr'
          ? 'कृपया १० अंकी मोबाईल नंबर टाका.'
          : 'Please enter a valid 10-digit Indian mobile number.'
      );
      return;
    }
    setPhoneLoading(true);
    try {
      const verifier = getOrCreateVerifier();
      const result = await signInWithPhoneNumber(auth, `+91${digits}`, verifier);
      setConfirmation(result);
      setOtpSent(true);
      setOtpInput('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('operation-not-allowed')) {
        setPhoneError(
          language === 'mr'
            ? 'Firebase Console मध्ये Phone Authentication चालू करा (Authentication → Sign-in method → Phone). तोपर्यंत Google ने लॉगिन करू शकता.'
            : 'Phone Sign-In is not enabled yet in Firebase Console (Authentication → Sign-in method → Phone). You can use Google Sign-In right now.'
        );
      } else if (msg.includes('billing-not-enabled') || msg.includes('quota-exceeded')) {
        setPhoneError(
          language === 'mr'
            ? 'SMS OTP मर्यादा / billing आवश्यक आहे. सुरक्षित पर्याय म्हणून Google ने लॉगिन करा.'
            : 'Firebase SMS OTP quota or billing is required on this project. Please use Google Sign-In as a free backup.'
        );
      } else if (msg.includes('invalid-app-credential') || msg.includes('captcha-check-failed')) {
        setPhoneError(
          language === 'mr'
            ? 'या डोमेनसाठी Phone OTP verification सेट करा किंवा Google ने लॉगिन करा.'
            : 'reCAPTCHA domain verification failed for Phone OTP. Ensure this domain is allowlisted in Firebase Auth, or use Google Sign-In.'
        );
      } else {
        setPhoneError(msg);
      }
      if (recaptchaRef.current) {
        recaptchaRef.current.clear();
        recaptchaRef.current = null;
      }
    } finally {
      setPhoneLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmation) return;
    setPhoneError(null);
    const code = otpInput.replace(/\D/g, '');
    if (code.length !== 6) {
      setPhoneError(
        language === 'mr' ? 'कृपया ६ अंकी OTP टाका.' : 'Please enter the 6-digit OTP.'
      );
      return;
    }
    setPhoneLoading(true);
    try {
      await confirmation.confirm(code);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('invalid-verification-code')) {
        setPhoneError(language === 'mr' ? 'चुकीचा OTP टाकला आहे. पुन्हा प्रयत्न करा.' : 'Invalid OTP code. Please try again.');
      } else {
        setPhoneError(msg);
      }
    } finally {
      setPhoneLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Clean 3-zone Top Bar Contract */}
      <header className="w-full max-w-6xl mx-auto px-6 py-5 flex items-center justify-between gap-8 border-b border-slate-200/80">
        <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
          {t.appName}
        </span>

        <div className="flex items-center gap-1 p-1 bg-slate-200/60 rounded-lg shrink-0">
          <button
            type="button"
            onClick={() => onLanguageChange('en')}
            className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              language === 'en' ? 'bg-white text-slate-900' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            English
          </button>
          <button
            type="button"
            onClick={() => onLanguageChange('mr')}
            className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              language === 'mr' ? 'bg-white text-slate-900' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            मराठी
          </button>
        </div>

        <button
          type="button"
          onClick={onSignIn}
          disabled={signingIn}
          className="px-4 py-2 bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          {signingIn ? 'Signing in...' : t.signInWithGoogle}
        </button>
      </header>

      {/* Main Split Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-6 py-10 lg:py-16 grid lg:grid-cols-12 gap-12 items-start">
        <div className="lg:col-span-6 space-y-6">
          <div className="space-y-3">
            <h1 className="text-3xl lg:text-[2.5rem] font-bold text-slate-900 tracking-tight leading-[1.18]">
              {t.landingHeadline}
            </h1>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-xl">
              {t.landingSubtext}
            </p>
          </div>

          {/* Auth Card: Mobile Number OTP + Google Backup */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 max-w-md">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('phone');
                  setPhoneError(null);
                }}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-md transition-colors ${
                  authMode === 'phone' ? 'bg-white text-slate-900' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Phone className="w-3.5 h-3.5" />
                {language === 'mr' ? 'मोबाईल नंबर (OTP)' : 'Mobile OTP'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('google');
                  setPhoneError(null);
                }}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-md transition-colors ${
                  authMode === 'google' ? 'bg-white text-slate-900' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                {language === 'mr' ? 'Google (Email)' : 'Google Sign-In'}
              </button>
            </div>

            {authMode === 'phone' ? (
              !otpSent ? (
                <form onSubmit={handleSendOtp} className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      {language === 'mr' ? 'नोंदणीकृत मोबाईल नंबर' : 'Registered Mobile Number'}
                    </label>
                    <div className="flex items-center border border-slate-300 rounded-lg overflow-hidden focus-within:ring-2 focus-within:ring-teal-600/25 focus-within:border-teal-700">
                      <span className="px-3 py-2.5 text-sm font-mono bg-slate-50 text-slate-600 border-r border-slate-200">
                        +91
                      </span>
                      <input
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        value={phoneInput}
                        onChange={(e) => setPhoneInput(e.target.value.replace(/\D/g, '').slice(0, 10))}
                        placeholder="98XXXXXXXX"
                        className="flex-1 px-3 py-2.5 text-sm font-mono bg-white focus:outline-none"
                        required
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={phoneLoading || phoneInput.length !== 10}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors"
                  >
                    <span>
                      {phoneLoading
                        ? language === 'mr' ? 'OTP पाठवत आहे...' : 'Sending OTP...'
                        : language === 'mr' ? 'OTP पाठवा' : 'Send OTP'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    {language === 'mr'
                      ? 'तुमचा ईमेल कुठेही दिसत नाही. जर SMS OTP सुरू नसेल तर Google Sign-In मोफत व लगेच वापरता येईल.'
                      : 'Keeps your email private. Free Google Sign-In is also available anytime as a reliable backup.'}
                  </p>
                </form>
              ) : (
                <form onSubmit={handleVerifyOtp} className="space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-600">
                      OTP sent to <strong className="font-mono text-slate-900">+91 {phoneInput}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setOtpSent(false);
                        setOtpInput('');
                        setPhoneError(null);
                      }}
                      className="text-teal-700 font-medium hover:underline"
                    >
                      Change
                    </button>
                  </div>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={otpInput}
                    onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="Enter 6-digit OTP"
                    className="w-full px-3.5 py-2.5 text-center tracking-[0.35em] text-base font-mono font-semibold border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/25 focus:border-teal-700"
                    required
                  />
                  <button
                    type="submit"
                    disabled={phoneLoading || otpInput.length !== 6}
                    className="w-full px-5 py-2.5 bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors"
                  >
                    {phoneLoading
                      ? language === 'mr' ? 'तपासत आहे...' : 'Verifying...'
                      : language === 'mr' ? 'लॉगिन करा' : 'Verify & Sign In'}
                  </button>
                </form>
              )
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-slate-600 leading-relaxed">
                  {language === 'mr'
                    ? 'कोणत्याही SMS शुल्काशिवाय व लगेच सुरक्षित लॉगिनसाठी Google खाते वापरा. तुमचा वैयक्तिक मोबाईल नंबर कोणालाही शेअर होत नाही.'
                    : 'Fast, free login with no SMS quota limits and without exposing your personal mobile number.'}
                </p>
                <button
                  type="button"
                  onClick={onSignIn}
                  disabled={signingIn}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors"
                >
                  <span>{signingIn ? 'Opening Google Sign-In...' : t.signInWithGoogle}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}

            {phoneError && (
              <p className="text-xs text-red-700 font-medium leading-relaxed bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {phoneError}
              </p>
            )}
            {authError && (
              <p className="text-xs text-red-700 font-medium">{authError}</p>
            )}
            <div id="recaptcha-container" />
          </div>

          <div className="space-y-3 pt-1">
            <div className="flex items-start gap-3">
              <FileSpreadsheet className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
              <p className="text-xs sm:text-sm text-slate-700">{t.landingPoint1}</p>
            </div>
            <div className="flex items-start gap-3">
              <Wallet className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
              <p className="text-xs sm:text-sm text-slate-700">{t.landingPoint2}</p>
            </div>
            <div className="flex items-start gap-3">
              <BookOpen className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
              <p className="text-xs sm:text-sm text-slate-700">{t.landingPoint3}</p>
            </div>
          </div>
        </div>

        {/* Crisp Ledger Register Illustration */}
        <div className="lg:col-span-6">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-5 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs text-slate-500">Sample Register View · 15 Members</p>
                <p className="text-base font-semibold text-slate-900 mt-0.5">जय माता दि सहायता निधी</p>
              </div>
              <div className="text-right">
                <p className="text-xs text-slate-500">Available Balance</p>
                <p className="font-mono text-lg font-semibold text-teal-700 tabular-nums">
                  {formatINR(245000)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 divide-x divide-slate-200 border-b border-slate-200 bg-slate-50/70">
              <div className="px-5 py-3.5">
                <p className="text-xs text-slate-500">Total Deposited</p>
                <p className="font-mono text-sm font-semibold text-emerald-700 tabular-nums mt-0.5">
                  {formatINR(28500)}
                </p>
              </div>
              <div className="px-5 py-3.5">
                <p className="text-xs text-slate-500">Withdrawn</p>
                <p className="font-mono text-sm font-semibold text-red-700 tabular-nums mt-0.5">
                  {formatINR(7000)}
                </p>
              </div>
              <div className="px-5 py-3.5">
                <p className="text-xs text-slate-500">Net Balance</p>
                <p className="font-mono text-sm font-semibold text-slate-900 tabular-nums mt-0.5">
                  {formatINR(21500)}
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500">
                    <th className="text-left font-medium px-6 py-2.5">Registered Name</th>
                    <th className="text-right font-medium px-4 py-2.5">Deposit (जमा)</th>
                    <th className="text-right font-medium px-4 py-2.5">Withdraw (काढले)</th>
                    <th className="text-right font-medium px-6 py-2.5">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {PREVIEW_ROWS.map((row) => (
                    <tr key={row.code} className="hover:bg-slate-50/70">
                      <td className="px-6 py-3">
                        <span className="font-medium text-slate-900">{row.name}</span>
                        <span className="text-xs text-slate-400 font-mono ml-2">{row.code}</span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-emerald-700 font-medium">
                        {formatINR(row.deposited)}
                      </td>
                      <td className={`px-4 py-3 text-right font-mono tabular-nums ${row.withdrawn > 0 ? 'text-red-700 font-medium' : 'text-slate-400'}`}>
                        {row.withdrawn > 0 ? formatINR(row.withdrawn) : '—'}
                      </td>
                      <td className="px-6 py-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                        {formatINR(row.deposited - row.withdrawn)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
