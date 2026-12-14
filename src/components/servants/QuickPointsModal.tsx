import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { PointPreset } from '../../types';
import {
  X,
  Star,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  BookmarkPlus,
  RotateCcw,
} from 'lucide-react';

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
  const { students, addStudentPoints, pointPresets, addPointPreset, deletePointPreset } = useApp();

  const [selectedStudentId, setSelectedStudentId] = useState(
    preselectedStudentId || (students[0]?.id ?? '')
  );
  const [pointsInput, setPointsInput] = useState('');
  const [customReason, setCustomReason] = useState('');
  const [pointsMode, setPointsMode] = useState<'bonus' | 'penalty'>('bonus');
  const [saveAsPreset, setSaveAsPreset] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);
  const [recentlyDeletedPreset, setRecentlyDeletedPreset] = useState<PointPreset | null>(null);
  const undoTimerRef = useRef<number | null>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      setSelectedStudentId(preselectedStudentId || (students[0]?.id ?? ''));
      setPointsInput('');
      setCustomReason('');
      setPointsMode('bonus');
      setSaveAsPreset(false);
      setErrorMsg('');
      setIsSuccess(false);
      setRecentlyDeletedPreset(null);
    } else if (isOpen && preselectedStudentId) {
      setSelectedStudentId(preselectedStudentId);
    }
    wasOpenRef.current = isOpen;
  }, [isOpen, preselectedStudentId, students]);

  useEffect(() => {
    return () => {
      if (undoTimerRef.current !== null) {
        window.clearTimeout(undoTimerRef.current);
      }
    };
  }, []);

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

  const handleSelectPreset = (preset: PointPreset) => {
    setPointsMode(preset.type);
    setPointsInput(String(preset.points));
    setCustomReason(preset.label);
    setSaveAsPreset(false);
    setErrorMsg('');
  };

  const handleDeleteCustomPreset = (preset: PointPreset) => {
    deletePointPreset(preset.id);
    setRecentlyDeletedPreset(preset);
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
    }
    undoTimerRef.current = window.setTimeout(() => {
      setRecentlyDeletedPreset(null);
      undoTimerRef.current = null;
    }, 5000);
  };

  const handleUndoDeletePreset = () => {
    if (!recentlyDeletedPreset) return;
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    addPointPreset({
      id: recentlyDeletedPreset.id,
      label: recentlyDeletedPreset.label,
      points: recentlyDeletedPreset.points,
      type: recentlyDeletedPreset.type,
    });
    setRecentlyDeletedPreset(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!effectiveStudentId) return;

    const cleanReason = customReason.trim();
    if (!cleanReason) {
      setErrorMsg('يرجى كتابة السبب يدوياً أو اختيار قالب قبل الحفظ');
      return;
    }
    if (!isValidScore) {
      setErrorMsg('يرجى إدخال درجة / عدد نقاط صحيح أكبر من صفر');
      return;
    }

    if (saveAsPreset) {
      addPointPreset({
        label: cleanReason,
        points: Math.round(rawNum),
        type: pointsMode,
      });
    }

    addStudentPoints(effectiveStudentId, signedPoints, cleanReason);
    setIsSuccess(true);

    setTimeout(() => {
      setIsSuccess(false);
      onClose();
    }, 1050);
  };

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
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-[#EAE0D5] flex items-center justify-between gap-2 bg-[#FAF6EE] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#7A1523] text-white flex items-center justify-center font-bold shadow-2xs shrink-0">
              <Star className="w-4 h-4 fill-[#F5C542] text-[#F5C542]" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-black text-[#7A1523] leading-tight">
                إضافة أو تعديل نقاط المخدوم
              </h3>
              <p className="text-[11px] sm:text-xs text-[#755953] leading-snug">
                {pointPresets.length > 0
                  ? 'اختر قالباً سريعاً أو أدخل السبب والدرجة يدوياً'
                  : 'أدخل السبب والدرجة يدوياً أو احفظه كقالب سريع'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center text-[#755953] hover:text-[#2C1813] hover:bg-[#F3E7D3]/60 rounded-xl transition-colors shrink-0"
            title="إغلاق"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto flex-1 p-4 sm:p-6 space-y-4">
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
                className="w-full min-h-[42px] px-3 py-2 text-xs sm:text-sm border border-[#EAE0D5] rounded-xl focus:outline-hidden focus:ring-2 focus:ring-[#7A1523] bg-[#FAF7F2] text-[#2C1813] font-bold"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.grade === 'first_primary' ? 'أولى ابتدائي' : 'ثانية ابتدائي'}) — رصيده: {s.totalPoints} نقطة
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Quick-Select Saved Point Presets (strictly user-saved; compact helper when empty) */}
          {pointPresets.length > 0 ? (
            <div className="bg-[#FAF6EE]/80 border border-[#D4AF37]/40 rounded-2xl p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-black text-[#7A1523] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#A46714] shrink-0" />
                  <span>قوالب النقاط السريعة المحفوظة</span>
                </span>
                <span className="text-[10px] font-bold text-[#8C6B14]">ضغطة للتعبئة</span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {pointPresets.map((preset) => {
                  const isSelected =
                    pointsMode === preset.type &&
                    Number(pointsInput) === preset.points &&
                    customReason.trim() === preset.label.trim();
                  const isBonus = preset.type === 'bonus';

                  return (
                    <div
                      key={preset.id}
                      className={`inline-flex items-stretch rounded-xl border text-xs font-bold transition-all overflow-hidden min-h-[38px] max-w-full ${
                        isSelected
                          ? isBonus
                            ? 'bg-emerald-700 text-white border-emerald-700 shadow-xs'
                            : 'bg-[#7A1523] text-white border-[#7A1523] shadow-xs'
                          : 'bg-white text-[#2C1813] border-[#EADBCE] hover:border-[#D4AF37] hover:bg-[#FFFDF9]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectPreset(preset)}
                        className="px-2.5 py-1.5 flex items-center gap-1.5 text-right cursor-pointer min-w-0"
                      >
                        <span
                          className={`px-1.5 py-0.5 rounded-lg font-mono text-[11px] font-black shrink-0 ${
                            isSelected
                              ? 'bg-white/20 text-white'
                              : isBonus
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-rose-50 text-[#7A1523] border border-rose-200'
                          }`}
                        >
                          {isBonus ? `+${preset.points}` : `-${preset.points}`}
                        </span>
                        <span className="leading-snug break-words">{preset.label}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteCustomPreset(preset)}
                        className={`min-w-[32px] px-1.5 flex items-center justify-center border-r transition-colors cursor-pointer shrink-0 ${
                          isSelected
                            ? 'border-white/20 text-white/85 hover:bg-black/15 hover:text-white'
                            : 'border-[#EAE0D5] text-[#8C6B14] hover:bg-red-50 hover:text-red-700'
                        }`}
                        title={`حذف قالب "${preset.label}"`}
                        aria-label={`حذف قالب ${preset.label}`}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>

              {recentlyDeletedPreset && (
                <div className="pt-1 flex items-center justify-between gap-2 text-[11px] bg-white px-2.5 py-1.5 rounded-xl border border-[#EAE0D5] animate-in fade-in">
                  <span className="text-[#614943] font-bold truncate">
                    تم حذف قالب «{recentlyDeletedPreset.label}»
                  </span>
                  <button
                    type="button"
                    onClick={handleUndoDeletePreset}
                    className="text-[#7A1523] hover:text-[#620F1B] font-black flex items-center gap-1 shrink-0 px-2 py-1 rounded-lg bg-[#FAF4EB]"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>تراجع</span>
                  </button>
                </div>
              )}
            </div>
          ) : recentlyDeletedPreset ? (
            <div className="flex items-center justify-between gap-2 text-[11px] bg-[#FAF6EE]/80 px-3 py-2 rounded-xl border border-[#D4AF37]/40 animate-in fade-in">
              <span className="text-[#614943] font-bold truncate">
                تم حذف قالب «{recentlyDeletedPreset.label}»
              </span>
              <button
                type="button"
                onClick={handleUndoDeletePreset}
                className="text-[#7A1523] hover:text-[#620F1B] font-black flex items-center gap-1 shrink-0 px-2.5 py-1 rounded-lg bg-white border border-[#EAE0D5]"
              >
                <RotateCcw className="w-3 h-3" />
                <span>تراجع</span>
              </button>
            </div>
          ) : (
            <p className="text-[11px] text-[#8C6B14] font-semibold px-1 leading-snug">
              لا توجد قوالب محفوظة بعد — فعّل خيار الحفظ بالأسفل لإضافة قالب سريع
            </p>
          )}

          {/* Bonus vs Penalty Mode Toggle */}
          <div className="grid grid-cols-2 gap-2 text-xs">
            <button
              type="button"
              onClick={() => setPointsMode('bonus')}
              className={`min-h-[42px] py-2 px-3 rounded-xl font-bold border transition-all cursor-pointer ${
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
              className={`min-h-[42px] py-2 px-3 rounded-xl font-bold border transition-all cursor-pointer ${
                pointsMode === 'penalty'
                  ? 'bg-[#7A1523] text-white border-[#7A1523] shadow-2xs'
                  : 'bg-[#FAF7F2] text-[#614943] border-[#EAE0D5] hover:bg-[#FAF4EB]'
              }`}
            >
              - خصم نقاط
            </button>
          </div>

          {/* Score & Reason Inputs */}
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-[#2C1813] mb-1">
                الدرجة / عدد النقاط *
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
                className="w-full min-h-[42px] px-3 py-2 text-sm border border-[#EAE0D5] rounded-xl font-mono font-bold bg-[#FAF7F2] text-[#2C1813] focus:outline-hidden focus:ring-2 focus:ring-[#7A1523]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#2C1813] mb-1">
                السبب / نص التقييم *
              </label>
              <textarea
                rows={2}
                required
                placeholder="اكتب سبب إضافة أو خصم النقاط بوضوح..."
                value={customReason}
                onChange={(e) => {
                  setCustomReason(e.target.value);
                  setErrorMsg('');
                }}
                className="w-full px-3 py-2 text-xs sm:text-sm border border-[#EAE0D5] rounded-xl bg-[#FAF7F2] text-[#2C1813] focus:outline-hidden focus:ring-2 focus:ring-[#7A1523]"
              />
            </div>

            {/* Save as reusable preset checkbox */}
            <label className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[#FAF7F2] border border-[#EAE0D5] hover:border-[#D4AF37]/70 transition-colors cursor-pointer min-h-[42px]">
              <input
                type="checkbox"
                checked={saveAsPreset}
                onChange={(e) => setSaveAsPreset(e.target.checked)}
                className="w-4 h-4 rounded accent-[#7A1523] shrink-0"
              />
              <BookmarkPlus className="w-4 h-4 text-[#A46714] shrink-0" />
              <span className="text-xs font-bold text-[#2C1813] leading-snug">
                حفظ هذا السبب والدرجة كقالب سريع للمرات القادمة
              </span>
            </label>
          </div>

          {selectedStudent && (
            <div className="bg-[#FAF6EE] border border-[#D4AF37]/50 p-3 rounded-xl text-xs text-[#2C1813] flex items-center justify-between gap-2">
              <span className="font-bold">الرصيد المتوقع بعد التسجيل:</span>
              <span className="font-black text-[#A46714] font-mono text-sm tabular-nums shrink-0">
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
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>تم تسجيل النقاط والسبب بنجاح للمخدوم!</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#EAE0D5]">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] px-4 py-2 text-xs font-bold text-[#755953] hover:text-[#2C1813] hover:bg-[#FAF7F2] rounded-xl transition-colors"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={isSuccess || students.length === 0 || !isValidScore || !customReason.trim()}
              className="min-h-[42px] px-5 py-2 bg-[#7A1523] hover:bg-[#620F1B] disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 shadow-xs"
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
