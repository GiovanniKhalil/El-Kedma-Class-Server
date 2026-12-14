import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { Student } from '../../types';
import {
  Search,
  Phone,
  Star,
  CheckCircle2,
  XCircle,
  MapPin,
  Heart,
  Plus,
  X,
  MessageCircle,
  ExternalLink,
  ChevronLeft,
  User,
  UserPlus,
  Trash2,
  RotateCcw,
  AlertTriangle,
  Edit2,
  Save,
  FileSpreadsheet,
  Download,
  ArrowUpCircle,
} from 'lucide-react';
import { QuickPointsModal } from './QuickPointsModal';
import { AddStudentModal } from './AddStudentModal';
import { ResetPointsModal } from '../admin/ResetPointsModal';
import { AttendanceExportModal } from './AttendanceExportModal';
import { ExcelImportModal } from './ExcelImportModal';
import { BatchManageModal } from '../admin/BatchManageModal';
import { formatWhatsAppUrl } from '../../utils/phoneHelper';
import {
  getAttendanceStatusLabel,
  getSessionLabel,
  normalizeAttendanceStatus,
  normalizeSessionType,
} from '../../utils/attendanceHelper';
import { Avatar, AvatarUploadField } from '../common/Avatar';

export const MakhdoumeenTab: React.FC = () => {
  const {
    students,
    updateStudent,
    deleteStudent,
    isHeadOrAssistant,
    isServant,
    servants,
    accounts,
    updateSingleStudentAttendance,
    removeSingleStudentAttendance,
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [filterGrade, setFilterGrade] = useState<'all' | 'first_primary' | 'second_primary'>('all');
  const [filterGender, setFilterGender] = useState<'all' | 'boy' | 'girl'>('all');
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [isPointsModalOpen, setIsPointsModalOpen] = useState(false);
  const [isAddStudentModalOpen, setIsAddStudentModalOpen] = useState(false);
  const [isResetPointsModalOpen, setIsResetPointsModalOpen] = useState(false);
  const [isExportAttendanceModalOpen, setIsExportAttendanceModalOpen] = useState(false);
  const [isExcelImportModalOpen, setIsExcelImportModalOpen] = useState(false);
  const [batchModalMode, setBatchModalMode] = useState<'promote' | 'delete' | null>(null);
  const [studentToDelete, setStudentToDelete] = useState<Student | null>(null);
  const [editingNotes, setEditingNotes] = useState(false);
  const [tempHealthNotes, setTempHealthNotes] = useState('');
  const [tempSpiritualNotes, setTempSpiritualNotes] = useState('');

  // Full unrestricted edit state
  const [isEditingStudentFull, setIsEditingStudentFull] = useState(false);
  const [isSavingStudentEdit, setIsSavingStudentEdit] = useState(false);
  const [editStudentError, setEditStudentError] = useState<string | null>(null);
  const [editStudentSuccess, setEditStudentSuccess] = useState<string | null>(null);
  const [editStudentForm, setEditStudentForm] = useState({
    name: '',
    username: '',
    grade: 'first_primary' as 'first_primary' | 'second_primary',
    gender: 'boy' as 'boy' | 'girl',
    className: '',
    birthDate: '',
    parentPhone: '',
    motherPhone: '',
    address: '',
    deaconOrChoir: 'لا يوجد' as 'شماس' | 'كورال' | 'شماس وكورال' | 'لا يوجد',
    servantInCharge: '',
    avatarUrl: '',
    totalPoints: 0,
    memoryVerse: 0,
    bibleQuiz: 0,
    behavior: 0,
    activities: 0,
    attendanceRate: 0,
    healthNotes: '',
    spiritualNotes: '',
  });

  useEffect(() => {
    if (!selectedStudent) return;
    const fresh = students.find((s) => s.id === selectedStudent.id);
    if (!fresh) {
      setSelectedStudent(null);
    } else if (fresh !== selectedStudent) {
      setSelectedStudent(fresh);
    }
  }, [students, selectedStudent]);

  // Filter students based on search, grade, and gender
  const filteredStudents = students.filter((s) => {
    const matchesGrade = filterGrade === 'all' || s.grade === filterGrade;
    const matchesGender = filterGender === 'all' || s.gender === filterGender;
    const matchesSearch =
      s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.parentPhone.includes(searchQuery) ||
      s.className.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesGrade && matchesGender && matchesSearch;
  });

  const openStudentDetails = (student: Student) => {
    setSelectedStudent(student);
    setTempHealthNotes(student.healthNotes);
    setTempSpiritualNotes(student.spiritualNotes);
    setEditingNotes(false);
    setIsEditingStudentFull(false);
    setEditStudentError(null);
    setEditStudentSuccess(null);
  };

  const openFullEditForStudent = (student: Student) => {
    const stdAcc = accounts.find((a) => a.id === student.id);
    setEditStudentForm({
      name: student.name,
      username: stdAcc?.username || '',
      grade: student.grade,
      gender: student.gender,
      className: student.className,
      birthDate: student.birthDate,
      parentPhone: student.parentPhone,
      motherPhone: student.motherPhone || '',
      address: student.address,
      deaconOrChoir: student.deaconOrChoir,
      servantInCharge: student.servantInCharge,
      avatarUrl: student.avatarUrl,
      totalPoints: student.totalPoints,
      memoryVerse: student.grades.memoryVerse,
      bibleQuiz: student.grades.bibleQuiz,
      behavior: student.grades.behavior,
      activities: student.grades.activities,
      attendanceRate: student.grades.attendanceRate,
      healthNotes: student.healthNotes,
      spiritualNotes: student.spiritualNotes,
    });
    setEditStudentError(null);
    setEditStudentSuccess(null);
    setEditingNotes(false);
    setIsEditingStudentFull(true);
  };

  const handleSaveFullStudentEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent) return;
    setEditStudentError(null);
    setIsSavingStudentEdit(true);

    let computedAge = selectedStudent.age;
    if (editStudentForm.birthDate) {
      const bYear = parseInt(editStudentForm.birthDate.split('-')[0], 10);
      if (!isNaN(bYear) && bYear > 1990 && bYear <= new Date().getFullYear()) {
        computedAge = Math.min(20, Math.max(3, new Date().getFullYear() - bYear));
      }
    }

    const updated: Student = {
      ...selectedStudent,
      name: editStudentForm.name.trim(),
      grade: editStudentForm.grade,
      academicYear:
        editStudentForm.grade === 'first_primary'
          ? 'السنة الأولى (أولى ابتدائي)'
          : 'السنة الثانية (ثانية ابتدائي)',
      gender: editStudentForm.gender,
      className: editStudentForm.className.trim() || selectedStudent.className,
      birthDate: editStudentForm.birthDate.trim() || selectedStudent.birthDate,
      age: computedAge,
      avatarUrl: editStudentForm.avatarUrl.trim(),
      parentPhone: editStudentForm.parentPhone.trim() || selectedStudent.parentPhone,
      motherPhone: editStudentForm.motherPhone.trim(),
      address: editStudentForm.address.trim(),
      deaconOrChoir: editStudentForm.deaconOrChoir,
      servantInCharge: editStudentForm.servantInCharge.trim(),
      totalPoints: Math.max(0, Math.round(Number(editStudentForm.totalPoints) || 0)),
      grades: {
        memoryVerse: Math.min(100, Math.max(0, Math.round(Number(editStudentForm.memoryVerse) || 0))),
        bibleQuiz: Math.min(100, Math.max(0, Math.round(Number(editStudentForm.bibleQuiz) || 0))),
        behavior: Math.min(100, Math.max(0, Math.round(Number(editStudentForm.behavior) || 0))),
        activities: Math.min(100, Math.max(0, Math.round(Number(editStudentForm.activities) || 0))),
        attendanceRate: Math.min(
          100,
          Math.max(0, Math.round(Number(editStudentForm.attendanceRate) || 0))
        ),
      },
      healthNotes: editStudentForm.healthNotes,
      spiritualNotes: editStudentForm.spiritualNotes,
    };

    const stdAcc = accounts.find((a) => a.id === selectedStudent.id);
    const usernameArg =
      isHeadOrAssistant && stdAcc ? editStudentForm.username.trim() : undefined;

    const res = await updateStudent(updated, usernameArg);
    setIsSavingStudentEdit(false);

    if (!res.success) {
      setEditStudentError(res.error || 'تعذر حفظ تعديلات بيانات المخدوم');
      return;
    }

    setSelectedStudent(updated);
    setTempHealthNotes(updated.healthNotes);
    setTempSpiritualNotes(updated.spiritualNotes);
    setIsEditingStudentFull(false);
    setEditStudentSuccess('تم حفظ جميع تعديلات بيانات المخدوم وتحديث قاعدة البيانات بنجاح.');
    setTimeout(() => setEditStudentSuccess(null), 4000);
  };

  const handleSaveNotes = async () => {
    if (!selectedStudent) return;
    const updated: Student = {
      ...selectedStudent,
      healthNotes: tempHealthNotes,
      spiritualNotes: tempSpiritualNotes,
    };
    const res = await updateStudent(updated);
    if (res.success) {
      setSelectedStudent(updated);
      setEditingNotes(false);
    } else {
      setEditStudentError(res.error || 'تعذر حفظ الملاحظات');
    }
  };

  return (
    <div className="w-full max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-5 sm:space-y-6 overflow-x-hidden animate-in fade-in">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-[#2C1813]">
            سجل وبيانات مخدومي أسرة أولى وثانية ابتدائي
          </h1>
          <p className="text-xs sm:text-sm text-[#755953] mt-1">
            كنيسة ماريوحنا المعمدان بالمعراج · انقر على أي كارت لعرض البيانات الزيادة والملف الكامل للمخدوم
          </p>
        </div>

        {/* Header Actions */}
        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Count badge */}
          <div className="bg-[#FAF6EE] border border-[#D4AF37]/50 text-[#7A1523] px-3.5 py-2 rounded-2xl text-xs font-black shadow-2xs">
            المعروض: {filteredStudents.length} من إجمالي {students.length} مخدوم
          </div>

          {/* Add Student Button */}
          <button
            type="button"
            onClick={() => setIsAddStudentModalOpen(true)}
            className="py-2 px-4 bg-[#7A1523] hover:bg-[#620F1B] text-white rounded-2xl text-xs font-black flex items-center gap-2 shadow-xs transition-colors cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>+ إضافة مخدوم</span>
          </button>

          {/* Excel Import Button */}
          <button
            type="button"
            onClick={() => setIsExcelImportModalOpen(true)}
            className="py-2 px-3.5 bg-[#FAF6EE] hover:bg-[#F3E7D3] text-[#7A1523] border border-[#D4AF37]/70 rounded-2xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
            title="رفع ملف Excel أو CSV لتسجيل المخدومين"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-[#A46714]" />
            <span>استيراد من Excel</span>
          </button>

          {/* Attendance Export Button */}
          <button
            type="button"
            onClick={() => setIsExportAttendanceModalOpen(true)}
            className="py-2 px-3.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-2xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
            title="تحميل جداول حضور القداس ومدارس الأحد (Excel)"
          >
            <Download className="w-3.5 h-3.5 text-emerald-700" />
            <span>تحميل جدول الحضور</span>
          </button>

          {/* Batch Promote & Delete Buttons (Head / Assistant Only) */}
          {isHeadOrAssistant && (
            <>
              <button
                type="button"
                onClick={() => setBatchModalMode('promote')}
                className="py-2 px-3.5 bg-white hover:bg-[#FAF6EE] text-[#7A1523] border border-[#EAE0D5] rounded-2xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                title="نقل دفعة من سنة لسنة (أولى ← ثانية ابتدائي)"
              >
                <ArrowUpCircle className="w-3.5 h-3.5 text-[#A46714]" />
                <span>ترقية دفعة</span>
              </button>

              <button
                type="button"
                onClick={() => setBatchModalMode('delete')}
                className="py-2 px-3.5 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-2xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                title="حذف دفعة كاملة (أولى أو ثانية ابتدائي)"
              >
                <Trash2 className="w-3.5 h-3.5 text-red-600" />
                <span>حذف دفعة</span>
              </button>

              <button
                type="button"
                onClick={() => setIsResetPointsModalOpen(true)}
                className="py-2 px-3.5 bg-rose-50 hover:bg-rose-100 text-red-700 border border-red-200 rounded-2xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                title="تصفير نقاط جميع المخدومين بالكلمة التأكيدية"
              >
                <RotateCcw className="w-3.5 h-3.5 text-red-600" />
                <span>تصفير النقاط</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Search and Filters Bar */}
      <div className="bg-white rounded-3xl p-4 sm:p-5 border border-[#EAE0D5] shadow-xs space-y-3">
        {/* Search */}
        <div className="relative w-full">
          <Search className="w-4 h-4 text-[#A46714] absolute right-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="ابحث باسم المخدوم، رقم التليفون، أو اسم الفصل..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-3.5 pr-10 py-2.5 text-xs sm:text-sm border border-[#EAE0D5] rounded-xl focus:outline-hidden focus:ring-2 focus:ring-[#7A1523] bg-[#FAF7F2] text-[#2C1813]"
          />
        </div>

        {/* Filter Controls Row: Grade (السنة الدراسية) + Gender (النوع) */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#EAE0D5] text-xs">
          {/* Academic Year Filter (السنة الدراسية) */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-bold text-[#2C1813] ml-1">السنة الدراسية:</span>
            <button
              onClick={() => setFilterGrade('all')}
              className={`px-3 py-1.5 rounded-xl font-bold transition-all ${
                filterGrade === 'all'
                  ? 'bg-[#7A1523] text-white shadow-2xs'
                  : 'bg-[#FAF7F2] text-[#614943] border border-[#EAE0D5] hover:bg-[#FAF4EB]'
              }`}
            >
              الكل
            </button>

            <button
              onClick={() => setFilterGrade('first_primary')}
              className={`px-3 py-1.5 rounded-xl font-bold transition-all ${
                filterGrade === 'first_primary'
                  ? 'bg-[#7A1523] text-white shadow-2xs'
                  : 'bg-[#FAF7F2] text-[#614943] border border-[#EAE0D5] hover:bg-[#FAF4EB]'
              }`}
            >
              الصف الأول (أولى ابتدائي)
            </button>

            <button
              onClick={() => setFilterGrade('second_primary')}
              className={`px-3 py-1.5 rounded-xl font-bold transition-all ${
                filterGrade === 'second_primary'
                  ? 'bg-[#7A1523] text-white shadow-2xs'
                  : 'bg-[#FAF7F2] text-[#614943] border border-[#EAE0D5] hover:bg-[#FAF4EB]'
              }`}
            >
              الصف الثاني (ثانية ابتدائي)
            </button>
          </div>

          {/* Gender Filter (النوع: ولد أو بنت) */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-bold text-[#2C1813] ml-1">النوع:</span>
            <button
              onClick={() => setFilterGender('all')}
              className={`px-3 py-1.5 rounded-xl font-bold transition-all ${
                filterGender === 'all'
                  ? 'bg-[#A46714] text-white shadow-2xs'
                  : 'bg-[#FAF7F2] text-[#614943] border border-[#EAE0D5] hover:bg-[#FAF4EB]'
              }`}
            >
              الكل
            </button>

            <button
              onClick={() => setFilterGender('boy')}
              className={`px-3 py-1.5 rounded-xl font-bold transition-all flex items-center gap-1 ${
                filterGender === 'boy'
                  ? 'bg-[#1E5E9C] text-white shadow-2xs'
                  : 'bg-[#FAF7F2] text-[#614943] border border-[#EAE0D5] hover:bg-[#FAF4EB]'
              }`}
            >
              <span>👦 بنين (أولاد)</span>
            </button>

            <button
              onClick={() => setFilterGender('girl')}
              className={`px-3 py-1.5 rounded-xl font-bold transition-all flex items-center gap-1 ${
                filterGender === 'girl'
                  ? 'bg-[#A82046] text-white shadow-2xs'
                  : 'bg-[#FAF7F2] text-[#614943] border border-[#EAE0D5] hover:bg-[#FAF4EB]'
              }`}
            >
              <span>👧 بنات</span>
            </button>
          </div>
        </div>
      </div>

      {/* Grid of Student Cards (البيانات الأولية المهمة تظهر أولاً) */}
      {filteredStudents.length === 0 ? (
        <div className="bg-white rounded-3xl p-10 border border-[#EAE0D5] text-center space-y-3 shadow-xs">
          <div className="w-12 h-12 rounded-2xl bg-[#FAF6EE] border border-[#D4AF37]/50 text-[#7A1523] flex items-center justify-center mx-auto">
            <User className="w-6 h-6" />
          </div>
          <h3 className="text-base font-black text-[#2C1813]">
            {students.length === 0
              ? 'لا يوجد مخدومين مسجلين حالياً'
              : 'لا توجد نتائج مطابقة للبحث أو الفلترة'}
          </h3>
          <p className="text-xs text-[#755953] max-w-md mx-auto">
            {students.length === 0
              ? 'يمكنك البدء بإضافة مخدومي أسرة أولى وثانية ابتدائي الآن لبناء سجل الأسرة.'
              : 'جرّب تعديل كلمة البحث أو اختيار مرحلة/نوع آخر لعرض المخدومين.'}
          </p>
          {students.length === 0 && (
            <button
              type="button"
              onClick={() => setIsAddStudentModalOpen(true)}
              className="mt-1 px-4 py-2 bg-[#7A1523] hover:bg-[#620F1B] text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shadow-2xs"
            >
              <UserPlus className="w-4 h-4 text-[#F5C542]" />
              <span>إضافة أول مخدوم</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredStudents.map((std) => {
          const latestAttendance = std.recentAttendance[0]?.status;

          return (
            <div
              key={std.id}
              onClick={() => openStudentDetails(std)}
              className="bg-white rounded-3xl border border-[#EAE0D5] p-5 shadow-xs hover:shadow-md hover:border-[#D4AF37] transition-all cursor-pointer flex flex-col justify-between group relative text-right"
            >
              {/* Card Top: Avatar, Name, Grade & Gender Tags */}
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-start gap-2.5 sm:gap-3 flex-1 min-w-0">
                    <Avatar
                      src={std.avatarUrl}
                      name={std.name}
                      className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-[#FAF6EE] border-2 border-[#D4AF37] text-[#7A1523] text-lg shadow-2xs shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <h3 className="font-extrabold text-[#2C1813] text-[15px] sm:text-base leading-snug break-words group-hover:text-[#7A1523] transition-colors">
                        {std.name}
                      </h3>
                      {/* Academic Year and Gender badges */}
                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                        <span className="text-[11px] font-bold text-[#7A1523] bg-[#FAF6EE] border border-[#EADCCE] px-2 py-0.5 rounded-lg">
                          {std.grade === 'first_primary' ? 'أولى ابتدائي' : 'ثانية ابتدائي'}
                        </span>
                        <span className={`text-[11px] font-bold px-2 py-0.5 rounded-lg border ${
                          std.gender === 'boy'
                            ? 'bg-blue-50 text-[#1E5E9C] border-blue-200'
                            : 'bg-rose-50 text-[#A82046] border-rose-200'
                        }`}>
                          {std.gender === 'boy' ? '👦 ولد' : '👧 بنت'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Attendance badge & Delete action */}
                  <div className="flex items-center gap-1 shrink-0">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-1 shrink-0 ${
                        latestAttendance === 'present'
                          ? 'bg-emerald-100 text-emerald-800'
                          : latestAttendance
                          ? 'bg-red-100 text-red-800'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {latestAttendance === 'present' && <CheckCircle2 className="w-3 h-3" />}
                      {latestAttendance && latestAttendance !== 'present' && <XCircle className="w-3 h-3" />}
                      <span>
                        {latestAttendance
                          ? `${getAttendanceStatusLabel(latestAttendance)}`
                          : 'لم يُسجل'}
                      </span>
                    </span>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setStudentToDelete(std);
                      }}
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-colors"
                      title={`حذف المخدوم ${std.name}`}
                      aria-label={`حذف المخدوم ${std.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Primary Data Row: Points & Parent Phone */}
                <div className="pt-2 border-t border-[#EAE0D5] grid grid-cols-2 gap-2 text-xs">
                  {/* Points */}
                  <div className="bg-[#FAF6EE] p-2.5 rounded-xl border border-[#D4AF37]/50">
                    <span className="text-[#7A1523] text-[10px] block font-bold mb-0.5">الرصيد والنقاط:</span>
                    <span className="text-[#A46714] font-black text-sm tabular-nums flex items-center gap-1">
                      <Star className="w-3.5 h-3.5 fill-[#F5C542] text-[#F5C542]" />
                      {std.totalPoints} نقطة
                    </span>
                  </div>

                  {/* Parent Phone */}
                  <div className="bg-[#FAF7F2] p-2.5 rounded-xl border border-[#EAE0D5]">
                    <span className="text-[#755953] text-[10px] block font-bold mb-0.5">تليفون ولي الأمر:</span>
                    <a
                      href={`tel:${std.parentPhone}`}
                      onClick={(e) => e.stopPropagation()}
                      className="text-[#2C1813] font-mono font-bold hover:text-[#7A1523] flex items-center gap-1 truncate"
                    >
                      <Phone className="w-3 h-3 text-[#A46714] shrink-0" />
                      {std.parentPhone}
                    </a>
                  </div>
                </div>
              </div>

              {/* Card Footer: Click prompt */}
              <div className="pt-3.5 mt-3 border-t border-[#EAE0D5] flex items-center justify-between text-xs text-[#7A1523] font-bold group-hover:text-[#620F1B]">
                <span className="flex items-center gap-1">
                  عرض البيانات الزيادة والملف الكامل
                  <ChevronLeft className="w-4 h-4 transition-transform group-hover:-translate-x-1" />
                </span>
                <span className="text-[11px] text-[#755953] font-normal">
                  {std.className.split('-')[0]}
                </span>
              </div>
            </div>
          );
        })}
        </div>
      )}

      {/* Deep Details Modal (البيانات الزيادة الباقية التي تظهر عند الضغط) */}
      {selectedStudent && (
        <div className="fixed inset-0 w-full h-full z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-sm animate-in fade-in">
          <div 
            className="w-full max-w-[calc(100vw-24px)] sm:max-w-3xl mx-auto bg-white rounded-3xl shadow-2xl border border-[#EAE0D5] overflow-hidden overflow-x-hidden flex flex-col max-h-[92vh]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-4 sm:px-6 py-3.5 sm:py-5 border-b border-[#EAE0D5] flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#FAF6EE] shrink-0">
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <Avatar
                    src={selectedStudent.avatarUrl}
                    name={selectedStudent.name}
                    className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-white border-2 border-[#D4AF37] text-[#7A1523] text-lg shadow-xs shrink-0"
                  />
                  <div className="min-w-0">
                    <h2 className="text-base sm:text-lg font-extrabold text-[#2C1813] leading-snug break-words">
                      {selectedStudent.name}
                    </h2>
                    <p className="text-xs text-[#7A1523] font-bold">
                      {selectedStudent.className} · {selectedStudent.grade === 'first_primary' ? 'أولى ابتدائي' : 'ثانية ابتدائي'}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedStudent(null)}
                  className="sm:hidden min-w-[40px] min-h-[40px] flex items-center justify-center text-[#755953] hover:text-[#2C1813] rounded-xl hover:bg-[#FAF4EB] shrink-0"
                  aria-label="إغلاق"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    if (isEditingStudentFull) {
                      setIsEditingStudentFull(false);
                      setEditStudentError(null);
                    } else {
                      openFullEditForStudent(selectedStudent);
                    }
                  }}
                  className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold transition-colors flex items-center gap-1 border ${
                    isEditingStudentFull
                      ? 'bg-white text-[#614943] border-[#EAE0D5] hover:bg-slate-50'
                      : 'bg-[#FAF4EB] text-[#7A1523] border-[#D4AF37] hover:bg-[#F3E7D3]'
                  }`}
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  <span>{isEditingStudentFull ? 'إلغاء التعديل' : 'تعديل كافة البيانات'}</span>
                </button>
                <button
                  onClick={() => setIsPointsModalOpen(true)}
                  className="min-h-[38px] px-3.5 py-1.5 bg-[#7A1523] hover:bg-[#620F1B] text-white rounded-xl text-xs font-bold transition-colors flex items-center gap-1 shadow-xs"
                >
                  <Star className="w-3.5 h-3.5 fill-[#F5C542] text-[#F5C542]" />
                  + مكافأة نقاط
                </button>
                <button
                  onClick={() => setSelectedStudent(null)}
                  className="hidden sm:flex min-w-[40px] min-h-[40px] items-center justify-center text-[#755953] hover:text-[#2C1813] rounded-xl hover:bg-[#FAF4EB]"
                  aria-label="إغلاق"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Modal Scrollable Content (All deep extra details) */}
            <div className="p-4 sm:p-6 overflow-y-auto space-y-5 sm:space-y-6 flex-1">
              {editStudentSuccess && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{editStudentSuccess}</span>
                </div>
              )}

              {editStudentError && !isEditingStudentFull && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold">
                  {editStudentError}
                </div>
              )}

              {isEditingStudentFull ? (
                <form
                  onSubmit={handleSaveFullStudentEdit}
                  className="bg-[#FAF6EE] p-4 sm:p-5 rounded-2xl border border-[#D4AF37]/60 space-y-4 text-xs text-right"
                >
                  <div className="flex items-center justify-between pb-2 border-b border-[#EADBCE]">
                    <h3 className="text-sm font-black text-[#7A1523] flex items-center gap-1.5">
                      <Edit2 className="w-4 h-4 text-[#A46714]" />
                      تعديل كافة بيانات المخدوم والدرجات والحساب
                    </h3>
                    <span className="text-[11px] text-[#755953]">تحديث فوري في قاعدة البيانات</span>
                  </div>

                  {editStudentError && (
                    <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold">
                      {editStudentError}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block font-bold text-[#2C1813] mb-1">اسم المخدوم بالكامل *</label>
                      <input
                        type="text"
                        required
                        value={editStudentForm.name}
                        onChange={(e) => setEditStudentForm((p) => ({ ...p, name: e.target.value }))}
                        className="w-full px-3 py-2 bg-white border border-[#EADBCE] rounded-xl focus:outline-hidden focus:ring-2 focus:ring-[#7A1523]"
                      />
                    </div>

                    {isHeadOrAssistant && (
                      <div>
                        <label className="block font-bold text-[#2C1813] mb-1">اسم المستخدم للدخول</label>
                        <input
                          type="text"
                          dir="ltr"
                          value={editStudentForm.username}
                          onChange={(e) =>
                            setEditStudentForm((p) => ({ ...p, username: e.target.value }))
                          }
                          className="w-full px-3 py-2 bg-white border border-[#EADBCE] rounded-xl font-mono text-left focus:outline-hidden focus:ring-2 focus:ring-[#7A1523]"
                        />
                      </div>
                    )}

                    <div>
                      <label className="block font-bold text-[#2C1813] mb-1">السنة الدراسية</label>
                      <select
                        value={editStudentForm.grade}
                        onChange={(e) =>
                          setEditStudentForm((p) => ({
                            ...p,
                            grade: e.target.value as 'first_primary' | 'second_primary',
                          }))
                        }
                        className="w-full px-3 py-2 bg-white border border-[#EADBCE] rounded-xl focus:outline-hidden focus:ring-2 focus:ring-[#7A1523]"
                      >
                        <option value="first_primary">الصف الأول الابتدائي (أولى)</option>
                        <option value="second_primary">الصف الثاني الابتدائي (ثانية)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold text-[#2C1813] mb-1">النوع</label>
                      <select
                        value={editStudentForm.gender}
                        onChange={(e) =>
                          setEditStudentForm((p) => ({
                            ...p,
                            gender: e.target.value as 'boy' | 'girl',
                          }))
                        }
                        className="w-full px-3 py-2 bg-white border border-[#EADBCE] rounded-xl focus:outline-hidden focus:ring-2 focus:ring-[#7A1523]"
                      >
                        <option value="boy">ولد (بنين) 👦</option>
                        <option value="girl">بنت (بنات) 👧</option>
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold text-[#2C1813] mb-1">اسم الفصل</label>
                      <input
                        type="text"
                        value={editStudentForm.className}
                        onChange={(e) =>
                          setEditStudentForm((p) => ({ ...p, className: e.target.value }))
                        }
                        className="w-full px-3 py-2 bg-white border border-[#EADBCE] rounded-xl focus:outline-hidden focus:ring-2 focus:ring-[#7A1523]"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-[#2C1813] mb-1">تاريخ الميلاد</label>
                      <input
                        type="date"
                        dir="ltr"
                        value={editStudentForm.birthDate}
                        onChange={(e) =>
                          setEditStudentForm((p) => ({ ...p, birthDate: e.target.value }))
                        }
                        className="w-full px-3 py-2 bg-white border border-[#EADBCE] rounded-xl font-mono text-left focus:outline-hidden focus:ring-2 focus:ring-[#7A1523]"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-[#2C1813] mb-1">هاتف الأب / ولي الأمر *</label>
                      <input
                        type="tel"
                        required
                        dir="ltr"
                        value={editStudentForm.parentPhone}
                        onChange={(e) =>
                          setEditStudentForm((p) => ({ ...p, parentPhone: e.target.value }))
                        }
                        className="w-full px-3 py-2 bg-white border border-[#EADBCE] rounded-xl font-mono text-left focus:outline-hidden focus:ring-2 focus:ring-[#7A1523]"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-[#2C1813] mb-1">هاتف الأم (اختياري)</label>
                      <input
                        type="tel"
                        dir="ltr"
                        value={editStudentForm.motherPhone}
                        onChange={(e) =>
                          setEditStudentForm((p) => ({ ...p, motherPhone: e.target.value }))
                        }
                        className="w-full px-3 py-2 bg-white border border-[#EADBCE] rounded-xl font-mono text-left focus:outline-hidden focus:ring-2 focus:ring-[#7A1523]"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block font-bold text-[#2C1813] mb-1">العنوان السكني</label>
                      <input
                        type="text"
                        value={editStudentForm.address}
                        onChange={(e) =>
                          setEditStudentForm((p) => ({ ...p, address: e.target.value }))
                        }
                        className="w-full px-3 py-2 bg-white border border-[#EADBCE] rounded-xl focus:outline-hidden focus:ring-2 focus:ring-[#7A1523]"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-[#2C1813] mb-1">الرتبة الكنسية</label>
                      <select
                        value={editStudentForm.deaconOrChoir}
                        onChange={(e) =>
                          setEditStudentForm((p) => ({
                            ...p,
                            deaconOrChoir: e.target.value as
                              | 'شماس'
                              | 'كورال'
                              | 'شماس وكورال'
                              | 'لا يوجد',
                          }))
                        }
                        className="w-full px-3 py-2 bg-white border border-[#EADBCE] rounded-xl focus:outline-hidden focus:ring-2 focus:ring-[#7A1523]"
                      >
                        <option value="لا يوجد">لا يوجد</option>
                        <option value="شماس">شماس</option>
                        <option value="كورال">كورال</option>
                        <option value="شماس وكورال">شماس وكورال</option>
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold text-[#2C1813] mb-1">الخادم المسؤول عن الافتقاد</label>
                      <select
                        value={
                          servants.some((s) => s.name === editStudentForm.servantInCharge)
                            ? editStudentForm.servantInCharge
                            : '__custom__'
                        }
                        onChange={(e) => {
                          if (e.target.value !== '__custom__') {
                            setEditStudentForm((p) => ({ ...p, servantInCharge: e.target.value }));
                          }
                        }}
                        className="w-full px-3 py-2 bg-white border border-[#EADBCE] rounded-xl focus:outline-hidden focus:ring-2 focus:ring-[#7A1523]"
                      >
                        {servants.map((srv) => (
                          <option key={srv.id} value={srv.name}>
                            {srv.name}
                          </option>
                        ))}
                        {!servants.some((s) => s.name === editStudentForm.servantInCharge) && (
                          <option value="__custom__">{editStudentForm.servantInCharge || 'غير محدد'}</option>
                        )}
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold text-[#2C1813] mb-1">إجمالي النقاط</label>
                      <input
                        type="number"
                        min={0}
                        value={editStudentForm.totalPoints}
                        onChange={(e) =>
                          setEditStudentForm((p) => ({
                            ...p,
                            totalPoints: Number(e.target.value) || 0,
                          }))
                        }
                        className="w-full px-3 py-2 bg-white border border-[#EADBCE] rounded-xl font-mono focus:outline-hidden focus:ring-2 focus:ring-[#7A1523]"
                      />
                    </div>

                    <div className="sm:col-span-2 md:col-span-3">
                      <AvatarUploadField
                        value={editStudentForm.avatarUrl}
                        name={editStudentForm.name}
                        onChange={(nextUrl) =>
                          setEditStudentForm((p) => ({ ...p, avatarUrl: nextUrl }))
                        }
                      />
                    </div>
                  </div>

                  {/* Editable Grades */}
                  <div className="pt-2 border-t border-[#EADBCE] space-y-2">
                    <span className="font-bold text-[#7A1523] block">الدرجات والتقييمات (من 100%):</span>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-bold text-[#755953] mb-1">حفظ الآية</label>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={editStudentForm.memoryVerse}
                          onChange={(e) =>
                            setEditStudentForm((p) => ({
                              ...p,
                              memoryVerse: Number(e.target.value) || 0,
                            }))
                          }
                          className="w-full px-2.5 py-1.5 bg-white border border-[#EADBCE] rounded-xl font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-[#755953] mb-1">مسابقة الإنجيل</label>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={editStudentForm.bibleQuiz}
                          onChange={(e) =>
                            setEditStudentForm((p) => ({
                              ...p,
                              bibleQuiz: Number(e.target.value) || 0,
                            }))
                          }
                          className="w-full px-2.5 py-1.5 bg-white border border-[#EADBCE] rounded-xl font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-[#755953] mb-1">السلوك والهدوء</label>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={editStudentForm.behavior}
                          onChange={(e) =>
                            setEditStudentForm((p) => ({
                              ...p,
                              behavior: Number(e.target.value) || 0,
                            }))
                          }
                          className="w-full px-2.5 py-1.5 bg-white border border-[#EADBCE] rounded-xl font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-[#755953] mb-1">الأنشطة</label>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={editStudentForm.activities}
                          onChange={(e) =>
                            setEditStudentForm((p) => ({
                              ...p,
                              activities: Number(e.target.value) || 0,
                            }))
                          }
                          className="w-full px-2.5 py-1.5 bg-white border border-[#EADBCE] rounded-xl font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-[#755953] mb-1">نسبة الحضور</label>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={editStudentForm.attendanceRate}
                          onChange={(e) =>
                            setEditStudentForm((p) => ({
                              ...p,
                              attendanceRate: Number(e.target.value) || 0,
                            }))
                          }
                          className="w-full px-2.5 py-1.5 bg-white border border-[#EADBCE] rounded-xl font-mono"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Notes inside Full Edit */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#EADBCE]">
                    <div>
                      <label className="block font-bold text-[#2C1813] mb-1">الحالة الصحية والحساسية</label>
                      <textarea
                        rows={2}
                        value={editStudentForm.healthNotes}
                        onChange={(e) =>
                          setEditStudentForm((p) => ({ ...p, healthNotes: e.target.value }))
                        }
                        className="w-full px-3 py-2 bg-white border border-[#EADBCE] rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[#2C1813] mb-1">الملاحظات الروحية والافتقاد</label>
                      <textarea
                        rows={2}
                        value={editStudentForm.spiritualNotes}
                        onChange={(e) =>
                          setEditStudentForm((p) => ({ ...p, spiritualNotes: e.target.value }))
                        }
                        className="w-full px-3 py-2 bg-white border border-[#EADBCE] rounded-xl"
                      />
                    </div>
                  </div>

                  <div className="pt-2 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setIsEditingStudentFull(false);
                        setEditStudentError(null);
                      }}
                      className="px-4 py-2 rounded-xl bg-white border border-[#EAE0D5] text-[#614943] font-bold hover:bg-slate-50"
                    >
                      إلغاء
                    </button>
                    <button
                      type="submit"
                      disabled={isSavingStudentEdit}
                      className="px-5 py-2 rounded-xl bg-[#7A1523] hover:bg-[#620F1B] disabled:opacity-60 text-white font-black flex items-center gap-1.5 shadow-xs"
                    >
                      <Save className="w-3.5 h-3.5 text-[#F5C542]" />
                      <span>{isSavingStudentEdit ? 'جاري الحفظ...' : 'حفظ جميع التعديلات'}</span>
                    </button>
                  </div>
                </form>
              ) : (
              /* Detailed Personal & Family Information */
              <div className="space-y-3">
                <h3 className="text-xs font-bold text-[#7A1523] uppercase tracking-wider">
                  التفاصيل الشخصية والعائلية الكاملة
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs">
                  <div className="p-3 bg-[#FAF6EE] rounded-xl border border-[#EADCCE]">
                    <span className="text-[#755953] block mb-0.5">السنة الدراسية:</span>
                    <span className="font-bold text-[#7A1523] text-sm">
                      {selectedStudent.grade === 'first_primary' ? 'الصف الأول الابتدائي (أولى)' : 'الصف الثاني الابتدائي (ثانية)'}
                    </span>
                  </div>

                  <div className="p-3 bg-[#FAF6EE] rounded-xl border border-[#EADCCE]">
                    <span className="text-[#755953] block mb-0.5">النوع:</span>
                    <span className="font-bold text-[#7A1523] text-sm">
                      {selectedStudent.gender === 'boy' ? 'ولد (بنين) 👦' : 'بنت (بنات) 👧'}
                    </span>
                  </div>

                  <div className="p-3 bg-[#FAF7F2] rounded-xl border border-[#EAE0D5]">
                    <span className="text-[#755953] block mb-0.5">تاريخ الميلاد والعمر:</span>
                    <span className="font-bold text-[#2C1813] font-mono text-sm">
                      {selectedStudent.birthDate
                        ? `${selectedStudent.birthDate} (${selectedStudent.age} سنوات)`
                        : 'غير مسجل'}
                    </span>
                  </div>

                  <div className="p-3 bg-[#FAF7F2] rounded-xl border border-[#EAE0D5]">
                    <span className="text-[#755953] block mb-0.5">هاتف الأب:</span>
                    <div className="flex items-center justify-between">
                      <a
                        href={`tel:${selectedStudent.parentPhone}`}
                        className="font-bold text-[#2C1813] font-mono text-sm hover:text-[#7A1523]"
                      >
                        {selectedStudent.parentPhone}
                      </a>
                      {(() => {
                        const waParentUrl = formatWhatsAppUrl(selectedStudent.parentPhone);
                        return waParentUrl ? (
                          <a
                            href={waParentUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-emerald-700 hover:text-emerald-800"
                            title="واتساب الأب"
                          >
                            <MessageCircle className="w-4 h-4" />
                          </a>
                        ) : null;
                      })()}
                    </div>
                  </div>

                  <div className="p-3 bg-[#FAF7F2] rounded-xl border border-[#EAE0D5]">
                    <span className="text-[#755953] block mb-0.5">هاتف الأم:</span>
                    {selectedStudent.motherPhone?.trim() ? (
                      <div className="flex items-center justify-between">
                        <a
                          href={`tel:${selectedStudent.motherPhone}`}
                          className="font-bold text-[#2C1813] font-mono text-sm hover:text-[#7A1523]"
                        >
                          {selectedStudent.motherPhone}
                        </a>
                        {(() => {
                          const waMotherUrl = formatWhatsAppUrl(selectedStudent.motherPhone);
                          return waMotherUrl ? (
                            <a
                              href={waMotherUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="text-emerald-700 hover:text-emerald-800"
                              title="واتساب الأم"
                            >
                              <MessageCircle className="w-4 h-4" />
                            </a>
                          ) : null;
                        })()}
                      </div>
                    ) : (
                      <span className="font-medium text-slate-400 text-xs">غير مسجل</span>
                    )}
                  </div>

                  <div className="p-3 bg-[#FAF7F2] rounded-xl border border-[#EAE0D5] sm:col-span-2">
                    <span className="text-[#755953] block mb-0.5">العنوان السكني:</span>
                    <div className="flex items-center gap-1.5 font-medium text-[#2C1813]">
                      <MapPin className="w-3.5 h-3.5 text-[#A46714] shrink-0" />
                      <span>{selectedStudent.address}</span>
                    </div>
                  </div>

                  <div className="p-3 bg-[#FAF7F2] rounded-xl border border-[#EAE0D5]">
                    <span className="text-[#755953] block mb-0.5">الرتبة الكنسية:</span>
                    <span className="font-bold text-[#7A1523]">
                      {selectedStudent.deaconOrChoir}
                    </span>
                  </div>

                  <div className="p-3 bg-[#FAF7F2] rounded-xl border border-[#EAE0D5]">
                    <span className="text-[#755953] block mb-0.5">الخادم المسؤول عن الافتقاد:</span>
                    <span className="font-bold text-[#2C1813]">
                      {selectedStudent.servantInCharge}
                    </span>
                  </div>
                </div>
              </div>
              )}

              {/* Grades & Academic Performance */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold text-[#7A1523] uppercase tracking-wider">
                  سجل الدرجات والتقييمات
                </h3>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                  <div className="p-3 rounded-xl bg-[#FAF6EE] border border-[#EADCCE]">
                    <span className="text-xs text-[#8C6B14] font-semibold block mb-0.5">حفظ الآية</span>
                    <span className="text-xl font-bold font-mono text-[#A46714]">
                      {selectedStudent.grades.memoryVerse}%
                    </span>
                  </div>

                  <div className="p-3 rounded-xl bg-[#FDF2F4] border border-[#F3CDD3]">
                    <span className="text-xs text-[#7A1523] font-semibold block mb-0.5">مسابقة الإنجيل</span>
                    <span className="text-xl font-bold font-mono text-[#7A1523]">
                      {selectedStudent.grades.bibleQuiz}%
                    </span>
                  </div>

                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                    <span className="text-xs text-emerald-900 font-semibold block mb-0.5">السلوك والهدوء</span>
                    <span className="text-xl font-bold font-mono text-emerald-700">
                      {selectedStudent.grades.behavior}%
                    </span>
                  </div>

                  <div className="p-3 rounded-xl bg-[#FAF4EB] border border-[#EADBCE]">
                    <span className="text-xs text-[#7A1523] font-semibold block mb-0.5">نسبة الحضور</span>
                    <span className="text-xl font-bold font-mono text-[#7A1523]">
                      {selectedStudent.grades.attendanceRate}%
                    </span>
                  </div>
                </div>
              </div>

              {/* Health & Spiritual Notes */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-[#7A1523] uppercase tracking-wider">
                    الملاحظات الصحية والروحية
                  </h3>
                  {!editingNotes ? (
                    <button
                      onClick={() => setEditingNotes(true)}
                      className="text-xs text-[#7A1523] hover:text-[#620F1B] font-bold"
                    >
                      تعديل الملاحظات
                    </button>
                  ) : (
                    <button
                      onClick={handleSaveNotes}
                      className="text-xs text-emerald-700 hover:text-emerald-800 font-bold"
                    >
                      حفظ الملاحظات
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {/* Health Notes */}
                  <div className="p-3 bg-rose-50/60 rounded-xl border border-rose-200 space-y-1">
                    <span className="font-bold text-rose-950 flex items-center gap-1.5">
                      <Heart className="w-3.5 h-3.5 text-rose-700" />
                      الحالة الصحية والحساسية:
                    </span>
                    {editingNotes ? (
                      <textarea
                        rows={2}
                        value={tempHealthNotes}
                        onChange={(e) => setTempHealthNotes(e.target.value)}
                        className="w-full p-2 border border-rose-200 rounded-lg bg-white text-xs text-[#2C1813]"
                      />
                    ) : (
                      <p className="text-[#2C1813] leading-relaxed">
                        {selectedStudent.healthNotes || 'لا توجد ملاحظات صحية'}
                      </p>
                    )}
                  </div>

                  {/* Spiritual Notes */}
                  <div className="p-3 bg-[#FAF6EE] rounded-xl border border-[#D4AF37]/50 space-y-1">
                    <span className="font-bold text-[#7A1523] flex items-center gap-1.5">
                      <span>🕊️</span>
                      الملاحظات الروحية وافتقاد الخادم:
                    </span>
                    {editingNotes ? (
                      <textarea
                        rows={2}
                        value={tempSpiritualNotes}
                        onChange={(e) => setTempSpiritualNotes(e.target.value)}
                        className="w-full p-2 border border-[#D4AF37] rounded-lg bg-white text-xs text-[#2C1813]"
                      />
                    ) : (
                      <p className="text-[#2C1813] leading-relaxed">
                        {selectedStudent.spiritualNotes || 'لا توجد ملاحظات مسجلة'}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Attendance Record History */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-[#7A1523] uppercase tracking-wider">
                    سجل الحضور الأسبوعي التفصيلي
                  </h3>
                  {isServant && (
                    <span className="text-[10px] text-[#8C6B14] font-semibold">
                      يمكن للخدّام تعديل حالة الحضور لأي يوم أو حذفه مباشرة
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {selectedStudent.recentAttendance.length > 0 ? (
                    selectedStudent.recentAttendance.map((rec, i) => {
                      const normStatus = normalizeAttendanceStatus(rec.status);
                      const normSession = normalizeSessionType(rec.sessionType);
                      return (
                        <div
                          key={`${rec.date}-${normSession}-${i}`}
                          className={`p-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 ${
                            normStatus === 'present'
                              ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                              : 'bg-red-50 text-red-900 border-red-200'
                          }`}
                        >
                          <span>{rec.date}</span>
                          <span className="px-1.5 py-0.5 rounded bg-white/90 text-[#7A1523] border border-[#EAE0D5] text-[10px] font-bold">
                            {getSessionLabel(normSession)}
                          </span>
                          {isServant ? (
                            <div className="flex items-center gap-1.5 mr-1">
                              <select
                                value={normStatus}
                                onChange={(e) =>
                                  void updateSingleStudentAttendance(
                                    selectedStudent.id,
                                    rec.date,
                                    e.target.value as 'present' | 'absent',
                                    normSession
                                  )
                                }
                                className="py-0.5 px-1.5 rounded bg-white border border-[#EAE0D5] text-[11px] font-bold text-[#2C1813] focus:outline-hidden"
                              >
                                <option value="present">حاضر</option>
                                <option value="absent">غائب</option>
                              </select>
                              <button
                                type="button"
                                onClick={() =>
                                  void removeSingleStudentAttendance(
                                    selectedStudent.id,
                                    rec.date,
                                    normSession
                                  )
                                }
                                className="p-1 rounded bg-white/80 hover:bg-red-100 text-red-700 transition-colors"
                                title="حذف سجل هذا اليوم"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          ) : (
                            <span className="text-[11px] font-bold">
                              ({getAttendanceStatusLabel(normStatus)})
                            </span>
                          )}
                        </div>
                      );
                    })
                  ) : (
                    <span className="text-xs text-[#755953] py-2">لا توجد سجلات حضور مسجلة بعد.</span>
                  )}
                </div>
              </div>

              {/* Points History */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold text-[#7A1523] uppercase tracking-wider">
                  سجل النقاط والتكريمات ({selectedStudent.pointsHistory.length})
                </h3>
                <div className="space-y-2 max-h-40 overflow-y-auto">
                  {selectedStudent.pointsHistory.length === 0 ? (
                    <div className="p-3 rounded-xl border border-dashed border-[#EAE0D5] bg-[#FAF8F5] text-center text-xs text-[#755953]">
                      لا توجد حركات نقاط مسجلة حتى الآن.
                    </div>
                  ) : (
                    selectedStudent.pointsHistory.map((item) => (
                      <div
                        key={item.id}
                        className="p-2.5 rounded-xl border border-[#EAE0D5] bg-[#FAF7F2] flex items-center justify-between text-xs"
                      >
                        <div>
                          <span className="font-semibold text-[#2C1813]">{item.title}</span>
                          <span className="text-[10px] text-[#755953] block">{item.date}</span>
                        </div>
                        <span
                          className={`font-bold font-mono text-sm ${
                            item.points < 0 ? 'text-red-700' : 'text-[#A46714]'
                          }`}
                        >
                          {item.points > 0 ? `+${item.points}` : item.points} ⭐
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-[#FAF6EE] border-t border-[#EAE0D5] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="text-xs text-[#755953]">
                  رقم المعرف: <span className="font-mono text-[#2C1813] font-bold">{selectedStudent.id}</span>
                </span>

                <button
                  onClick={() => {
                    setStudentToDelete(selectedStudent);
                  }}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 flex items-center gap-1.5 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>حذف هذا المخدوم</span>
                </button>
              </div>

              <button
                onClick={() => setSelectedStudent(null)}
                className="min-h-[40px] px-5 py-2 bg-[#7A1523] text-white rounded-xl text-xs font-bold hover:bg-[#620F1B] transition-colors shadow-2xs mr-auto"
              >
                إغلاق النافذة
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Student Confirmation Modal */}
      {studentToDelete && (
        <div className="fixed inset-0 w-full h-full z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-sm animate-in fade-in">
          <div
            className="w-full max-w-[calc(100vw-24px)] sm:max-w-md mx-auto bg-white rounded-3xl shadow-2xl border border-red-200 overflow-hidden overflow-x-hidden flex flex-col p-5 sm:p-6 text-right space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-12 h-12 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center mx-auto shadow-xs">
              <Trash2 className="w-6 h-6" />
            </div>

            <div className="text-center space-y-1">
              <h2 className="text-lg font-black text-[#2C1813]">تأكيد حذف المخدوم</h2>
              <p className="text-xs text-slate-600">
                هل أنت متأكد من حذف المخدوم <strong className="text-red-700">«{studentToDelete.name}»</strong>؟
              </p>
            </div>

            <div className="bg-red-50 p-3.5 rounded-xl border border-red-200 text-xs text-red-800 space-y-1">
              <div className="font-bold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                <span>تنبيه:</span>
              </div>
              <p>
                سيتم حذف كافة درجات ونقاط وحضور المخدوم نهائياً وإلغاء حسابه الخاص بالدخول.
              </p>
            </div>

            <div className="pt-2 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setStudentToDelete(null)}
                className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-100 text-xs font-bold"
              >
                تراجع وإلغاء
              </button>

              <button
                type="button"
                onClick={() => {
                  deleteStudent(studentToDelete.id);
                  if (selectedStudent?.id === studentToDelete.id) {
                    setSelectedStudent(null);
                  }
                  setStudentToDelete(null);
                }}
                className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-black shadow-xs transition-colors flex items-center gap-1.5"
              >
                <Trash2 className="w-4 h-4" />
                <span>نعم، حذف المخدوم</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Student Modal */}
      <AddStudentModal
        isOpen={isAddStudentModalOpen}
        onClose={() => setIsAddStudentModalOpen(false)}
        defaultGrade={filterGrade === 'second_primary' ? 'second_primary' : 'first_primary'}
      />

      {/* Reset Points Modal (Ameen & Assistant only) */}
      <ResetPointsModal
        isOpen={isResetPointsModalOpen}
        onClose={() => setIsResetPointsModalOpen(false)}
      />

      {/* Quick Points Modal */}
      {selectedStudent && (
        <QuickPointsModal
          isOpen={isPointsModalOpen}
          onClose={() => setIsPointsModalOpen(false)}
          preselectedStudentId={selectedStudent.id}
        />
      )}

      {/* Attendance Excel Export Modal */}
      <AttendanceExportModal
        isOpen={isExportAttendanceModalOpen}
        onClose={() => setIsExportAttendanceModalOpen(false)}
      />

      {/* Excel / CSV Student Import Modal */}
      <ExcelImportModal
        isOpen={isExcelImportModalOpen}
        onClose={() => setIsExcelImportModalOpen(false)}
      />

      {/* Batch Promote / Delete Modal (Head / Assistant only) */}
      {batchModalMode && (
        <BatchManageModal
          isOpen={true}
          initialMode={batchModalMode}
          onClose={() => setBatchModalMode(null)}
        />
      )}
    </div>
  );
};
