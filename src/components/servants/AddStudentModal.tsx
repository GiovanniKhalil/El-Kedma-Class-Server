import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { GradeLevel, Gender } from '../../types';
import { UserPlus, X, Check, ShieldCheck, Sparkles, Phone, Church } from 'lucide-react';
import { AvatarUploadField } from '../common/Avatar';

interface AddStudentModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultGrade?: GradeLevel;
}

export const AddStudentModal: React.FC<AddStudentModalProps> = ({
  isOpen,
  onClose,
  defaultGrade = 'first_primary',
}) => {
  const { addStudent, servants } = useApp();

  const [name, setName] = useState('');
  const [grade, setGrade] = useState<GradeLevel>(defaultGrade);
  const [gender, setGender] = useState<Gender>('boy');
  const [className, setClassName] = useState('فصل أولى - الملاك ميخائيل');
  const [birthDate, setBirthDate] = useState('2019-03-15');
  const [parentPhone, setParentPhone] = useState('');
  const [motherPhone, setMotherPhone] = useState('');
  const [address, setAddress] = useState('المعراج العلوي - المعادي');
  const [deaconOrChoir, setDeaconOrChoir] = useState<'شماس' | 'كورال' | 'شماس وكورال' | 'لا يوجد'>('لا يوجد');
  const [servantInCharge, setServantInCharge] = useState(servants[0]?.name || 'خادم الأسرة');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [healthNotes, setHealthNotes] = useState('');
  const [spiritualNotes, setSpiritualNotes] = useState('');
  
  // Login credentials
  const [customUsername, setCustomUsername] = useState('');
  const [temporaryPassword, setTemporaryPassword] = useState('Student@2026');

  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  if (!isOpen) return null;

  // Auto suggest username based on phone or name
  const suggestedUsername = customUsername.trim() || (
    parentPhone.trim()
      ? `std.${parentPhone.trim().slice(-4)}`
      : name.trim()
      ? `${name.trim().split(' ')[0]}.${Math.floor(100 + Math.random() * 900)}`
      : 'student'
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!name.trim()) {
      setErrorMsg('يرجى إدخال اسم المخدوم بالكامل');
      return;
    }
    if (!parentPhone.trim() || parentPhone.trim().length < 8) {
      setErrorMsg('يرجى إدخال رقم تليفون صحيح لولي الأمر (الأب أو الأم)');
      return;
    }

    try {
      const createdStudent = addStudent({
        name: name.trim(),
        grade,
        gender,
        className: className.trim() || (grade === 'first_primary' ? 'فصل أولى - الملاك ميخائيل' : 'فصل ثانية - الملاك ميخائيل'),
        birthDate,
        parentPhone: parentPhone.trim(),
        motherPhone: motherPhone.trim(),
        address: address.trim(),
        deaconOrChoir,
        servantInCharge,
        avatarUrl,
        healthNotes: healthNotes.trim(),
        spiritualNotes: spiritualNotes.trim(),
        username: suggestedUsername,
        temporaryPassword: temporaryPassword.trim() || 'Student@2026',
      });

      setSuccessMsg(`تمت إضافة المخدوم "${createdStudent.name}" بنجاح، وتم إنشاء حساب الدخول باسم: ${suggestedUsername}`);
      setTimeout(() => {
        setSuccessMsg('');
        // reset form
        setName('');
        setParentPhone('');
        setMotherPhone('');
        setAvatarUrl('');
        setHealthNotes('');
        setSpiritualNotes('');
        setCustomUsername('');
        onClose();
      }, 1500);
    } catch (err: any) {
      setErrorMsg(err.message || 'حدث خطأ أثناء إضافة المخدوم');
    }
  };

  return (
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
              <h2 className="text-base sm:text-lg font-black text-[#2C1813]">إضافة مخدوم جديد بالأسرة</h2>
              <p className="text-xs text-[#755953]">
                تسجيل بيانات الطفل كاملة وإنشاء حساب الدخول الموحد تلقائياً
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5 text-right flex-1 text-xs">
          {successMsg ? (
            <div className="py-10 text-center space-y-3">
              <div className="w-14 h-14 bg-emerald-100 text-emerald-700 rounded-full flex items-center justify-center mx-auto">
                <Check className="w-8 h-8" />
              </div>
              <h3 className="text-base font-extrabold text-emerald-800">{successMsg}</h3>
              <p className="text-slate-500 text-xs">تم حفظ السجل وتحديث قائمة المخدومين في التطبيق.</p>
            </div>
          ) : (
            <>
              {errorMsg && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl font-bold">
                  {errorMsg}
                </div>
              )}

              {/* Section 1: Basic Information */}
              <div className="space-y-3">
                <h3 className="font-bold text-[#7A1523] flex items-center gap-1.5 text-xs pb-1 border-b border-[#EAE0D5]">
                  <Sparkles className="w-3.5 h-3.5 text-[#A46714]" />
                  البيانات الشخصية والمرحلة الدراسية
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">اسم المخدوم ثلاثي أو رباعي *</label>
                    <input
                      type="text"
                      required
                      placeholder="مثال: ديفيد يوسف رزق الله"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#7A1523] focus:outline-hidden"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">المرحلة الدراسية *</label>
                    <select
                      value={grade}
                      onChange={(e) => {
                        const newGrade = e.target.value as GradeLevel;
                        setGrade(newGrade);
                        setClassName(
                          newGrade === 'first_primary'
                            ? 'فصل أولى - الملاك ميخائيل'
                            : 'فصل ثانية - الملاك ميخائيل'
                        );
                      }}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#7A1523] focus:outline-hidden bg-white"
                    >
                      <option value="first_primary">الصف الأول الابتدائي (أولى ابتدائي)</option>
                      <option value="second_primary">الصف الثاني الابتدائي (ثانية ابتدائي)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">النوع (بنين أو بنات) *</label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setGender('boy')}
                        className={`py-2 px-3 rounded-xl font-bold flex items-center justify-center gap-1.5 border transition-all ${
                          gender === 'boy'
                            ? 'bg-blue-600 text-white border-blue-600 shadow-2xs'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        👦 ولد (بنين)
                      </button>
                      <button
                        type="button"
                        onClick={() => setGender('girl')}
                        className={`py-2 px-3 rounded-xl font-bold flex items-center justify-center gap-1.5 border transition-all ${
                          gender === 'girl'
                            ? 'bg-rose-600 text-white border-rose-600 shadow-2xs'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        👧 بنت (بنات)
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">اسم الفصل في الخدمة</label>
                    <input
                      type="text"
                      value={className}
                      onChange={(e) => setClassName(e.target.value)}
                      placeholder="فصل أولى أ - الملاك ميخائيل"
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#7A1523] focus:outline-hidden"
                    />
                  </div>
                </div>

                <AvatarUploadField
                  value={avatarUrl}
                  name={name}
                  onChange={setAvatarUrl}
                />
              </div>

              {/* Section 2: Contact & Birthday */}
              <div className="space-y-3">
                <h3 className="font-bold text-[#7A1523] flex items-center gap-1.5 text-xs pb-1 border-b border-[#EAE0D5]">
                  <Phone className="w-3.5 h-3.5 text-[#A46714]" />
                  بيانات التواصل وتاريخ الميلاد
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      رقم هاتف الأب / ولي الأمر (مهم للدخول) *
                    </label>
                    <input
                      type="tel"
                      required
                      placeholder="012xxxxxxxx"
                      value={parentPhone}
                      onChange={(e) => setParentPhone(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono focus:ring-2 focus:ring-[#7A1523] focus:outline-hidden"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">رقم هاتف الأم (اختياري)</label>
                    <input
                      type="tel"
                      placeholder="010xxxxxxxx"
                      value={motherPhone}
                      onChange={(e) => setMotherPhone(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono focus:ring-2 focus:ring-[#7A1523] focus:outline-hidden"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">تاريخ الميلاد</label>
                    <input
                      type="date"
                      value={birthDate}
                      onChange={(e) => setBirthDate(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono focus:ring-2 focus:ring-[#7A1523] focus:outline-hidden"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">عنوان السكن بالتفصيل</label>
                    <input
                      type="text"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="شارع النصر - المعراج العلوي"
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#7A1523] focus:outline-hidden"
                    />
                  </div>
                </div>
              </div>

              {/* Section 3: Ecclesiastical & Pastoral */}
              <div className="space-y-3">
                <h3 className="font-bold text-[#7A1523] flex items-center gap-1.5 text-xs pb-1 border-b border-[#EAE0D5]">
                  <Church className="w-3.5 h-3.5 text-[#A46714]" />
                  البيانات الكنسية والافتقاد
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">الرتبة الكنسية / الأنشطة</label>
                    <select
                      value={deaconOrChoir}
                      onChange={(e) => setDeaconOrChoir(e.target.value as any)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#7A1523] focus:outline-hidden bg-white"
                    >
                      <option value="لا يوجد">لا يوجد</option>
                      <option value="شماس">شماس ✝️</option>
                      <option value="كورال">كورال 🎵</option>
                      <option value="شماس وكورال">شماس وكورال ✝️🎵</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">الخادم المسؤول عن الافتقاد</label>
                    <select
                      value={servantInCharge}
                      onChange={(e) => setServantInCharge(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#7A1523] focus:outline-hidden bg-white"
                    >
                      {servants.map((srv) => (
                        <option key={srv.id} value={srv.name}>
                          {srv.name} ({srv.title})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">ملاحظات صحية أو حساسية</label>
                    <input
                      type="text"
                      value={healthNotes}
                      onChange={(e) => setHealthNotes(e.target.value)}
                      placeholder="حساسية صدر، حساسية فراولة، سليم..."
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#7A1523] focus:outline-hidden"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">ملاحظات روحية وسلوكية</label>
                    <input
                      type="text"
                      value={spiritualNotes}
                      onChange={(e) => setSpiritualNotes(e.target.value)}
                      placeholder="يحب الترانيم، يحتاج تشجيع في الحضور..."
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#7A1523] focus:outline-hidden"
                    />
                  </div>
                </div>
              </div>

              {/* Section 4: Login Account (Username & Temp Password) */}
              <div className="bg-[#FAF6EE] p-4 rounded-2xl border border-[#D4AF37]/50 space-y-3">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#7A1523]" />
                  <span className="font-bold text-[#7A1523]">حساب الدخول الموحد للطفل وأسرته</span>
                  <span className="text-[10px] bg-white border border-[#EADBCE] text-[#8C6B14] px-2 py-0.5 rounded-full font-bold">
                    دخول مرن من أي جهاز
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-[#2C1813] mb-1">
                      اسم المستخدم المقترح (Username)
                    </label>
                    <input
                      type="text"
                      value={customUsername}
                      onChange={(e) => setCustomUsername(e.target.value)}
                      placeholder={`تلقائي: ${suggestedUsername}`}
                      className="w-full px-3 py-2 border border-[#EADCCE] bg-white rounded-xl font-mono focus:ring-2 focus:ring-[#7A1523] focus:outline-hidden"
                    />
                    <span className="text-[10px] text-slate-500 mt-0.5 block">
                      سيستخدمه الطالب أو ولي الأمر عند تسجيل الدخول
                    </span>
                  </div>

                  <div>
                    <label className="block font-bold text-[#2C1813] mb-1">
                      كلمة المرور المؤقتة لأول مرة
                    </label>
                    <input
                      type="text"
                      value={temporaryPassword}
                      onChange={(e) => setTemporaryPassword(e.target.value)}
                      className="w-full px-3 py-2 border border-[#EADCCE] bg-white rounded-xl font-mono focus:ring-2 focus:ring-[#7A1523] focus:outline-hidden"
                    />
                    <span className="text-[10px] text-slate-500 mt-0.5 block">
                      سيُطلب منه تعيين كلمة سر جديدة خاصة به فور الدخول
                    </span>
                  </div>
                </div>
              </div>
            </>
          )}

          {!successMsg && (
            <div className="pt-3 border-t border-slate-200 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-100 font-bold"
              >
                إلغاء
              </button>

              <button
                type="submit"
                className="px-6 py-2.5 rounded-xl bg-[#7A1523] hover:bg-[#620F1B] text-white font-black flex items-center gap-2 shadow-xs transition-colors"
              >
                <UserPlus className="w-4 h-4" />
                <span>حفظ وإضافة المخدوم الآن</span>
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
};
