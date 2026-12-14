import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Student } from '../../types';
import { formatWhatsAppUrl } from '../../utils/phoneHelper';
import { Avatar } from '../common/Avatar';
import { User, Phone, MapPin, Send, AlertCircle, CheckCircle2, Clock, XCircle, FileEdit, MessageCircle, LogOut } from 'lucide-react';

export const StudentProfile: React.FC = () => {
  const { currentUser, submitChangeRequest, changeRequests, servants, logout } = useApp();
  const student = currentUser as Student;

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [fieldToChange, setFieldToChange] = useState('رقم تليفون الأب');
  const [requestedValue, setRequestedValue] = useState('');
  const [description, setDescription] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Find requests by this student
  const studentRequests = changeRequests.filter((r) => r.studentId === student.id);

  // Helper to determine current value for chosen field
  const getCurrentFieldValue = (field: string) => {
    switch (field) {
      case 'رقم تليفون الأب':
        return student.parentPhone;
      case 'رقم تليفون الأم':
        return student.motherPhone;
      case 'العنوان السكني':
        return student.address;
      case 'تاريخ الميلاد':
        return student.birthDate || 'غير مسجل';
      case 'الاسم بالكامل':
        return student.name;
      case 'السنة الدراسية':
        return student.grade === 'first_primary' ? 'السنة الأولى (أولى ابتدائي)' : 'السنة الثانية (ثانية ابتدائي)';
      case 'النوع (ولد / بنت)':
        return student.gender === 'boy' ? 'ولد (بنين)' : 'بنت (بنات)';
      case 'ملاحظات صحية وحساسية':
        return student.healthNotes;
      default:
        return '';
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!requestedValue.trim() || !description.trim()) return;

    submitChangeRequest({
      fieldToChange,
      oldValue: getCurrentFieldValue(fieldToChange),
      requestedValue: requestedValue.trim(),
      description: description.trim(),
    });

    setSuccessMsg('تم إرسال طلب تعديل البيانات بنجاح إلى أمين الفصل ومساعد أمين الفصل لمراجعته.');
    setRequestedValue('');
    setDescription('');
    setIsFormOpen(false);

    setTimeout(() => {
      setSuccessMsg('');
    }, 6000);
  };

  return (
    <div className="w-full max-w-4xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-6 animate-in fade-in overflow-x-hidden">
      {/* Top Banner */}
      <div className="bg-white rounded-3xl p-6 border border-[#EAE0D5] shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-4 text-center sm:text-right">
          <Avatar
            src={student.avatarUrl}
            name={student.name}
            className="w-16 h-16 rounded-2xl bg-[#FAF6EE] border-2 border-[#D4AF37] text-[#7A1523] text-2xl shadow-xs ring-2 ring-[#7A1523]/10"
          />
          <div>
            <h1 className="text-xl font-bold text-[#2C1813]">{student.name}</h1>
            <p className="text-xs text-[#7A1523] font-bold">{student.className}</p>
            <div className="flex items-center gap-2 text-xs text-[#755953] mt-1">
              <span className="text-[#A46714] font-black">⭐ {student.totalPoints} نقطة</span>
            </div>
          </div>
        </div>

        <button
          onClick={() => setIsFormOpen(!isFormOpen)}
          className="px-4 py-2.5 bg-[#7A1523] hover:bg-[#620F1B] text-white rounded-xl font-bold text-xs transition-colors flex items-center gap-2 shadow-xs shrink-0"
        >
          <FileEdit className="w-4 h-4 text-[#F5C542]" />
          {isFormOpen ? 'إلغاء الطلب' : 'تقديم طلب تعديل في البيانات'}
        </button>
      </div>

      {successMsg && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Change Request Form Accordion */}
      {isFormOpen && (
        <div className="bg-[#FAF6EE] border border-[#D4AF37]/50 rounded-2xl p-6 shadow-xs space-y-4 animate-in slide-in-from-top-3">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 text-[#A46714] shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-bold text-[#7A1523]">
                طلب تعديل بيانات المخدوم (المراجعة والاعتماد بواسطة أمين الفصل ومساعده)
              </h3>
              <p className="text-xs text-[#755953] mt-0.5 leading-relaxed">
                لو لاحظت أي خطأ في رقم الهاتف، العنوان، أو غيره، اكتب البيانات الصحيحة مع الوصف وسبب التعديل. لا تتغير البيانات مباشرة إلا بعد موافقة أمين الفصل أو مساعد أمين الفصل لضمان دقة السجلات الكنسية.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4 pt-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#2C1813] mb-1.5">
                  البيان المراد تعديله:
                </label>
                <select
                  value={fieldToChange}
                  onChange={(e) => setFieldToChange(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-[#EAE0D5] rounded-xl bg-white focus:outline-hidden focus:ring-2 focus:ring-[#7A1523] text-[#2C1813]"
                >
                  <option value="رقم تليفون الأب">رقم تليفون الأب (ولي الأمر)</option>
                  <option value="رقم تليفون الأم">رقم تليفون الأم</option>
                  <option value="العنوان السكني">العنوان السكني</option>
                  <option value="تاريخ الميلاد">تاريخ الميلاد</option>
                  <option value="الاسم بالكامل">الاسم بالكامل</option>
                  <option value="السنة الدراسية">السنة الدراسية (أولى أو ثانية)</option>
                  <option value="النوع (ولد / بنت)">النوع (ولد / بنت)</option>
                  <option value="ملاحظات صحية وحساسية">ملاحظات صحية أو حساسية</option>
                  <option value="أخرى">بيان آخر</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#2C1813] mb-1.5">
                  القيمة المسجلة حالياً:
                </label>
                <input
                  type="text"
                  disabled
                  value={getCurrentFieldValue(fieldToChange)}
                  className="w-full px-3 py-2 text-xs border border-[#EAE0D5] bg-[#FAF7F2] text-[#755953] rounded-xl cursor-not-allowed font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#2C1813] mb-1.5">
                القيمة الجديدة الصحيحة:
              </label>
              <input
                type="text"
                required
                placeholder="اكتب الرقم أو العنوان أو الاسم الجديد الصحيح..."
                value={requestedValue}
                onChange={(e) => setRequestedValue(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-[#EAE0D5] rounded-xl focus:outline-hidden focus:ring-2 focus:ring-[#7A1523] bg-white text-[#2C1813]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#2C1813] mb-1.5">
                وصف وسبب طلب التعديل (Description):
              </label>
              <textarea
                required
                rows={3}
                placeholder="اكتب توضيحاً لأمين الفصل ومساعده: مثلاً نقلنا السكن، تغيير خط الهاتف، تصحيح خطأ إملائي..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-[#EAE0D5] rounded-xl focus:outline-hidden focus:ring-2 focus:ring-[#7A1523] bg-white text-[#2C1813]"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="px-4 py-2 text-xs text-[#755953] hover:text-[#2C1813]"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-[#7A1523] hover:bg-[#620F1B] text-white rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 shadow-xs"
              >
                <Send className="w-3.5 h-3.5 text-[#F5C542]" />
                إرسال الطلب للمراجعة
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Profile Details Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Personal & Family Information */}
        <div className="bg-white rounded-2xl p-6 border border-[#EAE0D5] shadow-xs space-y-4">
          <h2 className="text-sm font-bold text-[#7A1523] flex items-center gap-2 pb-2 border-b border-[#EAE0D5]">
            <User className="w-4 h-4 text-[#A46714]" />
            البيانات الشخصية والعائلية
          </h2>

          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between py-1.5 border-b border-[#EAE0D5]">
              <span className="text-[#755953] font-medium">الاسم الرباعي:</span>
              <span className="text-[#2C1813] font-bold">{student.name}</span>
            </div>

            <div className="flex items-center justify-between py-1.5 border-b border-[#EAE0D5]">
              <span className="text-[#755953] font-medium">السنة الدراسية:</span>
              <span className="text-[#7A1523] font-bold bg-[#FAF6EE] px-2 py-0.5 rounded-lg border border-[#EADCCE]">
                {student.grade === 'first_primary' ? 'السنة الأولى (أولى ابتدائي)' : 'السنة الثانية (ثانية ابتدائي)'}
              </span>
            </div>

            <div className="flex items-center justify-between py-1.5 border-b border-[#EAE0D5]">
              <span className="text-[#755953] font-medium">النوع:</span>
              <span className={`font-bold px-2 py-0.5 rounded-lg border ${
                student.gender === 'boy'
                  ? 'bg-blue-50 text-[#1E5E9C] border-blue-200'
                  : 'bg-rose-50 text-[#A82046] border-rose-200'
              }`}>
                {student.gender === 'boy' ? 'ولد (بنين) 👦' : 'بنت (بنات) 👧'}
              </span>
            </div>

            <div className="flex items-center justify-between py-1.5 border-b border-[#EAE0D5]">
              <span className="text-[#755953] font-medium">الفصل ومجموعة الخدمة:</span>
              <span className="text-[#2C1813] font-semibold">{student.className}</span>
            </div>

            <div className="flex items-center justify-between py-1.5 border-b border-[#EAE0D5]">
              <span className="text-[#755953] font-medium">تاريخ الميلاد والعمر:</span>
              <span className="text-[#2C1813] font-mono">
                {student.birthDate
                  ? `${student.birthDate} (${student.age} سنوات)`
                  : 'غير مسجل'}
              </span>
            </div>

            <div className="flex items-center justify-between py-1.5">
              <span className="text-[#755953] font-medium">الرتبة الكنسية:</span>
              <span className="text-[#7A1523] font-bold bg-[#FAF6EE] px-2 py-0.5 rounded-lg border border-[#EADCCE]">
                {student.deaconOrChoir}
              </span>
            </div>
          </div>
        </div>

        {/* Contact & Servants Directory */}
        <div className="bg-white rounded-2xl p-6 border border-[#EAE0D5] shadow-xs space-y-4">
          <h2 className="text-sm font-bold text-[#7A1523] flex items-center gap-2 pb-2 border-b border-[#EAE0D5]">
            <Phone className="w-4 h-4 text-[#A46714]" />
            بيانات التواصل ودليل خدّام الفصل
          </h2>

          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between py-1.5 border-b border-[#EAE0D5]">
              <span className="text-[#755953] font-medium">هاتف الأب (المسجل):</span>
              <span className="text-[#2C1813] font-mono font-bold">{student.parentPhone}</span>
            </div>

            <div className="flex items-center justify-between py-1.5 border-b border-[#EAE0D5]">
              <span className="text-[#755953] font-medium">هاتف الأم:</span>
              <span className="text-[#2C1813] font-mono font-bold">{student.motherPhone}</span>
            </div>

            <div className="py-1.5 border-b border-[#EAE0D5]">
              <span className="text-[#755953] font-medium block mb-1">العنوان السكني:</span>
              <div className="flex items-start gap-1 text-[#2C1813]">
                <MapPin className="w-3.5 h-3.5 text-[#A46714] shrink-0 mt-0.5" />
                <span>{student.address}</span>
              </div>
            </div>

            {/* Servants Contact List for Student & Parents */}
            <div className="pt-2 space-y-3">
              <div>
                <span className="text-xs font-bold text-[#2C1813] block mb-1">
                  أرقام تليفونات خدّام الأسرة:
                </span>
                <p className="text-[11px] text-[#755953] leading-relaxed mb-2">
                  أرقام هواتف الخدام متاحة لكم ولأولادنا في أي وقت لو محتاجين يسألوا عن أي حاجة:
                </p>
              </div>

              {/* All Servants equal and available */}
              <div className="space-y-2">
                {servants.map((srv) => (
                  <div
                    key={srv.id}
                    className="p-3 rounded-xl border border-[#EAE0D5] bg-[#FAF7F2] hover:bg-[#FAF4EB] transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-[#2C1813] text-sm">{srv.name}</span>
                        <span className="px-2 py-0.5 rounded bg-[#FAF4EB] text-[#7A1523] border border-[#EADBCE] text-[10px] font-bold">
                          خادم بأسرة الملاك ميخائيل
                        </span>
                      </div>
                      <span className="text-[11px] font-mono font-bold text-[#A46714] block mt-1">{srv.phone}</span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 pt-1 sm:pt-0">
                      <a
                        href={`tel:${srv.phone}`}
                        className="flex-1 sm:flex-none py-1.5 px-3 bg-white hover:bg-[#FAF4EB] text-[#7A1523] border border-[#EADBCE] rounded-lg font-bold text-[11px] flex items-center justify-center gap-1 transition-colors shadow-2xs"
                        title="اتصال هاتفي"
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
                            className="flex-1 sm:flex-none py-1.5 px-3 bg-[#7A1523] hover:bg-[#620F1B] text-white rounded-lg font-bold text-[11px] flex items-center justify-center gap-1 transition-colors shadow-2xs"
                            title="محادثة واتساب"
                          >
                            <MessageCircle className="w-3 h-3 text-[#F5C542]" />
                            واتساب
                          </a>
                        ) : null;
                      })()}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Previous Change Requests Status */}
      <div className="bg-white rounded-2xl p-6 border border-[#EAE0D5] shadow-xs space-y-4">
        <h2 className="text-sm font-bold text-[#7A1523] flex items-center gap-2">
          <Clock className="w-4 h-4 text-[#A46714]" />
          طلبات التعديل السابقة لمخدومك ({studentRequests.length})
        </h2>

        {studentRequests.length === 0 ? (
          <p className="text-xs text-[#755953] py-3 text-center">
            لم تقم بتقديم أي طلب تعديل بيانات سابق.
          </p>
        ) : (
          <div className="space-y-3">
            {studentRequests.map((req) => (
              <div
                key={req.id}
                className="p-4 rounded-xl border border-[#EAE0D5] bg-[#FAF7F2] text-xs space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-[#2C1813]">تعديل: {req.fieldToChange}</span>
                    <span className="text-[#755953]">·</span>
                    <span className="text-[#755953] font-mono text-[11px]">{req.requestedAt}</span>
                  </div>

                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold flex items-center gap-1 ${
                      req.status === 'approved'
                        ? 'bg-emerald-100 text-emerald-800'
                        : req.status === 'rejected'
                        ? 'bg-red-100 text-red-800'
                        : 'bg-[#FAF6EE] text-[#A46714] border border-[#D4AF37]/40'
                    }`}
                  >
                    {req.status === 'approved' && <CheckCircle2 className="w-3 h-3" />}
                    {req.status === 'rejected' && <XCircle className="w-3 h-3" />}
                    {req.status === 'pending' && <Clock className="w-3 h-3" />}
                    {req.status === 'approved'
                      ? 'تمت الموافقة وتحديث البيانات'
                      : req.status === 'rejected'
                      ? 'مرفوض'
                      : 'قيد المراجعة لدى أمين الفصل ومساعده'}
                  </span>
                </div>

                <p className="text-[#755953]">
                  <strong className="text-[#2C1813]">الوصف المرسل:</strong> {req.description}
                </p>

                <div className="flex items-center gap-2 text-[11px] text-[#755953] pt-1">
                  <span>القيمة المطلوبة: <span className="font-mono font-bold text-[#2C1813]">{req.requestedValue}</span></span>
                  {req.reviewedBy && (
                    <>
                      <span>·</span>
                      <span>المراجع: {req.reviewedBy}</span>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Account and Session Controls */}
      <div className="bg-white rounded-2xl p-6 border border-[#EAE0D5] shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-bold text-[#7A1523]">تسجيل الخروج من الحساب</h2>
          <p className="text-xs text-[#755953] mt-0.5">
            إنهاء الجلسة الحالية وإغلاق حسابك على هذا الجهاز بأمان.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={() => logout()}
            className="px-4 py-2.5 rounded-xl border border-red-200 text-red-700 bg-red-50 hover:bg-red-100 text-xs font-bold flex items-center gap-2 transition-colors shadow-2xs shrink-0"
          >
            <LogOut className="w-4 h-4" />
            <span>تسجيل الخروج</span>
          </button>
        </div>
      </div>
    </div>
  );
};
