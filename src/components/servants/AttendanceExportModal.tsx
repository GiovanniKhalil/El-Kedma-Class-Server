import React, { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { AttendanceSessionType, GradeLevel } from '../../types';
import {
  exportAttendanceExcelWorkbook,
  normalizeSessionType,
} from '../../utils/attendanceHelper';
import { X, Download, FileSpreadsheet, CheckCircle2, Church, BookOpen } from 'lucide-react';

interface AttendanceExportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AttendanceExportModal: React.FC<AttendanceExportModalProps> = ({ isOpen, onClose }) => {
  const { students } = useApp();

  const [gradeFilter, setGradeFilter] = useState<'all' | GradeLevel>('all');
  const [sessionFilter, setSessionFilter] = useState<'both' | AttendanceSessionType>('both');
  const [exportMessage, setExportMessage] = useState<string | null>(null);

  const filteredStudents = useMemo(
    () => students.filter((s) => gradeFilter === 'all' || s.grade === gradeFilter),
    [students, gradeFilter]
  );

  const stats = useMemo(() => {
    const massDates = new Set<string>();
    const serviceDates = new Set<string>();
    filteredStudents.forEach((std) => {
      (std.recentAttendance || []).forEach((rec) => {
        if (!rec.date) return;
        if (normalizeSessionType(rec.sessionType) === 'mass') massDates.add(rec.date);
        else serviceDates.add(rec.date);
      });
    });
    return {
      massDays: massDates.size,
      serviceDays: serviceDates.size,
    };
  }, [filteredStudents]);

  if (!isOpen) return null;

  const handleDownload = () => {
    if (filteredStudents.length === 0) return;
    const result = exportAttendanceExcelWorkbook({
      students,
      gradeFilter,
      sessionFilter,
    });
    setExportMessage(`تم تجهيز وتحميل ملف "${result.fileName}" بنجاح (${result.rowCount} مخدوم).`);
  };

  return (
    <div
      className="fixed inset-0 w-full h-full z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-sm animate-in fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[calc(100vw-24px)] sm:max-w-xl mx-auto bg-white rounded-3xl shadow-2xl border border-[#EAE0D5] overflow-hidden overflow-x-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#EAE0D5] bg-[#FAF6EE] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#7A1523] text-white flex items-center justify-center shadow-xs">
              <FileSpreadsheet className="w-5 h-5 text-[#F5C542]" />
            </div>
            <div>
              <h3 className="text-base font-black text-[#2C1813]">تحميل جداول الحضور (Excel)</h3>
              <p className="text-xs text-[#755953]">
                تصدير جدول منسق بالأسماء والأيام وحالة كل يوم (حاضر / غائب)
              </p>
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

        {/* Body */}
        <div className="p-6 space-y-5 text-right text-xs">
          {/* Session selector */}
          <div className="space-y-2">
            <label className="block font-bold text-[#2C1813]">اختر جدول الحضور المطلوب تحميله:</label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  setSessionFilter('both');
                  setExportMessage(null);
                }}
                className={`p-3 rounded-xl font-bold border text-center transition-all ${
                  sessionFilter === 'both'
                    ? 'bg-[#7A1523] text-white border-[#7A1523] shadow-xs'
                    : 'bg-[#FAF7F2] text-[#614943] border-[#EAE0D5] hover:bg-[#FAF4EB]'
                }`}
              >
                القداس ومدارس الأحد معاً
              </button>

              <button
                type="button"
                onClick={() => {
                  setSessionFilter('mass');
                  setExportMessage(null);
                }}
                className={`p-3 rounded-xl font-bold border flex items-center justify-center gap-1.5 transition-all ${
                  sessionFilter === 'mass'
                    ? 'bg-[#7A1523] text-white border-[#7A1523] shadow-xs'
                    : 'bg-[#FAF7F2] text-[#614943] border-[#EAE0D5] hover:bg-[#FAF4EB]'
                }`}
              >
                <Church className="w-3.5 h-3.5" />
                <span>القداس فقط</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSessionFilter('sunday_school');
                  setExportMessage(null);
                }}
                className={`p-3 rounded-xl font-bold border flex items-center justify-center gap-1.5 transition-all ${
                  sessionFilter === 'sunday_school'
                    ? 'bg-[#7A1523] text-white border-[#7A1523] shadow-xs'
                    : 'bg-[#FAF7F2] text-[#614943] border-[#EAE0D5] hover:bg-[#FAF4EB]'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>مدارس الأحد فقط</span>
              </button>
            </div>
          </div>

          {/* Grade selector */}
          <div className="space-y-2">
            <label className="block font-bold text-[#2C1813]">المرحلة الدراسية:</label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  setGradeFilter('all');
                  setExportMessage(null);
                }}
                className={`py-2 px-3 rounded-xl font-bold border transition-all ${
                  gradeFilter === 'all'
                    ? 'bg-[#A46714] text-white border-[#A46714]'
                    : 'bg-[#FAF7F2] text-[#614943] border-[#EAE0D5]'
                }`}
              >
                الكل ({students.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setGradeFilter('first_primary');
                  setExportMessage(null);
                }}
                className={`py-2 px-3 rounded-xl font-bold border transition-all ${
                  gradeFilter === 'first_primary'
                    ? 'bg-[#A46714] text-white border-[#A46714]'
                    : 'bg-[#FAF7F2] text-[#614943] border-[#EAE0D5]'
                }`}
              >
                أولى ابتدائي
              </button>
              <button
                type="button"
                onClick={() => {
                  setGradeFilter('second_primary');
                  setExportMessage(null);
                }}
                className={`py-2 px-3 rounded-xl font-bold border transition-all ${
                  gradeFilter === 'second_primary'
                    ? 'bg-[#A46714] text-white border-[#A46714]'
                    : 'bg-[#FAF7F2] text-[#614943] border-[#EAE0D5]'
                }`}
              >
                ثانية ابتدائي
              </button>
            </div>
          </div>

          {/* Preview summary */}
          <div className="p-4 rounded-2xl bg-[#FAF6EE] border border-[#D4AF37]/50 space-y-2">
            <div className="font-bold text-[#7A1523]">محتوى ملف Excel الذي سيتم تحميله:</div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="bg-white p-2.5 rounded-xl border border-[#EAE0D5]">
                <span className="text-[11px] text-[#755953] block">عدد المخدومين</span>
                <span className="text-base font-black text-[#2C1813] tabular-nums">{filteredStudents.length}</span>
              </div>
              <div className="bg-white p-2.5 rounded-xl border border-[#EAE0D5]">
                <span className="text-[11px] text-[#755953] block">أيام القداس المسجلة</span>
                <span className="text-base font-black text-[#7A1523] tabular-nums">{stats.massDays}</span>
              </div>
              <div className="bg-white p-2.5 rounded-xl border border-[#EAE0D5]">
                <span className="text-[11px] text-[#755953] block">أيام مدارس الأحد</span>
                <span className="text-base font-black text-emerald-700 tabular-nums">{stats.serviceDays}</span>
              </div>
            </div>
            <p className="text-[11px] text-[#614943] leading-relaxed pt-1">
              يحتوي الملف على أوراق عمل منظمة من اليمين لليسار: عمود لأسماء الأولاد وأعمدة للأيام المسجلة مملوءة بحالة كل مخدوم (<strong>حاضر</strong> أو <strong>غائب</strong>)، بالإضافة لورقة «سجل الأيام التفصيلي» التي تجمع اليوم واسم المخدوم وحالته.
            </p>
          </div>

          {exportMessage && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{exportMessage}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-[#FAF6EE] border-t border-[#EAE0D5] flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-[#EAE0D5] bg-white text-[#614943] text-xs font-bold hover:bg-slate-50"
          >
            إغلاق
          </button>

          <button
            type="button"
            disabled={filteredStudents.length === 0}
            onClick={handleDownload}
            className="px-5 py-2.5 rounded-xl bg-[#7A1523] hover:bg-[#620F1B] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-black flex items-center gap-2 shadow-xs transition-colors"
          >
            <Download className="w-4 h-4 text-[#F5C542]" />
            <span>تحميل جدول الحضور الآن (.xlsx)</span>
          </button>
        </div>
      </div>
    </div>
  );
};
