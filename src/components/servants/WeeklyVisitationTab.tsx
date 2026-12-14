import React, { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  WeeklyVisitationItem,
  ServantVisitationAssignment,
  VisitationStatus,
  Servant,
  Student,
} from '../../types';
import { formatWhatsAppUrl } from '../../utils/phoneHelper';
import { Avatar } from '../common/Avatar';
import {
  Users,
  Phone,
  MessageCircle,
  Shuffle,
  Search,
  Edit2,
  X,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';

const STATUS_CONFIG: Record<
  VisitationStatus,
  { label: string; bg: string; text: string; icon: string; border: string }
> = {
  pending: {
    label: 'في الانتظار',
    bg: 'bg-amber-50',
    text: 'text-amber-800',
    icon: '⏳',
    border: 'border-amber-200',
  },
  called: {
    label: 'تم الاتصال هاتفياً',
    bg: 'bg-emerald-50',
    text: 'text-emerald-800',
    icon: '📞',
    border: 'border-emerald-200',
  },
  visited: {
    label: 'تمت زيارة منزلية',
    bg: 'bg-blue-50',
    text: 'text-blue-800',
    icon: '🏡',
    border: 'border-blue-200',
  },
  no_answer: {
    label: 'اعتذار / لم يرد',
    bg: 'bg-slate-50',
    text: 'text-slate-700',
    icon: '📴',
    border: 'border-slate-200',
  },
  special_care: {
    label: 'يحتاج افتقاد خاص',
    bg: 'bg-rose-50',
    text: 'text-rose-800',
    icon: '⚠️',
    border: 'border-rose-200',
  },
};

export const WeeklyVisitationTab: React.FC = () => {
  const {
    currentUser,
    isHeadOrAssistant,
    isServant,
    servants,
    students,
    visitationSchedules,
    updateVisitationRecord,
    updateServantAssignments,
    autoDistributeStudents,
    resetVisitationStatuses,
  } = useApp();

  const currentServant = isServant ? (currentUser as Servant) : null;

  // Single fixed persistent visitation board (never tied to a rotating/expiring week)
  const activeSchedule = visitationSchedules[0];
  const activeBoard: WeeklyVisitationItem = activeSchedule?.weeks[0] || {
    id: 'vw-permanent',
    weekNumber: 1,
    date: 'جدول الافتقاد الثابت',
    notes: 'توزيع ثابت ومستمر لمتابعة وافتقاد مخدومي أسرة الملاك ميخائيل',
    assignments: servants.map((s) => ({
      servantId: s.id,
      servantName: s.name,
      studentIds: [],
    })),
    records: {},
  };

  const effectiveScheduleId = activeSchedule?.id || 'vis-permanent';
  const effectiveWeekId = activeBoard.id || 'vw-permanent';

  // Filters
  const [selectedServantFilter, setSelectedServantFilter] = useState<string>('all');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<string>('all');
  const [searchStudentQuery, setSearchStudentQuery] = useState('');

  // Editing assignments modal state
  const [editingServantId, setEditingServantId] = useState<string | null>(null);
  const [editAssignedStudentIds, setEditAssignedStudentIds] = useState<string[]>([]);

  // Inline confirmation banners
  const [confirmAutoDistribute, setConfirmAutoDistribute] = useState(false);
  const [confirmResetStatuses, setConfirmResetStatuses] = useState(false);

  const studentMap = useMemo(() => new Map(students.map((s) => [s.id, s])), [students]);

  // Map studentId -> servant who currently follows them (for clean 1-to-1 awareness)
  const studentToServantMap = useMemo(() => {
    const map = new Map<string, string>();
    activeBoard.assignments.forEach((asg) => {
      asg.studentIds.forEach((stId) => {
        if (studentMap.has(stId) && !map.has(stId)) {
          map.set(stId, asg.servantName || servants.find((s) => s.id === asg.servantId)?.name || '');
        }
      });
    });
    return map;
  }, [activeBoard.assignments, studentMap, servants]);

  // Accurate KPI counts derived strictly from currently assigned & existing students
  const uniqueAssignedStudentIds = useMemo(() => {
    const set = new Set<string>();
    activeBoard.assignments.forEach((asg) => {
      asg.studentIds.forEach((stId) => {
        if (studentMap.has(stId)) set.add(stId);
      });
    });
    return Array.from(set);
  }, [activeBoard.assignments, studentMap]);

  const totalAssignedCount = uniqueAssignedStudentIds.length;
  const unassignedCount = Math.max(0, students.length - totalAssignedCount);

  let calledCount = 0;
  let visitedCount = 0;
  let pendingCount = 0;
  let completedOrUpdatedCount = 0;

  uniqueAssignedStudentIds.forEach((stId) => {
    const status = activeBoard.records[stId]?.status || 'pending';
    if (status === 'called') calledCount += 1;
    else if (status === 'visited') visitedCount += 1;
    else if (status === 'pending') pendingCount += 1;
    if (status !== 'pending') completedOrUpdatedCount += 1;
  });

  // WhatsApp visitation helper
  const getVisitationWhatsAppLink = (phone: string, studentName: string) => {
    const msg = `سلام ونعمة يا فندم ✝️\nمن أسرة الملاك ميخائيل (أولى وثانية بمدارس أحد ماريوحنا بالمعراج)، نحب نطمئن على بطلنا ومخدومنا الغالي *${studentName}* وعلى الأسرة الكريمة كلها، ونؤكد على موعدنا الجمعة القادمة بقداس ومدارس الأحد! 💒 فرحتنا تكمل بوجودكم دائماً.`;
    return formatWhatsAppUrl(phone, msg) || '#';
  };

  // Current logged-in servant's fixed assignments (filtered to existing students)
  const myAssignment = currentServant
    ? activeBoard.assignments.find((a) => a.servantId === currentServant.id)
    : null;
  const myValidStudentIds = (myAssignment?.studentIds || []).filter((id) => studentMap.has(id));

  // Open edit assignments modal
  const handleOpenEditAssignments = (servantId: string) => {
    const asg = activeBoard.assignments.find((a) => a.servantId === servantId);
    setEditingServantId(servantId);
    setEditAssignedStudentIds(asg ? asg.studentIds.filter((id) => studentMap.has(id)) : []);
  };

  // Save edited assignments (ensures each chosen student moves cleanly to this servant)
  const handleSaveAssignments = () => {
    if (!editingServantId) return;
    const selectedSet = new Set(editAssignedStudentIds);
    const targetServant = servants.find((s) => s.id === editingServantId);

    const updatedOtherAssignments = activeBoard.assignments
      .filter((a) => a.servantId !== editingServantId)
      .map((a) => ({
        ...a,
        studentIds: a.studentIds.filter((id) => !selectedSet.has(id) && studentMap.has(id)),
      }));

    const updatedAssignments: ServantVisitationAssignment[] = [
      ...updatedOtherAssignments,
      {
        servantId: editingServantId,
        servantName: targetServant?.name || '',
        studentIds: editAssignedStudentIds,
      },
    ];

    updateServantAssignments(effectiveScheduleId, effectiveWeekId, updatedAssignments);
    setEditingServantId(null);
  };

  const normalizedQuery = searchStudentQuery.trim().toLowerCase();

  return (
    <div className="space-y-6 animate-in fade-in">
      {/* Header Banner */}
      <div className="bg-white rounded-3xl p-5 sm:p-7 border border-[#EAE0D5] shadow-xs flex flex-col gap-4 relative overflow-hidden">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
          <div className="space-y-1.5 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FAF4EB] text-[#7A1523] border border-[#EADBCE] text-xs font-bold">
              <Users className="w-3.5 h-3.5 text-[#C99718]" />
              <span>جدول الافتقاد والمتابعة الثابت · أسرة الملاك ميخائيل</span>
            </div>

            <h1 className="text-xl sm:text-2xl font-black text-[#2C1813]">
              متابعة وافتقاد مخدومي أولى وثانية ابتدائي
            </h1>

            <p className="text-xs sm:text-sm text-[#755953] leading-relaxed">
              توزيع ثابت ومستمر لكل خادم بمخدومين محددين للاطمئنان عليهم تليفونياً وبالزيارات المنزلية، ولا يُحذف تلقائياً — ويمكن لأمين الفصل أو مساعده التوزيع أو التعديل في أي وقت.
            </p>
          </div>

          {/* Action Buttons for Head / Assistant */}
          {isHeadOrAssistant && (
            <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
              <button
                type="button"
                disabled={students.length === 0 || servants.length === 0}
                onClick={() => {
                  setConfirmResetStatuses(false);
                  setConfirmAutoDistribute(true);
                }}
                className="flex-1 md:flex-initial py-2.5 px-4 rounded-2xl bg-[#7A1523] text-white hover:bg-[#620F1B] disabled:opacity-50 disabled:cursor-not-allowed font-bold text-xs flex items-center justify-center gap-2 shadow-xs transition-colors"
                title="توزيع جميع المخدومين بالتساوي على الخدام"
              >
                <Shuffle className="w-4 h-4 text-[#F5C542]" />
                <span>توزيع تلقائي متوازن</span>
              </button>

              <button
                type="button"
                disabled={totalAssignedCount === 0 || completedOrUpdatedCount === 0}
                onClick={() => {
                  setConfirmAutoDistribute(false);
                  setConfirmResetStatuses(true);
                }}
                className="flex-1 md:flex-initial py-2.5 px-3.5 rounded-2xl bg-[#FAF4EB] text-[#7A1523] hover:bg-[#F2E8D8] disabled:opacity-50 disabled:cursor-not-allowed border border-[#EADBCE] font-bold text-xs flex items-center justify-center gap-2 shadow-2xs transition-all"
                title="تصفير حالات الافتقاد لبدء متابعة جديدة مع الإبقاء على نفس توزيع المخدومين"
              >
                <RotateCcw className="w-4 h-4 text-[#C99718]" />
                <span>تصفير حالات المتابعة</span>
              </button>
            </div>
          )}
        </div>

        {confirmAutoDistribute && (
          <div className="p-3.5 rounded-2xl bg-[#FAF6EE] border border-[#D4AF37] flex flex-wrap items-center justify-between gap-3 text-xs animate-in fade-in">
            <span className="font-bold text-[#2C1813]">
              هل تريد توزيع جميع مخدومي الأسرة ({students.length} مخدوم) بالتساوي والتوازن على الخدام ({servants.length} خادم)؟
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  autoDistributeStudents(effectiveScheduleId, effectiveWeekId);
                  setConfirmAutoDistribute(false);
                }}
                className="px-3.5 py-1.5 rounded-xl bg-[#7A1523] text-white font-bold"
              >
                تأكيد التوزيع
              </button>
              <button
                type="button"
                onClick={() => setConfirmAutoDistribute(false)}
                className="px-3.5 py-1.5 rounded-xl bg-white border border-[#EAE0D5] text-[#614943] font-bold"
              >
                إلغاء
              </button>
            </div>
          </div>
        )}

        {confirmResetStatuses && (
          <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 flex flex-wrap items-center justify-between gap-3 text-xs animate-in fade-in">
            <span className="font-bold text-[#2C1813]">
              سيتم إعادة جميع حالات الافتقاد إلى «في الانتظار» لبدء جولة متابعة جديدة مع الاحتفاظ بنفس توزيع الخدام الثابت. متابعة؟
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  resetVisitationStatuses(effectiveScheduleId, effectiveWeekId);
                  setConfirmResetStatuses(false);
                }}
                className="px-3.5 py-1.5 rounded-xl bg-[#7A1523] text-white font-bold"
              >
                تأكيد التصفير
              </button>
              <button
                type="button"
                onClick={() => setConfirmResetStatuses(false)}
                className="px-3.5 py-1.5 rounded-xl bg-white border border-[#EAE0D5] text-[#614943] font-bold"
              >
                إلغاء
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Coverage Overview & KPI Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Left: Coverage Card */}
        <div className="bg-white rounded-3xl p-4 sm:p-5 border border-[#EAE0D5] shadow-xs flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#8C6B14] flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#7A1523]" />
              <span>ملخص التوزيع الثابت</span>
            </span>
            <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold">
              جدول دائم
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="p-2.5 rounded-xl bg-[#FAF8F5] border border-[#EFE8DE]">
              <div className="text-[11px] text-[#755953]">عدد الخدام</div>
              <div className="text-base font-black text-[#2C1813]">{servants.length}</div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#FAF8F5] border border-[#EFE8DE]">
              <div className="text-[11px] text-[#755953]">إجمالي المخدومين</div>
              <div className="text-base font-black text-[#2C1813]">{students.length}</div>
            </div>
          </div>

          <div className="text-[11px] bg-[#FAF8F5] p-2.5 rounded-xl border border-[#EFE8DE] flex items-center justify-between">
            {unassignedCount > 0 ? (
              <span className="text-amber-800 font-bold">
                يوجد {unassignedCount} مخدوم غير موزعين بعد
              </span>
            ) : students.length > 0 ? (
              <span className="text-emerald-800 font-bold">
                تم توزيع جميع المخدومين بالكامل
              </span>
            ) : (
              <span className="text-[#755953]">
                أضف مخدومين أولاً لبدء التوزيع عليهم
              </span>
            )}
            {activeSchedule?.updatedAt && (
              <span className="text-[10px] text-[#8C6B14] font-mono">{activeSchedule.updatedAt}</span>
            )}
          </div>
        </div>

        {/* Right: Quick Stats KPIs */}
        <div className="lg:col-span-2 grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-white rounded-2xl p-4 border border-[#EAE0D5] shadow-2xs text-center flex flex-col justify-center">
            <div className="text-2xl font-black text-[#2C1813]">{totalAssignedCount}</div>
            <div className="text-xs text-[#705248] font-bold mt-0.5">مكلف بالافتقاد</div>
          </div>

          <div className="bg-emerald-50 rounded-2xl p-4 border border-emerald-200 shadow-2xs text-center flex flex-col justify-center">
            <div className="text-2xl font-black text-emerald-800">{calledCount}</div>
            <div className="text-xs text-emerald-700 font-bold mt-0.5">تم هاتفياً 📞</div>
          </div>

          <div className="bg-blue-50 rounded-2xl p-4 border border-blue-200 shadow-2xs text-center flex flex-col justify-center">
            <div className="text-2xl font-black text-blue-800">{visitedCount}</div>
            <div className="text-xs text-blue-700 font-bold mt-0.5">زيارة منزلية 🏡</div>
          </div>

          <div className="bg-amber-50 rounded-2xl p-4 border border-amber-200 shadow-2xs text-center flex flex-col justify-center">
            <div className="text-2xl font-black text-amber-800">{pendingCount}</div>
            <div className="text-xs text-amber-700 font-bold mt-0.5">في الانتظار ⏳</div>
          </div>
        </div>
      </div>

      {/* SPECIAL HIGHLIGHT: CURRENT LOGGED-IN SERVANT'S FIXED ASSIGNMENTS */}
      {currentServant && (
        <div className="bg-gradient-to-r from-[#FAF4EB] via-[#FFFBF4] to-[#FAF4EB] border-2 border-[#D4AF37]/50 rounded-3xl p-5 sm:p-6 shadow-xs relative overflow-hidden">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4 pb-3 border-b border-[#EADBCE]">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-[#7A1523] text-white flex items-center justify-center font-bold shadow-2xs text-lg">
                ✨
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-black text-[#2C1813]">
                  تكليفات افتقادك الثابتة يا {currentServant.name}
                </h2>
                <p className="text-xs text-[#705248]">
                  مكلف بافتقاد ومتابعة{' '}
                  <strong className="text-[#7A1523]">{myValidStudentIds.length} مخدومين</strong>{' '}
                  بشكل مستمر
                </p>
              </div>
            </div>

            <div className="text-xs font-bold text-[#8C6B14] bg-white px-3 py-1.5 rounded-xl border border-[#EAE0D5] shadow-2xs">
              تحديث الحالة يُحفظ تلقائياً ويظهر لأمين الفصل ومساعده
            </div>
          </div>

          {myValidStudentIds.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {myValidStudentIds.map((stId) => {
                const student = studentMap.get(stId);
                if (!student) return null;
                const record = activeBoard.records[stId] || {
                  studentId: stId,
                  servantId: currentServant.id,
                  status: 'pending' as VisitationStatus,
                };
                const statusInfo = STATUS_CONFIG[record.status] || STATUS_CONFIG.pending;

                return (
                  <div
                    key={stId}
                    className="bg-white rounded-2xl border border-[#EAE0D5] p-4 shadow-2xs flex flex-col justify-between gap-3 hover:border-[#D4AF37] transition-all"
                  >
                    <div className="flex items-start gap-3">
                      <Avatar
                        src={student.avatarUrl}
                        name={student.name}
                        className="w-12 h-12 rounded-xl bg-[#FAF6EE] border border-[#D4AF37] text-[#7A1523] text-base"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-start justify-between gap-1.5">
                          <h4 className="font-black text-sm text-[#2C1813] leading-snug break-words">
                            {student.name}
                          </h4>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-lg border flex items-center gap-1 shrink-0 ${statusInfo.bg} ${statusInfo.text} ${statusInfo.border}`}
                          >
                            <span>{statusInfo.icon}</span>
                            <span>{statusInfo.label}</span>
                          </span>
                        </div>

                        <p className="text-[11px] text-[#705248] mt-0.5">
                          {student.academicYear} · {student.className}
                        </p>

                        <div className="text-[11px] text-[#614943] mt-1 space-y-0.5 bg-[#FAF8F5] p-1.5 rounded-lg border border-[#EFE8DE]">
                          <div>
                            هاتف الأب:{' '}
                            <span className="font-mono font-bold text-[#2C1813]">
                              {student.parentPhone || 'غير مسجل'}
                            </span>
                          </div>
                          {student.motherPhone && (
                            <div>
                              هاتف الأم:{' '}
                              <span className="font-mono font-bold text-[#2C1813]">
                                {student.motherPhone}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Status Select & Quick Notes */}
                    <div className="space-y-2 pt-2 border-t border-[#F2EAE0]">
                      <div className="flex items-center gap-2">
                        <label className="text-[11px] font-bold text-[#2C1813] shrink-0">
                          حالة الافتقاد:
                        </label>
                        <select
                          value={record.status}
                          onChange={(e) =>
                            updateVisitationRecord(
                              effectiveScheduleId,
                              effectiveWeekId,
                              stId,
                              e.target.value as VisitationStatus,
                              record.notes
                            )
                          }
                          className="flex-1 min-h-[38px] py-1.5 px-2 text-xs rounded-xl border border-[#EAE0D5] bg-[#FAF8F5] font-semibold text-[#2C1813] focus:outline-hidden focus:ring-1 focus:ring-[#7A1523]"
                        >
                          <option value="pending">⏳ في الانتظار (لم يتم بعد)</option>
                          <option value="called">📞 تم الاتصال هاتفياً</option>
                          <option value="visited">🏡 تمت زيارة منزلية</option>
                          <option value="no_answer">📴 اعتذار / لم يرد</option>
                          <option value="special_care">⚠️ يحتاج افتقاد خاص</option>
                        </select>
                      </div>

                      <input
                        type="text"
                        defaultValue={record.notes || ''}
                        placeholder="اكتب ملاحظات الافتقاد (مثلاً: تم الاطمئنان وحفظ الآية)..."
                        onBlur={(e) => {
                          if (e.target.value !== (record.notes || '')) {
                            updateVisitationRecord(
                              effectiveScheduleId,
                              effectiveWeekId,
                              stId,
                              record.status,
                              e.target.value
                            );
                          }
                        }}
                        className="w-full py-1.5 px-2.5 text-xs rounded-xl border border-[#EAE0D5] bg-[#FFFDF9] focus:outline-hidden focus:ring-1 focus:ring-[#7A1523]"
                      />
                    </div>

                    {/* Direct Contact Buttons */}
                    {student.parentPhone && (
                      <div className="flex items-center gap-2 pt-1">
                        <a
                          href={getVisitationWhatsAppLink(student.parentPhone, student.name)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1 min-h-[38px] py-2 px-2.5 rounded-xl bg-[#25D366] text-white hover:bg-[#1EBE5D] font-bold text-xs flex items-center justify-center gap-1.5 shadow-2xs transition-colors"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>واتساب الافتقاد 💬</span>
                        </a>

                        <a
                          href={`tel:${student.parentPhone}`}
                          className="min-h-[38px] py-2 px-3 rounded-xl bg-[#7A1523] text-white hover:bg-[#620F1B] font-bold text-xs flex items-center justify-center gap-1.5 shadow-2xs transition-colors"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          <span>اتصال 📞</span>
                        </a>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="bg-white rounded-2xl p-6 text-center border border-[#EAE0D5]">
              <p className="text-xs text-[#755953]">
                لا توجد تكليفات افتقاد مسجلة لك حتى الآن.{' '}
                {isHeadOrAssistant
                  ? 'يمكنك الضغط على «توزيع تلقائي متوازن» أو «تعديل المكلفين» أسفل أي خادم لتخصيص المخدومين.'
                  : 'سيقوم أمين الفصل بتوزيع المخدومين عليك قريباً.'}
              </p>
            </div>
          )}
        </div>
      )}

      {/* ALL SERVANTS' FIXED VISITATION ASSIGNMENTS CARDS */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#EAE0D5] shadow-xs space-y-5">
        {/* Filter bar */}
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 pb-3 border-b border-[#F0E6D8]">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-[#7A1523]" />
            <h3 className="font-black text-sm sm:text-base text-[#2C1813]">
              قائمة توزيع الخدام وتكليفاتهم الثابتة
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-0 w-full sm:w-auto sm:min-w-[180px]">
              <Search className="w-3.5 h-3.5 text-[#8C6B14] absolute right-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchStudentQuery}
                onChange={(e) => setSearchStudentQuery(e.target.value)}
                placeholder="ابحث باسم مخدوم أو رقم..."
                className="w-full py-1.5 pr-8 pl-3 text-xs rounded-xl border border-[#EAE0D5] bg-[#FAF8F5] text-[#2C1813] focus:outline-hidden focus:ring-1 focus:ring-[#7A1523]"
              />
            </div>

            <select
              value={selectedServantFilter}
              onChange={(e) => setSelectedServantFilter(e.target.value)}
              className="py-1.5 px-2.5 text-xs rounded-xl border border-[#EAE0D5] bg-[#FAF8F5] font-semibold text-[#2C1813]"
            >
              <option value="all">جميع الخدام ({servants.length})</option>
              {servants.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>

            <select
              value={selectedStatusFilter}
              onChange={(e) => setSelectedStatusFilter(e.target.value)}
              className="py-1.5 px-2.5 text-xs rounded-xl border border-[#EAE0D5] bg-[#FAF8F5] font-semibold text-[#2C1813]"
            >
              <option value="all">كل حالات الافتقاد</option>
              <option value="pending">في الانتظار ⏳</option>
              <option value="called">تم الاتصال 📞</option>
              <option value="visited">زيارة منزلية 🏡</option>
              <option value="no_answer">اعتذار / لم يرد 📴</option>
              <option value="special_care">يحتاج افتقاد خاص ⚠️</option>
            </select>
          </div>
        </div>

        {/* Servants Grid */}
        {(() => {
          const displayedServants = servants.filter(
            (s) => selectedServantFilter === 'all' || s.id === selectedServantFilter
          );
          if (displayedServants.length === 0) {
            return (
              <div className="bg-[#FAF8F5] rounded-2xl border border-dashed border-[#EAE0D5] p-8 text-center text-xs font-bold text-[#755953]">
                لا يوجد خدام مسجلون حالياً لعرض تكليفات الافتقاد الخاصة بهم.
              </div>
            );
          }
          return (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {displayedServants.map((servant) => {
              const asg = activeBoard.assignments.find((a) => a.servantId === servant.id);
              const assignedIds = (asg?.studentIds || []).filter((id) => studentMap.has(id));
              const assignedStudents = assignedIds
                .map((id) => studentMap.get(id))
                .filter(Boolean) as Student[];

              const displayedStudents = assignedStudents.filter((st) => {
                const rec = activeBoard.records[st.id];
                const statusMatch =
                  selectedStatusFilter === 'all' ||
                  (rec?.status || 'pending') === selectedStatusFilter;
                const searchMatch =
                  !normalizedQuery ||
                  st.name.toLowerCase().includes(normalizedQuery) ||
                  st.parentPhone.includes(normalizedQuery) ||
                  st.className.toLowerCase().includes(normalizedQuery);
                return statusMatch && searchMatch;
              });

              return (
                <div
                  key={servant.id}
                  className="bg-[#FFFDF9] rounded-2xl border border-[#EAE0D5] p-4 shadow-2xs flex flex-col justify-between gap-3 hover:border-[#7A1523]/40 transition-all"
                >
                  {/* Servant Header */}
                  <div className="flex items-center justify-between gap-3 pb-2.5 border-b border-[#F2EAE0]">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar
                        src={servant.avatarUrl}
                        name={servant.name}
                        className="w-10 h-10 rounded-full bg-[#FAF4EB] border border-[#EADBCE] text-[#7A1523] text-sm shrink-0"
                      />
                      <div className="min-w-0">
                        <h4 className="font-black text-sm text-[#2C1813] truncate">
                          {servant.name}
                        </h4>
                        <p className="text-[11px] text-[#755953] truncate">{servant.title}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[11px] px-2.5 py-1 rounded-xl bg-[#FAF4EB] text-[#7A1523] border border-[#EADBCE] font-bold">
                        {assignedIds.length} مخدومين
                      </span>

                      {isHeadOrAssistant && (
                        <button
                          type="button"
                          onClick={() => handleOpenEditAssignments(servant.id)}
                          className="px-2.5 py-1 rounded-xl bg-white border border-[#EADBCE] text-[11px] font-bold text-[#7A1523] hover:bg-[#FAF4EB] transition-colors flex items-center gap-1"
                          title="تعديل المخدومين المكلف بهم هذا الخادم"
                        >
                          <Edit2 className="w-3 h-3 text-[#C99718]" />
                          <span>تعديل المكلفين</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Assigned Students List */}
                  <div className="space-y-2">
                    {displayedStudents.length > 0 ? (
                      displayedStudents.map((st) => {
                        const rec = activeBoard.records[st.id] || {
                          studentId: st.id,
                          servantId: servant.id,
                          status: 'pending' as VisitationStatus,
                        };
                        const statusInfo = STATUS_CONFIG[rec.status] || STATUS_CONFIG.pending;

                        return (
                          <div
                            key={st.id}
                            className="bg-white rounded-xl p-2.5 sm:p-3 border border-[#EFE8DE] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                          >
                            <div className="flex items-start sm:items-center gap-2.5 flex-1 min-w-0">
                              <Avatar
                                src={st.avatarUrl}
                                name={st.name}
                                className="w-8 h-8 rounded-lg bg-[#FAF6EE] border border-[#D4AF37] text-[#7A1523] text-xs shrink-0"
                              />
                              <div className="flex-1 min-w-0">
                                <div className="font-bold text-xs text-[#2C1813] leading-snug break-words">
                                  {st.name}
                                </div>
                                <div className="text-[10px] text-[#755953] break-words">
                                  {st.className} {st.parentPhone ? `· ${st.parentPhone}` : ''}
                                </div>
                                {rec.notes && (
                                  <div className="text-[10px] text-[#7A1523] italic break-words mt-0.5">
                                    "{rec.notes}"
                                  </div>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center justify-end gap-1.5 shrink-0">
                              <span
                                className={`text-[10px] font-bold px-2 py-1 rounded-lg border ${statusInfo.bg} ${statusInfo.text} ${statusInfo.border}`}
                              >
                                {statusInfo.icon} {statusInfo.label}
                              </span>

                              {st.parentPhone && (
                                <>
                                  <a
                                    href={getVisitationWhatsAppLink(st.parentPhone, st.name)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl bg-[#25D366] text-white hover:bg-[#1EBE5D] transition-colors shadow-2xs"
                                    title="واتساب"
                                    aria-label={`واتساب ${st.name}`}
                                  >
                                    <MessageCircle className="w-3.5 h-3.5" />
                                  </a>
                                  <a
                                    href={`tel:${st.parentPhone}`}
                                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl bg-[#7A1523] text-white hover:bg-[#620F1B] transition-colors shadow-2xs"
                                    title="اتصال"
                                    aria-label={`اتصال ${st.name}`}
                                  >
                                    <Phone className="w-3.5 h-3.5" />
                                  </a>
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })
                    ) : (
                      <div className="text-center py-4 text-xs text-[#8C6B14] bg-[#FAF8F5] rounded-xl border border-[#EFE8DE]">
                        لا يوجد مخدومين مكلف بهم حالياً
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
            </div>
          );
        })()}
      </div>

      {/* EDIT ASSIGNMENTS MODAL (Head / Assistant only) */}
      {editingServantId && (
        <div className="fixed inset-0 w-full h-full z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white w-full max-w-[calc(100vw-24px)] sm:max-w-lg mx-auto overflow-x-hidden rounded-3xl shadow-xl border border-[#EAE0D5] p-4 sm:p-6 space-y-4 text-right max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-[#F0E6D8]">
              <div>
                <h3 className="font-black text-base text-[#2C1813]">
                  تعديل تكليفات الافتقاد الثابتة للخادم
                </h3>
                <p className="text-xs text-[#705248]">
                  {servants.find((s) => s.id === editingServantId)?.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingServantId(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-[#614943]">
              اختر المخدومين المكلف بهم هذا الخادم بشكل دائم (اختيار مخدوم موزع لخادم آخر ينقله تلقائياً):
            </p>

            {students.length === 0 ? (
              <div className="p-5 rounded-2xl bg-[#FAF8F5] border border-[#EAE0D5] text-center text-xs text-[#755953]">
                لا يوجد مخدومون مسجلون حالياً في الأسرة. قم بإضافة المخدومين أولاً من تبويب «بيانات المخدومين».
              </div>
            ) : (
              <div className="max-h-64 overflow-y-auto space-y-1.5 border border-[#EAE0D5] p-2 rounded-2xl bg-[#FAF8F5]">
                {students.map((st) => {
                  const isChecked = editAssignedStudentIds.includes(st.id);
                  const currentHolder = studentToServantMap.get(st.id);
                  const currentServantName = servants.find((s) => s.id === editingServantId)?.name;
                  const heldByOther =
                    currentHolder && currentHolder !== currentServantName ? currentHolder : null;

                  return (
                    <label
                      key={st.id}
                      className={`flex items-center justify-between gap-2 p-2 rounded-xl text-xs cursor-pointer transition-colors ${
                        isChecked ? 'bg-[#FAF4EB] border border-[#EADBCE] font-bold' : 'hover:bg-white'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setEditAssignedStudentIds((prev) => [...prev, st.id]);
                            } else {
                              setEditAssignedStudentIds((prev) =>
                                prev.filter((id) => id !== st.id)
                              );
                            }
                          }}
                          className="rounded-sm text-[#7A1523] focus:ring-[#7A1523]"
                        />
                        <span className="truncate">{st.name}</span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {heldByOther ? (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                            لدى: {heldByOther}
                          </span>
                        ) : !currentHolder ? (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                            غير موزع
                          </span>
                        ) : null}
                        <span className="text-[10px] text-[#705248]">{st.className}</span>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingServantId(null)}
                className="py-2 px-4 rounded-xl text-xs font-bold text-[#614943] hover:bg-[#FAF8F5]"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleSaveAssignments}
                className="py-2 px-5 rounded-xl text-xs font-bold bg-[#7A1523] text-white hover:bg-[#620F1B]"
              >
                حفظ التكليفات ({editAssignedStudentIds.length})
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
