import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { GradeLevel } from '../../types';
import {
  X,
  ArrowUpCircle,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
  Layers,
} from 'lucide-react';

interface BatchManageModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMode?: 'promote' | 'delete';
}

export const BatchManageModal: React.FC<BatchManageModalProps> = ({
  isOpen,
  onClose,
  initialMode = 'promote',
}) => {
  const { isHeadOrAssistant, students, promoteStudentsBatch, deleteStudentsBatch } = useApp();

  const [mode, setMode] = useState<'promote' | 'delete'>(initialMode);
  const [promoteFrom, setPromoteFrom] = useState<GradeLevel>('first_primary');
  const [deleteGrade, setDeleteGrade] = useState<GradeLevel>('second_primary');
  const [deleteConfirmInput, setDeleteConfirmInput] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  if (!isHeadOrAssistant) {
    return (
      <div
        className="fixed inset-0 w-full h-full z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-sm animate-in fade-in"
        onClick={onClose}
      >
        <div
          className="bg-white rounded-3xl p-6 w-full max-w-[calc(100vw-24px)] sm:max-w-md mx-auto text-center space-y-4 shadow-2xl border border-red-200 overflow-x-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          <ShieldAlert className="w-12 h-12 text-red-600 mx-auto" />
          <h2 className="text-lg font-black text-red-700">غير مصرح لك بالوصول</h2>
          <p className="text-xs text-slate-600">
            إدارة الدفعات (ترقية سنة دراسية أو حذف دفعة) متاحة لأمين الفصل ومساعد أمين الفصل فقط.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700"
          >
            إغلاق
          </button>
        </div>
      </div>
    );
  }

  const firstCount = students.filter((s) => s.grade === 'first_primary').length;
  const secondCount = students.filter((s) => s.grade === 'second_primary').length;

  const promoteTo: GradeLevel = promoteFrom === 'first_primary' ? 'second_primary' : 'first_primary';
  const promoteTargetCount = promoteFrom === 'first_primary' ? firstCount : secondCount;
  const deleteTargetCount = deleteGrade === 'first_primary' ? firstCount : secondCount;
  const DELETE_KEYWORD = 'حذف الدفعة';
  const isDeleteKeywordValid =
    deleteConfirmInput.trim() === DELETE_KEYWORD || deleteConfirmInput.trim() === 'تأكيد';

  const handlePromote = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsSubmitting(true);
    const res = await promoteStudentsBatch(promoteFrom, promoteTo);
    setIsSubmitting(false);

    if (res.success) {
      setSuccessMsg(
        `تم نقل وترقية ${res.promotedCount} مخدوم إلى ${
          promoteTo === 'second_primary' ? 'الصف الثاني الابتدائي (ثانية)' : 'الصف الأول الابتدائي (أولى)'
        } بنجاح!`
      );
      setTimeout(() => {
        setSuccessMsg(null);
        onClose();
      }, 1600);
    } else {
      setErrorMsg(res.error || 'تعذر تنفيذ الترقية');
    }
  };

  const handleDeleteBatch = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsSubmitting(true);
    const res = await deleteStudentsBatch(deleteGrade, deleteConfirmInput);
    setIsSubmitting(false);

    if (res.success) {
      setSuccessMsg(
        `تم حذف دفعة ${deleteGrade === 'first_primary' ? 'أولى ابتدائي' : 'ثانية ابتدائي'} بالكامل (${res.deletedCount} مخدوم).`
      );
      setDeleteConfirmInput('');
      setTimeout(() => {
        setSuccessMsg(null);
        onClose();
      }, 1600);
    } else {
      setErrorMsg(res.error || 'تعذر حذف الدفعة');
    }
  };

  return (
    <div
      className="fixed inset-0 w-full h-full z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-sm animate-in fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[calc(100vw-24px)] sm:max-w-lg mx-auto bg-white rounded-3xl shadow-2xl border border-[#EAE0D5] overflow-hidden overflow-x-hidden flex flex-col max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#EAE0D5] bg-[#FAF6EE] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#7A1523] text-white flex items-center justify-center shadow-xs">
              <Layers className="w-5 h-5 text-[#F5C542]" />
            </div>
            <div>
              <h3 className="text-base font-black text-[#2C1813]">إدارة الدفعات والانتقال السنوي</h3>
              <p className="text-xs text-[#755953]">ترقية دفعة من سنة لسنة أو حذف دفعة محددة</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[#755953] hover:text-[#2C1813] rounded-lg hover:bg-[#FAF4EB]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="px-6 py-3 bg-white border-b border-[#EAE0D5] grid grid-cols-2 gap-2.5 text-xs">
          <button
            type="button"
            onClick={() => {
              setMode('promote');
              setErrorMsg(null);
              setSuccessMsg(null);
            }}
            className={`py-2.5 px-3 rounded-2xl font-black border flex items-center justify-center gap-1.5 transition-all ${
              mode === 'promote'
                ? 'bg-[#7A1523] text-white border-[#7A1523] shadow-xs'
                : 'bg-[#FAF7F2] text-[#614943] border-[#EAE0D5]'
            }`}
          >
            <ArrowUpCircle className="w-4 h-4" />
            <span>ترقية دفعة لسنة جديدة</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMode('delete');
              setErrorMsg(null);
              setSuccessMsg(null);
            }}
            className={`py-2.5 px-3 rounded-2xl font-black border flex items-center justify-center gap-1.5 transition-all ${
              mode === 'delete'
                ? 'bg-red-600 text-white border-red-600 shadow-xs'
                : 'bg-[#FAF7F2] text-red-700 border-[#EAE0D5]'
            }`}
          >
            <Trash2 className="w-4 h-4" />
            <span>حذف دفعة كاملة</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4 text-right text-xs">
          {successMsg ? (
            <div className="py-6 text-center space-y-2">
              <CheckCircle2 className="w-14 h-14 text-emerald-600 mx-auto" />
              <p className="font-black text-emerald-800 text-sm">{successMsg}</p>
            </div>
          ) : mode === 'promote' ? (
            <>
              <div className="p-4 rounded-2xl bg-[#FAF6EE] border border-[#D4AF37]/50 space-y-2">
                <p className="font-bold text-[#2C1813] leading-relaxed">
                  يقوم هذا الإجراء بنقل جميع مخدومي الدفعة المختارة إلى السنة الدراسية التالية تلقائياً وتحديث اسم الفصل والسنة الدراسية في سجلاتهم وحساباتهم.
                </p>
                <div className="grid grid-cols-2 gap-2 pt-1 text-center">
                  <div className="p-2.5 rounded-xl bg-white border border-[#EAE0D5]">
                    <span className="text-[11px] text-[#755953] block">أولى ابتدائي حالياً</span>
                    <span className="text-base font-black text-[#7A1523] tabular-nums">{firstCount}</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white border border-[#EAE0D5]">
                    <span className="text-[11px] text-[#755953] block">ثانية ابتدائي حالياً</span>
                    <span className="text-base font-black text-[#A46714] tabular-nums">{secondCount}</span>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block font-bold text-[#2C1813]">اختر اتجاه النقل:</label>
                <select
                  value={promoteFrom}
                  onChange={(e) => setPromoteFrom(e.target.value as GradeLevel)}
                  className="w-full px-3 py-2.5 rounded-xl border border-[#EAE0D5] bg-[#FAF7F2] font-bold text-[#2C1813] focus:outline-hidden focus:ring-2 focus:ring-[#7A1523]"
                >
                  <option value="first_primary">
                    ترقية من أولى ابتدائي ← إلى ثانية ابتدائي ({firstCount} مخدوم)
                  </option>
                  <option value="second_primary">
                    نقل من ثانية ابتدائي ← إلى أولى ابتدائي ({secondCount} مخدوم)
                  </option>
                </select>
              </div>

              {promoteFrom === 'first_primary' && secondCount > 0 && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 font-semibold leading-relaxed">
                  ملاحظة: يوجد حالياً <strong>{secondCount}</strong> مخدوم في ثانية ابتدائي. إذا كانوا من دفعة العام الماضي المنتقلة لثالثة ابتدائي، يُفضل حذف دفعة ثانية أولاً من تبويب «حذف دفعة كاملة» قبل الترقية.
                </div>
              )}
            </>
          ) : (
            <>
              <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-900 space-y-2">
                <div className="flex items-center gap-2 font-black text-red-700 text-sm">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>تحذير: الحذف نهائي للدفعة المختارة</span>
                </div>
                <p className="leading-relaxed">
                  سيتم حذف جميع المخدومين في الدفعة المختارة مع حسابات دخولهم وسجلاتهم من قاعدة البيانات المحلية والسحابية.
                </p>
              </div>

              <div className="space-y-2">
                <label className="block font-bold text-[#2C1813]">اختر الدفعة المراد حذفها:</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setDeleteGrade('first_primary')}
                    className={`p-3 rounded-xl border font-bold transition-all ${
                      deleteGrade === 'first_primary'
                        ? 'bg-red-600 text-white border-red-600'
                        : 'bg-[#FAF7F2] text-[#2C1813] border-[#EAE0D5]'
                    }`}
                  >
                    أولى ابتدائي ({firstCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteGrade('second_primary')}
                    className={`p-3 rounded-xl border font-bold transition-all ${
                      deleteGrade === 'second_primary'
                        ? 'bg-red-600 text-white border-red-600'
                        : 'bg-[#FAF7F2] text-[#2C1813] border-[#EAE0D5]'
                    }`}
                  >
                    ثانية ابتدائي ({secondCount})
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block font-bold text-[#2C1813]">
                  للتأكيد، اكتب العبارة التالية: <span className="text-red-700 font-black">{DELETE_KEYWORD}</span>
                </label>
                <input
                  type="text"
                  placeholder={DELETE_KEYWORD}
                  value={deleteConfirmInput}
                  onChange={(e) => {
                    setDeleteConfirmInput(e.target.value);
                    setErrorMsg(null);
                  }}
                  className="w-full px-3 py-2.5 text-center font-bold border border-[#EAE0D5] rounded-xl bg-white focus:outline-hidden focus:ring-2 focus:ring-red-500"
                />
              </div>
            </>
          )}

          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 font-bold text-center">
              {errorMsg}
            </div>
          )}
        </div>

        {/* Footer */}
        {!successMsg && (
          <div className="px-6 py-4 bg-[#FAF6EE] border-t border-[#EAE0D5] flex items-center justify-between">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl border border-[#EAE0D5] bg-white text-[#614943] text-xs font-bold hover:bg-slate-50"
            >
              إلغاء
            </button>

            {mode === 'promote' ? (
              <button
                type="button"
                disabled={isSubmitting || promoteTargetCount === 0}
                onClick={() => void handlePromote()}
                className="px-5 py-2.5 rounded-xl bg-[#7A1523] hover:bg-[#620F1B] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-black flex items-center gap-2 shadow-xs transition-colors"
              >
                <ArrowUpCircle className="w-4 h-4 text-[#F5C542]" />
                <span>
                  {isSubmitting ? 'جاري الترقية...' : `تأكيد ترقية (${promoteTargetCount} مخدوم)`}
                </span>
              </button>
            ) : (
              <button
                type="button"
                disabled={isSubmitting || !isDeleteKeywordValid || deleteTargetCount === 0}
                onClick={() => void handleDeleteBatch()}
                className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-black flex items-center gap-2 shadow-xs transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                <span>
                  {isSubmitting ? 'جاري الحذف...' : `حذف الدفعة نهائياً (${deleteTargetCount} مخدوم)`}
                </span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
