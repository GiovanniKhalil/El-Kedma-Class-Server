import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { X, Check, CheckCircle2, XCircle, Clock, Save, Calendar } from 'lucide-react';

interface QuickAttendanceModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const QuickAttendanceModal: React.FC<QuickAttendanceModalProps> = ({ isOpen, onClose }) => {
  const { students, updateAttendance } = useApp();
  const todayStr = new Date().toISOString().split('T')[0];
  const [selectedDate, setSelectedDate] = useState(todayStr);

  const [attendanceState, setAttendanceState] = useState<Record<string, 'present' | 'absent' | 'excused'>>(() => {
    const map: Record<string, 'present' | 'absent' | 'excused'> = {};
    students.forEach((s) => {
      map[s.id] = 'present'; // default all present for quick marking
    });
    return map;
  });

  const [filterGrade, setFilterGrade] = useState<'all' | 'first_primary' | 'second_primary'>('all');
  const [savedSuccess, setSavedSuccess] = useState(false);

  if (!isOpen) return null;

  const filteredStudents = students.filter(
    (s) => filterGrade === 'all' || s.grade === filterGrade
  );

  const setStatus = (id: string, status: 'present' | 'absent' | 'excused') => {
    setAttendanceState((prev) => ({ ...prev, [id]: status }));
  };

  const handleSave = () => {
    updateAttendance(selectedDate, attendanceState);
    setSavedSuccess(true);
    setTimeout(() => {
      setSavedSuccess(false);
      onClose();
    }, 1200);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#2C1813]/60 backdrop-blur-xs animate-in fade-in">
      <div 
        className="w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-[#EAE0D5] overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#EAE0D5] flex items-center justify-between bg-[#FAF6EE]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#7A1523] text-white flex items-center justify-center font-bold shadow-2xs">
              <Check className="w-4 h-4 text-[#F5C542]" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#7A1523]">رصد الحضور والغياب السريع</h3>
              <p className="text-xs text-[#755953]">تسجيل حضور مخدومي أولى وتانية ابتدائي</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-[#755953] hover:text-[#2C1813] rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Filters & Date selector */}
        <div className="p-4 bg-[#FAF7F2] border-b border-[#EAE0D5] flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#A46714]" />
            <span className="font-bold text-[#2C1813]">تاريخ الخدمة:</span>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="px-2.5 py-1 border border-[#EAE0D5] rounded-xl bg-white font-mono text-[#2C1813] focus:outline-hidden focus:ring-2 focus:ring-[#7A1523]"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setFilterGrade('all')}
              className={`px-3 py-1 rounded-xl font-bold transition-colors ${
                filterGrade === 'all'
                  ? 'bg-[#7A1523] text-white shadow-2xs'
                  : 'bg-white text-[#614943] border border-[#EAE0D5] hover:bg-[#FAF4EB]'
              }`}
            >
              الكل ({students.length})
            </button>
            <button
              onClick={() => setFilterGrade('first_primary')}
              className={`px-3 py-1 rounded-xl font-bold transition-colors ${
                filterGrade === 'first_primary'
                  ? 'bg-[#7A1523] text-white shadow-2xs'
                  : 'bg-white text-[#614943] border border-[#EAE0D5] hover:bg-[#FAF4EB]'
              }`}
            >
              أولى ابتدائي
            </button>
            <button
              onClick={() => setFilterGrade('second_primary')}
              className={`px-3 py-1 rounded-xl font-bold transition-colors ${
                filterGrade === 'second_primary'
                  ? 'bg-[#7A1523] text-white shadow-2xs'
                  : 'bg-white text-[#614943] border border-[#EAE0D5] hover:bg-[#FAF4EB]'
              }`}
            >
              ثانية ابتدائي
            </button>
          </div>
        </div>

        {/* Student attendance list */}
        <div className="p-6 overflow-y-auto space-y-2.5 flex-1">
          {filteredStudents.length === 0 ? (
            <div className="py-10 text-center space-y-1 bg-[#FAF7F2] rounded-2xl border border-[#EAE0D5]">
              <p className="text-sm font-bold text-[#2C1813]">لا يوجد مخدومين مسجلين حالياً</p>
              <p className="text-xs text-[#755953]">يمكنك إضافة مخدومين جدد من تبويب بيانات المخدومين أولاً.</p>
            </div>
          ) : null}
          {filteredStudents.map((std) => {
            const currentStatus = attendanceState[std.id] || 'present';

            return (
              <div
                key={std.id}
                className="p-3 rounded-2xl border border-[#EAE0D5] bg-white flex items-center justify-between gap-3 hover:border-[#D4AF37]/60 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-[#FAF6EE] border border-[#D4AF37]/50 flex items-center justify-center font-bold text-sm">
                    {std.gender === 'boy' ? '👦' : '👧'}
                  </div>
                  <div>
                    <h4 className="font-bold text-[#2C1813] text-sm">{std.name}</h4>
                    <p className="text-[11px] text-[#755953]">
                      {std.className.split('-')[0]} · هاتف ولي الأمر: {std.parentPhone}
                    </p>
                  </div>
                </div>

                {/* Status Toggle Buttons */}
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setStatus(std.id, 'present')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1 ${
                      currentStatus === 'present'
                        ? 'bg-emerald-700 text-white shadow-xs'
                        : 'bg-[#FAF7F2] text-[#614943] border border-[#EAE0D5] hover:bg-[#FAF4EB]'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    حاضر
                  </button>

                  <button
                    type="button"
                    onClick={() => setStatus(std.id, 'excused')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1 ${
                      currentStatus === 'excused'
                        ? 'bg-[#1E5E9C] text-white shadow-xs'
                        : 'bg-[#FAF7F2] text-[#614943] border border-[#EAE0D5] hover:bg-[#FAF4EB]'
                    }`}
                  >
                    <Clock className="w-3.5 h-3.5" />
                    إذن
                  </button>

                  <button
                    type="button"
                    onClick={() => setStatus(std.id, 'absent')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1 ${
                      currentStatus === 'absent'
                        ? 'bg-[#7A1523] text-white shadow-xs'
                        : 'bg-[#FAF7F2] text-[#614943] border border-[#EAE0D5] hover:bg-[#FAF4EB]'
                    }`}
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    غائب
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-[#FAF6EE] border-t border-[#EAE0D5] flex items-center justify-between">
          {savedSuccess ? (
            <span className="text-xs font-bold text-emerald-700 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              تم حفظ سجل الحضور وتحديث درجات المخدومين!
            </span>
          ) : (
            <span className="text-xs text-[#755953]">
              يتم تحديث معدل الحضور تلقائياً في درجات المخدومين
            </span>
          )}

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 text-xs text-[#755953] hover:text-[#2C1813]"
            >
              إلغاء
            </button>
            <button
              onClick={handleSave}
              disabled={savedSuccess || students.length === 0}
              className="px-5 py-2 bg-[#7A1523] hover:bg-[#620F1B] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold rounded-xl transition-colors flex items-center gap-1.5 shadow-xs"
            >
              <Save className="w-4 h-4 text-[#F5C542]" />
              حفظ الحضور الآن
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
