import React, { useState, useEffect } from 'react';
import {
  X,
  Lock,
  ShieldCheck,
  Mail,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  Loader2,
  LogOut,
  ArrowRight,
  RefreshCw,
  Copy,
  Check,
  ExternalLink,
  KeyRound,
} from 'lucide-react';
import {
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  sendEmailVerification,
  signOut,
  User,
} from 'firebase/auth';
import {
  auth,
  ADMIN_EMAIL,
  signInWithGoogleSmart,
  signInWithGoogleByRedirect,
  detectInAppBrowser,
  isEmbeddedIframe,
} from '../../firebase.js';
import { checkIsFirebaseAdmin } from '../../services/api.js';
import { useStore } from '../../context/StoreContext.js';

const GoogleLogoSvg: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
    />
  </svg>
);

interface AdminLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const AdminLoginModal: React.FC<AdminLoginModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const {
    isAdmin,
    adminUser,
    setAdminUser,
    firebaseUser,
    pendingAdminRedirectDenied,
    clearPendingAdminRedirectDenied,
    authRedirectError,
    clearAuthRedirectError,
    t,
    showToast,
  } = useStore();

  const [authMode, setAuthMode] = useState<'google' | 'email'>('google');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [needsEmailVerifyUser, setNeedsEmailVerifyUser] = useState<User | null>(null);
  const [deniedAccount, setDeniedAccount] = useState<{ email: string; uid: string } | null>(null);
  const [copiedUid, setCopiedUid] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [showRedirectHint, setShowRedirectHint] = useState(false);

  const inAppBrowser = detectInAppBrowser();
  const canRedirectFallback = !isEmbeddedIframe();

  useEffect(() => {
    if (isOpen && isAdmin && adminUser) {
      onSuccess();
      onClose();
    }
  }, [isOpen, isAdmin, adminUser]);

  useEffect(() => {
    if (isOpen) {
      setEmail('');
      setPassword('');
      setShowPassword(false);
      setInfoMsg(null);
      setNeedsEmailVerifyUser(null);
      setShowRedirectHint(false);

      if (pendingAdminRedirectDenied) {
        setDeniedAccount(pendingAdminRedirectDenied);
        setError(
          t(
            `Access denied for ${pendingAdminRedirectDenied.email || pendingAdminRedirectDenied.uid}. This account is not registered as an Admin yet.`,
            `${pendingAdminRedirectDenied.email || pendingAdminRedirectDenied.uid} অ্যাকাউন্টটি এখনো Admin হিসেবে অনুমোদিত নয়।`
          )
        );
        clearPendingAdminRedirectDenied();
      } else if (authRedirectError) {
        setDeniedAccount(null);
        setError(authRedirectError);
        clearAuthRedirectError();
      } else {
        setDeniedAccount(null);
        setError(null);
      }
    }
  }, [isOpen]);

  const handleClose = () => {
    setEmail('');
    setPassword('');
    setError(null);
    setInfoMsg(null);
    setNeedsEmailVerifyUser(null);
    setDeniedAccount(null);
    setShowPassword(false);
    onClose();
  };

  if (!isOpen) return null;

  const finalizeAdminUser = async (user: User) => {
    const authorized = await checkIsFirebaseAdmin(
      user.uid,
      user.email,
      user.emailVerified
    );

    if (!authorized) {
      const isPrimaryEmailUnverified =
        Boolean(user.email) &&
        user.email!.toLowerCase() === ADMIN_EMAIL.toLowerCase() &&
        !user.emailVerified;

      if (isPrimaryEmailUnverified) {
        setNeedsEmailVerifyUser(user);
        setDeniedAccount(null);
        setError(
          t(
            `Your admin email (${user.email}) is not verified yet. Send a verification email below and click Check Again, or sign in directly with Google.`,
            `আপনার অ্যাডমিন Gmail (${user.email}) এখনো ভেরিফাই করা হয়নি। নিচের বাটন থেকে ভেরিফিকেশন লিংক পাঠিয়ে কনফার্ম করুন অথবা Google দিয়ে লগইন করুন।`
          )
        );
        return;
      }

      setNeedsEmailVerifyUser(null);
      setDeniedAccount({ email: user.email || '', uid: user.uid });
      setError(
        t(
          `Access denied for ${user.email || user.uid}. This account is not registered in the Admin list yet.`,
          `${user.email || user.uid} অ্যাকাউন্টটি এখনো অ্যাডমিন লিস্টে অনুমোদিত নয়।`
        )
      );
      return;
    }

    setNeedsEmailVerifyUser(null);
    setDeniedAccount(null);
    setAdminUser({
      uid: user.uid,
      email: user.email || '',
      role: 'Super Admin',
      name: user.displayName || user.email?.split('@')[0] || 'Admin',
      photoURL: user.photoURL || undefined,
    });

    showToast(t('Welcome back, Admin!', 'স্বাগতম অ্যাডমিন!'));
    setEmail('');
    setPassword('');
    onSuccess();
    onClose();
  };

  const formatGoogleErr = (err: any) => {
    const code = err?.code || '';
    const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
    if (code === 'auth/popup-closed-by-user') {
      return t(
        'Sign-in popup closed before finishing. If your phone browser blocks/closes popups, tap "Mobile Redirect Login" below.',
        'লগইন পপআপ সম্পন্ন হওয়ার আগেই বন্ধ হয়ে গেছে। ফোনে সমস্যা হলে নিচের "Mobile Redirect Login" বাটন দিয়ে চেষ্টা করুন।'
      );
    }
    if (code === 'auth/popup-blocked') {
      return t(
        'Sign-in popup was blocked by this phone browser. Use "Mobile Redirect Login" below.',
        'এই ফোনের ব্রাউজার পপআপ ব্লক করেছে। নিচের "Mobile Redirect Login" ব্যবহার করুন।'
      );
    }
    if (code === 'auth/unauthorized-domain') {
      return `Domain "${host}" is not authorized in Firebase Authentication yet. Add "${host}" in Firebase Console → Authentication → Settings → Authorized domains.`;
    }
    return err?.message || t('Google sign-in failed.', 'গুগল লগইন সফল হয়নি।');
  };

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError(null);
    setInfoMsg(null);
    setDeniedAccount(null);
    setNeedsEmailVerifyUser(null);
    try {
      const res = await signInWithGoogleSmart('admin');
      if (!res.redirected && res.user) {
        await finalizeAdminUser(res.user);
      }
    } catch (err: any) {
      const code = err?.code || '';
      if (
        canRedirectFallback &&
        (code === 'auth/popup-closed-by-user' ||
          code === 'auth/popup-blocked' ||
          code === 'auth/cancelled-popup-request')
      ) {
        setShowRedirectHint(true);
      }
      setError(formatGoogleErr(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleRedirectSignIn = async () => {
    setLoading(true);
    setError(null);
    try {
      await signInWithGoogleByRedirect('admin');
    } catch (err: any) {
      setError(formatGoogleErr(err));
      setLoading(false);
    }
  };

  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    setLoading(true);
    setError(null);
    setInfoMsg(null);
    setDeniedAccount(null);
    setNeedsEmailVerifyUser(null);
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      await finalizeAdminUser(cred.user);
    } catch (err: any) {
      const code = err?.code || '';
      if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found'
      ) {
        setError(
          t(
            'Email or password did not match. If you normally sign in with Google, tap "Forgot / Set Password?" below to create a password for your Gmail, or use Google Sign-In.',
            'ইমেইল বা পাসওয়ার্ড মেলেনি। আপনি আগে Google দিয়ে লগইন করে থাকলে নিচের "Forgot / Set Password?" এ ক্লিক করে আপনার Gmail-এ পাসওয়ার্ড সেট করুন অথবা Google Sign-In ব্যবহার করুন।'
          )
        );
      } else if (code === 'auth/too-many-requests') {
        setError(
          t(
            'Too many login attempts. Please wait a few minutes or reset your password.',
            'অনেকবার ভুল চেষ্টা হয়েছে। কিছুক্ষণ পর চেষ্টা করুন বা পাসওয়ার্ড রিসেট করুন।'
          )
        );
      } else if (code === 'auth/unauthorized-domain') {
        const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
        setError(
          `Domain "${host}" is not authorized in Firebase Console → Authentication → Settings → Authorized domains.`
        );
      } else {
        setError(err?.message || 'Authentication failed.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleAdminPasswordReset = async () => {
    const targetEmail = email.trim();
    if (!targetEmail) {
      setError(
        t(
          'Enter your Admin Gmail address above first, then click "Forgot / Set Password?".',
          'প্রথমে উপরের বক্সে আপনার অ্যাডমিন Gmail লিখুন, তারপর "Forgot / Set Password?" চাপুন।'
        )
      );
      return;
    }
    setLoading(true);
    setError(null);
    setInfoMsg(null);
    try {
      await sendPasswordResetEmail(auth, targetEmail);
      setInfoMsg(
        t(
          `Password setup/reset link sent to ${targetEmail}! Check your Gmail inbox (and Spam folder), set a password, then sign in here on any phone.`,
          `${targetEmail}-এ পাসওয়ার্ড সেট/রিসেট লিংক পাঠানো হয়েছে! Gmail ইনবক্স (বা Spam) চেক করে পাসওয়ার্ড সেট করুন, তারপর যেকোনো ফোন থেকে লগইন করতে পারবেন।`
        )
      );
    } catch (err: any) {
      setError(err?.message || t('Could not send reset email.', 'রিসেট ইমেইল পাঠানো যায়নি।'));
    } finally {
      setLoading(false);
    }
  };

  const handleSendAdminVerification = async () => {
    const targetUser = needsEmailVerifyUser || auth.currentUser;
    if (!targetUser) return;
    setLoading(true);
    setError(null);
    try {
      await sendEmailVerification(targetUser);
      setInfoMsg(
        t(
          `Verification link sent to ${targetUser.email}. Open the link in your Gmail, then tap "I Verified — Retry" below.`,
          `${targetUser.email}-এ ভেরিফিকেশন লিংক পাঠানো হয়েছে। Gmail থেকে লিংকে ক্লিক করে নিচের "I Verified — Retry" বাটনে চাপুন।`
        )
      );
    } catch (err: any) {
      setError(err?.message || t('Please wait a minute before resending.', 'কিছুক্ষণ পর আবার চেষ্টা করুন।'));
    } finally {
      setLoading(false);
    }
  };

  const handleRecheckAdminVerification = async () => {
    const targetUser = auth.currentUser || needsEmailVerifyUser;
    if (!targetUser) return;
    setLoading(true);
    setError(null);
    try {
      await targetUser.reload();
      await finalizeAdminUser(auth.currentUser || targetUser);
    } catch (err: any) {
      setError(err?.message || 'Could not refresh account status.');
    } finally {
      setLoading(false);
    }
  };

  const handleSwitchAccount = async () => {
    await signOut(auth);
    setError(null);
    setInfoMsg(null);
    setDeniedAccount(null);
    setNeedsEmailVerifyUser(null);
  };

  const handleCopyUid = async (uid: string) => {
    try {
      await navigator.clipboard.writeText(uid);
      setCopiedUid(true);
      showToast(t('UID copied!', 'UID কপি হয়েছে!'));
      setTimeout(() => setCopiedUid(false), 2500);
    } catch {
      showToast(uid);
    }
  };

  const handleCopyStoreLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      showToast(t('Link copied! Open it in Chrome or Safari.', 'লিংক কপি হয়েছে! Chrome বা Safari-তে খুলুন।'));
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      showToast(window.location.href);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150"
      onClick={handleClose}
    >
      <div
        className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden border border-slate-200/80 my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Obsidian Header */}
        <div className="p-6 bg-[#0B0F19] text-white flex items-center justify-between relative overflow-hidden">
          <div
            className="pointer-events-none absolute inset-0 opacity-25"
            style={{
              backgroundImage:
                'radial-gradient(circle at 15% 20%, rgba(225, 29, 72, 0.45), transparent 60%)',
            }}
          />
          <div className="relative z-10 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-600/20 border border-rose-500/30 text-rose-400 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white tracking-tight">Offer Flow Admin</h3>
              <p className="text-xs text-slate-400">Protected Store Management Access</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="relative z-10 w-8 h-8 rounded-full text-slate-400 hover:text-white hover:bg-white/10 flex items-center justify-center transition-colors"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          {inAppBrowser && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px] space-y-2">
              <div className="flex items-start gap-2">
                <ExternalLink className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                <div className="leading-relaxed">
                  <p className="font-bold">
                    {t(
                      `Opened inside ${inAppBrowser}`,
                      `আপনি ${inAppBrowser} ব্রাউজারে খুলেছেন`
                    )}
                  </p>
                  <p>
                    {t(
                      'Google Sign-In does not work inside app browsers. Tap ⋮ → "Open in Chrome / Safari" or use Email & Password below.',
                      'অ্যাপের ভেতরের ব্রাউজারে Google লগইন কাজ করে না। ডান উপরের ⋮ থেকে "Open in Chrome / Safari" দিন অথবা নিচের Email & Password দিয়ে লগইন করুন।'
                    )}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCopyStoreLink}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-[11px] transition-colors"
              >
                {copiedLink ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                <span>
                  {copiedLink
                    ? t('Link Copied!', 'কপি হয়েছে!')
                    : t('Copy Store Link for Chrome', 'Chrome-এ খুলতে লিংক কপি করুন')}
                </span>
              </button>
            </div>
          )}

          {/* Clean Segmented Switch */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl text-xs font-semibold">
            <button
              type="button"
              onClick={() => {
                setAuthMode('google');
                setError(null);
                setInfoMsg(null);
              }}
              className={`min-h-[38px] py-1.5 rounded-lg transition-all whitespace-nowrap ${
                authMode === 'google'
                  ? 'bg-white text-slate-900 shadow-xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Google Sign-In
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('email');
                setError(null);
                setInfoMsg(null);
              }}
              className={`min-h-[38px] py-1.5 rounded-lg transition-all whitespace-nowrap ${
                authMode === 'email'
                  ? 'bg-white text-slate-900 shadow-xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Email &amp; Password
            </button>
          </div>

          {infoMsg && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
              <span className="leading-relaxed">{infoMsg}</span>
            </div>
          )}

          {error && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs space-y-2.5">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span className="leading-relaxed break-words">{error}</span>
              </div>

              {needsEmailVerifyUser && (
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleSendAdminVerification}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-[11px] transition-colors disabled:opacity-50"
                  >
                    <Mail className="w-3 h-3" />
                    <span>{t('Send Verification Link', 'ভেরিফিকেশন লিংক পাঠান')}</span>
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleRecheckAdminVerification}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-red-200 text-slate-800 font-bold text-[11px] hover:bg-slate-50 transition-colors disabled:opacity-50"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>{t('I Verified — Retry', 'ভেরিফাই করেছি — প্রবেশ করুন')}</span>
                  </button>
                </div>
              )}

              {deniedAccount && (
                <div className="p-2.5 rounded-lg bg-white border border-red-200/80 text-slate-700 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-slate-800">
                      {t('This Phone Account UID:', 'এই ফোনের অ্যাকাউন্ট UID:')}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyUid(deniedAccount.uid)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-900 text-white text-[10px] font-bold hover:bg-rose-600 transition-colors"
                    >
                      {copiedUid ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedUid ? t('Copied!', 'কপি হয়েছে') : t('Copy UID', 'UID কপি করুন')}</span>
                    </button>
                  </div>
                  <p className="font-mono text-[10px] bg-slate-100 px-2 py-1 rounded break-all select-all text-slate-900">
                    {deniedAccount.uid}
                  </p>
                  <p className="text-[10px] text-slate-500 leading-relaxed">
                    {t(
                      'To allow this Gmail on this phone, copy the UID above and add it from your main Admin phone under Admin → Settings → Authorized Admin Accounts.',
                      'এই ফোনের Gmail দিয়ে অ্যাডমিন প্যানেল চালাতে উপরের UID কপি করে আপনার মেইন ফোন থেকে Admin → Settings → Authorized Admin Accounts এ Add করুন।'
                    )}
                  </p>
                </div>
              )}

              {firebaseUser && (
                <button
                  type="button"
                  onClick={handleSwitchAccount}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-red-200 text-red-700 font-bold text-[11px] hover:bg-red-100/50 transition-colors"
                >
                  <LogOut className="w-3 h-3" />
                  <span>{t('Sign Out & Switch Account', 'সাইন আউট করে অন্য অ্যাকাউন্ট দিন')}</span>
                </button>
              )}
            </div>
          )}

          {!error && firebaseUser && !isAdmin && (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase text-slate-400">
                    {t('Currently Signed In', 'বর্তমান লগইন করা অ্যাকাউন্ট')}
                  </p>
                  <p className="font-bold text-slate-800 truncate">
                    {firebaseUser.email || firebaseUser.phoneNumber || firebaseUser.uid}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => finalizeAdminUser(firebaseUser)}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-900 text-white text-[11px] font-bold hover:bg-rose-600 transition-colors"
                  >
                    {t('Check Access', 'চেক করুন')}
                  </button>
                  <button
                    type="button"
                    onClick={handleSwitchAccount}
                    className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 text-[11px] font-bold hover:bg-slate-100 transition-colors"
                  >
                    {t('Switch', 'বদলান')}
                  </button>
                </div>
              </div>
            </div>
          )}

          {authMode === 'google' ? (
            <div className="space-y-3">
              <p className="text-xs text-slate-600 leading-relaxed">
                {t(
                  'Sign in with your authorized Admin Google account to manage products, customer orders, pricing, and delivery rules.',
                  'প্রোডাক্ট, অর্ডার ও সেটিংস ম্যানেজ করতে আপনার অনুমোদিত Admin Google অ্যাকাউন্ট দিয়ে সাইন ইন করুন।'
                )}
              </p>

              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={loading}
                className="w-full min-h-[44px] py-2.5 px-4 bg-white hover:bg-slate-50 active:scale-[0.99] text-slate-900 border border-slate-200 hover:border-slate-300 rounded-xl text-xs font-bold shadow-xs flex items-center justify-center gap-3 transition-all disabled:opacity-50 cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-rose-500"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-slate-600" />
                    <span>{t('Verifying Admin Access...', 'যাচাই করা হচ্ছে...')}</span>
                  </>
                ) : (
                  <>
                    <GoogleLogoSvg className="w-4 h-4 shrink-0" />
                    <span>{t('Continue with Google Admin', 'Google Admin দিয়ে লগইন করুন')}</span>
                  </>
                )}
              </button>

              {canRedirectFallback && (
                <button
                  type="button"
                  onClick={handleGoogleRedirectSignIn}
                  disabled={loading}
                  className={`w-full py-2 px-3 rounded-xl text-[11px] font-bold transition-colors flex items-center justify-center gap-1.5 ${
                    showRedirectHint
                      ? 'bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100'
                      : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
                  }`}
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>
                    {t(
                      'Popup trouble on this phone? Use Mobile Redirect Login',
                      'ফোনে পপআপ কাজ না করলে Mobile Redirect লগইন ব্যবহার করুন'
                    )}
                  </span>
                </button>
              )}
            </div>
          ) : (
            <form onSubmit={handleEmailSignIn} className="space-y-4" autoComplete="off">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t('Admin Gmail / Email', 'অ্যাডমিন Gmail / ইমেইল')}
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    name="admin-email-entry"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="aftab.azam22@gmail.com"
                    autoComplete="off"
                    className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-rose-500/20 focus:border-slate-900 transition-colors"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    {t('Password', 'পাসওয়ার্ড')}
                  </label>
                  <button
                    type="button"
                    onClick={handleAdminPasswordReset}
                    disabled={loading}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 hover:text-rose-700 hover:underline disabled:opacity-50"
                  >
                    <KeyRound className="w-3 h-3" />
                    <span>{t('Forgot / Set Password?', 'পাসওয়ার্ড ভুলে গেছেন / সেট করুন?')}</span>
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    name="admin-pass-entry"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={t('Enter password', 'পাসওয়ার্ড লিখুন')}
                    autoComplete="new-password"
                    className="w-full min-h-[44px] pl-10 pr-11 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-rose-500/20 focus:border-slate-900 transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <p className="text-[10px] text-slate-400 mt-1.5 leading-relaxed">
                  {t(
                    'Tip: If your Gmail only used Google Sign-In before, click "Forgot / Set Password?" above to create a password you can use on any phone.',
                    'টিপস: আগে শুধু Google বাটন দিয়ে লগইন করে থাকলে, "Forgot / Set Password?" এ ক্লিক করে পাসওয়ার্ড সেট করলে যেকোনো ফোন থেকে Gmail ও পাসওয়ার্ড দিয়ে ঢুকতে পারবেন।'
                  )}
                </p>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[44px] py-3 px-4 bg-slate-900 hover:bg-rose-600 active:scale-[0.99] text-white rounded-xl text-xs font-bold shadow-md transition-all disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>{loading ? t('Signing In...', 'প্রবেশ হচ্ছে...') : t('Sign In to Dashboard', 'ড্যাশবোর্ডে প্রবেশ করুন')}</span>
                {!loading && <ArrowRight className="w-3.5 h-3.5" />}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
