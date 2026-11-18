import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { X, Star, Sparkles, CheckCircle2 } from 'lucide-react';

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
  const effectiveStudentId =
    students.some((s) => s.id === selectedStudentId)
      ? selectedStudentId
      : preselectedStudentId || (students[0]?.id ?? '');
  const [pointsAmount, setPointsAmount] = useState(15);
  const [customReason, setCustomReason] = useState('حفظ آية الأسبوع كاملة');
  const [isSuccess, setIsSuccess] = useState(false);

  if (!isOpen) return null;

  const reasons = [
    { label: 'حفظ آية الأسبوع كاملة ⭐ (+15)', points: 15, text: 'حفظ آية الأسبوع كاملة' },
    { label: 'مسابقة وتلوين نشاط الدرس 🎨 (+20)', points: 20, text: 'إبداع في تلوين ونشاط الدرس' },
    { label: 'سلوك مثالي وهدوء في الصلاة 🕊️ (+15)', points: 15, text: 'هدوء وانضباط أثناء الصلاة' },
    { label: 'إحضار الإنجيل والأجبية 📖 (+10)', points: 10, text: 'إحضار الكتاب المقدس' },
    { label: 'نجمة الأسبوع المتألقة 🏆 (+25)', points: 25, text: 'نجمة الأسبوع والتفوق العام' },
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveStudentId) return;

    addStudentPoints(effectiveStudentId, pointsAmount, customReason);
    setIsSuccess(true);

    setTimeout(() => {
      setIsSuccess(false);
      onClose();
    }, 1200);
  };

  const selectedStudent = students.find((s) => s.id === effectiveStudentId);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#2C1813]/60 backdrop-blur-xs animate-in fade-in">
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
              <h3 className="text-base font-bold text-[#7A1523]">إضافة نقاط وتشجيع المخدوم</h3>
              <p className="text-xs text-[#755953]">مكافأة نجوم الحفظ والأنشطة والسلوك</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-[#755953] hover:text-[#2C1813] rounded-lg"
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
                    {s.name} ({s.className.split('-')[0]}) — رصيده الحالي: {s.totalPoints} نقطة
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Quick Reasons Chips */}
          <div>
            <label className="block text-xs font-bold text-[#2C1813] mb-2">
              سبب المكافأة السريعة:
            </label>
            <div className="space-y-1.5">
              {reasons.map((r, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => {
                    setPointsAmount(r.points);
                    setCustomReason(r.text);
                  }}
                  className={`w-full text-right p-2.5 rounded-xl text-xs font-bold border transition-all flex items-center justify-between ${
                    customReason === r.text && pointsAmount === r.points
                      ? 'border-[#D4AF37] bg-[#FAF6EE] text-[#7A1523] ring-2 ring-[#D4AF37]/30'
                      : 'border-[#EAE0D5] bg-[#FAF7F2] text-[#614943] hover:bg-[#FAF4EB]'
                  }`}
                >
                  <span>{r.label}</span>
                  <span className="font-mono font-bold text-[#A46714]">+{r.points}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Custom points input */}
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-1">
              <label className="block text-xs font-bold text-[#2C1813] mb-1">
                النقاط:
              </label>
              <input
                type="number"
                min="1"
                max="100"
                value={pointsAmount}
                onChange={(e) => setPointsAmount(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border border-[#EAE0D5] rounded-xl font-mono font-bold text-center bg-[#FAF7F2] text-[#2C1813] focus:outline-hidden focus:ring-2 focus:ring-[#7A1523]"
              />
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-bold text-[#2C1813] mb-1">
                نص وسبب التكريم:
              </label>
              <input
                type="text"
                value={customReason}
                onChange={(e) => setCustomReason(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-[#EAE0D5] rounded-xl bg-[#FAF7F2] text-[#2C1813] focus:outline-hidden focus:ring-2 focus:ring-[#7A1523]"
              />
            </div>
          </div>

          {selectedStudent && (
            <div className="bg-[#FAF6EE] border border-[#D4AF37]/50 p-3 rounded-xl text-xs text-[#2C1813] flex items-center justify-between">
              <span className="font-bold">الرصيد بعد الإضافة:</span>
              <span className="font-black text-[#A46714] font-mono text-sm">
                ⭐ {selectedStudent.totalPoints + pointsAmount} نقطة
              </span>
            </div>
          )}

          {isSuccess && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold rounded-xl flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>تمت إضافة النقاط بنجاح للمخدوم!</span>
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
              disabled={isSuccess || students.length === 0}
              className="px-5 py-2 bg-[#7A1523] hover:bg-[#620F1B] disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 shadow-xs"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#F5C542]" />
              إضافة النقاط الآن
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
