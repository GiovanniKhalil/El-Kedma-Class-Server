import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { UserAccount, UserRole } from '../../types';
import { hashPasswordSync } from '../../utils/cryptoHelper';
import {
  X,
  Shield,
  KeyRound,
  RefreshCw,
  Copy,
  Check,
  Send,
  UserPlus,
  Search,
  Edit2,
  Lock,
  CheckCircle2,
} from 'lucide-react';
import { formatWhatsAppUrl } from '../../utils/phoneHelper';

interface AccountManagementModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AccountManagementModal: React.FC<AccountManagementModalProps> = ({ isOpen, onClose }) => {
  const {
    accounts,
    currentRole,
    updateUserUsername,
    generateTemporaryPassword,
    addNewUserAccount,
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [filterRole, setFilterRole] = useState<'all' | 'servants' | 'students' | 'temporary'>('all');

  // Inline temporary password notice banner (replaces window.alert)
  const [tempPasswordNotice, setTempPasswordNotice] = useState<{
    name: string;
    username: string;
    tempPassword: string;
  } | null>(null);

  // Edit username state
  const [editingAccountId, setEditingAccountId] = useState<string | null>(null);
  const [editedUsername, setEditedUsername] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  // New account modal
  const [isAddUserOpen, setIsAddUserOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newUserType, setNewUserType] = useState<'servant' | 'student'>('student');
  const [newRole, setNewRole] = useState<UserRole>('student');
  const [newPhone, setNewPhone] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newTempPassword, setNewTempPassword] = useState('Mikhail@123');
  const [addUserError, setAddUserError] = useState<string | null>(null);

  if (!isOpen) return null;

