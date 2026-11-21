import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { X, Star, Sparkles, CheckCircle2, AlertCircle } from 'lucide-react';

interface QuickPointsModalProps {
  isOpen: boolean;
  onClose: () => void;
  preselectedStudentId?: string;
}

export const QuickPointsModal: React.FC<QuickPointsModalProps> = ({
  isOpen,
  onClose,
  preselectedStudentId,
}) => {
  const { students, addStudentPoints } = useApp();

  const [selectedStudentId, setSelectedStudentId] = useState(
    preselectedStudentId || (students[0]?.id ?? '')
  );
  const [pointsInput, setPointsInput] = useState('');
  const [customReason, setCustomReason] = useState('');
  const [pointsMode, setPointsMode] = useState<'bonus' | 'penalty'>('bonus');
  const [errorMsg, setErrorMsg] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setSelectedStudentId(preselectedStudentId || (students[0]?.id ?? ''));
    setPointsInput('');
    setCustomReason('');
    setPointsMode('bonus');
    setErrorMsg('');
    setIsSuccess(false);
  }, [isOpen, preselectedStudentId, students]);

  if (!isOpen) return null;

  const effectiveStudentId = students.some((s) => s.id === selectedStudentId)
    ? selectedStudentId
    : preselectedStudentId || (students[0]?.id ?? '');

  const rawNum = Number(pointsInput);
  const isValidScore =
    pointsInput.trim() !== '' && Number.isFinite(rawNum) && rawNum > 0 && rawNum <= 1000;
  const signedPoints = isValidScore
    ? pointsMode === 'bonus'
      ? Math.round(rawNum)
      : -Math.round(rawNum)
    : 0;

  const selectedStudent = students.find((s) => s.id === effectiveStudentId);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!effectiveStudentId) return;

    if (!customReason.trim()) {
      setErrorMsg('يرجى كتابة السبب يدوياً قبل الحفظ');
      return;
    }
    if (!isValidScore) {
      setErrorMsg('يرجى إدخال درجة / عدد نقاط صحيح أكبر من صفر');
      return;
    }

    addStudentPoints(effectiveStudentId, signedPoints, customReason.trim());
    setIsSuccess(true);

    setTimeout(() => {
      setIsSuccess(false);
      onClose();
    }, 1100);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#2C1813]/60 backdrop-blur-xs animate-in fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-[#EAE0D5] overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#EAE0D5] flex items-center justify-between bg-[#FAF6EE]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#7A1523] text-white flex items-center justify-center font-bold shadow-2xs">
              <Star className="w-4 h-4 fill-[#F5C542] text-[#F5C542]" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#7A1523]">إضافة أو تعديل نقاط المخدوم</h3>
              <p className="text-xs text-[#755953]">إدخال السبب والدرجة يدوياً حسب التقييم الفعلي</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[#755953] hover:text-[#2C1813] rounded-lg"
            title="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Select Student */}
          <div>
            <label className="block text-xs font-bold text-[#2C1813] mb-1.5">
              اختر المخدوم:
            </label>
            {students.length === 0 ? (
              <div className="p-3 text-xs font-bold text-[#755953] bg-[#FAF7F2] border border-[#EAE0D5] rounded-xl text-center">
                لا يوجد مخدومين مسجلين حالياً. أضف مخدوماً أولاً من تبويب بيانات المخدومين.
              </div>
            ) : (
              <select
                value={effectiveStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#EAE0D5] rounded-xl focus:outline-hidden focus:ring-2 focus:ring-[#7A1523] bg-[#FAF7F2] text-[#2C1813]"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.grade === 'first_primary' ? 'أولى ابتدائي' : 'ثانية ابتدائي'}) — رصيده: {s.totalPoints} نقطة
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Bonus vs Penalty Mode Toggle */}
          <div className="grid grid-cols-2 gap-2 text-xs">
            <button
              type="button"
              onClick={() => setPointsMode('bonus')}
              className={`py-2 px-3 rounded-xl font-bold border transition-all ${
                pointsMode === 'bonus'
                  ? 'bg-emerald-700 text-white border-emerald-700 shadow-2xs'
                  : 'bg-[#FAF7F2] text-[#614943] border-[#EAE0D5] hover:bg-[#FAF4EB]'
              }`}
            >
              + إضافة نقاط (تشجيع)
            </button>
            <button
              type="button"
              onClick={() => setPointsMode('penalty')}
              className={`py-2 px-3 rounded-xl font-bold border transition-all ${
                pointsMode === 'penalty'
                  ? 'bg-[#7A1523] text-white border-[#7A1523] shadow-2xs'
                  : 'bg-[#FAF7F2] text-[#614943] border-[#EAE0D5] hover:bg-[#FAF4EB]'
              }`}
            >
              - خصم نقاط
            </button>
          </div>

          {/* Manual Score & Reason Entry (No fixed presets) */}
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-[#2C1813] mb-1">
                الدرجة / عدد النقاط (إدخال يدوي) *
              </label>
              <input
                type="number"
                min="1"
                max="1000"
                required
                placeholder="اكتب عدد النقاط (مثلاً: 10 أو 25)"
                value={pointsInput}
                onChange={(e) => {
                  setPointsInput(e.target.value);
                  setErrorMsg('');
                }}
                className="w-full px-3 py-2.5 text-sm border border-[#EAE0D5] rounded-xl font-mono font-bold bg-[#FAF7F2] text-[#2C1813] focus:outline-hidden focus:ring-2 focus:ring-[#7A1523]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#2C1813] mb-1">
                السبب / نص التقييم (إدخال يدوي) *
              </label>
              <textarea
                rows={3}
                required
                placeholder="اكتب سبب إضافة أو خصم النقاط بوضوح..."
                value={customReason}
                onChange={(e) => {
                  setCustomReason(e.target.value);
                  setErrorMsg('');
                }}
                className="w-full px-3 py-2 text-xs border border-[#EAE0D5] rounded-xl bg-[#FAF7F2] text-[#2C1813] focus:outline-hidden focus:ring-2 focus:ring-[#7A1523]"
              />
            </div>
          </div>

          {selectedStudent && (
            <div className="bg-[#FAF6EE] border border-[#D4AF37]/50 p-3 rounded-xl text-xs text-[#2C1813] flex items-center justify-between">
              <span className="font-bold">الرصيد المتوقع بعد التسجيل:</span>
              <span className="font-black text-[#A46714] font-mono text-sm tabular-nums">
                ⭐ {Math.max(0, selectedStudent.totalPoints + signedPoints)} نقطة
              </span>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs font-bold rounded-xl flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {isSuccess && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold rounded-xl flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>تم تسجيل النقاط والسبب بنجاح للمخدوم!</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs text-[#755953] hover:text-[#2C1813]"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={isSuccess || students.length === 0 || !isValidScore || !customReason.trim()}
              className="px-5 py-2 bg-[#7A1523] hover:bg-[#620F1B] disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 shadow-xs"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#F5C542]" />
              حفظ التقييم والنقاط
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
