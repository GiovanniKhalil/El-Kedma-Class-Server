import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { X, ShieldCheck, User, LogOut, RefreshCw, Cloud, CloudOff } from 'lucide-react';

interface RoleSwitcherModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const RoleSwitcherModal: React.FC<RoleSwitcherModalProps> = ({ isOpen, onClose }) => {
  const {
    currentUser,
    currentRole,
    currentAccount,
    isHeadOrAssistant,
    isStudent,
    logout,
    resetToDefaultData,
    setActiveTab,
    isCloudConnected,
    isCloudSyncing,
    firebaseUser,
    cloudError,
    connectCloudWithGoogle,
    disconnectCloud,
  } = useApp();

  const [confirmReset, setConfirmReset] = useState(false);

  if (!isOpen) return null;

  const roleLabel = isStudent
    ? 'مخدوم بالأسرة'
    : currentRole === 'head_servant'
    ? 'أمين الفصل'
    : currentRole === 'assistant_head'
    ? 'مساعد أمين الفصل'
    : 'خادم بالأسرة';

  return (
    <div
      className="fixed inset-0 w-full h-full z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-sm animate-in fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[calc(100vw-24px)] sm:max-w-md mx-auto bg-white rounded-3xl shadow-2xl border border-[#EAE0D5] overflow-hidden overflow-x-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-6 py-5 border-b border-[#EAE0D5] flex items-center justify-between bg-[#FAF6EE]">
          <div>
            <h3 className="text-base font-bold text-[#7A1523] flex items-center gap-2">
              <User className="w-5 h-5 text-[#A46714]" />
              <span>حسابي والمزامنة السحابية</span>
            </h3>
            <p className="text-xs text-[#755953] mt-0.5">
              إدارة الجلسة الحالية والربط الآمن مع قاعدة البيانات
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-[#755953] hover:text-[#2C1813] hover:bg-[#FAF4EB] rounded-xl transition-colors"
            title="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-5 text-right">
          {/* Active Session Card */}
          <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#EAE0D5] flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-[#7A1523] text-[#FBF2D8] flex items-center justify-center font-bold text-xl shrink-0 shadow-2xs">
              {isStudent ? '👦' : currentUser.name.includes('ميس') ? '👩‍🏫' : '👨‍🏫'}
            </div>
            <div className="min-w-0 flex-1">
              <h4 className="font-black text-[#2C1813] text-sm truncate">{currentUser.name}</h4>
              <p className="text-xs font-bold text-[#7A1523] mt-0.5">{roleLabel}</p>
              {currentAccount?.username && (
                <p className="text-[11px] font-mono text-[#755953] mt-0.5">
                  @{currentAccount.username}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setActiveTab('profile');
                onClose();
              }}
              className="px-3 py-1.5 rounded-xl bg-white border border-[#EAE0D5] hover:border-[#D4AF37] text-[#7A1523] text-xs font-bold shrink-0"
            >
              الملف الشخصي
            </button>
          </div>

          {/* Firebase Cloud Sync Card (Strictly Head Servant Only) */}
          {currentRole === 'head_servant' && (
            <div className="p-4 rounded-2xl bg-[#FAF6EE] border border-[#D4AF37]/60 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {isCloudConnected ? (
                    <Cloud className="w-4 h-4 text-emerald-700" />
                  ) : (
                    <CloudOff className="w-4 h-4 text-[#8C6B14]" />
                  )}
                  <span className="text-xs font-black text-[#2C1813]">
                    قاعدة البيانات السحابية المشفرة (Firebase)
                  </span>
                </div>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                    isCloudConnected
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-white text-[#8C6B14] border-[#EADBCE]'
                  }`}
                >
                  {isCloudSyncing
                    ? 'جاري المزامنة...'
                    : isCloudConnected
                    ? 'متصل ومؤمّن'
                    : 'غير مربوط'}
                </span>
              </div>

              {isCloudConnected ? (
                <div className="space-y-2 text-xs text-[#614943]">
                  <p>
                    تم الربط بحساب: <strong className="font-mono text-[#2C1813]">{firebaseUser?.email}</strong>
                  </p>
                  <button
                    type="button"
                    onClick={() => void disconnectCloud()}
                    className="w-full py-2 px-3 rounded-xl bg-white hover:bg-red-50 text-red-700 border border-red-200 font-bold text-xs transition-colors"
                  >
                    فصل الاتصال السحابي
                  </button>
                </div>
              ) : (
                <div className="space-y-2 text-xs text-[#614943]">
                  <p>
                    اربط حساب جوجل الخاص بالخدمة لتفعيل الحفظ السحابي الفوري والمشفر للبيانات والجداول.
                  </p>
                  <button
                    type="button"
                    onClick={() => void connectCloudWithGoogle()}
                    className="w-full py-2.5 px-3 rounded-xl bg-[#7A1523] hover:bg-[#620F1B] text-white font-bold text-xs transition-colors flex items-center justify-center gap-2 shadow-2xs"
                  >
                    <ShieldCheck className="w-4 h-4 text-[#F5C542]" />
                    <span>ربط ومزامنة السحابة الآن (Google)</span>
                  </button>
                </div>
              )}

              {cloudError && (
                <p className="text-[11px] text-red-700 bg-red-50 p-2 rounded-xl border border-red-200">
                  {cloudError}
                </p>
              )}
            </div>
          )}

          {/* Security note on account switching */}
          <p className="text-[11px] text-[#755953] leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-200">
            للدخول بحساب خادم أو مخدوم آخر، يرجى الضغط على <strong>تسجيل الخروج</strong> للعودة الآمنة إلى شاشة تسجيل الدخول.
          </p>
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-4 bg-[#FAF6EE] border-t border-[#EAE0D5] space-y-2.5 text-xs">
          {confirmReset && isHeadOrAssistant && (
            <div className="p-2.5 rounded-xl bg-amber-50 border border-[#D4AF37] flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-[#2C1813]">
                هل تريد تصفير كافة البيانات مع الاحتفاظ ببيانات وحساب أمين الفصل بعد آخر تعديل؟
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    resetToDefaultData();
                    setConfirmReset(false);
                    onClose();
                  }}
                  className="px-3 py-1 rounded-lg bg-[#7A1523] text-white font-bold"
                >
                  تأكيد
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-3 py-1 rounded-lg bg-white border border-[#EAE0D5] text-[#614943] font-bold"
                >
                  إلغاء
                </button>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                logout();
              }}
              className="flex-1 px-4 py-2 rounded-xl border border-red-200 text-red-700 bg-red-50 hover:bg-red-100 font-bold flex items-center justify-center gap-1.5 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>تسجيل الخروج</span>
            </button>

            {isHeadOrAssistant && (
              <button
                type="button"
                onClick={() => setConfirmReset((v) => !v)}
                className="px-3 py-2 rounded-xl border border-[#D4AF37] text-[#8C6B14] bg-[#FAF4EB] hover:bg-[#F3E7D3] font-bold flex items-center justify-center gap-1.5 transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>تصفير البيانات</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-[#7A1523] text-white rounded-xl font-bold text-xs hover:bg-[#620F1B] transition-colors shadow-2xs"
            >
              إغلاق
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
