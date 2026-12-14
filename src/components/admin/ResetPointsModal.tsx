import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { AlertTriangle, RotateCcw, X, ShieldAlert, CheckCircle2 } from 'lucide-react';

interface ResetPointsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ResetPointsModal: React.FC<ResetPointsModalProps> = ({ isOpen, onClose }) => {
  const { isHeadOrAssistant, resetAllStudentsPoints, students, currentUser } = useApp();
  const [confirmationInput, setConfirmationInput] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  // Extra safety guard: strictly Ameen and Assistant
  if (!isHeadOrAssistant) {
    return (
      <div className="fixed inset-0 w-full h-full z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-sm animate-in fade-in">
        <div className="bg-white rounded-3xl p-6 w-full max-w-[calc(100vw-24px)] sm:max-w-md mx-auto text-center space-y-4 shadow-2xl border border-red-200 overflow-x-hidden">
          <ShieldAlert className="w-12 h-12 text-red-600 mx-auto" />
          <h2 className="text-lg font-black text-red-700">غير مصرح لك بالوصول</h2>
          <p className="text-xs text-slate-600">
            خاصية تصفير النقاط مخصصة فقط لأمين الفصل ومساعد أمين الفصل.
          </p>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700"
          >
            إغلاق
          </button>
        </div>
      </div>
    );
  }

  const CONFIRMATION_KEYWORD = 'تصفير النقاط';
  const isKeywordMatching =
    confirmationInput.trim() === CONFIRMATION_KEYWORD || confirmationInput.trim() === 'تأكيد';

  const totalPointsSum = students.reduce((acc, s) => acc + (s.totalPoints || 0), 0);
  const studentsWithPointsCount = students.filter((s) => (s.totalPoints || 0) > 0).length;

  const handleReset = () => {
    setErrorMsg('');
    if (!isKeywordMatching) {
      setErrorMsg(`يرجى كتابة كلمة التأكيد بدقة: "${CONFIRMATION_KEYWORD}"`);
      return;
    }

    setIsSubmitting(true);
    const result = resetAllStudentsPoints(confirmationInput);
    setIsSubmitting(false);

    if (result.success) {
      setSuccessMsg(`تم تصفير نقاط جميع المخدومين بنجاح (${students.length} مخدوم). رصيد النقاط الحالي: 0`);
      setTimeout(() => {
        setSuccessMsg('');
        setConfirmationInput('');
        onClose();
      }, 1800);
    } else {
      setErrorMsg(result.error || 'حدث خطأ أثناء تصفير النقاط');
    }
  };

