import React, { useEffect, useRef, useState } from 'react';
import {
  ConfirmationResult,
  createUserWithEmailAndPassword,
  RecaptchaVerifier,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  Phone,
  Shield,
  Sparkles,
} from 'lucide-react';
import { auth, googleProvider } from '../firebase';
import { ensureUserDocuments } from '../services/companionDb';
import { AuthSubScreen } from '../types';
import { ApnaOrb, VoiceWaveform } from './ApnaOrb';

interface AuthScreenProps {
  onBackToSplash: () => void;
  onAuthenticated: () => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  onBackToSplash,
  onAuthenticated,
}) => {
  const [mode, setMode] = useState<AuthSubScreen>('google');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [phoneNumber, setPhoneNumber] = useState('+1');
  const [otpCode, setOtpCode] = useState('');
  const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [providerHelpNeeded, setProviderHelpNeeded] = useState<'email' | 'phone' | null>(null);

  const recaptchaContainerRef = useRef<HTMLDivElement | null>(null);
  const recaptchaVerifierRef = useRef<RecaptchaVerifier | null>(null);

  useEffect(() => {
    return () => {
      if (recaptchaVerifierRef.current) {
        try {
          recaptchaVerifierRef.current.clear();
        } catch {
          // ignore cleanup
        }
        recaptchaVerifierRef.current = null;
      }
    };
  }, []);

  const formatAuthError = (err: unknown): string => {
    const code = (err as { code?: string })?.code ?? '';
    if (code === 'auth/operation-not-allowed' || code === 'auth/configuration-not-found') {
      if (mode === 'phone') setProviderHelpNeeded('phone');
      else setProviderHelpNeeded('email');
      return 'This sign-in method is not yet enabled in your Firebase project. Please follow the setup step below or use Google Sign-In.';
    }
    if (code === 'auth/popup-closed-by-user') {
      return 'Sign-in window was closed before completing.';
    }
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password') {
      return 'Invalid email or password. Please try again or reset your password.';
    }
    if (code === 'auth/email-already-in-use') {
      return 'An account with this email already exists. Try signing in instead.';
    }
    if (code === 'auth/weak-password') {
      return 'Please choose a stronger password (at least 6 characters).';
    }
    if (code === 'auth/invalid-phone-number') {
      return 'Please enter a valid international phone number (e.g. +15551234567).';
    }
    return err instanceof Error ? err.message : 'Authentication failed. Please try again.';
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setProviderHelpNeeded(null);
    setLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      await ensureUserDocuments(cred.user);
      onAuthenticated();
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setProviderHelpNeeded(null);
    setLoading(true);
    try {
      if (mode === 'signup') {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (name.trim()) {
          await updateProfile(cred.user, { displayName: name.trim() });
        }
        await ensureUserDocuments(cred.user, name.trim());
        onAuthenticated();
      } else {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        await ensureUserDocuments(cred.user);
        onAuthenticated();
      }
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    if (!email.trim()) {
      setErrorMsg('Please enter your email address.');
      return;
    }
    setLoading(true);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setInfoMsg('Password reset link sent! Please check your email inbox.');
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setProviderHelpNeeded(null);
    setLoading(true);
    try {
      if (!recaptchaVerifierRef.current && recaptchaContainerRef.current) {
        recaptchaVerifierRef.current = new RecaptchaVerifier(auth, recaptchaContainerRef.current, {
          size: 'invisible',
        });
      }
      if (!recaptchaVerifierRef.current) {
        throw new Error('Verification widget could not initialize.');
      }
      const result = await signInWithPhoneNumber(
        auth,
        phoneNumber.trim(),
        recaptchaVerifierRef.current
      );
      setConfirmationResult(result);
      setInfoMsg('Verification code sent via SMS. Enter the 6-digit code below.');
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmationResult) return;
    setErrorMsg(null);
    setLoading(true);
    try {
      const cred = await confirmationResult.confirm(otpCode.trim());
      await ensureUserDocuments(cred.user);
      onAuthenticated();
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0d0f17] text-slate-900 dark:text-slate-100 flex flex-col">
      <div className="max-w-5xl w-full mx-auto flex-1 px-4 sm:px-6 py-6 sm:py-10 flex flex-col justify-center">
        <div className="mb-6">
          <button
            type="button"
            onClick={onBackToSplash}
            className="min-h-[44px] inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="hidden lg:flex lg:col-span-5 relative rounded-3xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-gradient-to-b from-[#111629] via-[#0e1322] to-[#0a0d16] p-8 flex-col justify-between text-white">
            <div className="inline-flex items-center gap-2 text-xs text-cyan-300 font-medium">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Apna AI · Your AI, Your World</span>
            </div>

            <div className="my-6 flex flex-col items-center justify-center gap-5">
              <ApnaOrb size="xl" theme="aurora" state="idle" />
              <VoiceWaveform active={false} bars={14} className="h-5" />
            </div>

            <div className="space-y-2">
              <h2 className="text-2xl font-display font-bold leading-snug">
                Your chats, tools, and memories synced securely.
              </h2>
              <p className="text-xs text-slate-300 leading-relaxed">
                Sign in with Google Gmail, Mobile Number + OTP, or Email & Password to access Apna AI across Android, iPhone, and Desktop.
              </p>
            </div>
          </div>

          <div className="lg:col-span-7 rounded-3xl bg-white dark:bg-[#141720] border border-slate-200 dark:border-slate-800 p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="mb-6">
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                  {mode === 'google' && 'Sign in to Apna AI'}
                  {mode === 'login' && 'Welcome back'}
                  {mode === 'signup' && 'Create your Apna AI account'}
                  {mode === 'phone' && 'Mobile number & OTP'}
                  {mode === 'forgot' && 'Reset password'}
                </h1>
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
                  Your AI, Your World ❤️ — choose a sign-in method below.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 mb-6">
                <button
                  type="button"
                  onClick={() => {
                    setMode('google');
                    setErrorMsg(null);
                    setInfoMsg(null);
                  }}
                  className={`min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    mode === 'google'
                      ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Google Gmail
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('phone');
                    setErrorMsg(null);
                    setInfoMsg(null);
                  }}
                  className={`min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    mode === 'phone'
                      ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Mobile OTP
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setErrorMsg(null);
                    setInfoMsg(null);
                  }}
                  className={`min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    mode === 'login' || mode === 'signup' || mode === 'forgot'
                      ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Email & Password
                </button>
              </div>

              {errorMsg && (
                <div className="mb-5 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-xs sm:text-sm text-rose-800 dark:text-rose-200">
                  {errorMsg}
                </div>
              )}

              {infoMsg && (
                <div className="mb-5 p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-xs sm:text-sm text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{infoMsg}</span>
                </div>
              )}

              {providerHelpNeeded && (
                <div className="mb-5 p-4 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 text-xs text-slate-700 dark:text-slate-300 space-y-1.5">
                  <p className="font-semibold text-indigo-900 dark:text-indigo-200">
                    Enable {providerHelpNeeded === 'phone' ? 'Phone Authentication' : 'Email/Password'} in Firebase Console
                  </p>
                  <p>
                    Open Firebase Console &gt; Authentication &gt; Sign-in method for project{' '}
                    <span className="font-mono">green-journal-3g33w</span> and enable{' '}
                    {providerHelpNeeded === 'phone' ? 'Phone (SMS OTP)' : 'Email/Password'}.
                  </p>
                </div>
              )}

              {mode === 'google' && (
                <div className="space-y-4">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleGoogleSignIn}
                    className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 text-white font-semibold text-sm flex items-center justify-center gap-3 hover:opacity-95 transition-opacity disabled:opacity-60 cursor-pointer"
                  >
                    <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="currentColor"
                        d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81Z"
                      />
                    </svg>
                    <span>{loading ? 'Connecting...' : 'Continue with Google'}</span>
                  </button>
                </div>
              )}

              {(mode === 'login' || mode === 'signup') && (
                <form onSubmit={handleEmailAuth} className="space-y-4">
                  {mode === 'signup' && (
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                        Full Name
                      </label>
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Your name"
                        className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Email Address
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full min-h-[44px] pl-10 pr-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                        Password
                      </label>
                      {mode === 'login' && (
                        <button
                          type="button"
                          onClick={() => setMode('forgot')}
                          className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                        >
                          Forgot password?
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Minimum 6 characters"
                        className="w-full min-h-[44px] pl-10 pr-11 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center text-slate-400 cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm cursor-pointer"
                  >
                    {loading ? 'Please wait...' : mode === 'signup' ? 'Create Account' : 'Sign In'}
                  </button>

                  <div className="text-center text-xs text-slate-600 dark:text-slate-400 pt-1">
                    {mode === 'login' ? (
                      <button
                        type="button"
                        onClick={() => setMode('signup')}
                        className="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline cursor-pointer"
                      >
                        Need an account? Sign up
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setMode('login')}
                        className="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline cursor-pointer"
                      >
                        Already have an account? Sign in
                      </button>
                    )}
                  </div>
                </form>
              )}

              {mode === 'forgot' && (
                <form onSubmit={handleForgotPassword} className="space-y-4">
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                  />
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full min-h-[48px] rounded-xl bg-indigo-600 text-white font-semibold text-sm cursor-pointer"
                  >
                    {loading ? 'Sending...' : 'Send Reset Email'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('login')}
                    className="w-full min-h-[40px] text-xs font-medium text-slate-500 cursor-pointer"
                  >
                    Back to Sign In
                  </button>
                </form>
              )}

              {mode === 'phone' && (
                <div className="space-y-4">
                  <div ref={recaptchaContainerRef} />
                  {!confirmationResult ? (
                    <form onSubmit={handleSendOtp} className="space-y-4">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                          Mobile Number (with country code)
                        </label>
                        <div className="relative">
                          <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="tel"
                            required
                            value={phoneNumber}
                            onChange={(e) => setPhoneNumber(e.target.value)}
                            placeholder="+15551234567"
                            className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono"
                          />
                        </div>
                      </div>
                      <button
                        type="submit"
                        disabled={loading}
                        className="w-full min-h-[48px] rounded-xl bg-indigo-600 text-white font-semibold text-sm cursor-pointer"
                      >
                        {loading ? 'Sending OTP...' : 'Send OTP Code'}
                      </button>
                    </form>
                  ) : (
                    <form onSubmit={handleVerifyOtp} className="space-y-4">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                          6-Digit OTP Verification Code
                        </label>
                        <input
                          type="text"
                          required
                          maxLength={6}
                          value={otpCode}
                          onChange={(e) => setOtpCode(e.target.value)}
                          placeholder="123456"
                          className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-center tracking-[0.4em] text-base font-mono"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={loading}
                        className="w-full min-h-[48px] rounded-xl bg-indigo-600 text-white font-semibold text-sm cursor-pointer"
                      >
                        {loading ? 'Verifying...' : 'Verify OTP & Sign In'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmationResult(null)}
                        className="w-full min-h-[40px] text-xs font-medium text-slate-500 cursor-pointer"
                      >
                        Use another phone number
                      </button>
                    </form>
                  )}
                </div>
              )}
            </div>

            <div className="pt-6 mt-6 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <Shield className="w-4 h-4 text-indigo-500 shrink-0" />
              <span>Protected by Firebase Authentication and user-scoped Firestore rules.</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
