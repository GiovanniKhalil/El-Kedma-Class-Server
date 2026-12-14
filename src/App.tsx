import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Header } from './components/Header';
import { BirthdayModal } from './components/BirthdayModal';
import { StudentHome } from './components/student/StudentHome';
import { StudentProfile } from './components/student/StudentProfile';
import { ServantHome } from './components/servants/ServantHome';
import { MakhdoumeenTab } from './components/servants/MakhdoumeenTab';
import { MonthlyScheduleTab } from './components/servants/MonthlyScheduleTab';
import { ServantProfile } from './components/servants/ServantProfile';
import { ServantsTab } from './components/admin/ServantsTab';
import { LoginPage } from './components/auth/LoginPage';
import { ChangePasswordModal } from './components/auth/ChangePasswordModal';
import { AccountManagementModal } from './components/admin/AccountManagementModal';

const AppContent: React.FC = () => {
  const {
    isAuthenticated,
    isAuthChecking,
    isStudent,
    activeTab,
    isAccountsModalOpen,
    setIsAccountsModalOpen,
  } = useApp();

  if (isAuthChecking) {
    return (
      <div className="min-h-screen w-full max-w-full overflow-x-hidden flex items-center justify-center bg-[#FAF7F2] text-[#7A1523]">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-4 border-[#7A1523]/20 border-t-[#7A1523] rounded-full animate-spin mx-auto" />
          <p className="text-xs font-bold text-[#755953]">جاري تحميل بيانات الخدمة...</p>
        </div>
      </div>
    );
  }

  // If user is not logged in, show the Login Page
  if (!isAuthenticated) {
    return <LoginPage />;
  }

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-hidden flex flex-col bg-slate-50 text-slate-800">
      <Header />
      <BirthdayModal />
      <ChangePasswordModal />
      <AccountManagementModal
        isOpen={isAccountsModalOpen}
        onClose={() => setIsAccountsModalOpen(false)}
      />

      <main className="flex-1 pb-16 w-full max-w-full min-w-0">
        {isStudent ? (
          <>
            {activeTab === 'home' && <StudentHome />}
            {activeTab === 'profile' && <StudentProfile />}
            {activeTab !== 'home' && activeTab !== 'profile' && <StudentHome />}
          </>
        ) : (
          <>
            {activeTab === 'home' && <ServantHome />}
            {activeTab === 'students' && <MakhdoumeenTab />}
            {activeTab === 'servants' && <ServantsTab />}
            {activeTab === 'schedules' && <MonthlyScheduleTab />}
            {activeTab === 'profile' && <ServantProfile />}
          </>
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="w-full max-w-full border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="font-semibold text-slate-700">
            تطبيق أسرة الملاك ميخائيل (أسرة أولى وثانية ابتدائي) · مدارس الأحد · كنيسة ماريوحنا
          </p>
          <p className="text-slate-600">
            «دَعُوا الأَوْلاَدَ يَأْتُونَ إِلَيَّ وَلاَ تَمْنَعُوهُمْ، لأَنَّ لِمِثْلِ هؤُلاَءِ مَلَكُوتَ اللهِ»
          </p>
        </div>
      </footer>
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}