  return (
    <div className="fixed inset-0 w-full h-full z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-sm animate-in fade-in">
      <div
        className="w-full max-w-[calc(100vw-24px)] sm:max-w-lg mx-auto bg-white rounded-3xl shadow-2xl border border-rose-200 overflow-hidden overflow-x-hidden flex flex-col relative max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Warning Strip */}
        <div className="h-2 bg-gradient-to-r from-red-600 via-rose-500 to-amber-500" />

        {/* Modal Header */}
        <div className="px-6 py-5 border-b border-rose-100 bg-rose-50/70 flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-red-600 text-white flex items-center justify-center shadow-xs shrink-0">
              <RotateCcw className="w-5 h-5 animate-spin-reverse" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-red-100 text-red-800 border border-red-200">
                  صلاحية أمين ومساعد الفصل
                </span>
              </div>
              <h2 className="text-lg font-extrabold text-[#2C1813] mt-0.5">
                تصفير رصيد ونقاط المخدومين
              </h2>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-white/80 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-5 text-right">
          {successMsg ? (
            <div className="py-8 px-4 text-center space-y-3">
              <CheckCircle2 className="w-16 h-16 text-emerald-600 mx-auto animate-bounce" />
              <h3 className="text-base font-extrabold text-emerald-800">{successMsg}</h3>
              <p className="text-xs text-slate-500">تم تسجيل العملية رسميًا باسم {currentUser.name}</p>
            </div>
          ) : (
            <>
              {/* Critical Alert Banner */}
              <div className="bg-red-50 border border-red-200 rounded-2xl p-4 text-xs space-y-2 text-red-900">
                <div className="flex items-center gap-2 font-bold text-red-700 text-sm">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-red-600" />
                  <span>تنبيه هام وحرج قبل المتابعة!</span>
                </div>
                <p className="leading-relaxed">
                  هذه العملية ستقوم بـ <strong>إعادة رصيد جميع المخدومين إلى (0 نقطة)</strong> استعدادًا لبدء
                  فترة مسابقات أو سنة كنسية جديدة.
                </p>
                <div className="pt-2 border-t border-red-200/80 grid grid-cols-2 gap-2 text-[11px] font-bold">
                  <span className="bg-white/80 p-2 rounded-lg border border-red-100">
                    👥 عدد المخدومين: <strong>{students.length} مخدوم</strong>
                  </span>
                  <span className="bg-white/80 p-2 rounded-lg border border-red-100">
                    ⭐ إجمالي النقاط الحالية: <strong>{totalPointsSum} نقطة</strong>
                  </span>
                </div>
              </div>

              {/* Confirmation Instructions */}
              <div className="space-y-2 text-xs">
                <label className="block font-bold text-slate-800">
                  لتفعيل زر التصفير، يرجى كتابة الكلمة التأكيدية التالية كما هي في الحقل أدناه:
                </label>
                <div className="flex items-center gap-2 p-2.5 bg-slate-100 rounded-xl border border-slate-200 justify-center">
                  <span className="text-slate-500 text-xs">الكلمة التأكيدية:</span>
                  <span className="font-black text-red-700 font-mono text-sm px-2.5 py-0.5 rounded-lg bg-white border border-red-200 select-all">
                    {CONFIRMATION_KEYWORD}
                  </span>
                </div>

                <div className="mt-2">
                  <input
                    type="text"
                    placeholder={`اكتب هنا: ${CONFIRMATION_KEYWORD}`}
                    value={confirmationInput}
                    onChange={(e) => {
                      setConfirmationInput(e.target.value);
                      setErrorMsg('');
                    }}
                    className={`w-full px-3.5 py-2.5 text-center text-sm font-bold border rounded-xl transition-all focus:outline-hidden ${
                      isKeywordMatching
                        ? 'border-emerald-500 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-500/20'
                        : 'border-slate-300 bg-white text-slate-900 focus:ring-2 focus:ring-red-500'
                    }`}
                  />
                  {isKeywordMatching && (
                    <p className="text-[11px] font-bold text-emerald-700 mt-1 flex items-center justify-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      تم التحقق من الكلمة التأكيدية بنجاح، يمكنك الآن تأكيد التصفير.
                    </p>
                  )}
                </div>

                {errorMsg && (
                  <p className="text-xs font-bold text-red-600 bg-red-50 p-2 rounded-lg border border-red-200 text-center">
                    {errorMsg}
                  </p>
                )}
              </div>
            </>
          )}
        </div>

        {/* Modal Footer */}
        {!successMsg && (
          <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
            <button
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-100 text-xs font-bold transition-colors"
            >
              إلغاء وتراجع
            </button>

            <button
              onClick={handleReset}
              disabled={!isKeywordMatching || isSubmitting}
              className={`px-5 py-2.5 rounded-xl text-xs font-black flex items-center gap-2 transition-all shadow-xs ${
                isKeywordMatching && !isSubmitting
                  ? 'bg-red-600 hover:bg-red-700 text-white cursor-pointer hover:shadow-md'
                  : 'bg-slate-200 text-slate-400 cursor-not-allowed border border-slate-300'
              }`}
            >
              <RotateCcw className="w-4 h-4" />
              <span>تأكيد تصفير رصيد كل المخدومين</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
