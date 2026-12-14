import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { Servant, UserRole, GradeLevel } from '../../types';
import {
  Search,
  Phone,
  UserPlus,
  Trash2,
  ShieldCheck,
  Award,
  BookOpen,
  Calendar,
  MapPin,
  ExternalLink,
  X,
  MessageCircle,
  Briefcase,
  ChevronLeft,
  KeyRound,
  AlertTriangle,
  CheckCircle2,
  Users,
  Church,
  Edit2,
  Check,
  Save,
  Mail,
} from 'lucide-react';
import { formatWhatsAppUrl } from '../../utils/phoneHelper';
import { Avatar, AvatarUploadField } from '../common/Avatar';

export const ServantsTab: React.FC = () => {
  const {
    servants,
    students,
    deleteServant,
    addServant,
    updateServant,
    isHeadOrAssistant,
    currentRole,
    currentUser,
    accounts,
    updateUserUsername,
    setIsAccountsModalOpen,
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [filterRole, setFilterRole] = useState<'all' | 'heads' | 'first_primary' | 'second_primary' | 'both'>('all');
  const [selectedServant, setSelectedServant] = useState<Servant | null>(null);
  const [isEditingServantUsername, setIsEditingServantUsername] = useState(false);
  const [editedServantUsername, setEditedServantUsername] = useState('');
  const [servantUsernameError, setServantUsernameError] = useState<string | null>(null);
  const [servantUsernameSuccess, setServantUsernameSuccess] = useState<string | null>(null);
  const [isEditingServantFull, setIsEditingServantFull] = useState(false);
  const [isSavingServantEdit, setIsSavingServantEdit] = useState(false);
  const [editServantError, setEditServantError] = useState<string | null>(null);
  const [editServantSuccess, setEditServantSuccess] = useState<string | null>(null);
  const [editServantForm, setEditServantForm] = useState({
    name: '',
    role: 'servant' as UserRole,
    title: '',
    assignedGrade: 'both' as GradeLevel | 'both',
    phone: '',
    email: '',
    jobOrCollege: '',
    confessionFather: '',
    address: '',
    avatarUrl: '',
    username: '',
  });

  useEffect(() => {
    setIsEditingServantUsername(false);
    setServantUsernameError(null);
    setServantUsernameSuccess(null);
    setIsEditingServantFull(false);
    setEditServantError(null);
    setEditServantSuccess(null);
  }, [selectedServant?.id]);

  useEffect(() => {
    if (!selectedServant) return;
    const fresh = servants.find((s) => s.id === selectedServant.id);
    if (!fresh) {
      setSelectedServant(null);
    } else if (fresh !== selectedServant) {
      setSelectedServant(fresh);
    }
  }, [servants, selectedServant]);

  // Modals state
  const [isAddServantModalOpen, setIsAddServantModalOpen] = useState(false);
  const [servantToDelete, setServantToDelete] = useState<Servant | null>(null);
  const [deleteError, setDeleteError] = useState('');
  const [deleteSuccess, setDeleteSuccess] = useState('');

  // Add servant form state
  const [newServantName, setNewServantName] = useState('');
  const [newServantRole, setNewServantRole] = useState<UserRole>('servant');
  const [newServantTitle, setNewServantTitle] = useState('خادم بالأسرة');
  const [newServantGrade, setNewServantGrade] = useState<GradeLevel | 'both'>('both');
  const [newServantPhone, setNewServantPhone] = useState('');
  const [newServantEmail, setNewServantEmail] = useState('');
  const [newServantJob, setNewServantJob] = useState('');
  const [newServantFather, setNewServantFather] = useState('');
  const [newServantAddress, setNewServantAddress] = useState('المعراج - المعادي');
  const [newServantAvatarUrl, setNewServantAvatarUrl] = useState('');
  const [newServantUsername, setNewServantUsername] = useState('');
  const [newServantPassword, setNewServantPassword] = useState('Servant@2026');
  const [addError, setAddError] = useState('');
  const [addSuccess, setAddSuccess] = useState('');

  // Filter servants
  const filteredServants = servants.filter((s) => {
    // Role / Grade filter
    let matchesRoleFilter = true;
    if (filterRole === 'heads') {
      matchesRoleFilter = s.role === 'head_servant' || s.role === 'assistant_head';
    } else if (filterRole === 'first_primary') {
      matchesRoleFilter = s.assignedGrade === 'first_primary' || s.assignedGrade === 'both';
    } else if (filterRole === 'second_primary') {
      matchesRoleFilter = s.assignedGrade === 'second_primary' || s.assignedGrade === 'both';
    } else if (filterRole === 'both') {
      matchesRoleFilter = s.assignedGrade === 'both';
    }

    // Search query
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      s.name.toLowerCase().includes(q) ||
      s.phone.includes(q) ||
      s.title.toLowerCase().includes(q) ||
      s.jobOrCollege.toLowerCase().includes(q) ||
      s.confessionFather.toLowerCase().includes(q);

    return matchesRoleFilter && matchesSearch;
  });

  const handleDeleteConfirm = () => {
    if (!servantToDelete) return;
    setDeleteError('');
    const res = deleteServant(servantToDelete.id);
    if (res.success) {
      setDeleteSuccess(`تم حذف الخادم "${servantToDelete.name}" وحسابه بنجاح.`);
      setTimeout(() => {
        setDeleteSuccess('');
        setServantToDelete(null);
        if (selectedServant?.id === servantToDelete.id) {
          setSelectedServant(null);
        }
      }, 1400);
    } else {
      setDeleteError(res.error || 'فشل حذف الخادم');
    }
  };

  const handleAddServantSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAddError('');
    if (!newServantName.trim()) {
      setAddError('يرجى إدخال اسم الخادم');
      return;
    }
    if (!newServantPhone.trim() || newServantPhone.trim().length < 8) {
      setAddError('يرجى إدخال رقم هاتف صحيح');
      return;
    }

    try {
      const created = addServant({
        name: newServantName.trim(),
        role: newServantRole,
        title:
          newServantTitle.trim() ||
          (newServantRole === 'head_servant'
            ? 'أمين الفصل'
            : newServantRole === 'assistant_head'
            ? 'مساعد أمين الفصل'
            : 'خادم بالأسرة'),
        assignedGrade: newServantGrade,
        phone: newServantPhone.trim(),
        email: newServantEmail.trim(),
        jobOrCollege: newServantJob.trim() || 'خريج جامعي',
        confessionFather: newServantFather.trim() || 'كاهن بالمعراج',
        address: newServantAddress.trim(),
        avatarUrl: newServantAvatarUrl,
        username: newServantUsername.trim() || undefined,
        temporaryPassword: newServantPassword.trim() || 'Servant@2026',
      });

      setAddSuccess(`تمت إضافة الخادم "${created.name}" بنجاح، وتم إنشاء حساب الدخول له.`);
      setTimeout(() => {
        setAddSuccess('');
        setIsAddServantModalOpen(false);
        // Reset form
        setNewServantName('');
        setNewServantPhone('');
        setNewServantEmail('');
        setNewServantJob('');
        setNewServantFather('');
        setNewServantAvatarUrl('');
        setNewServantUsername('');
      }, 1500);
    } catch (err: any) {
      setAddError(err.message || 'حدث خطأ أثناء إضافة الخادم');
    }
  };

  return (
    <div className="w-full max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-6 animate-in fade-in overflow-x-hidden">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#FAF4EB] text-[#7A1523] border border-[#EADBCE]">
              إدارة خاصة بأمين ومساعد أمين الفصل
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-[#2C1813] mt-1">
            سجل وبيانات خدام أسرة أولى وثانية ابتدائي
          </h1>
          <p className="text-xs sm:text-sm text-[#755953] mt-0.5">
            كنيسة ماريوحنا المعمدان بالمعراج · استعراض وتعديل بيانات الخدام، وإضافة خادم جديد وحذف الخدام
          </p>
        </div>

        {/* Header Actions */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="bg-[#FAF6EE] border border-[#D4AF37]/50 text-[#7A1523] px-3.5 py-2 rounded-2xl text-xs font-black shadow-2xs">
            المعروض: {filteredServants.length} من إجمالي {servants.length} خادم
          </div>

          {isHeadOrAssistant && (
            <button
              onClick={() => setIsAddServantModalOpen(true)}
              className="py-2 px-4 bg-[#7A1523] hover:bg-[#620F1B] text-white rounded-2xl text-xs font-black flex items-center gap-2 shadow-xs transition-colors cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>+ إضافة خادم جديد</span>
            </button>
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
            placeholder="ابحث باسم الخادم، رقم التليفون، المسمى الخدمي، أب الاعتراف، أو الوظيفة..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-3.5 pr-10 py-2.5 text-xs sm:text-sm border border-[#EAE0D5] rounded-xl focus:outline-hidden focus:ring-2 focus:ring-[#7A1523] bg-[#FAF7F2] text-[#2C1813]"
          />
        </div>

        {/* Filter Controls Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#EAE0D5] text-xs">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-bold text-[#2C1813] ml-1">تصفية حسب المسؤولية:</span>
            <button
              onClick={() => setFilterRole('all')}
              className={`px-3 py-1.5 rounded-xl font-bold transition-all ${
                filterRole === 'all'
                  ? 'bg-[#7A1523] text-white shadow-2xs'
                  : 'bg-[#FAF7F2] text-[#614943] border border-[#EAE0D5] hover:bg-[#FAF4EB]'
              }`}
            >
              الكل ({servants.length})
            </button>

            <button
              onClick={() => setFilterRole('heads')}
              className={`px-3 py-1.5 rounded-xl font-bold transition-all flex items-center gap-1 ${
                filterRole === 'heads'
                  ? 'bg-[#7A1523] text-white shadow-2xs'
                  : 'bg-[#FAF7F2] text-[#614943] border border-[#EAE0D5] hover:bg-[#FAF4EB]'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>أمناء الفصل</span>
            </button>

            <button
              onClick={() => setFilterRole('first_primary')}
              className={`px-3 py-1.5 rounded-xl font-bold transition-all ${
                filterRole === 'first_primary'
                  ? 'bg-[#7A1523] text-white shadow-2xs'
                  : 'bg-[#FAF7F2] text-[#614943] border border-[#EAE0D5] hover:bg-[#FAF4EB]'
              }`}
            >
              خدام أولى ابتدائي
            </button>

            <button
              onClick={() => setFilterRole('second_primary')}
              className={`px-3 py-1.5 rounded-xl font-bold transition-all ${
                filterRole === 'second_primary'
                  ? 'bg-[#7A1523] text-white shadow-2xs'
                  : 'bg-[#FAF7F2] text-[#614943] border border-[#EAE0D5] hover:bg-[#FAF4EB]'
              }`}
            >
              خدام ثانية ابتدائي
            </button>

            <button
              onClick={() => setFilterRole('both')}
              className={`px-3 py-1.5 rounded-xl font-bold transition-all ${
                filterRole === 'both'
                  ? 'bg-[#7A1523] text-white shadow-2xs'
                  : 'bg-[#FAF7F2] text-[#614943] border border-[#EAE0D5] hover:bg-[#FAF4EB]'
              }`}
            >
              المرحلتين معاً
            </button>
          </div>
        </div>
      </div>

      {/* Grid of Servant Cards (مثل شكل جداول وبطاقات بيانات المخدومين) */}
      {filteredServants.length === 0 ? (
        <div className="bg-white rounded-3xl border border-dashed border-[#EAE0D5] p-10 text-center space-y-2 shadow-2xs">
          <Users className="w-8 h-8 text-[#C99718] mx-auto opacity-80" />
          <p className="text-sm font-black text-[#2C1813]">
            {servants.length === 0
              ? 'لا يوجد خدام مسجلون في الخدمة بعد'
              : 'لا توجد نتائج مطابقة للبحث أو التصفية الحالية'}
          </p>
          <p className="text-xs text-[#755953]">
            {servants.length === 0
              ? 'يمكن لأمين الفصل أو مساعده إضافة خدام جدد من زر الإضافة بالأعلى.'
              : 'جرّب تغيير كلمات البحث أو اختيار تصنيف آخر لعرض الخدام.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredServants.map((srv) => {
          // Count assigned students
          const assignedStudentsCount = students.filter(
            (std) => std.servantInCharge === srv.name
          ).length;

          // Find associated user account
          const srvAccount = accounts.find((a) => a.id === srv.id);

          const isCurrentActiveUser = currentUser.id === srv.id;

          return (
            <div
              key={srv.id}
              onClick={() => setSelectedServant(srv)}
              className="bg-white rounded-3xl border border-[#EAE0D5] p-5 shadow-xs hover:shadow-md hover:border-[#D4AF37] transition-all cursor-pointer flex flex-col justify-between group relative text-right"
            >
              <div className="space-y-3">
                {/* Card Top: Avatar, Name, Role & Title */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <Avatar
                      src={srv.avatarUrl}
                      name={srv.name}
                      className="w-13 h-13 rounded-2xl bg-[#FAF6EE] border-2 border-[#D4AF37] text-[#7A1523] text-xl shadow-2xs shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <h3 className="font-extrabold text-[#2C1813] text-base group-hover:text-[#7A1523] transition-colors line-clamp-1">
                          {srv.name}
                        </h3>
                        {isCurrentActiveUser && (
                          <span className="text-[10px] font-black bg-emerald-100 text-emerald-800 border border-emerald-200 px-1.5 py-0.2 rounded-md">
                            حسابك الحالي
                          </span>
                        )}
                      </div>

                      {/* Role & Title Badges */}
                      <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                        <span
                          className={`text-[11px] font-bold px-2 py-0.5 rounded-lg border ${
                            srv.role === 'head_servant'
                              ? 'bg-[#FAF4EB] text-[#7A1523] border-[#EADBCE]'
                              : srv.role === 'assistant_head'
                              ? 'bg-amber-50 text-amber-900 border-amber-200'
                              : 'bg-slate-50 text-slate-700 border-slate-200'
                          }`}
                        >
                          {srv.title}
                        </span>

                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-slate-100 text-slate-600 border border-slate-200">
                          {srv.assignedGrade === 'first_primary'
                            ? 'أولى ابتدائي'
                            : srv.assignedGrade === 'second_primary'
                            ? 'ثانية ابتدائي'
                            : 'أولى وثانية'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Delete button (Ameen & Assistant only) */}
                  {isHeadOrAssistant && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setServantToDelete(srv);
                      }}
                      disabled={isCurrentActiveUser}
                      title={
                        isCurrentActiveUser
                          ? 'لا يمكن حذف الحساب المسجل به حالياً'
                          : 'حذف هذا الخادم وحسابه'
                      }
                      className={`p-2 rounded-xl transition-colors shrink-0 ${
                        isCurrentActiveUser
                          ? 'text-slate-300 cursor-not-allowed'
                          : 'text-red-500 hover:text-red-700 hover:bg-red-50'
                      }`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {/* Primary Data Grid: Phone & Confession Father / Job */}
                <div className="pt-2 border-t border-[#EAE0D5] grid grid-cols-2 gap-2 text-xs">
                  {/* Phone + WhatsApp */}
                  <div className="bg-[#FAF7F2] p-2.5 rounded-xl border border-[#EAE0D5] flex flex-col justify-between">
                    <span className="text-[#755953] text-[10px] block font-bold mb-0.5">رقم الهاتف:</span>
                    <div className="flex items-center justify-between gap-1">
                      <a
                        href={`tel:${srv.phone}`}
                        onClick={(e) => e.stopPropagation()}
                        className="text-[#2C1813] font-mono font-bold hover:text-[#7A1523] flex items-center gap-1 truncate text-xs"
                      >
                        <Phone className="w-3 h-3 text-[#A46714] shrink-0" />
                        {srv.phone}
                      </a>
                      {(() => {
                        const waUrl = formatWhatsAppUrl(srv.phone);
                        return waUrl ? (
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="p-1 rounded-md bg-emerald-100 hover:bg-emerald-200 text-emerald-800 shrink-0"
                            title="محادثة واتساب"
                          >
                            <MessageCircle className="w-3 h-3" />
                          </a>
                        ) : null;
                      })()}
                    </div>
                  </div>

                  {/* Assigned makhdoumeen count */}
                  <div className="bg-[#FAF6EE] p-2.5 rounded-xl border border-[#D4AF37]/50 flex flex-col justify-between">
                    <span className="text-[#7A1523] text-[10px] block font-bold mb-0.5">مسؤولية الافتقاد:</span>
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[#A46714] font-black text-xs tabular-nums flex items-center gap-1">
                        <Users className="w-3.5 h-3.5 text-[#A46714]" />
                        {assignedStudentsCount} مخدوم مكلف بافتقادهم
                      </span>
                    </div>
                  </div>
                </div>

                {/* Additional Info Snippet */}
                <div className="text-[11px] text-[#705248] space-y-0.5 bg-[#FCFBF8] p-2 rounded-xl border border-[#EFEAE2]">
                  <div className="flex items-center gap-1.5 truncate">
                    <Briefcase className="w-3 h-3 text-[#A46714] shrink-0" />
                    <span>العمل/الكلية: <strong>{srv.jobOrCollege}</strong></span>
                  </div>
                  <div className="flex items-center gap-1.5 truncate">
                    <Church className="w-3 h-3 text-[#7A1523] shrink-0" />
                    <span>أب الاعتراف: <strong>{srv.confessionFather}</strong></span>
                  </div>
                </div>
              </div>

              {/* Card Footer: Click prompt */}
              <div className="pt-3.5 mt-3 border-t border-[#EAE0D5] flex items-center justify-between text-xs text-[#7A1523] font-bold group-hover:text-[#620F1B]">
                <span className="flex items-center gap-1">
                  عرض الملف الكامل والافتقاد
                  <ChevronLeft className="w-4 h-4 transition-transform group-hover:-translate-x-1" />
                </span>
                <span className="text-[11px] text-[#755953] font-mono">
                  {srvAccount?.username ? `@${srvAccount.username}` : ''}
                </span>
              </div>
            </div>
          );
          })}
        </div>
      )}

      {/* Deep Details Modal for Selected Servant */}
      {selectedServant && (
        <div className="fixed inset-0 w-full h-full z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-sm animate-in fade-in">
          <div
            className="w-full max-w-[calc(100vw-24px)] sm:max-w-3xl mx-auto bg-white rounded-3xl shadow-2xl border border-[#EAE0D5] overflow-hidden overflow-x-hidden flex flex-col max-h-[92vh]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-6 py-5 border-b border-[#EAE0D5] flex items-center justify-between bg-[#FAF6EE]">
              <div className="flex items-center gap-3">
                <Avatar
                  src={selectedServant.avatarUrl}
                  name={selectedServant.name}
                  className="w-13 h-13 rounded-2xl bg-white border-2 border-[#D4AF37] text-[#7A1523] text-xl shadow-xs"
                />
                <div>
                  <h2 className="text-lg font-extrabold text-[#2C1813]">{selectedServant.name}</h2>
                  <p className="text-xs text-[#7A1523] font-bold">
                    {selectedServant.title} · {selectedServant.assignedGrade === 'first_primary' ? 'أولى ابتدائي' : selectedServant.assignedGrade === 'second_primary' ? 'ثانية ابتدائي' : 'المرحلتين'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {(currentRole === 'head_servant' ||
                  (isHeadOrAssistant && selectedServant.role !== 'head_servant')) && (
                  <button
                    type="button"
                    onClick={() => {
                      if (isEditingServantFull) {
                        setIsEditingServantFull(false);
                        setEditServantError(null);
                      } else {
                        const srvAcc = accounts.find((a) => a.id === selectedServant.id);
                        setEditServantForm({
                          name: selectedServant.name,
                          role: selectedServant.role,
                          title: selectedServant.title,
                          assignedGrade: selectedServant.assignedGrade,
                          phone: selectedServant.phone,
                          email: selectedServant.email || '',
                          jobOrCollege: selectedServant.jobOrCollege,
                          confessionFather: selectedServant.confessionFather,
                          address: selectedServant.address,
                          avatarUrl: selectedServant.avatarUrl,
                          username: srvAcc?.username || '',
                        });
                        setEditServantError(null);
                        setEditServantSuccess(null);
                        setIsEditingServantFull(true);
                      }
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors border ${
                      isEditingServantFull
                        ? 'bg-white text-[#614943] border-[#EAE0D5] hover:bg-slate-50'
                        : 'bg-[#7A1523] text-white border-[#7A1523] hover:bg-[#620F1B]'
                    }`}
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    <span>{isEditingServantFull ? 'إلغاء التعديل' : 'تعديل كافة البيانات'}</span>
                  </button>
                )}
                <button
                  onClick={() => setSelectedServant(null)}
                  className="p-1.5 text-[#755953] hover:text-[#2C1813] rounded-lg hover:bg-[#FAF4EB]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Modal Scrollable Content */}
            <div className="p-6 overflow-y-auto space-y-6 flex-1 text-right text-xs">
              {editServantSuccess && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{editServantSuccess}</span>
                </div>
              )}

              {/* Detailed Personal & Church Information OR Full Edit Form */}
              {isEditingServantFull ? (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setEditServantError(null);
                    setIsSavingServantEdit(true);
                    const updated: Servant = {
                      ...selectedServant,
                      name: editServantForm.name.trim(),
                      role: editServantForm.role,
                      title: editServantForm.title.trim() || selectedServant.title,
                      assignedGrade: editServantForm.assignedGrade,
                      phone: editServantForm.phone.trim(),
                      email: editServantForm.email.trim(),
                      jobOrCollege: editServantForm.jobOrCollege.trim(),
                      confessionFather: editServantForm.confessionFather.trim(),
                      address: editServantForm.address.trim(),
                      avatarUrl: editServantForm.avatarUrl.trim(),
                    };
                    const srvAcc = accounts.find((a) => a.id === selectedServant.id);
                    const res = await updateServant(
                      updated,
                      srvAcc ? editServantForm.username.trim() : undefined
                    );
                    setIsSavingServantEdit(false);
                    if (!res.success) {
                      setEditServantError(res.error || 'تعذر حفظ تعديلات بيانات الخادم');
                      return;
                    }
                    setSelectedServant(updated);
                    setIsEditingServantFull(false);
                    setEditServantSuccess('تم حفظ جميع تعديلات بيانات الخادم وتحديث قاعدة البيانات بنجاح.');
                    setTimeout(() => setEditServantSuccess(null), 4000);
                  }}
                  className="bg-[#FAF6EE] p-4 sm:p-5 rounded-2xl border border-[#D4AF37]/60 space-y-4"
                >
                  <div className="flex items-center justify-between pb-2 border-b border-[#EADBCE]">
                    <h3 className="text-sm font-black text-[#7A1523] flex items-center gap-1.5">
                      <Edit2 className="w-4 h-4 text-[#A46714]" />
                      تعديل كافة بيانات الخادم وحسابه
                    </h3>
                    <span className="text-[11px] text-[#755953]">تحديث فوري في قاعدة البيانات</span>
                  </div>

                  {editServantError && (
                    <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold">
                      {editServantError}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-[#2C1813] mb-1">اسم الخادم بالكامل *</label>
                      <input
                        type="text"
                        required
                        value={editServantForm.name}
                        onChange={(e) => setEditServantForm((p) => ({ ...p, name: e.target.value }))}
                        className="w-full px-3 py-2 bg-white border border-[#EADBCE] rounded-xl focus:outline-hidden focus:ring-2 focus:ring-[#7A1523]"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-[#2C1813] mb-1">اسم المستخدم للدخول (Username)</label>
                      <input
                        type="text"
                        dir="ltr"
                        value={editServantForm.username}
                        onChange={(e) => setEditServantForm((p) => ({ ...p, username: e.target.value }))}
                        className="w-full px-3 py-2 bg-white border border-[#EADBCE] rounded-xl font-mono text-left focus:outline-hidden focus:ring-2 focus:ring-[#7A1523]"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-[#2C1813] mb-1">الرتبة والصلاحية في النظام</label>
                      <select
                        value={editServantForm.role}
                        onChange={(e) => {
                          const nextRole = e.target.value as UserRole;
                          setEditServantForm((p) => ({
                            ...p,
                            role: nextRole,
                            title:
                              nextRole === 'head_servant'
                                ? 'أمين الفصل'
                                : nextRole === 'assistant_head'
                                ? 'مساعد أمين الفصل'
                                : p.title === 'أمين الفصل' || p.title === 'مساعد أمين الفصل'
                                ? 'خادم بالأسرة'
                                : p.title,
                          }));
                        }}
                        className="w-full px-3 py-2 bg-white border border-[#EADBCE] rounded-xl focus:outline-hidden focus:ring-2 focus:ring-[#7A1523]"
                      >
                        <option value="servant">خادم بالأسرة</option>
                        <option value="assistant_head">مساعد أمين الفصل</option>
                        {currentRole === 'head_servant' && (
                          <option value="head_servant">أمين الفصل (كامل الصلاحيات)</option>
                        )}
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold text-[#2C1813] mb-1">المسمى الخدمي (التكليف)</label>
                      <input
                        type="text"
                        required
                        value={editServantForm.title}
                        onChange={(e) => setEditServantForm((p) => ({ ...p, title: e.target.value }))}
                        className="w-full px-3 py-2 bg-white border border-[#EADBCE] rounded-xl focus:outline-hidden focus:ring-2 focus:ring-[#7A1523]"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-[#2C1813] mb-1">المرحلة المكلف بخدمتها</label>
                      <select
                        value={editServantForm.assignedGrade}
                        onChange={(e) =>
                          setEditServantForm((p) => ({
                            ...p,
                            assignedGrade: e.target.value as GradeLevel | 'both',
                          }))
                        }
                        className="w-full px-3 py-2 bg-white border border-[#EADBCE] rounded-xl focus:outline-hidden focus:ring-2 focus:ring-[#7A1523]"
                      >
                        <option value="first_primary">الصف الأول الابتدائي (أولى فقط)</option>
                        <option value="second_primary">الصف الثاني الابتدائي (ثانية فقط)</option>
                        <option value="both">المرحلتين معاً (أولى وثانية)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold text-[#2C1813] mb-1">رقم الهاتف الشخصي *</label>
                      <input
                        type="tel"
                        required
                        dir="ltr"
                        value={editServantForm.phone}
                        onChange={(e) => setEditServantForm((p) => ({ ...p, phone: e.target.value }))}
                        className="w-full px-3 py-2 bg-white border border-[#EADBCE] rounded-xl font-mono text-left focus:outline-hidden focus:ring-2 focus:ring-[#7A1523]"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-[#2C1813] mb-1 flex items-center gap-1">
                        <Mail className="w-3.5 h-3.5 text-[#A46714]" />
                        البريد الإلكتروني (اختياري)
                      </label>
                      <input
                        type="email"
                        dir="ltr"
                        value={editServantForm.email}
                        onChange={(e) => setEditServantForm((p) => ({ ...p, email: e.target.value }))}
                        placeholder="name@example.com"
                        className="w-full px-3 py-2 bg-white border border-[#EADBCE] rounded-xl font-mono text-left focus:outline-hidden focus:ring-2 focus:ring-[#7A1523]"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-[#2C1813] mb-1">أب الاعتراف</label>
                      <input
                        type="text"
                        value={editServantForm.confessionFather}
                        onChange={(e) =>
                          setEditServantForm((p) => ({ ...p, confessionFather: e.target.value }))
                        }
                        className="w-full px-3 py-2 bg-white border border-[#EADBCE] rounded-xl focus:outline-hidden focus:ring-2 focus:ring-[#7A1523]"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-[#2C1813] mb-1">جهة العمل / الكلية</label>
                      <input
                        type="text"
                        value={editServantForm.jobOrCollege}
                        onChange={(e) =>
                          setEditServantForm((p) => ({ ...p, jobOrCollege: e.target.value }))
                        }
                        className="w-full px-3 py-2 bg-white border border-[#EADBCE] rounded-xl focus:outline-hidden focus:ring-2 focus:ring-[#7A1523]"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-[#2C1813] mb-1">عنوان السكن</label>
                      <input
                        type="text"
                        value={editServantForm.address}
                        onChange={(e) => setEditServantForm((p) => ({ ...p, address: e.target.value }))}
                        className="w-full px-3 py-2 bg-white border border-[#EADBCE] rounded-xl focus:outline-hidden focus:ring-2 focus:ring-[#7A1523]"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <AvatarUploadField
                        value={editServantForm.avatarUrl}
                        name={editServantForm.name}
                        onChange={(nextUrl) =>
                          setEditServantForm((p) => ({ ...p, avatarUrl: nextUrl }))
                        }
                      />
                    </div>
                  </div>

                  <div className="pt-2 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setIsEditingServantFull(false);
                        setEditServantError(null);
                      }}
                      className="px-4 py-2 rounded-xl bg-white border border-[#EAE0D5] text-[#614943] font-bold hover:bg-slate-50"
                    >
                      إلغاء
                    </button>
                    <button
                      type="submit"
                      disabled={isSavingServantEdit}
                      className="px-5 py-2 rounded-xl bg-[#7A1523] hover:bg-[#620F1B] disabled:opacity-60 text-white font-black flex items-center gap-1.5 shadow-xs"
                    >
                      <Save className="w-3.5 h-3.5 text-[#F5C542]" />
                      <span>{isSavingServantEdit ? 'جاري الحفظ...' : 'حفظ جميع التعديلات'}</span>
                    </button>
                  </div>
                </form>
              ) : (
                <div className="space-y-3">
                  <h3 className="text-xs font-bold text-[#7A1523] uppercase tracking-wider pb-1 border-b border-[#EAE0D5]">
                    البيانات الشخصية والخدمية الكاملة
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="p-3 bg-[#FAF6EE] rounded-xl border border-[#EADCCE]">
                      <span className="text-[#755953] block mb-0.5">المسؤولية والرتبة:</span>
                      <span className="font-bold text-[#7A1523] text-sm">
                        {selectedServant.title}
                      </span>
                    </div>

                    <div className="p-3 bg-[#FAF7F2] rounded-xl border border-[#EAE0D5]">
                      <span className="text-[#755953] block mb-0.5">جهة العمل / الكلية:</span>
                      <span className="font-bold text-[#2C1813] text-sm">
                        {selectedServant.jobOrCollege || 'غير محدد'}
                      </span>
                    </div>

                    <div className="p-3 bg-[#FAF7F2] rounded-xl border border-[#EAE0D5]">
                      <span className="text-[#755953] block mb-0.5">أب الاعتراف:</span>
                      <span className="font-bold text-[#2C1813] text-sm">
                        {selectedServant.confessionFather || 'غير محدد'}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-2">
                    <div className="p-3 bg-[#FAF7F2] rounded-xl border border-[#EAE0D5]">
                      <span className="text-[#755953] block mb-0.5">رقم الهاتف:</span>
                      <a
                        href={`tel:${selectedServant.phone}`}
                        className="font-bold text-[#7A1523] font-mono text-sm hover:underline"
                      >
                        {selectedServant.phone}
                      </a>
                    </div>

                    <div className="p-3 bg-[#FAF7F2] rounded-xl border border-[#EAE0D5]">
                      <span className="text-[#755953] block mb-0.5">البريد الإلكتروني:</span>
                      <span className="font-bold text-[#2C1813] font-mono text-xs break-all">
                        {selectedServant.email || 'غير مسجل'}
                      </span>
                    </div>

                    <div className="p-3 bg-[#FAF7F2] rounded-xl border border-[#EAE0D5]">
                      <span className="text-[#755953] block mb-0.5">عنوان السكن:</span>
                      <span className="font-bold text-[#2C1813] text-xs">
                        {selectedServant.address || 'غير محدد'}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Login Account & Devices Info */}
              {(() => {
                const srvAccount = accounts.find((a) => a.id === selectedServant.id);
                const canEditThisUsername = currentRole === 'head_servant' && Boolean(srvAccount);
                return (
                  <div className="bg-[#FAF6EE] p-4 rounded-2xl border border-[#D4AF37]/50 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <KeyRound className="w-4 h-4 text-[#7A1523]" />
                        <span className="font-bold text-[#7A1523]">بيانات حساب الدخول والأمان</span>
                      </div>
                      <button
                        onClick={() => setIsAccountsModalOpen(true)}
                        className="text-xs font-bold text-[#8C6B14] hover:underline"
                      >
                        فتح لوحة الأمان الكاملة ←
                      </button>
                    </div>

                    {servantUsernameError && (
                      <div className="p-2 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold">
                        {servantUsernameError}
                      </div>
                    )}
                    {servantUsernameSuccess && (
                      <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
                        {servantUsernameSuccess}
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-xs">
                      <div className="bg-white p-2.5 rounded-xl border border-[#EADBCE]">
                        <span className="text-slate-500 block text-[10px]">اسم المستخدم:</span>
                        {isEditingServantUsername && srvAccount ? (
                          <div className="flex items-center gap-1 mt-1">
                            <input
                              type="text"
                              dir="ltr"
                              value={editedServantUsername}
                              onChange={(e) => setEditedServantUsername(e.target.value)}
                              className="flex-1 min-w-0 px-2 py-1 text-xs rounded border border-[#7A1523] font-mono text-left bg-[#FAF7F2]"
                              autoFocus
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const res = updateUserUsername(srvAccount.id, editedServantUsername);
                                if (res.success) {
                                  setIsEditingServantUsername(false);
                                  setServantUsernameError(null);
                                  setServantUsernameSuccess('تم تحديث اسم المستخدم بنجاح');
                                  setTimeout(() => setServantUsernameSuccess(null), 3500);
                                } else {
                                  setServantUsernameError(res.error || 'تعذر تحديث اسم المستخدم');
                                }
                              }}
                              className="p-1 bg-emerald-600 text-white rounded hover:bg-emerald-700"
                              title="حفظ"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setIsEditingServantUsername(false);
                                setServantUsernameError(null);
                              }}
                              className="p-1 bg-slate-200 text-slate-700 rounded hover:bg-slate-300"
                              title="إلغاء"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between gap-2 mt-0.5">
                            <span className="font-mono font-bold text-[#2C1813] truncate">
                              {srvAccount?.username || 'غير محدد'}
                            </span>
                            {canEditThisUsername && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditedServantUsername(srvAccount?.username || '');
                                  setServantUsernameError(null);
                                  setServantUsernameSuccess(null);
                                  setIsEditingServantUsername(true);
                                }}
                                className="p-1 text-[#7A1523] hover:bg-[#FAF6EE] rounded-lg shrink-0"
                                title="تعديل اسم المستخدم"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="bg-white p-2.5 rounded-xl border border-[#EADBCE]">
                        <span className="text-slate-500 block text-[10px]">حالة كلمة المرور:</span>
                        <span className="font-bold text-[#7A1523]">
                          {srvAccount?.isTemporaryPassword ? 'مؤقتة (يلزم تغييرها)' : 'دائمة ومفعلة'}
                        </span>
                      </div>

                      <div className="bg-white p-2.5 rounded-xl border border-[#EADBCE]">
                        <span className="text-slate-500 block text-[10px]">أمان الدخول:</span>
                        <span className="font-bold text-slate-800">
                          متاح من أي جهاز (باسم المستخدم)
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Assigned Students for Visitation */}
              <div className="space-y-3">
                <div className="flex items-center justify-between pb-1 border-b border-[#EAE0D5]">
                  <h3 className="text-xs font-bold text-[#7A1523] uppercase tracking-wider flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-[#A46714]" />
                    المخدومين المكلف بافتقادهم ومتابعتهم (
                    {students.filter((s) => s.servantInCharge === selectedServant.name).length} مخدوم)
                  </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {students
                    .filter((s) => s.servantInCharge === selectedServant.name)
                    .map((std) => (
                      <div
                        key={std.id}
                        className="p-3 bg-white rounded-xl border border-[#EAE0D5] flex items-center justify-between hover:border-[#D4AF37] transition-all"
                      >
                        <div className="flex items-center gap-2.5">
                          <Avatar
                            src={std.avatarUrl}
                            name={std.name}
                            className="w-8 h-8 rounded-lg bg-[#FAF6EE] border border-[#D4AF37] text-[#7A1523] text-xs"
                          />
                          <div>
                            <span className="font-bold text-[#2C1813] block line-clamp-1">
                              {std.name}
                            </span>
                            <span className="text-[10px] text-[#755953]">
                              {std.className} · {std.grade === 'first_primary' ? 'أولى' : 'ثانية'}
                            </span>
                          </div>
                        </div>

                        <a
                          href={`tel:${std.parentPhone}`}
                          className="p-1.5 rounded-lg bg-[#FAF7F2] text-[#7A1523] hover:bg-[#FAF4EB] border border-[#EAE0D5]"
                          title={`اتصال بولي الأمر: ${std.parentPhone}`}
                        >
                          <Phone className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    ))}
                  {students.filter((s) => s.servantInCharge === selectedServant.name).length === 0 && (
                    <div className="col-span-2 py-4 text-center text-slate-400 text-xs">
                      لا يوجد مخدومين معينين حالياً لهذا الخادم.
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-4 bg-[#FAF6EE] border-t border-[#EAE0D5] flex items-center justify-between">
              {isHeadOrAssistant && (
                <button
                  onClick={() => {
                    setServantToDelete(selectedServant);
                  }}
                  disabled={currentUser.id === selectedServant.id}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors ${
                    currentUser.id === selectedServant.id
                      ? 'text-slate-300 bg-slate-100 cursor-not-allowed'
                      : 'text-red-700 bg-red-50 hover:bg-red-100 border border-red-200'
                  }`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>حذف هذا الخادم</span>
                </button>
              )}

              <button
                onClick={() => setSelectedServant(null)}
                className="px-5 py-2 bg-[#7A1523] text-white rounded-xl text-xs font-bold hover:bg-[#620F1B] transition-colors shadow-2xs mr-auto"
              >
                إغلاق النافذة
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Servant Modal */}
      {isAddServantModalOpen && (
        <div className="fixed inset-0 w-full h-full z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-sm animate-in fade-in">
          <div
            className="w-full max-w-[calc(100vw-24px)] sm:max-w-2xl mx-auto bg-white rounded-3xl shadow-2xl border border-[#EAE0D5] overflow-hidden overflow-x-hidden flex flex-col max-h-[92vh]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-6 py-4 border-b border-[#EAE0D5] bg-[#FAF6EE] flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[#7A1523] text-white flex items-center justify-center shadow-xs">
                  <UserPlus className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-black text-[#2C1813]">إضافة خادم جديد للأسرة</h2>
                  <p className="text-xs text-[#755953]">
                    تسجيل بيانات الخادم الشخصية وتعيين صلاحياته وإنشاء حسابه للدخول
                  </p>
                </div>
              </div>

              <button
                onClick={() => setIsAddServantModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleAddServantSubmit} className="p-6 overflow-y-auto space-y-4 text-right flex-1 text-xs">
              {addSuccess ? (
                <div className="py-10 text-center space-y-3">
                  <CheckCircle2 className="w-14 h-14 text-emerald-600 mx-auto" />
                  <h3 className="text-base font-extrabold text-emerald-800">{addSuccess}</h3>
                  <p className="text-slate-500 text-xs">تم حفظ الخادم وتحديث السجلات بنجاح.</p>
                </div>
              ) : (
                <>
                  {addError && (
                    <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl font-bold">
                      {addError}
                    </div>
                  )}

                  {/* Section 1: Basic info */}
                  <div className="space-y-3">
                    <h3 className="font-bold text-[#7A1523] pb-1 border-b border-[#EAE0D5]">
                      البيانات الأساسية والرتبة
                    </h3>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">اسم الخادم بالكامل *</label>
                        <input
                          type="text"
                          required
                          placeholder="مثال: أ/ مينا جرجس تواضروس"
                          value={newServantName}
                          onChange={(e) => setNewServantName(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#7A1523] focus:outline-hidden"
                        />
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 mb-1">صلاحية الخادم في النظام *</label>
                        <select
                          value={newServantRole}
                          onChange={(e) => {
                            const r = e.target.value as UserRole;
                            setNewServantRole(r);
                            if (r === 'head_servant') setNewServantTitle('أمين الفصل');
                            else if (r === 'assistant_head') setNewServantTitle('مساعد أمين الفصل');
                            else setNewServantTitle('خادم بالأسرة');
                          }}
                          className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#7A1523] focus:outline-hidden bg-white"
                        >
                          <option value="servant">خادم عادي بالأسرة</option>
                          <option value="assistant_head">مساعد أمين الفصل (صلاحيات إدارية)</option>
                          <option value="head_servant">أمين الفصل (كامل الصلاحيات)</option>
                        </select>
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 mb-1">المسمى الخدمي (التكليف)</label>
                        <input
                          type="text"
                          placeholder="مثال: خادم درس أولى ابتدائي، خادم ألحان..."
                          value={newServantTitle}
                          onChange={(e) => setNewServantTitle(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#7A1523] focus:outline-hidden"
                        />
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 mb-1">المرحلة المكلف بخدمتها</label>
                        <select
                          value={newServantGrade}
                          onChange={(e) => setNewServantGrade(e.target.value as any)}
                          className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#7A1523] focus:outline-hidden bg-white"
                        >
                          <option value="first_primary">الصف الأول الابتدائي (أولى فقط)</option>
                          <option value="second_primary">الصف الثاني الابتدائي (ثانية فقط)</option>
                          <option value="both">المرحلتين معاً (أولى وثانية)</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Section 2: Contact and Church */}
                  <div className="space-y-3">
                    <h3 className="font-bold text-[#7A1523] pb-1 border-b border-[#EAE0D5]">
                      بيانات الاتصال والاعتراف
                    </h3>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">رقم الهاتف الشخصي *</label>
                        <input
                          type="tel"
                          required
                          placeholder="012xxxxxxxx"
                          value={newServantPhone}
                          onChange={(e) => setNewServantPhone(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono focus:ring-2 focus:ring-[#7A1523] focus:outline-hidden"
                        />
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 mb-1">أب الاعتراف</label>
                        <input
                          type="text"
                          placeholder="القمص / القس..."
                          value={newServantFather}
                          onChange={(e) => setNewServantFather(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#7A1523] focus:outline-hidden"
                        />
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 mb-1">البريد الإلكتروني (اختياري)</label>
                        <input
                          type="email"
                          dir="ltr"
                          placeholder="name@example.com"
                          value={newServantEmail}
                          onChange={(e) => setNewServantEmail(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono text-left focus:ring-2 focus:ring-[#7A1523] focus:outline-hidden"
                        />
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 mb-1">جهة العمل أو الكلية</label>
                        <input
                          type="text"
                          placeholder="مثال: مهندس برمجيات، كلية هندسة..."
                          value={newServantJob}
                          onChange={(e) => setNewServantJob(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#7A1523] focus:outline-hidden"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <AvatarUploadField
                          value={newServantAvatarUrl}
                          name={newServantName}
                          onChange={setNewServantAvatarUrl}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Section 3: Login Account Creation */}
                  <div className="bg-[#FAF6EE] p-4 rounded-2xl border border-[#D4AF37]/50 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 text-[#7A1523]" />
                        <span className="font-bold text-[#7A1523]">حساب الدخول وأمان الخادم</span>
                      </div>
                      <span className="text-[10px] bg-white border border-[#EADBCE] text-[#8C6B14] px-2 py-0.5 rounded-full font-bold">
                        دخول مشفر بكلمة مرور
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">اسم المستخدم (Username)</label>
                        <input
                          type="text"
                          placeholder="اتركه فارغاً للتوليد التلقائي"
                          value={newServantUsername}
                          onChange={(e) => setNewServantUsername(e.target.value)}
                          className="w-full px-3 py-2 border border-[#EADCCE] bg-white rounded-xl font-mono focus:ring-2 focus:ring-[#7A1523] focus:outline-hidden"
                        />
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 mb-1">كلمة المرور المؤقتة</label>
                        <input
                          type="text"
                          value={newServantPassword}
                          onChange={(e) => setNewServantPassword(e.target.value)}
                          className="w-full px-3 py-2 border border-[#EADCCE] bg-white rounded-xl font-mono focus:ring-2 focus:ring-[#7A1523] focus:outline-hidden"
                        />
                      </div>
                    </div>
                  </div>
                </>
              )}

              {!addSuccess && (
                <div className="pt-3 border-t border-slate-200 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setIsAddServantModalOpen(false)}
                    className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-100 font-bold"
                  >
                    إلغاء
                  </button>

                  <button
                    type="submit"
                    className="px-6 py-2.5 rounded-xl bg-[#7A1523] hover:bg-[#620F1B] text-white font-black flex items-center gap-2 shadow-xs transition-colors"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>حفظ وإضافة الخادم</span>
                  </button>
                </div>
              )}
            </form>
          </div>
        </div>
      )}

      {/* Delete Servant Confirmation Modal */}
      {servantToDelete && (
        <div className="fixed inset-0 w-full h-full z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-sm animate-in fade-in">
          <div
            className="w-full max-w-[calc(100vw-24px)] sm:max-w-md mx-auto bg-white rounded-3xl shadow-2xl border border-red-200 overflow-hidden overflow-x-hidden flex flex-col p-5 sm:p-6 text-right space-y-4 max-h-[92vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-12 h-12 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center mx-auto shadow-xs">
              <Trash2 className="w-6 h-6" />
            </div>

            <div className="text-center space-y-1">
              <h2 className="text-lg font-black text-[#2C1813]">تأكيد حذف الخادم</h2>
              <p className="text-xs text-slate-600">
                هل أنت متأكد من حذف الخادم <strong className="text-red-700">«{servantToDelete.name}»</strong>؟
              </p>
            </div>

            <div className="bg-red-50 p-3.5 rounded-xl border border-red-200 text-xs text-red-800 space-y-1">
              <div className="font-bold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                <span>تحذير أمني:</span>
              </div>
              <p>
                سيتم مسح سجل الخادم وحسابه الخاص بالدخول وإلغاء أي ارتباطات، ولن يتمكن من الدخول للتطبيق مجدداً.
              </p>
            </div>

            {deleteError && (
              <p className="text-xs font-bold text-red-700 bg-red-100 p-2.5 rounded-xl text-center">
                {deleteError}
              </p>
            )}

            {deleteSuccess && (
              <p className="text-xs font-bold text-emerald-800 bg-emerald-100 p-2.5 rounded-xl text-center">
                {deleteSuccess}
              </p>
            )}

            <div className="pt-2 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setServantToDelete(null)}
                className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-100 text-xs font-bold"
              >
                تراجع وإلغاء
              </button>

              <button
                type="button"
                onClick={handleDeleteConfirm}
                className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-black shadow-xs transition-colors flex items-center gap-1.5"
              >
                <Trash2 className="w-4 h-4" />
                <span>نعم، حذف الخادم</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
