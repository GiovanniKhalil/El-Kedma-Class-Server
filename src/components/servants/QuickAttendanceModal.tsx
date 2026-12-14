import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { AttendanceSessionType } from '../../types';
import {
  getSessionLabel,
  isSameAttendanceEntry,
  normalizeAttendanceStatus,
} from '../../utils/attendanceHelper';
import { X, Check, CheckCircle2, Save, Calendar, Church, BookOpen } from 'lucide-react';

interface QuickAttendanceModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialSessionType?: AttendanceSessionType;
}

export const QuickAttendanceModal: React.FC<QuickAttendanceModalProps> = ({
  isOpen,
  onClose,
  initialSessionType = 'sunday_school',
}) => {
  const { students, updateAttendance } = useApp();
  const todayStr = new Date().toISOString().split('T')[0];

  const [sessionType, setSessionType] = useState<AttendanceSessionType>(initialSessionType);
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [filterGrade, setFilterGrade] = useState<'all' | 'first_primary' | 'second_primary'>('all');
  const [attendanceState, setAttendanceState] = useState<Record<string, 'present' | 'absent'>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  const syncKeyRef = useRef<string>('');

  // Initialize attendance map when modal opens, date changes, or session switches
  // (avoids wiping unsaved toggles if a background Firestore snapshot arrives mid-check)
  useEffect(() => {
    if (!isOpen) {
      syncKeyRef.current = '';
      return;
    }
    const nextKey = `${selectedDate}__${sessionType}`;
    if (syncKeyRef.current === nextKey) return;
    syncKeyRef.current = nextKey;

    const nextMap: Record<string, 'present' | 'absent'> = {};
    students.forEach((s) => {
      const existing = s.recentAttendance.find((rec) =>
        isSameAttendanceEntry(rec, selectedDate, sessionType)
      );
      nextMap[s.id] = existing ? normalizeAttendanceStatus(existing.status) : 'present';
    });
    setAttendanceState(nextMap);
    setSavedSuccess(false);
  }, [isOpen, selectedDate, sessionType, students]);

  useEffect(() => {
    if (isOpen) {
      setSessionType(initialSessionType);
    }
  }, [isOpen, initialSessionType]);

  const filteredStudents = useMemo(
    () => students.filter((s) => filterGrade === 'all' || s.grade === filterGrade),
    [students, filterGrade]
  );

  if (!isOpen) return null;

  const setStatus = (id: string, status: 'present' | 'absent') => {
    setAttendanceState((prev) => ({ ...prev, [id]: status }));
  };

  const setAllFilteredStatus = (status: 'present' | 'absent') => {
    setAttendanceState((prev) => {
      const next = { ...prev };
      filteredStudents.forEach((std) => {
        next[std.id] = status;
      });
      return next;
    });
  };

  const presentCount = filteredStudents.filter(
    (std) => (attendanceState[std.id] || 'present') === 'present'
  ).length;
  const absentCount = filteredStudents.length - presentCount;

  const handleSave = async () => {
    if (filteredStudents.length === 0 || isSaving) return;
    setIsSaving(true);
    const payload: Record<string, 'present' | 'absent'> = {};
    filteredStudents.forEach((std) => {
      payload[std.id] = attendanceState[std.id] || 'present';
    });

    await updateAttendance(selectedDate, payload, sessionType);
    setIsSaving(false);
    setSavedSuccess(true);
    setTimeout(() => {
      setSavedSuccess(false);
      onClose();
    }, 1000);
  };

  return (
    <div
      className="fixed inset-0 w-full h-full z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-sm animate-in fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[calc(100vw-24px)] sm:max-w-2xl mx-auto bg-white rounded-3xl shadow-2xl border border-[#EAE0D5] overflow-hidden overflow-x-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-[#EAE0D5] flex items-center justify-between gap-2 bg-[#FAF6EE] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#7A1523] text-white flex items-center justify-center font-bold shadow-2xs shrink-0">
              <Check className="w-4 h-4 text-[#F5C542]" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-black text-[#7A1523] leading-tight">
                رصد الحضور والغياب السريع
              </h3>
              <p className="text-[11px] sm:text-xs text-[#755953] leading-snug">
                تسجيل حضور {getSessionLabel(sessionType)} لمخدومي أولى وتانية ابتدائي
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

        {/* Dedicated Session Toggle Buttons (القداس vs مدارس الأحد) */}
        <div className="px-3.5 sm:px-6 py-2.5 sm:py-3 bg-white border-b border-[#EAE0D5] grid grid-cols-2 gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setSessionType('mass')}
            className={`min-h-[42px] py-2 px-2.5 sm:px-4 rounded-2xl text-xs sm:text-sm font-black transition-all flex items-center justify-center gap-1.5 sm:gap-2 border ${
              sessionType === 'mass'
                ? 'bg-[#7A1523] text-white border-[#7A1523] shadow-sm'
                : 'bg-[#FAF7F2] text-[#614943] border-[#EAE0D5] hover:bg-[#FAF4EB]'
            }`}
          >
            <Church
              className={`w-4 h-4 shrink-0 ${
                sessionType === 'mass' ? 'text-[#F5C542]' : 'text-[#A46714]'
              }`}
            />
            <span>حضور القداس</span>
          </button>

          <button
            type="button"
            onClick={() => setSessionType('sunday_school')}
            className={`min-h-[42px] py-2 px-2.5 sm:px-4 rounded-2xl text-xs sm:text-sm font-black transition-all flex items-center justify-center gap-1.5 sm:gap-2 border ${
              sessionType === 'sunday_school'
                ? 'bg-[#7A1523] text-white border-[#7A1523] shadow-sm'
                : 'bg-[#FAF7F2] text-[#614943] border-[#EAE0D5] hover:bg-[#FAF4EB]'
            }`}
          >
            <BookOpen
              className={`w-4 h-4 shrink-0 ${
                sessionType === 'sunday_school' ? 'text-[#F5C542]' : 'text-[#A46714]'
              }`}
            />
            <span>حضور مدارس الأحد</span>
          </button>
        </div>

        {/* Filters & Date selector */}
        <div className="p-3 sm:p-4 bg-[#FAF7F2] border-b border-[#EAE0D5] flex flex-wrap items-center justify-between gap-2.5 text-xs shrink-0">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#A46714] shrink-0" />
            <span className="font-bold text-[#2C1813]">التاريخ:</span>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="min-h-[36px] px-2.5 py-1 border border-[#EAE0D5] rounded-xl bg-white font-mono text-[#2C1813] focus:outline-hidden focus:ring-2 focus:ring-[#7A1523]"
            />
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setFilterGrade('all')}
              className={`min-h-[36px] px-2.5 sm:px-3 py-1 rounded-xl font-bold transition-colors ${
                filterGrade === 'all'
                  ? 'bg-[#7A1523] text-white shadow-2xs'
                  : 'bg-white text-[#614943] border border-[#EAE0D5] hover:bg-[#FAF4EB]'
              }`}
            >
              الكل ({students.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterGrade('first_primary')}
              className={`min-h-[36px] px-2.5 sm:px-3 py-1 rounded-xl font-bold transition-colors ${
                filterGrade === 'first_primary'
                  ? 'bg-[#7A1523] text-white shadow-2xs'
                  : 'bg-white text-[#614943] border border-[#EAE0D5] hover:bg-[#FAF4EB]'
              }`}
            >
              أولى ابتدائي
            </button>
            <button
              type="button"
              onClick={() => setFilterGrade('second_primary')}
              className={`min-h-[36px] px-2.5 sm:px-3 py-1 rounded-xl font-bold transition-colors ${
                filterGrade === 'second_primary'
                  ? 'bg-[#7A1523] text-white shadow-2xs'
                  : 'bg-white text-[#614943] border border-[#EAE0D5] hover:bg-[#FAF4EB]'
              }`}
            >
              ثانية ابتدائي
            </button>
          </div>
        </div>

        {/* Summary counts + compact icon legend + bulk helpers */}
        {filteredStudents.length > 0 && (
          <div className="px-3.5 sm:px-5 py-2.5 bg-white border-b border-[#EAE0D5] flex flex-wrap items-center justify-between gap-2 text-[11px] shrink-0">
            <div className="flex flex-wrap items-center gap-2 sm:gap-3 font-bold">
              <span className="inline-flex items-center gap-1 text-emerald-700 tabular-nums">
                <span className="w-4 h-4 rounded-full bg-emerald-600 text-white inline-flex items-center justify-center shrink-0">
                  <Check className="w-2.5 h-2.5 stroke-[3]" />
                </span>
                <span>حاضر: {presentCount}</span>
              </span>
              <span className="text-[#EAE0D5]">|</span>
              <span className="inline-flex items-center gap-1 text-[#B91C1C] tabular-nums">
                <span className="w-4 h-4 rounded-full bg-[#B91C1C] text-white inline-flex items-center justify-center shrink-0">
                  <X className="w-2.5 h-2.5 stroke-[3]" />
                </span>
                <span>غائب: {absentCount}</span>
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setAllFilteredStatus('present')}
                className="min-h-[36px] px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold transition-colors"
              >
                الكل حاضر
              </button>
              <button
                type="button"
                onClick={() => setAllFilteredStatus('absent')}
                className="min-h-[36px] px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-[#7A1523] border border-rose-200 font-bold transition-colors"
              >
                الكل غائب
              </button>
            </div>
          </div>
        )}

        {/* Student attendance list */}
        <div className="p-3 sm:p-5 overflow-y-auto space-y-2 flex-1">
          {filteredStudents.length === 0 ? (
            <div className="py-10 text-center space-y-1 bg-[#FAF7F2] rounded-2xl border border-[#EAE0D5]">
              <p className="text-sm font-bold text-[#2C1813]">لا يوجد مخدومين مسجلين حالياً</p>
              <p className="text-xs text-[#755953]">
                يمكنك إضافة مخدومين جدد من تبويب بيانات المخدومين أولاً.
              </p>
            </div>
          ) : null}

          {filteredStudents.map((std) => {
            const currentStatus = attendanceState[std.id] || 'present';
            const alreadyRecorded = std.recentAttendance.some((rec) =>
              isSameAttendanceEntry(rec, selectedDate, sessionType)
            );

            return (
              <div
                key={std.id}
                className={`p-2.5 sm:p-3 rounded-2xl border flex items-center justify-between gap-2.5 transition-colors ${
                  currentStatus === 'absent'
                    ? 'border-rose-200 bg-rose-50/25'
                    : 'border-[#EAE0D5] bg-white hover:border-[#D4AF37]/60'
                }`}
              >
                {/* Identity block with generous flexible width so full Arabic name stays readable */}
                <div className="flex items-center gap-2.5 flex-1 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-[#FAF6EE] border border-[#D4AF37]/50 flex items-center justify-center font-bold text-sm shrink-0">
                    {std.gender === 'boy' ? '👦' : '👧'}
                  </div>

                  <div className="flex-1 min-w-0">
                    <h4 className="font-bold text-[#2C1813] text-[13px] sm:text-sm leading-snug break-words">
                      {std.name}
                    </h4>

                    <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[11px] text-[#755953]">
                      <span>
                        {std.grade === 'first_primary' ? 'أولى ابتدائي' : 'ثانية ابتدائي'}
                      </span>
                      {alreadyRecorded && (
                        <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-md bg-[#FAF6EE] text-[#A46714] border border-[#EADCCE] shrink-0">
                          مسجل مسبقاً
                        </span>
                      )}
                      {std.parentPhone && (
                        <span className="hidden sm:inline font-mono text-[10px] text-[#8C6B14]">
                          · {std.parentPhone}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Compact circular icon-only status toggles (40x40px touch targets) */}
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setStatus(std.id, 'present')}
                    aria-label="حاضر"
                    aria-pressed={currentStatus === 'present'}
                    title="حاضر"
                    className={`w-10 h-10 rounded-full flex items-center justify-center transition-all cursor-pointer border ${
                      currentStatus === 'present'
                        ? 'bg-emerald-600 text-white border-emerald-700 shadow-sm ring-2 ring-emerald-600/20'
                        : 'bg-emerald-50/70 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                    }`}
                  >
                    <Check className="w-5 h-5 stroke-[2.5]" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setStatus(std.id, 'absent')}
                    aria-label="غائب"
                    aria-pressed={currentStatus === 'absent'}
                    title="غائب"
                    className={`w-10 h-10 rounded-full flex items-center justify-center transition-all cursor-pointer border ${
                      currentStatus === 'absent'
                        ? 'bg-[#B91C1C] text-white border-[#991B1B] shadow-sm ring-2 ring-[#B91C1C]/20'
                        : 'bg-rose-50/70 text-[#B91C1C] border-rose-200 hover:bg-rose-100'
                    }`}
                  >
                    <X className="w-5 h-5 stroke-[2.5]" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-6 py-3 sm:py-4 bg-[#FAF6EE] border-t border-[#EAE0D5] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          {savedSuccess ? (
            <span className="text-xs font-bold text-emerald-700 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>تم حفظ سجل حضور {getSessionLabel(sessionType)} وتحديث نسبة الحضور!</span>
            </span>
          ) : (
            <span className="text-[11px] sm:text-xs text-[#755953]">
              يُحفظ حضور <strong>{getSessionLabel(sessionType)}</strong> بشكل مستقل عن الأنشطة الأخرى
            </span>
          )}

          <div className="flex items-center gap-2 mr-auto">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-4 py-2 text-xs font-bold text-[#755953] hover:text-[#2C1813] hover:bg-white/70 rounded-xl transition-colors"
            >
              إلغاء
            </button>
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={isSaving || savedSuccess || filteredStudents.length === 0}
              className="min-h-[40px] px-4 sm:px-5 py-2 bg-[#7A1523] hover:bg-[#620F1B] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold rounded-xl transition-colors flex items-center gap-1.5 shadow-xs"
            >
              <Save className="w-4 h-4 text-[#F5C542] shrink-0" />
              <span>{isSaving ? 'جاري الحفظ...' : `حفظ حضور ${getSessionLabel(sessionType)}`}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
