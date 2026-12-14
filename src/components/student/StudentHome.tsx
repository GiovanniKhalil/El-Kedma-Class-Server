import React from 'react';
import { useApp } from '../../context/AppContext';
import { Student } from '../../types';
import { formatWhatsAppUrl } from '../../utils/phoneHelper';
import { getAttendanceStatusLabel, getSessionLabel } from '../../utils/attendanceHelper';
import { Award, BookOpen, Star, Sparkles, CheckCircle2, Megaphone, Phone, MessageCircle } from 'lucide-react';

export const StudentHome: React.FC = () => {
  const { currentUser, announcements, setActiveTab, servants, schedules } = useApp();
  const student = currentUser as Student;

  const nextWeek = schedules.flatMap((sch) => sch.weeks || [])[0];
  const isFirstPrimary = student.grade === 'first_primary';
  const weeklyLessonTopic = nextWeek
    ? (isFirstPrimary
        ? nextWeek.firstPrimaryLessonTopic?.trim() || nextWeek.weekTheme?.trim()
        : nextWeek.secondPrimaryLessonTopic?.trim() || nextWeek.weekTheme?.trim()) || ''
    : '';
  const weeklyVerse = nextWeek
    ? (isFirstPrimary
        ? nextWeek.firstPrimaryVerse?.trim() || nextWeek.bibleVerse?.trim()
        : nextWeek.secondPrimaryVerse?.trim() || nextWeek.bibleVerse?.trim()) || ''
    : '';

  // Filter announcements for students (all or students_only)
  const studentAnnouncements = announcements.filter(
    (a) => a.targetAudience === 'all' || a.targetAudience === 'students_only'
  );

  const nextTierPoints = 300;
  const currentPoints = Math.max(0, Number(student.totalPoints) || 0);
  const progressPercent = Math.min(100, Math.round((currentPoints / nextTierPoints) * 100));

  return (
    <div className="space-y-6 w-full max-w-6xl mx-auto px-3 sm:px-6 py-4 sm:py-6 overflow-x-hidden animate-in fade-in">
      {/* Hero Welcome Card */}
      <div className="relative rounded-3xl overflow-hidden bg-gradient-to-r from-[#620F1B] via-[#7A1523] to-[#A46714] text-white shadow-md p-5 sm:p-8 border border-[#D4AF37]/30">
        <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-4 text-center md:text-right w-full min-w-0">
            {/* Church Emblem Badge */}
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full overflow-hidden border-2 border-[#D4AF37] shadow-md shrink-0 bg-white ring-4 ring-white/10 hidden sm:block">
              <img
                src="/assets/images/church_logo_icon_transparent.png"
                alt="كنيسة ماريوحنا المعمدان"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover rounded-full"
              />
            </div>

            <div className="space-y-2 max-w-xl w-full min-w-0">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-xs text-xs font-bold text-[#FDEABF] border border-white/20 max-w-full">
                <Sparkles className="w-3.5 h-3.5 text-[#F5C542] shrink-0" />
                <span className="truncate">كنيسة ماريوحنا المعمدان بالمعراج · أسرة أولى وثانية ابتدائي</span>
              </span>
              <h1 className="text-xl sm:text-3xl font-black tracking-tight text-white break-words">
                أهلاً بك يا بطلنا الغالي، {student.name}! ✨
              </h1>
              <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 text-xs font-bold text-white/90">
                <span className="bg-white/20 px-2.5 py-0.5 rounded-md">
                  {student.grade === 'first_primary' ? 'السنة الأولى (أولى ابتدائي)' : 'السنة الثانية (ثانية ابتدائي)'}
                </span>
                <span>·</span>
                <span className="bg-white/20 px-2.5 py-0.5 rounded-md">
                  {student.gender === 'boy' ? '👦 ولد' : '👧 بنت'}
                </span>
                <span>·</span>
                <span>{student.className}</span>
              </div>
              <div className="pt-2 flex flex-wrap items-center justify-center md:justify-start gap-3">
                <button
                  onClick={() => setActiveTab('profile')}
                  className="px-4 py-2 bg-white text-[#7A1523] rounded-xl font-extrabold text-xs hover:bg-[#FAF4EB] transition-colors shadow-xs"
                >
                  عرض بياناتي ومراجعة العنوان والرقم 📝
                </button>
              </div>
            </div>
          </div>

          {/* Points Counter Box */}
          <div className="bg-[#460C14]/50 backdrop-blur-md rounded-2xl p-5 border border-[#D4AF37]/50 text-center w-full md:w-auto min-w-0 md:min-w-[220px] shadow-inner">
            <span className="text-xs font-bold text-[#FDEABF] block uppercase tracking-wider">
              رصيد النجوم والنقاط
            </span>
            <div className="flex items-center justify-center gap-2 my-2">
              <Star className="w-7 h-7 text-[#F5C542] fill-[#F5C542] animate-bounce" />
              <span className="text-4xl font-black tabular-nums text-white">
                {student.totalPoints}
              </span>
            </div>
            <p className="text-[11px] text-white/80">
              فاضلك {Math.max(0, nextTierPoints - student.totalPoints)} نقطة للدرع الذهبي القادم! 🏆
            </p>
            <div className="w-full bg-white/20 rounded-full h-2 mt-3 overflow-hidden">
              <div
                className="bg-[#F5C542] h-full rounded-full transition-all duration-500"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        </div>

        {/* Decorative background image */}
        <img
          src="/assets/images/sunday_school_banner_1790455176363.jpg"
          alt="فصل مدارس الأحد"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover mix-blend-overlay opacity-20 pointer-events-none"
        />
      </div>

      {/* Grid: Grades & Points Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Grades / Evaluation */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-2xl p-6 border border-[#EAE0D5] shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#2C1813] flex items-center gap-2">
                <Award className="w-5 h-5 text-[#7A1523]" />
                لوحة الدرجات والتقييم الشهري
              </h2>
              <span className="text-xs text-[#8C6B14] font-semibold">تقييم الفصل الدراسي الحالي</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {/* Verse Memorization */}
              <div className="p-3.5 rounded-xl bg-[#FAF6EE] border border-[#EADCCE] text-center">
                <span className="text-xs font-bold text-[#8C6B14] block mb-1">حفظ الآية</span>
                <span className="text-2xl font-black text-[#A46714] tabular-nums font-mono">
                  {student.grades.memoryVerse}%
                </span>
                <span className="text-[10px] text-[#8C6B14] block mt-1">
                  {student.grades.memoryVerse > 0 ? 'ممتاز جداً 🌟' : 'لم يُقيّم بعد'}
                </span>
              </div>

              {/* Bible Quiz */}
              <div className="p-3.5 rounded-xl bg-[#FDF2F4] border border-[#F3CDD3] text-center">
                <span className="text-xs font-bold text-[#7A1523] block mb-1">مسابقة الإنجيل</span>
                <span className="text-2xl font-black text-[#7A1523] tabular-nums font-mono">
                  {student.grades.bibleQuiz}%
                </span>
                <span className="text-[10px] text-[#7A1523] block mt-1">
                  {student.grades.bibleQuiz > 0 ? 'شاطر وبطل 📖' : 'لم يُقيّم بعد'}
                </span>
              </div>

              {/* Behavior */}
              <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200/80 text-center">
                <span className="text-xs font-bold text-emerald-900 block mb-1">السلوك والنظام</span>
                <span className="text-2xl font-black text-emerald-600 tabular-nums font-mono">
                  {student.grades.behavior}%
                </span>
                <span className="text-[10px] text-emerald-700 block mt-1">
                  {student.grades.behavior > 0 ? 'قدوة في الهدوء 🕊️' : 'لم يُقيّم بعد'}
                </span>
              </div>

              {/* Attendance */}
              <div className="p-3.5 rounded-xl bg-[#FAF4EB] border border-[#EADBCE] text-center">
                <span className="text-xs font-bold text-[#7A1523] block mb-1">نسبة الحضور</span>
                <span className="text-2xl font-black text-[#7A1523] tabular-nums font-mono">
                  {student.grades.attendanceRate}%
                </span>
                <span className="text-[10px] text-[#8C6B14] block mt-1">
                  {student.recentAttendance.length > 0 ? 'مواظب أسبوعياً ⛪' : 'لم يُسجل حضور بعد'}
                </span>
              </div>
            </div>

            {/* Attendance breakdown last 4 weeks */}
            <div className="pt-2">
              <h3 className="text-xs font-bold text-[#2C1813] mb-2.5">سجل الحضور في الأسابيع الماضية:</h3>
              <div className="flex flex-wrap gap-2">
                {student.recentAttendance.length === 0 ? (
                  <span className="text-xs text-[#755953]">لا توجد سجلات حضور مسجلة بعد.</span>
                ) : (
                  student.recentAttendance.map((rec, idx) => (
                    <div
                      key={idx}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium ${
                        rec.status === 'present'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-red-50 text-red-800 border-red-200'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{rec.date}</span>
                      <span className="px-1.5 py-0.5 rounded bg-white/80 text-[10px] font-bold text-[#7A1523]">
                        {getSessionLabel(rec.sessionType)}
                      </span>
                      <span className="text-[10px] font-bold">
                        ({getAttendanceStatusLabel(rec.status)})
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Announcements & Notifications list */}
          <div className="bg-white rounded-2xl p-6 border border-[#EAE0D5] shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#2C1813] flex items-center gap-2">
                <Megaphone className="w-5 h-5 text-[#7A1523]" />
                إعلانات أمين الفصل ومساعد أمين الفصل
              </h2>
              <span className="text-xs text-[#8C6B14] font-semibold">{studentAnnouncements.length} إعلانات نشطة</span>
            </div>

            <div className="space-y-3">
              {studentAnnouncements.length === 0 ? (
                <div className="p-6 rounded-xl border border-dashed border-[#EAE0D5] bg-[#FAF8F5] text-center text-xs text-[#755953]">
                  لا توجد إعلانات منشورة من أمين الفصل حالياً.
                </div>
              ) : (
                studentAnnouncements.map((ann) => (
                  <div
                    key={ann.id}
                    className={`p-4 rounded-xl border text-sm transition-all ${
                      ann.isImportant
                        ? 'border-[#D4AF37] bg-[#FAF6EE] shadow-xs'
                        : 'border-[#EAE0D5] bg-white hover:border-[#D4AF37]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                      <div className="flex items-center gap-2">
                        {ann.isImportant && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#FDF2F4] text-[#7A1523] border border-[#F3CDD3]">
                            تنبيه هام 🔴
                          </span>
                        )}
                        <span className="font-bold text-[#2C1813]">{ann.title}</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-[#755953]">
                        <span>{ann.date}</span>
                        <span>·</span>
                        <span className="font-bold text-[#7A1523]">{ann.authorName}</span>
                      </div>
                    </div>

                    <p className="text-[#513B35] text-xs sm:text-sm leading-relaxed whitespace-pre-line">
                      {ann.content}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Points Log & Golden Verse */}
        <div className="space-y-6">
          {/* Golden Verse Card */}
          <div className="bg-gradient-to-br from-[#FAF6EE] to-[#FDFBF7] border border-[#D4AF37]/50 rounded-2xl p-5 space-y-3 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[#7A1523] font-bold text-sm">
                <BookOpen className="w-4 h-4 text-[#A46714]" />
                <span>آية الأسبوع للتسميع 🌟</span>
              </div>
              {nextWeek?.date && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white text-[#8C6B14] border border-[#D4AF37]/40">
                  {nextWeek.date}
                </span>
              )}
            </div>
            {weeklyLessonTopic && (
              <div className="bg-[#FAF4EB] px-3 py-2 rounded-xl border border-[#EADCCE] text-xs">
                <span className="font-bold text-[#7A1523] ml-1">
                  درس {isFirstPrimary ? 'أولى ابتدائي' : 'تانية ابتدائي'}:
                </span>
                <span className="font-bold text-[#2C1813]">{weeklyLessonTopic}</span>
              </div>
            )}
            <p className="text-sm font-bold text-[#2C1813] leading-relaxed bg-white/90 p-3 rounded-xl border border-[#EAE0D5]">
              {weeklyVerse ? (
                weeklyVerse
              ) : (
                <>
                  «دَعُوا الأَوْلاَدَ يَأْتُونَ إِلَيَّ وَلاَ تَمْنَعُوهُمْ، لأَنَّ لِمِثْلِ هؤُلاَءِ مَلَكُوتَ اللهِ»
                  <span className="block text-xs font-normal text-[#8C6B14] mt-1">(إنجيل مرقس 10: 14)</span>
                </>
              )}
            </p>
            <div className="text-[11px] text-[#7A1523] flex items-center justify-between font-bold">
              <span>التقييم والتشجيع:</span>
              <span className="font-bold text-[#A46714]">تسميع ومشاركة مع خادم الفصل</span>
            </div>
          </div>

          {/* Points History */}
          <div className="bg-white rounded-2xl p-5 border border-[#EAE0D5] shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#2C1813] flex items-center gap-1.5">
                <Star className="w-4 h-4 text-[#D4AF37] fill-[#D4AF37]" />
                سجل النقاط والهدايا الأخيرة
              </h3>
              <span className="text-[11px] text-[#8C6B14] font-semibold">آخر التكريمات</span>
            </div>

            <div className="space-y-2">
              {student.pointsHistory.length === 0 ? (
                <div className="p-4 rounded-xl border border-dashed border-[#EAE0D5] bg-[#FAF8F5] text-center text-xs text-[#755953]">
                  لا توجد حركات نقاط مسجلة حتى الآن.
                </div>
              ) : (
                student.pointsHistory.map((entry) => (
                  <div
                    key={entry.id}
                    className="p-2.5 rounded-xl border border-[#EAE0D5] bg-[#FAF7F2] flex items-center justify-between text-xs"
                  >
                    <div>
                      <span className="font-semibold text-[#2C1813] block">{entry.title}</span>
                      <span className="text-[10px] text-[#755953] font-mono">{entry.date}</span>
                    </div>
                    <span
                      className={`font-bold text-sm tabular-nums ${
                        entry.points < 0 ? 'text-red-700' : 'text-[#A46714]'
                      }`}
                    >
                      {entry.points > 0 ? `+${entry.points}` : entry.points} ⭐
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Church Servants Directory for Student/Parent Contact */}
          <div className="bg-white rounded-2xl p-5 border border-[#EAE0D5] shadow-xs space-y-4">
            {/* Header */}
            <div className="pb-2 border-b border-[#EAE0D5]">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#7A1523] flex items-center gap-2">
                  <Phone className="w-4 h-4 text-[#A46714]" />
                  أرقام تليفونات خدّام الأسرة
                </h3>
                <span className="text-[10px] text-[#8C6B14] font-semibold bg-[#FAF4EB] px-2.5 py-0.5 rounded-full border border-[#EADBCE]">
                  {servants.length} خدام
                </span>
              </div>
              <p className="text-[11px] text-[#755953] leading-relaxed mt-1">
                جميع الخدام متاحون دائماً لأبنائنا الأحباء وأولياء الأمور للتواصل والسؤال عن أي شيء في أي وقت.
              </p>
            </div>

            {/* All Servants Listed Equally as Servants */}
            <div className="space-y-2.5">
              {servants.length === 0 ? (
                <div className="p-4 rounded-xl border border-dashed border-[#EAE0D5] bg-[#FAF8F5] text-center text-xs text-[#755953]">
                  لا توجد أرقام خدام مضافة حالياً.
                </div>
              ) : (
                servants.map((srv) => (
                  <div
                    key={srv.id}
                    className="p-3 rounded-xl border border-[#EAE0D5] bg-[#FAF7F2] hover:bg-[#FAF4EB] transition-all text-xs space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-black text-[#2C1813] text-[13px]">{srv.name}</span>
                          <span className="px-2 py-0.5 rounded-md bg-[#FAF4EB] text-[#7A1523] border border-[#EADBCE] text-[10px] font-bold">
                            خادم بأسرة الملاك ميخائيل
                          </span>
                        </div>
                      </div>

                      <span className="text-xs font-mono font-bold text-[#8C6B14] shrink-0">
                        {srv.phone}
                      </span>
                    </div>

                    {/* Contact Buttons */}
                    <div className="flex items-center gap-2 pt-1.5 border-t border-[#EAE0D5]/80">
                      <a
                        href={`tel:${srv.phone}`}
                        className="flex-1 py-1.5 px-2 bg-white hover:bg-[#FAF4EB] text-[#7A1523] border border-[#EADBCE] rounded-lg text-center font-bold text-[11px] transition-colors flex items-center justify-center gap-1 shadow-2xs"
                      >
                        <Phone className="w-3 h-3 text-[#A46714]" />
                        اتصال
                      </a>
                      {(() => {
                        const waUrl = formatWhatsAppUrl(srv.phone);
                        return waUrl ? (
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="flex-1 py-1.5 px-2 bg-[#7A1523] hover:bg-[#620F1B] text-white rounded-lg text-center font-bold text-[11px] transition-colors flex items-center justify-center gap-1 shadow-2xs"
                          >
                            <MessageCircle className="w-3 h-3 text-[#F5C542]" />
                            واتساب
                          </a>
                        ) : null;
                      })()}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