  // Filtered accounts
  const filteredAccounts = accounts.filter((acc) => {
    if (filterRole === 'servants' && acc.userType !== 'servant') return false;
    if (filterRole === 'students' && acc.userType !== 'student') return false;
    if (filterRole === 'temporary' && !acc.isTemporaryPassword) return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      return (
        acc.name.toLowerCase().includes(q) ||
        acc.username.toLowerCase().includes(q) ||
        acc.registeredPhone.includes(q)
      );
    }
    return true;
  });

  const getSharePasswordLine = (acc: UserAccount) => {
    if (acc.isTemporaryPassword && acc.temporaryPasswordString) {
      return `• كلمة المرور المؤقتة: ${acc.temporaryPasswordString}`;
    }
    return '• كلمة المرور: محمية ومشفرة (استخدم كلمة مرورك الشخصية أو اطلب توليد كلمة مؤقتة)';
  };

  const handleStartEdit = (acc: UserAccount) => {
    setEditingAccountId(acc.id);
    setEditedUsername(acc.username);
    setEditError(null);
  };

  const handleSaveEdit = (accId: string) => {
    const res = updateUserUsername(accId, editedUsername);
    if (res.success) {
      setEditingAccountId(null);
      setEditError(null);
    } else {
      setEditError(res.error || 'فشل تحديث اسم المستخدم');
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddUserError(null);
    if (!newName.trim() || !newUsername.trim()) return;

    const cleanTempPass = newTempPassword.trim() || 'Mikhail@123';
    const res = await addNewUserAccount({
      userType: newUserType,
      name: newName.trim(),
      role: newUserType === 'student' ? 'student' : newRole,
      username: newUsername.trim(),
      password: '••••••••',
      passwordHash: hashPasswordSync(cleanTempPass, newUsername.trim()),
      isTemporaryPassword: true,
      temporaryPasswordString: cleanTempPass,
      mustChangePassword: true,
      registeredPhone: newPhone.trim(),
    });

    if (!res.success) {
      setAddUserError(res.error || 'تعذر إنشاء الحساب، يرجى مراجعة البيانات');
      return;
    }

    setIsAddUserOpen(false);
    setNewName('');
    setNewUsername('');
    setNewPhone('');
    setAddUserError(null);
  };

  const totalServants = accounts.filter((a) => a.userType === 'servant').length;
  const totalStudents = accounts.filter((a) => a.userType === 'student').length;
  const totalTemp = accounts.filter((a) => a.isTemporaryPassword).length;
  const totalCustom = accounts.length - totalTemp;

  return (
    <div className="fixed inset-0 w-full h-full z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-sm animate-in fade-in">
      <div
        className="w-full max-w-[calc(100vw-24px)] sm:max-w-4xl mx-auto bg-white rounded-3xl shadow-2xl border border-[#EAE0D5] overflow-hidden overflow-x-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 sm:py-5 bg-gradient-to-r from-[#7A1523] via-[#8C1B2A] to-[#620F1B] text-white flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="w-10 h-10 rounded-2xl bg-[#D4AF37]/25 border border-[#D4AF37] flex items-center justify-center shadow-inner shrink-0">
              <Shield className="w-5 h-5 text-[#F5C542]" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-lg font-black tracking-tight">
                لوحة إدارة الحسابات والأمان (أمين ومساعد أمين الفصل)
              </h2>
              <p className="text-[11px] sm:text-xs text-[#FAF4EB]/85 font-medium">
                توليد كلمات المرور المؤقتة المشفرة وضبط أسماء المستخدمين للخدام والمخدومين
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-white/80 hover:text-white hover:bg-white/10 rounded-xl transition-colors shrink-0"
            title="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Stats Strip */}
        <div className="bg-[#FAF6EE] px-6 py-3.5 border-b border-[#EAE0D5] grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs shrink-0">
          <div className="bg-white p-2.5 rounded-xl border border-[#EAE0D5] flex items-center justify-between">
            <span className="text-slate-600 font-medium">حسابات الخدام:</span>
            <strong className="text-[#7A1523] font-black text-sm">{totalServants}</strong>
          </div>
          <div className="bg-white p-2.5 rounded-xl border border-[#EAE0D5] flex items-center justify-between">
            <span className="text-slate-600 font-medium">حسابات المخدومين:</span>
            <strong className="text-[#966814] font-black text-sm">{totalStudents}</strong>
          </div>
          <div className="bg-white p-2.5 rounded-xl border border-[#EAE0D5] flex items-center justify-between">
            <span className="text-slate-600 font-medium">بكلمة مؤقتة لم تُغيّر:</span>
            <strong className="text-amber-700 font-black text-sm">{totalTemp}</strong>
          </div>
          <div className="bg-white p-2.5 rounded-xl border border-[#EAE0D5] flex items-center justify-between">
            <span className="text-slate-600 font-medium">مؤمّنة بكلمة دائمة:</span>
            <strong className="text-emerald-700 font-black text-sm">{totalCustom}</strong>
          </div>
        </div>

        {/* Filter and Search Bar */}
        <div className="p-4 sm:px-6 border-b border-[#EAE0D5] bg-white flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
          <div className="relative w-full sm:w-72">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث بالاسم أو اسم المستخدم أو التليفون..."
              className="w-full py-2 px-3 pr-9 text-xs rounded-xl border border-[#EAE0D5] bg-[#FAF8F5] focus:outline-none focus:border-[#7A1523] text-right"
            />
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-2.5" />
          </div>

          <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
            <button
              onClick={() => setFilterRole('all')}
              className={`py-1.5 px-3 rounded-lg text-xs font-bold transition-all shrink-0 ${
                filterRole === 'all'
                  ? 'bg-[#7A1523] text-white shadow-2xs'
                  : 'bg-[#FAF6EE] text-[#614943] hover:bg-[#F3EADB]'
              }`}
            >
              الكل ({accounts.length})
            </button>
            <button
              onClick={() => setFilterRole('servants')}
              className={`py-1.5 px-3 rounded-lg text-xs font-bold transition-all shrink-0 ${
                filterRole === 'servants'
                  ? 'bg-[#7A1523] text-white shadow-2xs'
                  : 'bg-[#FAF6EE] text-[#614943] hover:bg-[#F3EADB]'
              }`}
            >
              الخدام ({totalServants})
            </button>
            <button
              onClick={() => setFilterRole('students')}
              className={`py-1.5 px-3 rounded-lg text-xs font-bold transition-all shrink-0 ${
                filterRole === 'students'
                  ? 'bg-[#7A1523] text-white shadow-2xs'
                  : 'bg-[#FAF6EE] text-[#614943] hover:bg-[#F3EADB]'
              }`}
            >
              المخدومين ({totalStudents})
            </button>
            <button
              onClick={() => setFilterRole('temporary')}
              className={`py-1.5 px-3 rounded-lg text-xs font-bold transition-all shrink-0 ${
                filterRole === 'temporary'
                  ? 'bg-[#7A1523] text-white shadow-2xs'
                  : 'bg-[#FAF6EE] text-[#614943] hover:bg-[#F3EADB]'
              }`}
            >
              مؤقتة ({totalTemp})
            </button>

            <button
              onClick={() => setIsAddUserOpen(true)}
              className="py-1.5 px-3 bg-[#966814] hover:bg-[#7D5610] text-white rounded-lg text-xs font-bold flex items-center gap-1 transition-colors shrink-0 mr-auto"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>إضافة حساب</span>
            </button>
          </div>
        </div>

        {/* Inline Notification Banner when a temp password is generated */}
        {tempPasswordNotice && (
          <div className="mx-4 sm:mx-6 mt-4 p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shrink-0">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">
                  تم توليد كلمة سر مؤقتة جديدة للمستخدم {tempPasswordNotice.name}:
                </p>
                <p className="mt-1 flex items-center gap-2 flex-wrap">
                  <span>اسم المستخدم: <strong className="font-mono">{tempPasswordNotice.username}</strong></span>
                  <span>·</span>
                  <span>كلمة السر المؤقتة:</span>
                  <strong className="font-mono bg-white px-2 py-0.5 rounded border border-emerald-300 text-[#7A1523]">
                    {tempPasswordNotice.tempPassword}
                  </strong>
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(tempPasswordNotice.tempPassword);
                }}
                className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold flex items-center gap-1"
              >
                <Copy className="w-3 h-3" />
                <span>نسخ</span>
              </button>
              <button
                type="button"
                onClick={() => setTempPasswordNotice(null)}
                className="p-1.5 text-emerald-800 hover:bg-emerald-100 rounded-lg"
                title="إخفاء"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {editError && (
          <div className="mx-4 sm:mx-6 mt-3 p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold text-right shrink-0">
            {editError}
          </div>
        )}

        {/* Account List Area */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-3">
          {filteredAccounts.length === 0 ? (
            <div className="text-center py-12 text-slate-500 text-xs">
              لا توجد حسابات مطابقة لمعايير البحث الحالية.
            </div>
          ) : (
            filteredAccounts.map((acc) => {
              const isEditing = editingAccountId === acc.id;
              const canEditUsername = currentRole === 'head_servant' || acc.role !== 'head_servant';

              return (
                <div
                  key={acc.id}
                  className="p-4 rounded-2xl border border-[#EAE0D5] bg-[#FAFDFB] hover:border-[#D4AF37]/60 hover:shadow-xs transition-all flex flex-col md:flex-row items-start md:items-center justify-between gap-3.5"
                >
                  {/* Left: User Identity */}
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <div className="w-10 h-10 rounded-full bg-[#FAF6EE] border border-[#D4AF37] flex items-center justify-center text-sm font-bold shrink-0 shadow-2xs">
                      {acc.userType === 'student' ? '👦' : '👨‍🏫'}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <strong className="text-sm font-black text-[#2C1813] truncate">
                          {acc.name}
                        </strong>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            acc.role === 'head_servant'
                              ? 'bg-[#7A1523] text-white'
                              : acc.role === 'assistant_head'
                              ? 'bg-[#966814] text-white'
                              : acc.userType === 'servant'
                              ? 'bg-[#FAF4EB] text-[#7A1523] border border-[#EADBCE]'
                              : 'bg-blue-50 text-blue-700 border border-blue-200'
                          }`}
                        >
                          {acc.role === 'head_servant'
                            ? 'أمين الفصل'
                            : acc.role === 'assistant_head'
                            ? 'مساعد أمين الفصل'
                            : acc.userType === 'servant'
                            ? 'خادم بالأسرة'
                            : 'مخدوم'}
                        </span>

                        {acc.isTemporaryPassword ? (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 flex items-center gap-1">
                            <KeyRound className="w-3 h-3 text-amber-600" />
                            كلمة مؤقتة لم تُغيّر
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 flex items-center gap-1">
                            <Check className="w-3 h-3 text-emerald-600" />
                            كلمة دائمة مشفرة (SHA-256)
                          </span>
                        )}
                      </div>

                      {/* Username & Credentials strip */}
                      <div className="flex items-center gap-3 text-xs mt-1.5 flex-wrap">
                        {isEditing ? (
                          <div className="flex items-center gap-1.5 my-1">
                            <input
                              type="text"
                              value={editedUsername}
                              onChange={(e) => setEditedUsername(e.target.value)}
                              className="py-1 px-2 text-xs rounded border border-[#7A1523] text-right font-mono"
                              placeholder="اسم المستخدم الجديد"
                              autoFocus
                            />
                            <button
                              onClick={() => handleSaveEdit(acc.id)}
                              className="p-1 bg-emerald-600 text-white rounded hover:bg-emerald-700"
                              title="حفظ"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => {
                                setEditingAccountId(null);
                                setEditError(null);
                              }}
                              className="p-1 bg-slate-300 text-slate-700 rounded hover:bg-slate-400"
                              title="إلغاء"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1 bg-[#FAF6EE] px-2 py-0.5 rounded-md border border-[#EAE0D5]">
                            <span className="text-slate-500 text-[11px]">اسم المستخدم:</span>
                            <span className="font-mono font-bold text-[#7A1523] text-xs">
                              {acc.username}
                            </span>
                            {canEditUsername && (
                              <button
                                onClick={() => handleStartEdit(acc)}
                                className="p-0.5 text-slate-400 hover:text-[#7A1523]"
                                title="تعديل اسم المستخدم"
                              >
                                <Edit2 className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        )}

                        <div className="flex items-center gap-1 text-[11px] text-slate-600">
                          <Lock className="w-3 h-3 text-slate-400" />
                          <span>كلمة المرور:</span>
                          <span className="font-mono font-bold text-slate-800 bg-white px-1.5 py-0.5 rounded border border-slate-200">
                            {acc.isTemporaryPassword && acc.temporaryPasswordString
                              ? acc.temporaryPasswordString
                              : '•••••••• (مشفرة)'}
                          </span>
                        </div>

                        <div className="text-[11px] text-slate-600">
                          هاتف: <span className="font-mono text-slate-800">{acc.registeredPhone}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Right Actions */}
                  <div className="flex items-center gap-1.5 w-full md:w-auto justify-end border-t md:border-t-0 pt-2 md:pt-0 border-slate-100 shrink-0">
                    <button
                      onClick={async () => {
                        const res = await generateTemporaryPassword(acc.id);
                        setTempPasswordNotice({
                          name: acc.name,
                          username: acc.username,
                          tempPassword: res.tempPassword,
                        });
                      }}
                      className="p-2 rounded-xl bg-[#FAF6EE] hover:bg-[#F3EADB] text-[#7A1523] border border-[#EAE0D5] text-xs font-bold flex items-center gap-1 transition-colors"
                      title="توليد كلمة سر مؤقتة جديدة"
                    >
                      <RefreshCw className="w-3.5 h-3.5 text-[#A46714]" />
                      <span className="hidden sm:inline">كلمة مؤقتة</span>
                    </button>

                    {(() => {
                      const waUrl = formatWhatsAppUrl(
                        acc.registeredPhone,
                        `سلام ونعمة يا ${acc.name}،\nبيانات دخولك لتطبيق أسرة الملاك ميخائيل (أولى وتانية ابتدائي):\n• اسم المستخدم: ${acc.username}\n${getSharePasswordLine(acc)}\n(ملاحظة: سيُطلب منك تعيين كلمة مرور خاصة بك عند أول تسجيل دخول)`
                      );
                      return waUrl ? (
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="p-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-bold flex items-center gap-1 transition-colors"
                          title="إرسال البيانات عبر واتساب"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">واتساب</span>
                        </a>
                      ) : null;
                    })()}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-4 bg-[#FAF6EE] border-t border-[#EAE0D5] flex items-center justify-between text-xs text-[#755953] shrink-0">
          <span className="flex items-center gap-1.5 font-bold text-[#7A1523]">
            <Shield className="w-4 h-4 text-[#A46714]" />
            حماية وتشفير كلمات المرور بـ SHA-256 · الدخول متاح من أي متصفح وجهاز
          </span>
          <button
            onClick={onClose}
            className="px-5 py-2 bg-[#7A1523] text-white rounded-xl font-bold text-xs hover:bg-[#620F1B] transition-colors shadow-2xs"
          >
            إغلاق النافذة
          </button>
        </div>
      </div>

      {/* Add User Modal Sub-dialog */}
      {isAddUserOpen && (
        <div className="fixed inset-0 w-full h-full z-60 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-[calc(100vw-24px)] sm:max-w-md mx-auto bg-white rounded-3xl p-5 sm:p-6 shadow-2xl border border-[#EAE0D5] overflow-x-hidden max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <h3 className="font-bold text-base text-[#7A1523] flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-[#966814]" />
                إنشاء حساب مستخدم جديد
              </h3>
              <button
                onClick={() => setIsAddUserOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="space-y-3.5 text-xs text-right">
              {addUserError && (
                <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold">
                  {addUserError}
                </div>
              )}
              <div>
                <label className="block font-bold text-slate-800 mb-1">نوع المستخدم:</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setNewUserType('student')}
                    className={`py-2 rounded-xl font-bold border transition-all ${
                      newUserType === 'student'
                        ? 'bg-[#7A1523] text-white border-[#7A1523]'
                        : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    مخدوم بالأسرة
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewUserType('servant')}
                    className={`py-2 rounded-xl font-bold border transition-all ${
                      newUserType === 'servant'
                        ? 'bg-[#7A1523] text-white border-[#7A1523]'
                        : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    خادم بالأسرة
                  </button>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-800 mb-1">الاسم بالكامل:</label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => {
                    setNewName(e.target.value);
                    if (!newUsername) {
                      setNewUsername(
                        e.target.value
                          .replace(/[أإآا]/g, 'a')
                          .replace(/[ب]/g, 'b')
                          .replace(/[ت]/g, 't')
                          .replace(/\s+/g, '.')
                          .substring(0, 15)
                      );
                    }
                  }}
                  placeholder="مثال: يوحنا عادل فهمي"
                  className="w-full py-2 px-3 rounded-xl border border-slate-200 text-right"
                  required
                />
              </div>

              {newUserType === 'servant' && (
                <div>
                  <label className="block font-bold text-slate-800 mb-1">الرتبة في الخدمة:</label>
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value as UserRole)}
                    className="w-full py-2 px-3 rounded-xl border border-slate-200 text-right"
                  >
                    <option value="servant">خادم بالأسرة</option>
                    <option value="assistant_head">مساعد أمين الفصل</option>
                    <option value="head_servant">أمين الفصل</option>
                  </select>
                </div>
              )}

              <div>
                <label className="block font-bold text-slate-800 mb-1">
                  {newUserType === 'student' ? 'هاتف ولي الأمر:' : 'هاتف الخادم:'}
                </label>
                <input
                  type="tel"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="01xxxxxxxxx"
                  className="w-full py-2 px-3 rounded-xl border border-slate-200 text-right font-mono"
                  required
                />
              </div>

              <div>
                <label className="block font-bold text-slate-800 mb-1">اسم المستخدم (Username):</label>
                <input
                  type="text"
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  placeholder="yohanna.adel"
                  className="w-full py-2 px-3 rounded-xl border border-slate-200 text-right font-mono"
                  required
                />
              </div>

              <div>
                <label className="block font-bold text-slate-800 mb-1">
                  كلمة المرور المؤقتة (الأولية):
                </label>
                <input
                  type="text"
                  value={newTempPassword}
                  onChange={(e) => setNewTempPassword(e.target.value)}
                  className="w-full py-2 px-3 rounded-xl border border-slate-200 text-right font-mono"
                  required
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddUserOpen(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#7A1523] hover:bg-[#620F1B] text-white rounded-xl font-bold shadow-xs"
                >
                  إنشاء الحساب
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
