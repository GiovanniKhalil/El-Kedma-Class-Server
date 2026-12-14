import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Lock, KeyRound, CheckCircle, ShieldAlert, Eye, EyeOff, Sparkles } from 'lucide-react';

export const ChangePasswordModal: React.FC = () => {
  const { currentAccount, changePassword } = useApp();
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);

  // If user doesn't need to change password, do not show
  if (!currentAccount || !currentAccount.mustChangePassword) {
    return null;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (newPassword.length < 4) {
      setError('كلمة المرور يجب أن تتكون من 4 خانات على الأقل (أحرف أو أرقام)');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('كلمتا المرور غير متطابقتين، يرجى التأكد وإعادة الكتابة');
      return;
    }

    if (newPassword === currentAccount.temporaryPasswordString) {
      setError('يرجى اختيار كلمة مرور جديدة مختلفة عن كلمة المرور المؤقتة السابقة');
      return;
    }

    const res = await changePassword(newPassword);
    if (res.success) {
      setIsSuccess(true);
      setTimeout(() => {
        setIsSuccess(false);
      }, 1000);
    } else {
      setError(res.error || 'حدث خطأ أثناء حفظ كلمة المرور');
    }
  };

  return (
    <div className="fixed inset-0 w-full h-full z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-sm animate-in fade-in">
      <div 
        className="w-full max-w-[calc(100vw-24px)] sm:max-w-md mx-auto bg-white rounded-3xl shadow-2xl border-2 border-[#D4AF37] overflow-hidden overflow-x-hidden max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header with Church Gold Banner */}
        <div className="bg-gradient-to-r from-[#7A1523] via-[#8C1B2A] to-[#620F1B] p-6 text-white text-center relative">
          <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-[#D4AF37]/20 border border-[#D4AF37] flex items-center justify-center shadow-inner">
            <KeyRound className="w-7 h-7 text-[#F5C542]" />
          </div>
          <h3 className="text-xl font-black">تعيين كلمة المرور الدائمة</h3>
          <p className="text-xs text-[#FAF4EB]/90 mt-1.5 leading-relaxed">
            مرحباً يا <strong className="text-[#F5C542]">{currentAccount.name}</strong>! لقد دخلت بنجاح باستخدام كلمة المرور المؤقتة.
          </p>
        </div>

        {/* Content Body */}
        <div className="p-6">
          <div className="p-3.5 mb-5 rounded-2xl bg-[#FAF6EE] border border-[#EAE0D5] flex items-start gap-3 text-xs text-[#614943]">
            <ShieldAlert className="w-5 h-5 text-[#966814] shrink-0 mt-0.5" />
            <div className="leading-relaxed">
              <strong className="block text-[#7A1523] font-bold mb-0.5">تعليمات أمان الخدمة:</strong>
              حرصاً على سرية وخصوصية بيانات المخدومين والخدام، يجب تعيين كلمة مرور جديدة وسرية خاصة بك لتستخدمها في مرات الدخول القادمة.
            </div>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold text-center">
              {error}
            </div>
          )}

          {isSuccess ? (
            <div className="p-6 text-center">
              <CheckCircle className="w-12 h-12 text-emerald-600 mx-auto mb-3 animate-bounce" />
              <h4 className="text-base font-bold text-emerald-800">تم حفظ كلمة المرور بنجاح!</h4>
              <p className="text-xs text-slate-600 mt-1">جاري توجيهك إلى شاشة التطبيق...</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#2C1813] mb-1.5">
                  كلمة المرور الجديدة:
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="اكتب كلمة مرور قوية وسهلة التذكر"
                    className="w-full py-2.5 px-3.5 pr-10 text-sm rounded-xl border border-[#EAE0D5] focus:outline-none focus:border-[#7A1523] focus:ring-2 focus:ring-[#7A1523]/15 transition-all text-right"
                    required
                    autoFocus
                  />
                  <Lock className="w-4 h-4 text-slate-400 absolute right-3 top-3.5" />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute left-3 top-3 text-slate-400 hover:text-slate-600"
                    title={showPassword ? 'إخفاء' : 'إظهار'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#2C1813] mb-1.5">
                  تأكيد كلمة المرور الجديدة:
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="أعد كتابة كلمة المرور للتأكيد"
                    className="w-full py-2.5 px-3.5 pr-10 text-sm rounded-xl border border-[#EAE0D5] focus:outline-none focus:border-[#7A1523] focus:ring-2 focus:ring-[#7A1523]/15 transition-all text-right"
                    required
                  />
                  <Lock className="w-4 h-4 text-slate-400 absolute right-3 top-3.5" />
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="w-full py-3 px-4 bg-[#7A1523] hover:bg-[#620F1B] text-white rounded-xl font-bold text-sm shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4 text-[#F5C542]" />
                  حفظ كلمة المرور والدخول للخدمة
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
