import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { Student } from '../types';
import { formatWhatsAppUrl } from '../utils/phoneHelper';
import { Avatar } from './common/Avatar';
import {
  Cake,
  Gift,
  PartyPopper,
  X,
  Phone,
  MessageCircle,
  Calendar,
  Sparkles,
  Users,
  Search,
  Filter,
  CheckCircle2,
  HeartHandshake,
} from 'lucide-react';

const MONTH_NAMES_AR = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

export const BirthdayModal: React.FC = () => {
  const {
    students,
    todayBirthdays,
    monthBirthdays,
    getBirthdaysForMonth,
    isBirthdayModalOpen,
    setIsBirthdayModalOpen,
  } = useApp();

  const [activeTab, setActiveTab] = useState<'today' | 'month' | 'year'>(() => {
    return todayBirthdays.length > 0 ? 'today' : 'month';
  });

  const now = new Date();
  const currentMonthIdx = now.getMonth(); // 0-11
  const [selectedYearMonth, setSelectedYearMonth] = useState<number>(currentMonthIdx);
  const [searchQuery, setSearchQuery] = useState('');
  const [gradeFilter, setGradeFilter] = useState<'all' | 'first_primary' | 'second_primary'>('all');

  if (!isBirthdayModalOpen) return null;

  const currentMonthName = MONTH_NAMES_AR[currentMonthIdx];

  // Helper to craft pre-filled WhatsApp message
  const getWhatsAppLink = (phone: string, studentName: string, age: number) => {
    const msg = `سلام ونعمة يا فندم ✝️💐\nباسم أسرة الملاك ميخائيل (أولى وثانية ابتدائي) بمدارس أحد كنيسة ماريوحنا المعمدان بالمعراج، نحب نهنئكم بعيد ميلاد بطلنا ومخدومنا الغالي *${studentName}* بمناسبة إتمامه ${age} سنوات! 🎉🎂\nكل سنة وهو طيب ومبارك ومحفوظ في حضن رب المجد يسوع والكنيسة وناجح دائماً. سنفرح بوجودكم معنا بالقداس ومدارس الأحد! 💒✨`;
    return formatWhatsAppUrl(phone, msg) || '#';
  };

  // Helper to find closest next birthday if none today
  const getUpcomingBirthday = (): Student | null => {
    if (todayBirthdays.length > 0) return null;
    const todayNum = (now.getMonth() + 1) * 100 + now.getDate();

    let foundStudent: Student | null = null;
    let minDiff = 400;

    students.forEach((s) => {
      if (!s.birthDate) return;
      const parts = s.birthDate.split('-');
      if (parts.length < 3) return;
      const m = parseInt(parts[1], 10);
      const d = parseInt(parts[2], 10);
      const studentNum = m * 100 + d;

      let diff = studentNum - todayNum;
      if (diff < 0) diff += 1231; // wrap around year
      if (diff < minDiff) {
        minDiff = diff;
        foundStudent = s;
      }
    });

    return foundStudent;
  };

  const upcomingStudent = getUpcomingBirthday();

  // Filter students for Year schedule tab
  const yearMonthStudents = getBirthdaysForMonth(selectedYearMonth).filter((s) => {
    const matchesSearch =
      s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.servantInCharge.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesGrade = gradeFilter === 'all' || s.grade === gradeFilter;
    return matchesSearch && matchesGrade;
  });

  // Filter month students
  const filteredMonthStudents = monthBirthdays.filter((s) => {
    const matchesSearch =
      s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.servantInCharge.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesGrade = gradeFilter === 'all' || s.grade === gradeFilter;
    return matchesSearch && matchesGrade;
  });

  return (
    <div className="fixed inset-0 w-full h-full z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-sm animate-in fade-in">
      <div className="bg-[#FFFDF9] w-full max-w-[calc(100vw-24px)] sm:max-w-4xl mx-auto max-h-[92vh] rounded-3xl shadow-2xl border border-[#EAE0D5] flex flex-col overflow-hidden overflow-x-hidden text-right">
        
        {/* Header with Festive Church Aesthetic (Sticky Top) */}
        <div className="sticky top-0 z-30 bg-gradient-to-r from-[#7A1523] via-[#8C1B2A] to-[#630E1B] text-white p-4 sm:p-6 relative overflow-hidden shadow-md">
          <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#D4AF37] via-[#FFF3B0] to-[#D4AF37]" />
          
          {/* Subtle Decorative Cross Pattern */}
          <div className="absolute -left-6 -bottom-6 w-32 h-32 rounded-full bg-white/5 pointer-events-none" />
          <div className="absolute right-12 -top-10 w-24 h-24 rounded-full bg-[#D4AF37]/10 pointer-events-none" />

          <div className="flex items-start justify-between gap-3 relative z-10">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-white/10 border border-[#D4AF37]/40 flex items-center justify-center text-[#FBF2D8] shadow-inner shrink-0">
                <Cake className="w-5 h-5 sm:w-6 sm:h-6 text-[#FFDC73]" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="text-base sm:text-xl font-black tracking-tight text-white truncate">
                    أعياد ميلاد المخدومين
                  </h2>
                </div>
                <p className="text-[11px] sm:text-xs text-[#F7D8D8] mt-0.5 truncate font-medium">
                  أسرة الملاك ميخائيل (أولى وثانية ابتدائي)
                </p>
              </div>
            </div>

            <button
              onClick={() => setIsBirthdayModalOpen(false)}
              className="p-1.5 sm:p-2 rounded-xl text-white/80 hover:text-white hover:bg-white/15 transition-colors shrink-0"
              title="إغلاق النافذة"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Tab Navigation Switcher */}
          <div className="flex items-center gap-1.5 sm:gap-2 mt-4 bg-black/20 p-1.5 rounded-2xl border border-white/10 text-[11px] sm:text-xs font-bold">
            <button
              onClick={() => setActiveTab('today')}
              className={`flex-1 py-2 px-2 sm:px-3 rounded-xl transition-all flex items-center justify-center gap-1.5 ${
                activeTab === 'today'
                  ? 'bg-white text-[#7A1523] shadow-md font-black'
                  : 'text-white/80 hover:text-white hover:bg-white/10'
              }`}
            >
              <PartyPopper className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 text-[#D4AF37]" />
              <span>اليوم</span>
              {todayBirthdays.length > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-[#7A1523] text-white text-[10px] font-black animate-pulse">
                  {todayBirthdays.length}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab('month')}
              className={`flex-1 py-2 px-2 sm:px-3 rounded-xl transition-all flex items-center justify-center gap-1.5 ${
                activeTab === 'month'
                  ? 'bg-white text-[#7A1523] shadow-md font-black'
                  : 'text-white/80 hover:text-white hover:bg-white/10'
              }`}
            >
              <Calendar className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 text-[#D4AF37]" />
              <span>الشهري</span>
              <span className="px-1.5 py-0.2 rounded-full bg-white/20 text-white text-[10px]">
                {monthBirthdays.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('year')}
              className={`flex-1 py-2 px-2 sm:px-3 rounded-xl transition-all flex items-center justify-center gap-1.5 ${
                activeTab === 'year'
                  ? 'bg-white text-[#7A1523] shadow-md font-black'
                  : 'text-white/80 hover:text-white hover:bg-white/10'
              }`}
            >
              <Gift className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 text-[#D4AF37]" />
              <span>السنوي (12 شهر)</span>
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">

          {/* TAB 1: TODAY'S BIRTHDAYS */}
          {activeTab === 'today' && (
            <div className="space-y-6 animate-in fade-in">
              {todayBirthdays.length > 0 ? (
                <>
                  <div className="bg-gradient-to-r from-[#FAF4EB] via-[#FFF9EE] to-[#FAF4EB] border-2 border-[#D4AF37]/50 rounded-3xl p-5 sm:p-6 text-center shadow-xs relative overflow-hidden">
                    <div className="flex items-center justify-center gap-2 text-[#7A1523] font-black text-lg sm:text-xl">
                      <Sparkles className="w-5 h-5 text-[#C99718]" />
                      <span>اليوم يوم فرح واحتفال بأسرة الملاك ميخائيل! 🎉🎂</span>
                      <Sparkles className="w-5 h-5 text-[#C99718]" />
                    </div>
                    <p className="text-xs sm:text-sm text-[#705248] mt-1.5 max-w-xl mx-auto">
                      بركة كبيرة أن نهنئ أطفالنا وأولياء أمورهم في يوم ميلادهم المبارك، ونشعرهم باهتمام الكنيسة وأسرة الخدمة بهم.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {todayBirthdays.map((child) => (
                      <div
                        key={child.id}
                        className="bg-white rounded-3xl border-2 border-[#7A1523]/25 p-5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between gap-4 relative overflow-hidden group"
                      >
                        <div className="absolute top-0 right-0 left-0 h-1 bg-gradient-to-r from-[#7A1523] via-[#D4AF37] to-[#7A1523]" />
                        
                        <div className="flex items-start gap-4">
                          <div className="relative shrink-0">
                            <Avatar
                              src={child.avatarUrl}
                              name={child.name}
                              className="w-16 h-16 sm:w-18 sm:h-18 rounded-2xl bg-[#FAF6EE] border-2 border-[#D4AF37] text-[#7A1523] text-xl shadow-xs"
                            />
                            <div className="absolute -bottom-1.5 -left-1.5 w-6 h-6 rounded-full bg-[#7A1523] text-white flex items-center justify-center text-xs shadow-xs">
                              🎂
                            </div>
                          </div>

                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="text-base sm:text-lg font-black text-[#2C1813] truncate">
                                {child.name}
                              </h3>
                              <span className="px-2 py-0.5 rounded-full bg-[#FAF4EB] text-[#7A1523] border border-[#EADBCE] text-[11px] font-bold">
                                يتم اليوم {child.age} سنوات 🎉
                              </span>
                            </div>

                            <p className="text-xs font-semibold text-[#8C6B14] mt-1">
                              {child.academicYear} · {child.className}
                            </p>

                            <p className="text-xs text-[#614943] mt-1 flex items-center gap-1.5">
                              <HeartHandshake className="w-3.5 h-3.5 text-[#7A1523] shrink-0" />
                              <span>الخادم المسؤول عن الافتقاد: <strong className="text-[#2C1813]">{child.servantInCharge}</strong></span>
                            </p>

                            <div className="text-[11px] text-[#78615A] mt-2 space-y-0.5 bg-[#FAF8F5] p-2 rounded-xl border border-[#EFE8DE]">
                              <div>هاتف الأب: <span className="font-mono font-bold text-[#2C1813]">{child.parentPhone}</span></div>
                              {child.motherPhone && (
                                <div>هاتف الأم: <span className="font-mono font-bold text-[#2C1813]">{child.motherPhone}</span></div>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Action buttons */}
                        <div className="flex items-center gap-2 pt-2 border-t border-[#F0E6D8]">
                          <a
                            href={getWhatsAppLink(child.parentPhone, child.name, child.age)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex-1 py-2 px-3 rounded-xl bg-[#25D366] text-white hover:bg-[#1EBE5D] font-bold text-xs flex items-center justify-center gap-1.5 shadow-xs transition-colors"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>تهنئة واتساب فورية 💬</span>
                          </a>

                          <a
                            href={`tel:${child.parentPhone}`}
                            className="py-2 px-3 rounded-xl bg-[#7A1523] text-white hover:bg-[#620F1B] font-bold text-xs flex items-center justify-center gap-1.5 shadow-xs transition-colors"
                          >
                            <Phone className="w-3.5 h-3.5" />
                            <span>اتصال 📞</span>
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div className="bg-white rounded-3xl p-8 border border-[#EAE0D5] text-center space-y-4">
                  <div className="w-16 h-16 rounded-full bg-[#FAF4EB] text-[#7A1523] flex items-center justify-center mx-auto text-2xl border border-[#E6D7C3]">
                    🎂
                  </div>
                  <div>
                    <h3 className="text-lg font-black text-[#2C1813]">لا توجد أعياد ميلاد مسجلة اليوم</h3>
                    <p className="text-xs sm:text-sm text-[#755953] mt-1 max-w-md mx-auto">
                      جميع أطفال أسرة أولى وثانية بخير ومتابعون في جداول أعياد الميلاد الشهرية والسنوية.
                    </p>
                  </div>

                  {upcomingStudent && (
                    <div className="mt-4 p-4 rounded-2xl bg-[#FFFBF0] border border-[#F3DFC1] inline-block text-right max-w-md">
                      <div className="text-xs font-bold text-[#8C6B14] flex items-center gap-1.5 mb-1">
                        <Sparkles className="w-4 h-4 text-[#C99718]" />
                        <span>عيد الميلاد القادم في الخدمة:</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <Avatar
                          src={upcomingStudent.avatarUrl}
                          name={upcomingStudent.name}
                          className="w-10 h-10 rounded-xl bg-[#FAF6EE] border border-[#D4AF37] text-[#7A1523] text-sm"
                        />
                        <div>
                          <div className="font-bold text-sm text-[#2C1813]">{upcomingStudent.name}</div>
                          <div className="text-xs text-[#705248]">
                            تاريخ الميلاد: {upcomingStudent.birthDate} ({upcomingStudent.className})
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: CURRENT MONTH SCHEDULE */}
          {activeTab === 'month' && (
            <div className="space-y-4 animate-in fade-in">
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-[#EAE0D5]">
                <div className="flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-[#7A1523]" />
                  <div>
                    <h3 className="font-black text-sm sm:text-base text-[#2C1813]">
                      جدول أعياد ميلاد شهر {currentMonthName}
                    </h3>
                    <p className="text-xs text-[#755953]">
                      إجمالي أعياد ميلاد هذا الشهر: <strong>{filteredMonthStudents.length} مخدومين</strong>
                    </p>
                  </div>
                </div>

                {/* Filters */}
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <div className="relative flex-1 sm:w-48">
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="بحث بالاسم أو الخادم..."
                      className="w-full pl-3 pr-8 py-1.5 text-xs rounded-xl border border-[#EAE0D5] bg-[#FAF8F5] focus:outline-hidden focus:ring-1 focus:ring-[#7A1523]"
                    />
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-2.5" />
                  </div>

                  <select
                    value={gradeFilter}
                    onChange={(e) => setGradeFilter(e.target.value as any)}
                    className="py-1.5 px-2 text-xs rounded-xl border border-[#EAE0D5] bg-[#FAF8F5] font-semibold text-[#2C1813] focus:outline-hidden focus:ring-1 focus:ring-[#7A1523]"
                  >
                    <option value="all">كل المراحل</option>
                    <option value="first_primary">أولى ابتدائي</option>
                    <option value="second_primary">ثانية ابتدائي</option>
                  </select>
                </div>
              </div>

              {/* Table */}
              <div className="bg-white rounded-2xl border border-[#EAE0D5] shadow-xs overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-right text-xs">
                    <thead>
                      <tr className="bg-[#FAF4EB] text-[#7A1523] border-b border-[#EADBCE] font-bold">
                        <th className="py-3 px-4">يوم الميلاد</th>
                        <th className="py-3 px-4">المخدوم</th>
                        <th className="py-3 px-4">المرحلة والفصل</th>
                        <th className="py-3 px-4">العمر</th>
                        <th className="py-3 px-4">الخادم المسؤول</th>
                        <th className="py-3 px-4 text-center">إجراءات التهنئة</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F2EAE0]">
                      {filteredMonthStudents.length > 0 ? (
                        filteredMonthStudents.map((st) => {
                          const parts = st.birthDate.split('-');
                          const dayNum = parts.length >= 3 ? parseInt(parts[2], 10) : '';
                          const isToday =
                            parts.length >= 3 &&
                            parseInt(parts[1], 10) === now.getMonth() + 1 &&
                            parseInt(parts[2], 10) === now.getDate();

                          return (
                            <tr
                              key={st.id}
                              className={`hover:bg-[#FCF9F5] transition-colors ${
                                isToday ? 'bg-[#FFF9EE] font-bold' : ''
                              }`}
                            >
                              <td className="py-3 px-4">
                                <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-black ${
                                  isToday ? 'bg-[#7A1523] text-white shadow-2xs' : 'bg-[#FAF4EB] text-[#7A1523] border border-[#EADBCE]'
                                }`}>
                                  {isToday && <span>🎉</span>}
                                  {dayNum} {currentMonthName}
                                </span>
                              </td>
                              <td className="py-3 px-4">
                                <div className="flex items-center gap-2.5">
                                  <Avatar
                                    src={st.avatarUrl}
                                    name={st.name}
                                    className="w-8 h-8 rounded-xl bg-[#FAF6EE] border border-[#D4AF37] text-[#7A1523] text-xs"
                                  />
                                  <span className="font-bold text-[#2C1813]">{st.name}</span>
                                </div>
                              </td>
                              <td className="py-3 px-4 text-[#755953]">{st.className}</td>
                              <td className="py-3 px-4 font-semibold text-[#8C6B14]">{st.age} سنوات</td>
                              <td className="py-3 px-4 text-[#2C1813] font-semibold">{st.servantInCharge}</td>
                              <td className="py-3 px-4">
                                <div className="flex items-center justify-center gap-1.5">
                                  <a
                                    href={getWhatsAppLink(st.parentPhone, st.name, st.age)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="p-1.5 rounded-lg bg-[#25D366] text-white hover:bg-[#1EBE5D] transition-colors shadow-2xs"
                                    title="تهنئة واتساب"
                                  >
                                    <MessageCircle className="w-3.5 h-3.5" />
                                  </a>
                                  <a
                                    href={`tel:${st.parentPhone}`}
                                    className="p-1.5 rounded-lg bg-[#7A1523] text-white hover:bg-[#620F1B] transition-colors shadow-2xs"
                                    title={`اتصال بوالد ${st.name}`}
                                  >
                                    <Phone className="w-3.5 h-3.5" />
                                  </a>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-[#8C6B14]">
                            لا يوجد أعياد ميلاد مسجلة مطابقة للبحث في شهر {currentMonthName}.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: YEARLY 12-MONTH SCHEDULE */}
          {activeTab === 'year' && (
            <div className="space-y-4 animate-in fade-in">
              {/* 12 Months Selector Grid */}
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
                {MONTH_NAMES_AR.map((mName, idx) => {
                  const count = getBirthdaysForMonth(idx).length;
                  const isCurrent = idx === currentMonthIdx;
                  const isSelected = idx === selectedYearMonth;

                  return (
                    <button
                      key={mName}
                      onClick={() => setSelectedYearMonth(idx)}
                      className={`py-2 px-2.5 rounded-2xl border text-center transition-all flex flex-col items-center justify-center gap-1 ${
                        isSelected
                          ? 'bg-[#7A1523] text-white border-[#7A1523] shadow-sm font-black'
                          : isCurrent
                          ? 'bg-[#FAF4EB] text-[#7A1523] border-[#D4AF37] font-bold'
                          : 'bg-white text-[#4A322C] border-[#EAE0D5] hover:bg-[#FAF8F5]'
                      }`}
                    >
                      <div className="text-xs truncate">{mName}</div>
                      <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                        isSelected
                          ? 'bg-white/20 text-white'
                          : 'bg-[#F2EAE0] text-[#7A1523]'
                      }`}>
                        {count} مخدومين
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Selected Month Schedule Table */}
              <div className="bg-white rounded-2xl border border-[#EAE0D5] shadow-xs overflow-hidden">
                <div className="p-3.5 bg-[#FAF4EB] border-b border-[#EADBCE] flex flex-col sm:flex-row items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Gift className="w-4 h-4 text-[#7A1523]" />
                    <span className="font-black text-sm text-[#2C1813]">
                      جدول أعياد ميلاد شهر {MONTH_NAMES_AR[selectedYearMonth]}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[#7A1523] text-white text-[11px] font-bold">
                      {yearMonthStudents.length} مخدومين
                    </span>
                  </div>

                  <div className="flex items-center gap-2 w-full sm:w-auto">
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="بحث في هذا الشهر..."
                      className="py-1 px-3 text-xs rounded-xl border border-[#EAE0D5] bg-white focus:outline-hidden focus:ring-1 focus:ring-[#7A1523]"
                    />
                    <select
                      value={gradeFilter}
                      onChange={(e) => setGradeFilter(e.target.value as any)}
                      className="py-1 px-2 text-xs rounded-xl border border-[#EAE0D5] bg-white font-semibold text-[#2C1813]"
                    >
                      <option value="all">كل المراحل</option>
                      <option value="first_primary">أولى ابتدائي</option>
                      <option value="second_primary">ثانية ابتدائي</option>
                    </select>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-right text-xs">
                    <thead>
                      <tr className="bg-[#FCFBF8] text-[#7A1523] border-b border-[#EAE0D5] font-bold">
                        <th className="py-2.5 px-4">تاريخ الميلاد</th>
                        <th className="py-2.5 px-4">المخدوم</th>
                        <th className="py-2.5 px-4">المرحلة والفصل</th>
                        <th className="py-2.5 px-4">العمر</th>
                        <th className="py-2.5 px-4">الخادم المسؤول</th>
                        <th className="py-2.5 px-4 text-center">إجراءات التواصل</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F2EAE0]">
                      {yearMonthStudents.length > 0 ? (
                        yearMonthStudents.map((st) => {
                          const parts = st.birthDate.split('-');
                          const dayNum = parts.length >= 3 ? parseInt(parts[2], 10) : '';

                          return (
                            <tr key={st.id} className="hover:bg-[#FCF9F5] transition-colors">
                              <td className="py-2.5 px-4">
                                <span className="font-bold text-[#7A1523] bg-[#FAF4EB] px-2 py-0.5 rounded-lg border border-[#EADBCE]">
                                  {dayNum} {MONTH_NAMES_AR[selectedYearMonth]}
                                </span>
                              </td>
                              <td className="py-2.5 px-4">
                                <div className="flex items-center gap-2">
                                  <Avatar
                                    src={st.avatarUrl}
                                    name={st.name}
                                    className="w-7 h-7 rounded-lg bg-[#FAF6EE] border border-[#D4AF37] text-[#7A1523] text-[11px]"
                                  />
                                  <span className="font-bold text-[#2C1813]">{st.name}</span>
                                </div>
                              </td>
                              <td className="py-2.5 px-4 text-[#755953]">{st.className}</td>
                              <td className="py-2.5 px-4 font-semibold text-[#8C6B14]">{st.age} سنوات</td>
                              <td className="py-2.5 px-4 text-[#2C1813] font-semibold">{st.servantInCharge}</td>
                              <td className="py-2.5 px-4">
                                <div className="flex items-center justify-center gap-1.5">
                                  <a
                                    href={getWhatsAppLink(st.parentPhone, st.name, st.age)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="p-1 rounded-lg bg-[#25D366] text-white hover:bg-[#1EBE5D] transition-colors shadow-2xs"
                                    title="تهنئة واتساب"
                                  >
                                    <MessageCircle className="w-3 h-3" />
                                  </a>
                                  <a
                                    href={`tel:${st.parentPhone}`}
                                    className="p-1 rounded-lg bg-[#7A1523] text-white hover:bg-[#620F1B] transition-colors shadow-2xs"
                                    title={`اتصال بـ ${st.name}`}
                                  >
                                    <Phone className="w-3 h-3" />
                                  </a>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-[#8C6B14]">
                            لا يوجد أعياد ميلاد مسجلة في شهر {MONTH_NAMES_AR[selectedYearMonth]}.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

        </div>

        {/* Footer */}
        <div className="p-3.5 sm:p-4 bg-[#FAF7F2] border-t border-[#EAE0D5] flex items-center justify-between text-xs text-[#705248]">
          <div className="flex items-center gap-1.5">
            <span className="font-bold text-[#7A1523]">«كُلُّ عَطِيَّةٍ صَالِحَةٍ وَكُلُّ مَوْهِبَةٍ تَامَّةٍ هِيَ مِنْ فَوْقُ»</span>
          </div>
          <button
            onClick={() => setIsBirthdayModalOpen(false)}
            className="py-1.5 px-4 rounded-xl bg-[#7A1523] text-white hover:bg-[#620F1B] font-bold transition-colors shadow-xs"
          >
            تم وإغلاق
          </button>
        </div>

      </div>
    </div>
  );
};
