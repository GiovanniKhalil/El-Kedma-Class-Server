import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { Bell, RefreshCw, ChevronDown, Home, Users, Calendar, User, Cake, KeyRound, LogOut, ShieldCheck } from 'lucide-react';
import { RoleSwitcherModal } from './RoleSwitcherModal';
import { RequestsAndAlertsModal } from './admin/RequestsAndAlertsModal';

export const Header: React.FC = () => {
  const {
    currentUser,
    currentRole,
    isHeadOrAssistant,
    isServant,
    isStudent,
    activeTab,
    setActiveTab,
    pendingRequestsCount,
    unreadServantLogsCount,
    resetToDefaultData,
    todayBirthdays,
    monthBirthdays,
    setIsBirthdayModalOpen,
    setIsAccountsModalOpen,
    logout,
    currentAccount,
  } = useApp();

  const [isRoleModalOpen, setIsRoleModalOpen] = useState(false);
  const [isRequestsModalOpen, setIsRequestsModalOpen] = useState(false);

  const totalAlerts = pendingRequestsCount + unreadServantLogsCount;

  return (
    <>
      <header className="sticky top-0 z-40 bg-[#FFFDF9]/95 backdrop-blur-md border-b border-[#EAE0D5] shadow-xs">
        <div className="max-w-7xl mx-auto px-2.5 sm:px-6 h-15 sm:h-18 flex items-center justify-between gap-2 sm:gap-4">
          
          {/* Zone 1: Single brand lockup with circular church emblem icon */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0 min-w-0">
            <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-full overflow-hidden border-2 border-[#D4AF37] shadow-xs shrink-0 bg-white ring-2 ring-[#7A1523]/10">
              <img
                src="/assets/images/church_logo_icon_transparent.png"
                alt="كنيسة ماريوحنا المعمدان بالمعراج"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover rounded-full"
              />
            </div>
            <a
              href="#home"
              onClick={(e) => {
                e.preventDefault();
                setActiveTab('home');
              }}
              className="text-right leading-tight"
            >
              <span className="text-xs sm:text-base font-black tracking-tight text-[#7A1523] block hover:text-[#620F1B] transition-colors line-clamp-1">
                أسرة الملاك ميخائيل · كنيسة ماريوحنا
              </span>
              <span className="text-[10px] sm:text-[11px] font-bold text-[#966814] block truncate">
                أسرة أولى وثانية ابتدائي · مدارس الأحد
              </span>
            </a>
          </div>

          {/* Zone 2: Navigation Links (Domain-driven tabs) */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-bold">
            {isStudent ? (
              <>
                <button
                  onClick={() => setActiveTab('home')}
                  className={`pb-1 transition-all ${
                    activeTab === 'home'
                      ? 'text-[#7A1523] border-b-2 border-[#7A1523] font-black'
                      : 'text-[#614943] hover:text-[#7A1523]'
                  }`}
                >
                  الرئيسية والدرجات
                </button>
                <button
                  onClick={() => setActiveTab('profile')}
                  className={`pb-1 transition-all ${
                    activeTab === 'profile'
                      ? 'text-[#7A1523] border-b-2 border-[#7A1523] font-black'
                      : 'text-[#614943] hover:text-[#7A1523]'
                  }`}
                >
                  بياناتي وطلب التعديل
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => setActiveTab('home')}
                  className={`pb-1 transition-all ${
                    activeTab === 'home'
                      ? 'text-[#7A1523] border-b-2 border-[#7A1523] font-black'
                      : 'text-[#614943] hover:text-[#7A1523]'
                  }`}
                >
                  الرئيسية والإشعارات
                </button>
                <button
                  onClick={() => setActiveTab('students')}
                  className={`pb-1 transition-all ${
                    activeTab === 'students'
                      ? 'text-[#7A1523] border-b-2 border-[#7A1523] font-black'
                      : 'text-[#614943] hover:text-[#7A1523]'
                  }`}
                >
                  بيانات المخدومين
                </button>
                {isHeadOrAssistant && (
                  <button
                    onClick={() => setActiveTab('servants')}
                    className={`pb-1 transition-all ${
                      activeTab === 'servants'
                        ? 'text-[#7A1523] border-b-2 border-[#7A1523] font-black'
                        : 'text-[#614943] hover:text-[#7A1523]'
                    }`}
                  >
                    بيانات الخدام
                  </button>
                )}
                <button
                  onClick={() => setActiveTab('schedules')}
                  className={`pb-1 transition-all ${
                    activeTab === 'schedules'
                      ? 'text-[#7A1523] border-b-2 border-[#7A1523] font-black'
                      : 'text-[#614943] hover:text-[#7A1523]'
                  }`}
                >
                  جداول الخدمة الشهرية
                </button>
                <button
                  onClick={() => setActiveTab('profile')}
                  className={`pb-1 transition-all ${
                    activeTab === 'profile'
                      ? 'text-[#7A1523] border-b-2 border-[#7A1523] font-black'
                      : 'text-[#614943] hover:text-[#7A1523]'
                  }`}
                >
                  بياناتي الشخصية
                </button>
              </>
            )}
          </nav>

          {/* Zone 3: Primary Actions (User Switcher, Notifications, Reset) */}
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            {/* Birthday Center Icon Trigger (connected next to the bell) */}
            <button
              onClick={() => setIsBirthdayModalOpen(true)}
              className="relative min-w-[38px] min-h-[38px] sm:min-w-[40px] sm:min-h-[40px] flex items-center justify-center p-1.5 sm:p-2 text-[#7A1523] hover:text-[#620F1B] hover:bg-[#FAF4EB] rounded-xl transition-colors"
              title="مركز وجداول أعياد ميلاد المخدومين"
            >
              <Cake className="w-4 h-4 sm:w-5 sm:h-5 text-[#C99718]" />
              {todayBirthdays.length > 0 ? (
                <span className="absolute -top-1 -right-1 min-w-[18px] sm:min-w-[20px] h-4.5 sm:h-5 px-1 rounded-full bg-[#7A1523] text-white text-[10px] sm:text-[11px] font-black flex items-center justify-center tabular-nums animate-pulse border border-white shadow-xs">
                  🎉 {todayBirthdays.length}
                </span>
              ) : monthBirthdays.length > 0 ? (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#FAF4EB] text-[#7A1523] border border-[#EADBCE] text-[9px] font-bold flex items-center justify-center tabular-nums">
                  {monthBirthdays.length}
                </span>
              ) : null}
            </button>

            {/* If Head or Assistant: Account & Security Management button */}
            {isHeadOrAssistant && (
              <button
                onClick={() => setIsAccountsModalOpen(true)}
                className="min-w-[38px] min-h-[38px] sm:min-w-[40px] sm:min-h-[40px] flex items-center justify-center p-1.5 sm:p-2 text-[#7A1523] hover:text-[#620F1B] hover:bg-[#FAF4EB] rounded-xl transition-colors border border-transparent hover:border-[#D4AF37]/50"
                title="إدارة الحسابات والأمان وكلمات المرور"
              >
                <KeyRound className="w-4 h-4 sm:w-5 sm:h-5 text-[#966814]" />
              </button>
            )}

            {/* If Head or Assistant: Notifications trigger for requests & logs */}
            {isHeadOrAssistant && (
              <button
                onClick={() => setIsRequestsModalOpen(true)}
                className="relative min-w-[38px] min-h-[38px] sm:min-w-[40px] sm:min-h-[40px] flex items-center justify-center p-1.5 sm:p-2 text-[#7A1523] hover:text-[#620F1B] hover:bg-[#FBF2D8] rounded-xl transition-colors"
                title="مراجعة طلبات التعديل وإشعارات الخدام"
              >
                <Bell className="w-4 h-4 sm:w-5 sm:h-5" />
                {totalAlerts > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] sm:min-w-[20px] h-4.5 sm:h-5 px-1 rounded-full bg-[#7A1523] text-white text-[10px] sm:text-[11px] font-bold flex items-center justify-center tabular-nums animate-pulse">
                    {totalAlerts}
                  </span>
                )}
              </button>
            )}

            {/* Account & Logout Control */}
            <button
              onClick={() => setIsRoleModalOpen(true)}
              className="flex items-center gap-1.5 sm:gap-2 min-h-[38px] py-1 px-2 sm:py-1.5 sm:px-3 rounded-xl border border-[#EAE0D5] bg-[#FAF6EE] hover:bg-[#F4ECE0] hover:border-[#D4AF37] transition-all text-xs"
              title="حسابي والمزامنة السحابية وتسجيل الخروج"
            >
              <span className="w-6 h-6 rounded-full bg-[#7A1523] text-[#FBF2D8] flex items-center justify-center font-bold text-xs shadow-2xs">
                {isStudent ? '👦' : '👨‍🏫'}
              </span>
              <div className="text-right hidden sm:block">
                <span className="font-bold text-[#2C1813] block leading-tight truncate max-w-[130px]">
                  {currentUser.name}
                </span>
                <span className="text-[10px] text-[#8C6B14] font-semibold block">
                  {isStudent
                    ? 'مخدوم'
                    : currentRole === 'head_servant'
                    ? 'أمين الفصل'
                    : currentRole === 'assistant_head'
                    ? 'مساعد أمين الفصل'
                    : 'خادم بالأسرة'}
                </span>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-[#8C6B14] hidden sm:block" />
            </button>
          </div>
        </div>

        {/* Mobile Navigation Bar - Compact & fully responsive without horizontal scroll */}
        <div className="md:hidden border-t border-[#EAE0D5] px-1.5 py-1 bg-[#FAF7F2] shadow-2xs">
          {isStudent ? (
            <div className="grid grid-cols-2 gap-1.5 w-full">
              <button
                onClick={() => setActiveTab('home')}
                className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg font-bold transition-all text-xs ${
                  activeTab === 'home'
                    ? 'bg-[#7A1523] text-white shadow-2xs font-black'
                    : 'text-[#614943] hover:bg-[#F2EAE0]'
                }`}
              >
                <Home className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">الرئيسية والدرجات</span>
              </button>
              <button
                onClick={() => setActiveTab('profile')}
                className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg font-bold transition-all text-xs ${
                  activeTab === 'profile'
                    ? 'bg-[#7A1523] text-white shadow-2xs font-black'
                    : 'text-[#614943] hover:bg-[#F2EAE0]'
                }`}
              >
                <User className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">بياناتي والتعديل</span>
              </button>
            </div>
          ) : isHeadOrAssistant ? (
            <div className="grid grid-cols-5 gap-1 w-full">
              <button
                onClick={() => setActiveTab('home')}
                title="الرئيسية"
                className={`flex items-center justify-center gap-1 min-h-[38px] py-2 px-0.5 rounded-lg font-bold transition-all text-[10px] sm:text-xs ${
                  activeTab === 'home'
                    ? 'bg-[#7A1523] text-white shadow-2xs font-black'
                    : 'text-[#614943] hover:bg-[#F2EAE0]'
                }`}
              >
                <Home className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">الرئيسية</span>
              </button>
              <button
                onClick={() => setActiveTab('students')}
                title="بيانات المخدومين"
                className={`flex items-center justify-center gap-1 min-h-[38px] py-2 px-0.5 rounded-lg font-bold transition-all text-[10px] sm:text-xs ${
                  activeTab === 'students'
                    ? 'bg-[#7A1523] text-white shadow-2xs font-black'
                    : 'text-[#614943] hover:bg-[#F2EAE0]'
                }`}
              >
                <Users className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">المخدومين</span>
              </button>
              <button
                onClick={() => setActiveTab('servants')}
                title="بيانات الخدام"
                className={`flex items-center justify-center gap-1 min-h-[38px] py-2 px-0.5 rounded-lg font-bold transition-all text-[10px] sm:text-xs ${
                  activeTab === 'servants'
                    ? 'bg-[#7A1523] text-white shadow-2xs font-black'
                    : 'text-[#614943] hover:bg-[#F2EAE0]'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">الخدام</span>
              </button>
              <button
                onClick={() => setActiveTab('schedules')}
                title="جداول الخدمة الشهرية"
                className={`flex items-center justify-center gap-1 min-h-[38px] py-2 px-0.5 rounded-lg font-bold transition-all text-[10px] sm:text-xs ${
                  activeTab === 'schedules'
                    ? 'bg-[#7A1523] text-white shadow-2xs font-black'
                    : 'text-[#614943] hover:bg-[#F2EAE0]'
                }`}
              >
                <Calendar className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">الجداول</span>
              </button>
              <button
                onClick={() => setActiveTab('profile')}
                title="بياناتي الشخصية"
                className={`flex items-center justify-center gap-1 min-h-[38px] py-2 px-0.5 rounded-lg font-bold transition-all text-[10px] sm:text-xs ${
                  activeTab === 'profile'
                    ? 'bg-[#7A1523] text-white shadow-2xs font-black'
                    : 'text-[#614943] hover:bg-[#F2EAE0]'
                }`}
              >
                <User className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">بياناتي</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-4 gap-1 w-full">
              <button
                onClick={() => setActiveTab('home')}
                title="الرئيسية"
                className={`flex items-center justify-center gap-1 min-h-[38px] py-2 px-0.5 rounded-lg font-bold transition-all text-[11px] sm:text-xs ${
                  activeTab === 'home'
                    ? 'bg-[#7A1523] text-white shadow-2xs font-black'
                    : 'text-[#614943] hover:bg-[#F2EAE0]'
                }`}
              >
                <Home className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">الرئيسية</span>
              </button>
              <button
                onClick={() => setActiveTab('students')}
                title="بيانات المخدومين"
                className={`flex items-center justify-center gap-1 min-h-[38px] py-2 px-0.5 rounded-lg font-bold transition-all text-[11px] sm:text-xs ${
                  activeTab === 'students'
                    ? 'bg-[#7A1523] text-white shadow-2xs font-black'
                    : 'text-[#614943] hover:bg-[#F2EAE0]'
                }`}
              >
                <Users className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">المخدومين</span>
              </button>
              <button
                onClick={() => setActiveTab('schedules')}
                title="جداول الخدمة الشهرية"
                className={`flex items-center justify-center gap-1 min-h-[38px] py-2 px-0.5 rounded-lg font-bold transition-all text-[11px] sm:text-xs ${
                  activeTab === 'schedules'
                    ? 'bg-[#7A1523] text-white shadow-2xs font-black'
                    : 'text-[#614943] hover:bg-[#F2EAE0]'
                }`}
              >
                <Calendar className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">الجداول</span>
              </button>
              <button
                onClick={() => setActiveTab('profile')}
                title="بياناتي الشخصية"
                className={`flex items-center justify-center gap-1 min-h-[38px] py-2 px-0.5 rounded-lg font-bold transition-all text-[11px] sm:text-xs ${
                  activeTab === 'profile'
                    ? 'bg-[#7A1523] text-white shadow-2xs font-black'
                    : 'text-[#614943] hover:bg-[#F2EAE0]'
                }`}
              >
                <User className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">بياناتي</span>
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Modals */}
      <RoleSwitcherModal
        isOpen={isRoleModalOpen}
        onClose={() => setIsRoleModalOpen(false)}
      />

      <RequestsAndAlertsModal
        isOpen={isRequestsModalOpen}
        onClose={() => setIsRequestsModalOpen(false)}
      />
    </>
  );
};
