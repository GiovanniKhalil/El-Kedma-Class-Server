import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { apiClient, LookupRecoveryResult } from '../../services/apiClient';
import {
  Lock,
  User,
  Eye,
  EyeOff,
  Shield,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Sparkles,
  Phone,
  RefreshCw,
  Send,
  Cloud,
} from 'lucide-react';

export const LoginPage: React.FC = () => {
  const {
    login,
    bootstrapAdmin,
    resetPasswordWithPhone,
    isCloudConnected,
    connectCloudWithGoogle,
    cloudError,
  } = useApp();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // Empty-database first-time bootstrap mode
  const [needsBootstrap, setNeedsBootstrap] = useState(false);
  const [bootName, setBootName] = useState('');
  const [bootUsername, setBootUsername] = useState('admin');
  const [bootPhone, setBootPhone] = useState('');
  const [bootPassword, setBootPassword] = useState('');
  const [bootConfirmPassword, setBootConfirmPassword] = useState('');

  // Forgot password mode
  const [isForgotMode, setIsForgotMode] = useState(false);
  const [recoveryPhone, setRecoveryPhone] = useState('');
  const [newRecoveryPassword, setNewRecoveryPassword] = useState('');
  const [confirmRecoveryPassword, setConfirmRecoveryPassword] = useState('');
  const [recoverySuccess, setRecoverySuccess] = useState<string | null>(null);
  const [recoveryError, setRecoveryError] = useState<string | null>(null);
  const [matchedAccount, setMatchedAccount] = useState<LookupRecoveryResult | null>(null);

  useEffect(() => {
    let cancelled = false;
    apiClient
      .getBootstrapStatus()
      .then((res) => {
        if (!cancelled) {
          setNeedsBootstrap(Boolean(res.needsBootstrap));
        }
      })
      .catch(() => {
        // ignore network hiccup on mount
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (needsBootstrap) {
      setMatchedAccount(null);
      return;
    }
    const clean = username.trim().toLowerCase();
    if (clean.length < 2) {
      setMatchedAccount(null);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      apiClient
        .lookupRecovery(clean)
        .then((res) => {
          if (!cancelled) {
            setMatchedAccount(res.found ? res : null);
          }
        })
        .catch(() => {
          if (!cancelled) setMatchedAccount(null);
        });
    }, 180);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [username, needsBootstrap]);

  const handleBootstrapSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (bootPassword.trim().length < 4) {
      setErrorMessage('كلمة المرور يجب ألا تقل عن 4 أحرف أو أرقام');
      return;
    }
    if (bootPassword.trim() !== bootConfirmPassword.trim()) {
      setErrorMessage('كلمتا المرور غير متطابقتين');
      return;
    }

    setIsLoading(true);
    try {
      const res = await bootstrapAdmin({
        name: bootName,
        username: bootUsername,
        phone: bootPhone,
        password: bootPassword,
      });
      if (!res.success) {
        setErrorMessage(res.error || 'تعذر إنشاء حساب أمين الخدمة الأول');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setIsLoading(true);

    try {
      const res = await login(username, password);
      if (!res.success) {
        setErrorMessage(res.error || 'فشل تسجيل الدخول، يرجى مراجعة البيانات');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleRecoverySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRecoveryError(null);
    setRecoverySuccess(null);

    const targetUsername = matchedAccount?.username || username.trim().toLowerCase();
    if (!matchedAccount || !targetUsername) {
      setRecoveryError('يرجى كتابة اسم مستخدم صحيح أولاً للتعرف على الحساب');
      return;
    }

    if (newRecoveryPassword.length < 4) {
      setRecoveryError('كلمة المرور يجب ألا تقل عن 4 أحرف أو أرقام');
      return;
    }

    if (newRecoveryPassword !== confirmRecoveryPassword) {
      setRecoveryError('كلمتا المرور غير متطابقتين');
      return;
    }

    setIsLoading(true);
    try {
      const res = await resetPasswordWithPhone(
        targetUsername,
        recoveryPhone,
        newRecoveryPassword
      );

      if (res.success) {
        setRecoverySuccess('تم تغيير كلمة المرور بنجاح! جاري تسجيل دخولك تلقائياً...');
        setTimeout(() => {
          void login(targetUsername, newRecoveryPassword);
        }, 700);
      } else {
        setRecoveryError(res.error || 'رقم التليفون غير مطابق للرقم المسجل بالحساب');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between bg-gradient-to-b from-[#FAF7F2] via-[#FAF4EB] to-[#F3EADB] text-[#2C1813] selection:bg-[#7A1523]/15 selection:text-[#7A1523]">
      {/* Top Bar with Church emblem */}
      <header className="border-b border-[#EAE0D5] bg-[#FFFDF9]/90 backdrop-blur-md py-3.5 px-4 shadow-2xs">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full overflow-hidden border-2 border-[#D4AF37] shadow-xs shrink-0 bg-white ring-2 ring-[#7A1523]/10">
              <img
                src="/assets/images/church_logo_icon_transparent.png"
                alt="كنيسة ماريوحنا بالمعراج"
                className="w-full h-full object-cover"
              />
            </div>
            <div>
              <h1 className="text-sm sm:text-base font-black text-[#7A1523] leading-tight">
                أسرة الملاك ميخائيل · كنيسة ماريوحنا المعمدان
              </h1>
              <p className="text-[11px] sm:text-xs text-[#966814] font-bold">
                أسرة أولى وثانية ابتدائي · مدارس الأحد · بوابة تسجيل الدخول الموحدة
              </p>
            </div>
          </div>

          <div className="hidden sm:flex items-center gap-2 text-xs font-semibold text-[#755953] bg-[#FAF6EE] px-3 py-1.5 rounded-xl border border-[#EAE0D5]">
            <Shield className="w-3.5 h-3.5 text-[#966814]" />
            <span>بوابة آمنة ومشفرة بكلمات المرور</span>
          </div>
        </div>
      </header>

      {/* Main Login Card Area */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-6 my-auto">
        <div className="w-full max-w-md bg-white rounded-3xl shadow-xl border border-[#EAE0D5] overflow-hidden">
          {/* Header Banner */}
          <div className="bg-gradient-to-r from-[#7A1523] via-[#8C1B2A] to-[#620F1B] p-6 text-white text-center relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-[#D4AF37]/10 rounded-full blur-2xl -mr-10 -mt-10 pointer-events-none" />
            <div className="relative z-10">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-white/10 backdrop-blur-md border border-[#D4AF37]/40 mb-3 shadow-inner">
                <Lock className="w-6 h-6 text-[#F5C542]" />
              </div>
              <h2 className="text-xl sm:text-2xl font-black tracking-tight">
                {needsBootstrap
                  ? 'إعداد أمين الخدمة الأول'
                  : isForgotMode
                  ? 'استعادة وتغيير كلمة السر'
                  : 'تسجيل الدخول للخدمة'}
              </h2>
              <p className="text-xs text-[#FAF4EB]/85 mt-1 font-medium">
                {needsBootstrap
                  ? 'قاعدة البيانات فارغة — أنشئ حساب أمين الفصل لبدء تشغيل النظام'
                  : isForgotMode
                  ? 'أدخل اسم المستخدم لتعيين كلمة سر جديدة'
                  : 'أدخل اسم المستخدم وكلمة المرور الخاصة بك للمتابعة'}
              </p>
            </div>
          </div>

          {/* Body */}
          <div className="p-6 sm:p-7">
            {/* Error Message */}
            {errorMessage && (
              <div className="mb-5 p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                <div className="leading-relaxed">{errorMessage}</div>
              </div>
            )}

            {/* Account Preview Badge when username recognized */}
            {matchedAccount && (
              <div className="mb-5 p-3 rounded-2xl bg-[#FAF6EE] border border-[#EADBCE] flex items-center gap-3 transition-all animate-in fade-in">
                <div className="w-9 h-9 rounded-full bg-[#7A1523] text-white flex items-center justify-center text-sm font-bold shrink-0 shadow-2xs">
                  {matchedAccount.userType === 'student' ? '👦' : '👨‍🏫'}
                </div>
                <div className="min-w-0 flex-1 text-right">
                  <div className="flex items-center gap-1.5">
                    <span className="font-black text-xs text-[#2C1813] truncate">
                      {matchedAccount.name}
                    </span>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  </div>
                  <span className="text-[11px] text-[#8C6B14] font-bold block truncate">
                    {matchedAccount.role === 'head_servant'
                      ? 'أمين الفصل'
                      : matchedAccount.role === 'assistant_head'
                      ? 'مساعد أمين الفصل'
                      : matchedAccount.role === 'servant'
                      ? 'خادم بالأسرة'
                      : 'مخدوم'}
                  </span>
                </div>
              </div>
            )}

            {needsBootstrap ? (
              <form onSubmit={handleBootstrapSubmit} className="space-y-4">
                <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed">
                  هذه الخطوة تظهر مرة واحدة فقط عند تشغيل التطبيق على قاعدة بيانات فارغة لإنشاء حساب أمين الخدمة الأول.
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#2C1813] mb-1 text-right">
                    الاسم الكامل لأمين الخدمة:
                  </label>
                  <input
                    type="text"
                    value={bootName}
                    onChange={(e) => setBootName(e.target.value)}
                    placeholder="مثال: أ/ أمير فريد"
                    className="w-full py-2.5 px-3.5 text-sm rounded-xl border border-[#EAE0D5] bg-[#FAF8F5] focus:bg-white focus:outline-none focus:border-[#7A1523] text-right font-medium"
                    required
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#2C1813] mb-1 text-right">
                      اسم المستخدم (Username):
                    </label>
                    <input
                      type="text"
                      value={bootUsername}
                      onChange={(e) => setBootUsername(e.target.value)}
                      placeholder="admin"
                      className="w-full py-2.5 px-3.5 text-sm rounded-xl border border-[#EAE0D5] bg-[#FAF8F5] focus:bg-white focus:outline-none focus:border-[#7A1523] text-right font-mono"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#2C1813] mb-1 text-right">
                      رقم الموبايل:
                    </label>
                    <input
                      type="tel"
                      value={bootPhone}
                      onChange={(e) => setBootPhone(e.target.value)}
                      placeholder="012XXXXXXXX"
                      className="w-full py-2.5 px-3.5 text-sm rounded-xl border border-[#EAE0D5] bg-[#FAF8F5] focus:bg-white focus:outline-none focus:border-[#7A1523] text-right font-mono"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#2C1813] mb-1 text-right">
                      كلمة المرور:
                    </label>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={bootPassword}
                      onChange={(e) => setBootPassword(e.target.value)}
                      placeholder="4 أحرف أو أكثر"
                      className="w-full py-2.5 px-3.5 text-sm rounded-xl border border-[#EAE0D5] bg-[#FAF8F5] focus:bg-white focus:outline-none focus:border-[#7A1523] text-right"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#2C1813] mb-1 text-right">
                      تأكيد كلمة المرور:
                    </label>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={bootConfirmPassword}
                      onChange={(e) => setBootConfirmPassword(e.target.value)}
                      placeholder="أعد كتابة كلمة المرور"
                      className="w-full py-2.5 px-3.5 text-sm rounded-xl border border-[#EAE0D5] bg-[#FAF8F5] focus:bg-white focus:outline-none focus:border-[#7A1523] text-right"
                      required
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-3 px-4 bg-[#7A1523] hover:bg-[#620F1B] text-white rounded-xl font-black text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isLoading ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin text-[#F5C542]" />
                      <span>جاري تفعيل النظام...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4 text-[#F5C542]" />
                      <span>إنشاء حساب أمين الخدمة والدخول</span>
                    </>
                  )}
                </button>
              </form>
            ) : !isForgotMode ? (
              /* Normal Login Form */
              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-[#2C1813] mb-1.5 text-right">
                    اسم المستخدم (Username):
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="اكتب اسم المستخدم الخاص بك"
                      className="w-full py-2.5 px-3.5 pr-10 text-sm rounded-xl border border-[#EAE0D5] bg-[#FAF8F5] focus:bg-white focus:outline-none focus:border-[#7A1523] focus:ring-2 focus:ring-[#7A1523]/15 transition-all text-right font-medium"
                      required
                      autoComplete="username"
                    />
                    <User className="w-4 h-4 text-slate-400 absolute right-3.5 top-3" />
                  </div>
                  <p className="text-[10px] text-slate-600 mt-1 text-right">
                    يتم تحديد اسم المستخدم لكل خادم ومخدوم من قِبل أمين الفصل ومساعده
                  </p>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setIsForgotMode(true);
                        setErrorMessage(null);
                      }}
                      className="text-[11px] font-bold text-[#7A1523] hover:text-[#966814] hover:underline transition-colors"
                    >
                      نسيت كلمة السر؟ (إعادة تعيين)
                    </button>
                    <label className="block text-xs font-bold text-[#2C1813]">
                      كلمة المرور (Password):
                    </label>
                  </div>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="أدخل كلمة المرور الخاصة بك"
                      className="w-full py-2.5 px-3.5 pr-10 text-sm rounded-xl border border-[#EAE0D5] bg-[#FAF8F5] focus:bg-white focus:outline-none focus:border-[#7A1523] focus:ring-2 focus:ring-[#7A1523]/15 transition-all text-right"
                      required
                      autoComplete="current-password"
                    />
                    <Lock className="w-4 h-4 text-slate-400 absolute right-3.5 top-3" />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute left-3.5 top-2.5 text-slate-400 hover:text-slate-600 p-0.5"
                      title={showPassword ? 'إخفاء' : 'إظهار'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {matchedAccount?.isTemporaryPassword && (
                    <span className="inline-block mt-1.5 text-[11px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
                      ⚡ الحساب مخصص بكلمة مرور مؤقتة - سيُطلب منك تعيين كلمة دائمة عند الدخول
                    </span>
                  )}
                </div>

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-3 px-4 bg-[#7A1523] hover:bg-[#620F1B] active:scale-[0.99] text-white rounded-xl font-black text-sm shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isLoading ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin text-[#F5C542]" />
                      <span>جاري التحقق من البيانات...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4 text-[#F5C542]" />
                      <span>تسجيل الدخول إلى الخدمة</span>
                    </>
                  )}
                </button>
              </form>
            ) : (
              /* Forgot / Reset Password Form */
              <form onSubmit={handleRecoverySubmit} className="space-y-4">
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-2xl text-xs text-amber-900 leading-relaxed">
                  <strong>إعادة تعيين كلمة السر المنسية:</strong>
                  {matchedAccount ? (
                    <p className="mt-1">
                      اسم المستخدم <strong>{matchedAccount.username}</strong> صحيح! لتأكيد هويتك وتعيين كلمة سر جديدة، أدخل رقم التليفون المسجل (أو رقم هاتف ولي الأمر).
                    </p>
                  ) : (
                    <p className="mt-1">
                      أدخل اسم المستخدم أولاً لتفعيل خطوة التحقق وإعادة تعيين كلمة السر.
                    </p>
                  )}
                </div>

                {recoveryError && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold text-center">
                    {recoveryError}
                  </div>
                )}

                {recoverySuccess && (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold text-center flex items-center justify-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>{recoverySuccess}</span>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-[#2C1813] mb-1.5 text-right">
                    اسم المستخدم (Username):
                  </label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="اكتب اسم المستخدم للتأكد منه"
                    className="w-full py-2.5 px-3.5 text-sm rounded-xl border border-[#EAE0D5] bg-[#FAF8F5] focus:bg-white focus:outline-none focus:border-[#7A1523] text-right font-medium"
                    required
                  />
                </div>

                {matchedAccount && (
                  <>
                    <div>
                      <label className="block text-xs font-bold text-[#2C1813] mb-1 text-right">
                        رقم الهاتف المسجل للحساب (أو هاتف ولي الأمر):
                      </label>
                      <div className="relative">
                        <input
                          type="tel"
                          value={recoveryPhone}
                          onChange={(e) => setRecoveryPhone(e.target.value)}
                          placeholder="مثال: 01223456789"
                          className="w-full py-2.5 px-3.5 pr-10 text-sm rounded-xl border border-[#EAE0D5] focus:outline-none focus:border-[#7A1523] text-right"
                          required
                        />
                        <Phone className="w-4 h-4 text-slate-400 absolute right-3.5 top-3" />
                      </div>
                      <p className="text-[10px] text-slate-600 mt-1 text-right">
                        تلميح: الرقم المسجل ينتهي بـ ({matchedAccount.phoneLast4 || '****'})
                      </p>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#2C1813] mb-1 text-right">
                        كلمة المرور الجديدة:
                      </label>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={newRecoveryPassword}
                        onChange={(e) => setNewRecoveryPassword(e.target.value)}
                        placeholder="كلمة المرور الجديدة"
                        className="w-full py-2.5 px-3.5 text-sm rounded-xl border border-[#EAE0D5] focus:outline-none focus:border-[#7A1523] text-right"
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#2C1813] mb-1 text-right">
                        تأكيد كلمة المرور الجديدة:
                      </label>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={confirmRecoveryPassword}
                        onChange={(e) => setConfirmRecoveryPassword(e.target.value)}
                        placeholder="أعد إدخال كلمة المرور للتأكيد"
                        className="w-full py-2.5 px-3.5 text-sm rounded-xl border border-[#EAE0D5] focus:outline-none focus:border-[#7A1523] text-right"
                        required
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={isLoading}
                      className="w-full py-3 px-4 bg-[#7A1523] hover:bg-[#620F1B] text-white rounded-xl font-bold text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-4 h-4 text-[#F5C542]" />
                      تحديث كلمة السر وتسجيل الدخول
                    </button>
                  </>
                )}

                <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => {
                      setIsForgotMode(false);
                      setRecoveryError(null);
                    }}
                    className="text-xs font-bold text-[#7A1523] hover:text-[#966814] flex items-center gap-1.5"
                  >
                    <ArrowRight className="w-3.5 h-3.5" />
                    الرجوع لشاشة الدخول العادية
                  </button>

                  <span className="text-[11px] font-bold text-[#755953] flex items-center gap-1 bg-[#FAF6EE] px-2.5 py-1 rounded-lg border border-[#EAE0D5]">
                    <Send className="w-3 h-3 text-[#A46714]" />
                    لطلب كلمة مؤقتة: تواصل مع أمين الفصل
                  </span>
                </div>
              </form>
            )}

            {/* Cloud Sync Option (Head Servant Account Only) */}
            <div className="mt-6 pt-4 border-t border-[#EAE0D5] space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#755953] font-bold flex items-center gap-1.5">
                  <Cloud className="w-3.5 h-3.5 text-[#966814]" />
                  <span>سحابة أمين الفصل (Firebase):</span>
                </span>
                {isCloudConnected ? (
                  <span className="text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded-lg border border-emerald-200">
                    متصل ومزامن
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => void connectCloudWithGoogle()}
                    className="text-[#7A1523] hover:underline font-bold"
                  >
                    ربط بحساب أمين الفصل (Google)
                  </button>
                )}
              </div>
              {cloudError && (
                <p className="text-[10px] text-red-700 bg-red-50 px-2.5 py-1.5 rounded-lg border border-red-200">
                  {cloudError}
                </p>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#EAE0D5] bg-[#FFFDF9] py-4 text-center text-xs text-[#755953]">
        <div className="max-w-6xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <p className="font-semibold">
            مدارس الأحد · كنيسة القديس يوحنا المعمدان بالمعراج · مطرانية المعادي
          </p>
          <p className="text-[11px] text-slate-600">
            «كُونُوا أَمَنَاءَ إِلَى الْمَوْتِ فَسَأُعْطِيكُمْ إِكْلِيلَ الْحَيَاةِ»
          </p>
        </div>
      </footer>
    </div>
  );
};
