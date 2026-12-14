import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { GradeLevel, Servant } from '../../types';
import {
  User,
  Phone,
  MapPin,
  Briefcase,
  Church,
  Save,
  CheckCircle2,
  ShieldCheck,
  AlertCircle,
  LogOut,
  RefreshCw,
  KeyRound,
  Mail,
  Award,
} from 'lucide-react';
import { Avatar, AvatarUploadField } from '../common/Avatar';

export const ServantProfile: React.FC = () => {
  const {
    currentUser,
    currentRole,
    currentAccount,
    isHeadOrAssistant,
    updateServantProfile,
    servantLogs,
    logout,
    resetToDefaultData,
  } = useApp();
  const servant = currentUser as Servant;
  const isHeadServant = currentRole === 'head_servant';

  const [name, setName] = useState(servant.name);
  const [title, setTitle] = useState(servant.title);
  const [assignedGrade, setAssignedGrade] = useState<GradeLevel | 'both'>(servant.assignedGrade);
  const [email, setEmail] = useState(servant.email || '');
  const [avatarUrl, setAvatarUrl] = useState(servant.avatarUrl || '');
  const [phone, setPhone] = useState(servant.phone);
  const [address, setAddress] = useState(servant.address);
  const [jobOrCollege, setJobOrCollege] = useState(servant.jobOrCollege);
  const [confessionFather, setConfessionFather] = useState(servant.confessionFather);
  const [username, setUsername] = useState(currentAccount?.username || '');
  const [successMsg, setSuccessMsg] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [confirmAction, setConfirmAction] = useState<'logout' | 'reset' | null>(null);

  useEffect(() => {
    setName(servant.name);
    setTitle(servant.title);
    setAssignedGrade(servant.assignedGrade);
    setEmail(servant.email || '');
    setAvatarUrl(servant.avatarUrl || '');
    setPhone(servant.phone);
    setAddress(servant.address);
    setJobOrCollege(servant.jobOrCollege);
    setConfessionFather(servant.confessionFather);
  }, [
    servant.id,
    servant.name,
    servant.title,
    servant.assignedGrade,
    servant.email,
    servant.avatarUrl,
    servant.phone,
    servant.address,
    servant.jobOrCollege,
    servant.confessionFather,
  ]);

  useEffect(() => {
    if (currentAccount?.username !== undefined) {
      setUsername(currentAccount.username);
    }
  }, [currentAccount?.username]);

  // Filter logs for this specific servant
  const myRecentLogs = servantLogs.filter((l) => l.servantId === servant.id);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(false);
    setIsSaving(true);

    const payload: Partial<Servant> & { username?: string } = {
      phone: phone.trim(),
      address: address.trim(),
      jobOrCollege: jobOrCollege.trim(),
      confessionFather: confessionFather.trim(),
      avatarUrl: avatarUrl.trim(),
    };

    if (isHeadServant) {
      payload.name = name.trim();
      payload.title = title.trim();
      payload.assignedGrade = assignedGrade;
      payload.email = email.trim();
      payload.username = username.trim();
    }

    const res = await updateServantProfile(payload);
    setIsSaving(false);

    if (!res.success) {
      setErrorMsg(res.error || 'تعذر حفظ التعديلات، يرجى مراجعة البيانات');
      return;
    }

    setSuccessMsg(true);
    setTimeout(() => {
      setSuccessMsg(false);
    }, 5000);
  };

  return (
    <div className="w-full max-w-4xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-6 animate-in fade-in overflow-x-hidden">
      {/* Servant Header Card */}
      <div className="bg-white rounded-3xl p-6 border border-[#EAE0D5] shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-4 text-center sm:text-right">
          <Avatar
            src={avatarUrl}
            name={servant.name}
            className="w-16 h-16 rounded-2xl bg-[#FAF6EE] border-2 border-[#D4AF37] text-[#7A1523] text-2xl shadow-xs ring-2 ring-[#7A1523]/10"
          />
          <div>
            <h1 className="text-xl font-bold text-[#2C1813]">{servant.name}</h1>
            <p className="text-xs text-[#7A1523] font-bold">{servant.title}</p>
          </div>
        </div>

        <div className="px-3.5 py-1.5 rounded-xl bg-[#FAF6EE] border border-[#D4AF37]/50 text-[#7A1523] text-xs font-black shadow-2xs">
          {servant.role === 'head_servant'
            ? 'أمين الفصل'
            : servant.role === 'assistant_head'
            ? 'مساعد أمين الفصل'
            : 'خادم'}
        </div>
      </div>

      {/* Info notice about servant profile changes */}
      <div className="bg-[#FAF6EE] border border-[#D4AF37]/60 rounded-2xl p-4 text-xs text-[#2C1813] flex items-start gap-3 shadow-xs">
        <ShieldCheck className="w-5 h-5 text-[#A46714] shrink-0 mt-0.5" />
        <div>
          <span className="font-bold text-sm block text-[#7A1523]">صلاحية تعديل بيانات الخادم الشخصية:</span>
          <p className="text-[#755953] leading-relaxed mt-0.5">
            {isHeadServant
              ? 'بصفتك أمين الفصل، يمكنك تعديل بياناتك الشخصية (بما فيها اسم المستخدم للدخول، رقم الهاتف، العنوان، جهة العمل، وأب الاعتراف) مباشرة ويتم التحديث فورياً في قاعدة البيانات.'
              : 'يمكنك تعديل بياناتك الشخصية (رقم الهاتف، العنوان، جهة العمل، أب الاعتراف) مباشرة دون الحاجة لانتظار إذن؛ ويقوم النظام تلقائياً بإرسال إشعار توثيقي لأمين الفصل ومساعد أمين الفصل بتفاصيل التعديل لتحديث دليل الخدام.'}
          </p>
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-bold flex items-center gap-2 animate-in fade-in">
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>
            تم تحديث بياناتك الشخصية بنجاح! وتم إرسال إشعار تلقائي بتفاصيل التعديل إلى أمين ومساعد أمين الفصل.
          </span>
        </div>
      )}

      {/* Edit Form */}
      <div className="bg-white rounded-2xl p-6 border border-[#EAE0D5] shadow-xs space-y-5">
        <h2 className="text-sm font-bold text-[#7A1523] flex items-center gap-2 pb-2 border-b border-[#EAE0D5]">
          <User className="w-4 h-4 text-[#A46714]" />
          تعديل البيانات الشخصية والتواصل
        </h2>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {isHeadServant && (
              <>
                <div className="sm:col-span-2 bg-[#FAF6EE] p-3.5 rounded-2xl border border-[#D4AF37]/50 space-y-3">
                  <div className="flex items-center gap-1.5 text-xs font-black text-[#7A1523]">
                    <KeyRound className="w-3.5 h-3.5 text-[#A46714]" />
                    <span>بيانات القيادة والدخول — صلاحية تعديل شاملة لأمين الفصل:</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-[#2C1813] mb-1">
                        الاسم الكامل *
                      </label>
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="w-full px-3.5 py-2 text-sm border border-[#EADCCE] rounded-xl focus:outline-hidden focus:ring-2 focus:ring-[#7A1523] bg-white text-[#2C1813]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#2C1813] mb-1">
                        اسم المستخدم للدخول (Username) *
                      </label>
                      <input
                        type="text"
                        required
                        dir="ltr"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="admin"
                        className="w-full px-3.5 py-2 text-sm border border-[#EADCCE] rounded-xl focus:outline-hidden focus:ring-2 focus:ring-[#7A1523] font-mono bg-white text-[#2C1813] text-left"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#2C1813] mb-1 flex items-center gap-1">
                        <Award className="w-3.5 h-3.5 text-[#A46714]" />
                        المسمى الخدمي (التكليف) *
                      </label>
                      <input
                        type="text"
                        required
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        className="w-full px-3.5 py-2 text-sm border border-[#EADCCE] rounded-xl focus:outline-hidden focus:ring-2 focus:ring-[#7A1523] bg-white text-[#2C1813]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#2C1813] mb-1">
                        المرحلة المكلف بخدمتها
                      </label>
                      <select
                        value={assignedGrade}
                        onChange={(e) => setAssignedGrade(e.target.value as GradeLevel | 'both')}
                        className="w-full px-3.5 py-2 text-sm border border-[#EADCCE] rounded-xl focus:outline-hidden focus:ring-2 focus:ring-[#7A1523] bg-white text-[#2C1813]"
                      >
                        <option value="first_primary">الصف الأول الابتدائي</option>
                        <option value="second_primary">الصف الثاني الابتدائي</option>
                        <option value="both">المرحلتين معاً (أولى وثانية)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#2C1813] mb-1 flex items-center gap-1">
                        <Mail className="w-3.5 h-3.5 text-[#A46714]" />
                        البريد الإلكتروني (اختياري)
                      </label>
                      <input
                        type="email"
                        dir="ltr"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="name@example.com"
                        className="w-full px-3.5 py-2 text-sm border border-[#EADCCE] rounded-xl focus:outline-hidden focus:ring-2 focus:ring-[#7A1523] font-mono bg-white text-[#2C1813] text-left"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <AvatarUploadField
                        value={avatarUrl}
                        name={name}
                        onChange={setAvatarUrl}
                      />
                    </div>
                  </div>
                </div>
              </>
            )}

            {!isHeadServant && (
              <>
                <div className="sm:col-span-2">
                  <AvatarUploadField
                    value={avatarUrl}
                    name={servant.name}
                    onChange={setAvatarUrl}
                  />
                </div>
                {servant.email && (
                  <div className="sm:col-span-2 p-3 rounded-xl bg-[#FAF7F2] border border-[#EAE0D5] flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[#2C1813] flex items-center gap-1.5">
                      <Mail className="w-3.5 h-3.5 text-[#A46714]" />
                      البريد الإلكتروني المسجل (بإدارة أمين الفصل):
                    </span>
                    <span className="font-mono text-[#7A1523] font-bold" dir="ltr">
                      {servant.email}
                    </span>
                  </div>
                )}
              </>
            )}

            {/* Phone */}
            <div>
              <label className="block text-xs font-bold text-[#2C1813] mb-1.5 flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-[#A46714]" />
                رقم الهاتف الشخصي (المحمول والواتساب):
              </label>
              <input
                type="text"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-[#EAE0D5] rounded-xl focus:outline-hidden focus:ring-2 focus:ring-[#7A1523] font-mono bg-[#FAF7F2] text-[#2C1813]"
              />
            </div>

            {/* Confession Father */}
            <div>
              <label className="block text-xs font-bold text-[#2C1813] mb-1.5 flex items-center gap-1.5">
                <Church className="w-3.5 h-3.5 text-[#A46714]" />
                أب الاعتراف:
              </label>
              <input
                type="text"
                required
                value={confessionFather}
                onChange={(e) => setConfessionFather(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-[#EAE0D5] rounded-xl focus:outline-hidden focus:ring-2 focus:ring-[#7A1523] bg-[#FAF7F2] text-[#2C1813]"
              />
            </div>

            {/* Profession / College */}
            <div>
              <label className="block text-xs font-bold text-[#2C1813] mb-1.5 flex items-center gap-1.5">
                <Briefcase className="w-3.5 h-3.5 text-[#A46714]" />
                المهنة / الكلية وجهة العمل:
              </label>
              <input
                type="text"
                required
                value={jobOrCollege}
                onChange={(e) => setJobOrCollege(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-[#EAE0D5] rounded-xl focus:outline-hidden focus:ring-2 focus:ring-[#7A1523] bg-[#FAF7F2] text-[#2C1813]"
              />
            </div>

            {/* Address */}
            <div>
              <label className="block text-xs font-bold text-[#2C1813] mb-1.5 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#A46714]" />
                العنوان ومحل الإقامة السكني:
              </label>
              <input
                type="text"
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-[#EAE0D5] rounded-xl focus:outline-hidden focus:ring-2 focus:ring-[#7A1523] bg-[#FAF7F2] text-[#2C1813]"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-[#EAE0D5] flex items-center justify-between">
            <span className="text-[11px] text-[#755953]">
              * يتم الحفظ مباشرة في قاعدة بيانات التطبيق
            </span>

            <button
              type="submit"
              disabled={isSaving}
              className="px-6 py-2.5 bg-[#7A1523] hover:bg-[#620F1B] disabled:opacity-60 text-white rounded-xl text-xs font-bold transition-colors flex items-center gap-2 shadow-xs"
            >
              <Save className="w-4 h-4 text-[#F5C542]" />
              {isSaving ? 'جاري الحفظ...' : 'حفظ التعديلات وإرسال الإشعار'}
            </button>
          </div>
        </form>
      </div>

      {/* History of changes made by this servant */}
      <div className="bg-white rounded-2xl p-6 border border-[#EAE0D5] shadow-xs space-y-3">
        <h2 className="text-sm font-bold text-[#7A1523] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-[#A46714]" />
          سجل تعديلاتك المرسلة لأمانة الخدمة ({myRecentLogs.length})
        </h2>

        {myRecentLogs.length === 0 ? (
          <p className="text-xs text-[#755953] py-3 text-center">
            لم تسجل أي تعديلات شخصية حتى الآن.
          </p>
        ) : (
          <div className="space-y-2">
            {myRecentLogs.map((log) => (
              <div
                key={log.id}
                className="p-3 rounded-xl border border-[#EAE0D5] bg-[#FAF7F2] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs"
              >
                <div>
                  <span className="font-bold text-[#2C1813]">عدّلت {log.changedField}:</span>
                  <span className="text-[#755953] mx-1 line-through font-mono">{log.oldValue}</span>
                  <span className="text-[#A46714]">←</span>
                  <span className="text-[#7A1523] font-bold font-mono mx-1">{log.newValue}</span>
                </div>
                <div className="flex items-center gap-2 text-[11px] text-[#755953] font-mono">
                  <span>{log.timestamp}</span>
                  <span>·</span>
                  <span className={log.isReadByHead ? 'text-emerald-700 font-sans' : 'text-[#A46714] font-sans'}>
                    {log.isReadByHead ? 'تم اطلاع أمين الفصل' : 'بانتظار اطلاع أمين الفصل'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Account and Session Controls */}
      <div className="bg-white rounded-2xl p-6 border border-[#EAE0D5] shadow-xs space-y-4">
        <h2 className="text-sm font-bold text-[#7A1523] flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#A46714]" />
          إدارة الجلسة وأمان الحساب
        </h2>
        <p className="text-xs text-[#755953]">
          يمكنك تسجيل الخروج من هذا الجهاز أو استعادة البيانات التجريبية الافتراضية للتطبيق في أي وقت.
        </p>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => setConfirmAction('logout')}
            className="px-4 py-2.5 rounded-xl border border-red-200 text-red-700 bg-red-50 hover:bg-red-100 text-xs font-bold flex items-center gap-2 transition-colors shadow-2xs"
          >
            <LogOut className="w-4 h-4" />
            <span>تسجيل الخروج من الحساب</span>
          </button>

          {isHeadOrAssistant && (
            <button
              type="button"
              onClick={() => setConfirmAction('reset')}
              className="px-4 py-2.5 rounded-xl border border-[#D4AF37] text-[#8C6B14] bg-[#FAF4EB] hover:bg-[#F3E7D3] text-xs font-bold flex items-center gap-2 transition-colors shadow-2xs"
            >
              <RefreshCw className="w-4 h-4" />
              <span>استعادة البيانات الافتراضية</span>
            </button>
          )}
        </div>

        {confirmAction && (
          <div className="p-3.5 rounded-xl bg-[#FAF6EE] border border-[#D4AF37] flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="font-bold text-[#2C1813]">
              {confirmAction === 'logout'
                ? 'هل أنت متأكد من تسجيل الخروج من التطبيق؟'
                : 'تحذير: سيتم إعادة تعيين كافة البيانات لجميع المستخدمين إلى الحالة الافتراضية. هل تريد المتابعة؟'}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (confirmAction === 'logout') logout();
                  else resetToDefaultData();
                  setConfirmAction(null);
                }}
                className="px-3 py-1.5 rounded-lg bg-[#7A1523] text-white font-bold"
              >
                تأكيد
              </button>
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="px-3 py-1.5 rounded-lg bg-white border border-[#EAE0D5] text-[#614943] font-bold"
              >
                إلغاء
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
