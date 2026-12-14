import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Servant } from '../../types';
import {
  CheckCircle,
  Star,
  Users,
  Calendar,
  Megaphone,
  Bell,
  Sparkles,
  ShieldCheck,
  PlusCircle,
  FileCheck2,
  Lock,
  Cake,
  PartyPopper,
  KeyRound,
  Download,
} from 'lucide-react';
import { QuickAttendanceModal } from './QuickAttendanceModal';
import { QuickPointsModal } from './QuickPointsModal';
import { AttendanceExportModal } from './AttendanceExportModal';
import { NewAnnouncementModal } from '../admin/NewAnnouncementModal';
import { RequestsAndAlertsModal } from '../admin/RequestsAndAlertsModal';

export const ServantHome: React.FC = () => {
  const {
    currentUser,
    currentRole,
    isHeadOrAssistant,
    announcements,
    students,
    setActiveTab,
    pendingRequestsCount,
    unreadServantLogsCount,
    todayBirthdays,
    monthBirthdays,
    setIsBirthdayModalOpen,
    setIsAccountsModalOpen,
  } = useApp();

  const servant = currentUser as Servant;

  const [isAttendanceModalOpen, setIsAttendanceModalOpen] = useState(false);
  const [isPointsModalOpen, setIsPointsModalOpen] = useState(false);
  const [isExportAttendanceOpen, setIsExportAttendanceOpen] = useState(false);
  const [isNewAnnModalOpen, setIsNewAnnModalOpen] = useState(false);
  const [isAlertsModalOpen, setIsAlertsModalOpen] = useState(false);

  // Filter announcements for servants (all or servants_only)
  const visibleAnnouncements = announcements.filter(
    (a) => a.targetAudience === 'all' || a.targetAudience === 'servants_only'
  );

  const firstGradeStudents = students.filter((s) => s.grade === 'first_primary');
  const secondGradeStudents = students.filter((s) => s.grade === 'second_primary');

  return (
    <div className="space-y-5 sm:space-y-6 w-full max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-6 overflow-x-hidden animate-in fade-in">
      {/* Welcome Banner */}
      <div className="bg-white rounded-3xl p-4 sm:p-8 border border-[#EAE0D5] shadow-xs flex flex-col md:flex-row items-center justify-between gap-5 sm:gap-6 relative overflow-hidden">
        <div className="flex items-center gap-4 text-center md:text-right z-10 max-w-2xl w-full min-w-0">
          {/* Church Circular Emblem */}
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full overflow-hidden border-2 border-[#D4AF37] shadow-xs shrink-0 bg-white ring-4 ring-[#7A1523]/5 hidden sm:block">
            <img
              src="/assets/images/church_logo_icon_transparent.png"
              alt="كنيسة ماريوحنا المعمدان"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover rounded-full"
            />
          </div>

          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FAF4EB] text-[#7A1523] border border-[#EADBCE] text-xs font-bold">
              <ShieldCheck className="w-3.5 h-3.5 text-[#A46714]" />
              <span>أسرة الملاك ميخائيل (أسرة أولى وثانية ابتدائي) · كنيسة ماريوحنا</span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-black text-[#2C1813]">
              سلام ونعمة يا {servant.name}! ✝️
            </h1>

            {isHeadOrAssistant && (
              <p className="text-xs text-[#7A1523] font-bold bg-[#FDF2F4] px-3 py-1.5 rounded-lg inline-block border border-[#F3CDD3] mt-1">
                أنت بصلاحية أمين / مساعد أمين الفصل: يمكنك تنظيم وتعديل الجداول، وتوزيع الافتقاد، واعتماد طلبات المخدومين.
              </p>
            )}
          </div>
        </div>

        {/* Quick Summary Pill with Stage Breakdown */}
        <div className="flex items-center gap-3 z-10 w-full md:w-auto text-xs min-w-0">
          <div className="bg-[#FAF7F2] border border-[#EAE0D5] p-3 sm:py-3.5 sm:px-4 rounded-2xl w-full md:w-auto min-w-0 md:min-w-[240px] shadow-xs">
            <div className="flex items-center justify-between gap-3 pb-2 mb-2 border-b border-[#EAE0D5]">
              <div className="flex items-center gap-1.5 font-bold text-[#755953]">
                <Users className="w-3.5 h-3.5 text-[#7A1523]" />
                <span>إجمالي المخدومين</span>
              </div>
              <span className="font-black text-[#7A1523] bg-[#FAF4EB] border border-[#EADBCE] px-2 py-0.5 rounded-full text-xs font-mono">
                {students.length} ولد
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-center">
              <div className="bg-white/90 border border-[#EAE0D5] rounded-xl py-1.5 px-3 flex flex-col items-center justify-center">
                <span className="text-[11px] text-[#755953] font-bold">أولى ابتدائي</span>
                <span className="text-lg font-black text-[#2C1813] font-mono leading-tight mt-0.5">
                  {firstGradeStudents.length}
                </span>
                <span className="text-[10px] text-[#A46714] font-medium">أولاد</span>
              </div>

              <div className="bg-white/90 border border-[#EAE0D5] rounded-xl py-1.5 px-3 flex flex-col items-center justify-center">
                <span className="text-[11px] text-[#755953] font-bold">ثانية ابتدائي</span>
                <span className="text-lg font-black text-[#2C1813] font-mono leading-tight mt-0.5">
                  {secondGradeStudents.length}
                </span>
                <span className="text-[10px] text-[#A46714] font-medium">أولاد</span>
              </div>
            </div>
          </div>
        </div>

        <div className="absolute top-0 right-0 w-96 h-96 bg-[#FAF4EB]/60 rounded-full blur-3xl pointer-events-none -z-0" />
      </div>

      {/* Special Prominent Birthday Notification for Servants */}
      {todayBirthdays.length > 0 ? (
        <div className="bg-gradient-to-r from-[#FAF4EB] via-[#FFF8EB] to-[#FAF4EB] border-2 border-[#D4AF37] rounded-3xl p-5 sm:p-6 shadow-sm relative overflow-hidden animate-in fade-in">
          <div className="absolute top-0 right-0 left-0 h-1.5 bg-gradient-to-r from-[#7A1523] via-[#D4AF37] to-[#7A1523]" />
          
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-[#7A1523] text-white flex items-center justify-center font-bold text-2xl shadow-xs shrink-0">
                🎂
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2.5 py-0.5 rounded-full bg-[#7A1523] text-white text-xs font-black animate-pulse">
                    🎉 إشعار هام للخدام: عيد ميلاد اليوم!
                  </span>
                  <span className="text-xs font-bold text-[#8C6B14]">
                    احتفال وافتقاد أسبوعي
                  </span>
                </div>

                <h3 className="text-base sm:text-lg font-black text-[#2C1813]">
                  اليوم عيد ميلاد: {todayBirthdays.map((c) => `${c.name} (${c.age} سنوات - ${c.className})`).join(' ، ')}! 🎈
                </h3>

                <p className="text-xs text-[#705248]">
                  الخادم المسؤول عن الافتقاد:{' '}
                  <strong className="text-[#2C1813]">
                    {todayBirthdays.map((c) => `${c.servantInCharge} (لـ ${c.name})`).join(' ، ')}
                  </strong>
                  . لا تنسوا تهنئة الأسرة والاطمئنان عليهم اليوم باسم الخدمة.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 w-full md:w-auto">
              <button
                onClick={() => setIsBirthdayModalOpen(true)}
                className="flex-1 md:flex-initial py-2.5 px-4 rounded-xl bg-[#7A1523] text-white hover:bg-[#620F1B] font-bold text-xs flex items-center justify-center gap-2 shadow-xs transition-colors"
              >
                <Cake className="w-4 h-4 text-[#FFDC73]" />
                <span>فتح مركز أعياد الميلاد وجدول السنة 🎂</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div
          onClick={() => setIsBirthdayModalOpen(true)}
          className="bg-white rounded-2xl p-4 border border-[#EAE0D5] hover:border-[#D4AF37] cursor-pointer shadow-2xs flex items-center justify-between gap-3 transition-all group"
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#FAF4EB] text-[#7A1523] flex items-center justify-center group-hover:scale-105 transition-transform">
              <Cake className="w-4 h-4 text-[#C99718]" />
            </div>
            <div>
              <div className="font-bold text-xs text-[#2C1813]">
                أعياد ميلاد المخدومين هذا الشهر ({monthBirthdays.length} مخدومين)
              </div>
              <div className="text-[11px] text-[#705248]">
                اضغط لعرض جدول أعياد ميلاد الشهر والجدول السنوي الكامل (12 شهر)
              </div>
            </div>
          </div>
          <span className="text-xs font-bold text-[#7A1523] group-hover:underline">
            عرض الجداول ←
          </span>
        </div>
      )}

      {/* Shortcuts Section (Shortcuts للبيانات والحضور كما في الطلب) */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[#2C1813] flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#A46714]" />
            اختصارات الخدمة السريعة (Shortcuts)
          </h2>
          <button
            type="button"
            onClick={() => setIsExportAttendanceOpen(true)}
            className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold flex items-center gap-1.5 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>تحميل جداول الحضور (Excel)</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {/* Quick Attendance */}
          <button
            onClick={() => setIsAttendanceModalOpen(true)}
            className="p-4 rounded-2xl border border-emerald-200 bg-emerald-50/50 hover:bg-emerald-50 text-right transition-all flex flex-col justify-between group shadow-xs hover:shadow-sm"
          >
            <div className="w-10 h-10 rounded-xl bg-emerald-700 text-white flex items-center justify-center font-bold mb-3 shadow-xs group-hover:scale-105 transition-transform">
              <CheckCircle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-[#2C1813] text-sm">رصد الحضور السريع</h3>
              <p className="text-xs text-[#755953] mt-0.5">القداس ومدارس الأحد (حاضر / غائب)</p>
            </div>
          </button>

          {/* Quick Points */}
          <button
            onClick={() => setIsPointsModalOpen(true)}
            className="p-4 rounded-2xl border border-[#D4AF37]/50 bg-[#FAF6EE] hover:bg-[#F5ECE0] text-right transition-all flex flex-col justify-between group shadow-xs hover:shadow-sm"
          >
            <div className="w-10 h-10 rounded-xl bg-[#A46714] text-white flex items-center justify-center font-bold mb-3 shadow-xs group-hover:scale-105 transition-transform">
              <Star className="w-5 h-5 fill-white" />
            </div>
            <div>
              <h3 className="font-bold text-[#2C1813] text-sm">مكافأة نجوم ونقاط</h3>
              <p className="text-xs text-[#755953] mt-0.5">قوالب سريعة محفوظة أو إدخال يدوي</p>
            </div>
          </button>

          {/* Makhdoumeen Tab Shortcut */}
          <button
            onClick={() => setActiveTab('students')}
            className="p-4 rounded-2xl border border-[#F3CDD3] bg-[#FDF2F4] hover:bg-[#F8E5E9] text-right transition-all flex flex-col justify-between group shadow-xs hover:shadow-sm"
          >
            <div className="w-10 h-10 rounded-xl bg-[#7A1523] text-white flex items-center justify-center font-bold mb-3 shadow-xs group-hover:scale-105 transition-transform">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-[#2C1813] text-sm">سجل بيانات المخدومين</h3>
              <p className="text-xs text-[#755953] mt-0.5">العرض الأولي والتفاصيل</p>
            </div>
          </button>

          {/* Monthly Schedule Shortcut */}
          <button
            onClick={() => setActiveTab('schedules')}
            className="p-4 rounded-2xl border border-[#EADBCE] bg-[#FAF4EB] hover:bg-[#F5ECE0] text-right transition-all flex flex-col justify-between group shadow-xs hover:shadow-sm"
          >
            <div className="w-10 h-10 rounded-xl bg-[#620F1B] text-white flex items-center justify-center font-bold mb-3 shadow-xs group-hover:scale-105 transition-transform">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h3 className="font-bold text-[#2C1813] text-sm">جداول الخدمة الشهرية</h3>
                {!isHeadOrAssistant && <Lock className="w-3 h-3 text-[#A46714]" />}
              </div>
              <p className="text-xs text-[#755953] mt-0.5">
                {isHeadOrAssistant ? 'تعديل ومتابعة الجداول' : 'عرض جدول التكليفات'}
              </p>
            </div>
          </button>
        </div>
      </div>

      {/* Leadership Action Ribbon (If Head or Assistant) */}
      {isHeadOrAssistant && (
        <div className="bg-gradient-to-r from-[#620F1B] to-[#7A1523] text-white rounded-2xl p-5 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4 border border-[#D4AF37]/30">
          <div className="space-y-1 text-center sm:text-right">
            <span className="text-xs text-[#FDEABF] font-bold uppercase tracking-wider block">
              مهام ومسؤوليات أمانة الخدمة
            </span>
            <p className="text-sm font-bold text-white">
              لديك ({pendingRequestsCount}) طلبات تعديل بيانات معلقة، و ({unreadServantLogsCount}) إشعار جديد بتعديلات الخدام
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 flex-wrap justify-center sm:justify-start">
            <button
              onClick={() => setIsAccountsModalOpen(true)}
              className="min-h-[40px] px-4 py-2 bg-[#D4AF37] hover:bg-[#C59F2D] text-[#4A1006] rounded-xl text-xs font-black transition-colors flex items-center gap-1.5 shadow-xs"
            >
              <KeyRound className="w-4 h-4 text-[#4A1006]" />
              إدارة الحسابات والأمان
            </button>

            <button
              onClick={() => setIsNewAnnModalOpen(true)}
              className="min-h-[40px] px-4 py-2 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 border border-white/20"
            >
              <PlusCircle className="w-4 h-4 text-[#FDEABF]" />
              نشر إشعار جديد
            </button>

            <button
              onClick={() => setIsAlertsModalOpen(true)}
              className="min-h-[40px] px-4 py-2 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 border border-white/20"
            >
              <FileCheck2 className="w-4 h-4 text-[#FDEABF]" />
              مراجعة الطلبات والإشعارات
              {pendingRequestsCount > 0 && (
                <span className="w-5 h-5 rounded-full bg-[#F5C542] text-[#4A1006] text-[10px] font-black flex items-center justify-center font-mono">
                  {pendingRequestsCount}
                </span>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Announcements Feed (Shows General + Servant-only announcements) */}
      <div className="bg-white rounded-2xl p-6 border border-[#EAE0D5] shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Megaphone className="w-5 h-5 text-[#7A1523]" />
            <h2 className="text-base font-bold text-[#2C1813]">
              حائط الإشعارات والتنبيهات (الخدام والمخدومين)
            </h2>
          </div>
          {isHeadOrAssistant && (
            <button
              onClick={() => setIsNewAnnModalOpen(true)}
              className="text-xs font-bold text-[#7A1523] hover:text-[#620F1B] flex items-center gap-1"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              إضافة إشعار
            </button>
          )}
        </div>

        <div className="space-y-3">
          {visibleAnnouncements.length === 0 && (
            <div className="p-6 rounded-xl border border-dashed border-[#EAE0D5] bg-[#FAF8F5] text-center text-xs text-[#755953]">
              لا توجد إشعارات أو تنبيهات منشورة حالياً.
            </div>
          )}
          {visibleAnnouncements.map((ann) => {
            const isServantsOnly = ann.targetAudience === 'servants_only';

            return (
              <div
                key={ann.id}
                className={`p-4 rounded-xl border text-sm transition-all ${
                  isServantsOnly
                    ? 'border-[#D4AF37]/60 bg-[#FAF6EE]'
                    : ann.isImportant
                    ? 'border-[#F3CDD3] bg-[#FDF2F4]'
                    : 'border-[#EAE0D5] bg-white'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-2">
                    {isServantsOnly ? (
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#FBF2D8] text-[#7A1523] border border-[#EADCCE] flex items-center gap-1">
                        <Lock className="w-3 h-3" />
                        خاص بالخدام فقط
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#FAF7F2] text-[#755953] border border-[#EAE0D5]">
                        عام للجميع
                      </span>
                    )}

                    {ann.isImportant && (
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#FDF2F4] text-[#7A1523] border border-[#F3CDD3]">
                        هام وعاجل 🔴
                      </span>
                    )}

                    <span className="font-bold text-[#2C1813] text-sm">{ann.title}</span>
                  </div>

                  <div className="flex items-center gap-1.5 text-xs text-[#755953] font-mono">
                    <span>{ann.date}</span>
                    <span>·</span>
                    <span className="font-bold text-[#7A1523] font-sans">{ann.authorName}</span>
                  </div>
                </div>

                <p className="text-[#513B35] text-xs sm:text-sm leading-relaxed whitespace-pre-line">
                  {ann.content}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Modals */}
      <QuickAttendanceModal
        isOpen={isAttendanceModalOpen}
        onClose={() => setIsAttendanceModalOpen(false)}
      />

      <QuickPointsModal
        isOpen={isPointsModalOpen}
        onClose={() => setIsPointsModalOpen(false)}
      />

      <NewAnnouncementModal
        isOpen={isNewAnnModalOpen}
        onClose={() => setIsNewAnnModalOpen(false)}
      />

      <RequestsAndAlertsModal
        isOpen={isAlertsModalOpen}
        onClose={() => setIsAlertsModalOpen(false)}
      />

      <AttendanceExportModal
        isOpen={isExportAttendanceOpen}
        onClose={() => setIsExportAttendanceOpen(false)}
      />
    </div>
  );
};
