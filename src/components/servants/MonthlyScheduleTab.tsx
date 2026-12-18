import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  CustomScheduleSection,
  WeeklyScheduleItem,
  Servant,
  ScheduleSegmentKey,
  ScheduleSegmentAssignment,
  SCHEDULE_SEGMENT_DEFINITIONS,
} from '../../types';
import {
  formatArabicDateLabel,
  formatArabicMonthLabel,
  getTodayLocalIsoDate,
  getUpcomingFridayIso,
  parseArabicDateToIso,
} from '../../utils/dateHelper';
import { formatWhatsAppUrl } from '../../utils/phoneHelper';
import { WeeklyVisitationTab } from './WeeklyVisitationTab';
import {
  Calendar,
  Lock,
  Unlock,
  Edit3,
  Plus,
  X,
  Save,
  BookOpen,
  Music,
  Smile,
  Phone,
  MessageCircle,
  ShieldCheck,
  ArrowLeftRight,
  UserCheck,
  Sparkles,
  Users,
  Trash2,
  Languages,
  Church,
  BookOpenCheck,
  Clock,
  RotateCcw,
} from 'lucide-react';

const SEGMENT_ICONS: Record<ScheduleSegmentKey, React.ComponentType<{ className?: string }>> = {
  openingPrayer: Calendar,
  hymns: Music,
  coptic: Languages,
  rites: Church,
  behavior: Smile,
  weeklyReadings: BookOpenCheck,
  visitationReview: UserCheck,
};

interface ServantSelectFieldProps {
  label: string;
  value: string;
  onChange: (val: string) => void;
  servants: Servant[];
  placeholder?: string;
  isBackup?: boolean;
  valueMode?: 'name' | 'id';
}

const ServantSelectField: React.FC<ServantSelectFieldProps> = ({
  label,
  value,
  onChange,
  servants,
  placeholder,
  isBackup = false,
  valueMode = 'name',
}) => {
  const knownValues = servants.map((s) => (valueMode === 'id' ? s.id : s.name));
  const matchedByName =
    valueMode === 'id' && value
      ? servants.find((s) => s.name.trim() === value.trim())
      : undefined;
  const effectiveValue = matchedByName ? matchedByName.id : value;
  const commonPresets = ['أمانة الخدمة', 'جميع خدام الفصل', 'قدس أبونا المشرف'];
  const [isCustom, setIsCustom] = useState(() => {
    if (!effectiveValue) return false;
    return !knownValues.includes(effectiveValue) && !commonPresets.includes(effectiveValue);
  });

  return (
    <div className="space-y-1 min-w-0">
      <div className="flex items-center justify-between gap-1">
        <label className="block text-[11px] font-bold text-[#2C1813] flex items-center gap-1 min-w-0 truncate">
          {isBackup && <ShieldCheck className="w-3.5 h-3.5 text-[#A46714] shrink-0" />}
          <span className="truncate">{label}</span>
        </label>
        <span
          className={`text-[10px] px-1.5 py-0.2 rounded font-semibold shrink-0 ${
            isBackup ? 'text-[#8C6B14] bg-[#FAF4EB]' : 'text-[#7A1523] bg-[#FAF6EE]'
          }`}
        >
          {isBackup ? 'بديل / احتياطي' : 'أساسي'}
        </span>
      </div>

      <div className="space-y-1">
        <select
          value={isCustom ? 'custom' : effectiveValue}
          onChange={(e) => {
            const selected = e.target.value;
            if (selected === 'custom') {
              setIsCustom(true);
            } else {
              setIsCustom(false);
              onChange(selected);
            }
          }}
          className={`w-full min-w-0 px-2.5 py-1.5 text-xs border rounded-xl font-medium focus:outline-hidden focus:ring-2 focus:ring-[#7A1523] ${
            isBackup
              ? 'border-[#EAE0D5] bg-[#FFFDF9] text-[#2C1813]'
              : 'border-[#D4AF37]/50 bg-white text-[#2C1813]'
          }`}
        >
          <option value="">
            {placeholder || (isBackup ? '-- بدون خادم احتياطي --' : '-- اختر الخادم من القائمة --')}
          </option>
          <optgroup label="خدام أسرة أولى وثانية ابتدائي">
            {servants.map((s) => (
              <option key={s.id} value={valueMode === 'id' ? s.id : s.name}>
                {s.name} ({s.title})
              </option>
            ))}
          </optgroup>
          <optgroup label="خيارات عامة">
            {commonPresets.map((preset) => (
              <option key={preset} value={preset}>
                {preset}
              </option>
            ))}
          </optgroup>
          <option value="custom">✏️ إدخال اسم يدوي / آخر...</option>
        </select>

        {isCustom && (
          <div className="flex items-center gap-1.5 animate-in fade-in">
            <input
              type="text"
              value={value}
              onChange={(e) => onChange(e.target.value)}
              placeholder="اكتب اسم الخادم أو التكليف هنا..."
              className="w-full min-w-0 px-3 py-1.5 text-xs border border-[#D4AF37] rounded-xl bg-[#FAF6EE] text-[#2C1813] font-medium focus:outline-hidden focus:ring-1 focus:ring-[#7A1523]"
              autoFocus
            />
            <button
              type="button"
              onClick={() => {
                setIsCustom(false);
                const firstVal = valueMode === 'id' ? servants[0]?.id || '' : servants[0]?.name || '';
                onChange(firstVal);
              }}
              className="px-2 py-1 text-[10px] text-[#7A1523] hover:underline shrink-0"
            >
              الرجوع للقائمة
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

function normalizeSectionTitle(title: string): string {
  return title.trim().replace(/\s+/g, ' ').toLocaleLowerCase('ar');
}

function resolveServantDisplayName(value: string | undefined, servants: Servant[]): string {
  const raw = (value || '').trim();
  if (!raw) return '';
  const byId = servants.find((s) => s.id === raw);
  return byId ? byId.name : raw;
}

interface OptionalSectionsEditorProps {
  segments: Record<ScheduleSegmentKey, ScheduleSegmentAssignment>;
  customSections: CustomScheduleSection[];
  servants: Servant[];
  onToggleStandard: (key: ScheduleSegmentKey) => void;
  onRestoreAllStandard: () => void;
  onUpdateStandardField: (key: ScheduleSegmentKey, field: 'primary' | 'backup', val: string) => void;
  onAddCustom: (title: string) => void;
  onToggleCustom: (id: string) => void;
  onUpdateCustomField: (id: string, field: 'primaryServantId' | 'backupServantId', val: string) => void;
  onDeleteCustom: (id: string) => void;
}

const OptionalSectionsEditor: React.FC<OptionalSectionsEditorProps> = ({
  segments,
  customSections,
  servants,
  onToggleStandard,
  onRestoreAllStandard,
  onUpdateStandardField,
  onAddCustom,
  onToggleCustom,
  onUpdateCustomField,
  onDeleteCustom,
}) => {
  const [newSectionName, setNewSectionName] = useState('');
  const [addSectionError, setAddSectionError] = useState('');

  const activeStandardDefs = SCHEDULE_SEGMENT_DEFINITIONS.filter(
    (def) => segments?.[def.key]?.enabled
  );
  const hiddenStandardDefs = SCHEDULE_SEGMENT_DEFINITIONS.filter(
    (def) => !segments?.[def.key]?.enabled
  );

  const handleAdd = () => {
    const cleaned = newSectionName.trim().replace(/\s+/g, ' ');
    if (!cleaned) {
      setAddSectionError('يرجى كتابة اسم الفقرة أولاً.');
      return;
    }
    const normalized = normalizeSectionTitle(cleaned);
    const existsInStandard = SCHEDULE_SEGMENT_DEFINITIONS.some(
      (def) =>
        normalizeSectionTitle(def.label) === normalized ||
        normalizeSectionTitle(def.modalTitle) === normalized
    );
    const existsInCustom = customSections.some(
      (sec) => normalizeSectionTitle(sec.title) === normalized
    );
    if (existsInStandard || existsInCustom) {
      setAddSectionError('هذه الفقرة موجودة بالفعل في هذا الأسبوع.');
      return;
    }

    onAddCustom(cleaned);
    setNewSectionName('');
    setAddSectionError('');
  };

  return (
    <div className="space-y-3 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-[#EAE0D5]">
        <h4 className="text-xs font-bold text-[#7A1523]">
          فقرات اليوم الروحي الاختيارية (الأساسية + المخصصة):
        </h4>
        <span className="text-[10px] text-[#8C6B14] font-semibold">
          يمكنك إخفاء أو استعادة أو إضافة أي فقرة بحرية
        </span>
      </div>

      {/* Active Standard + All Custom Sections Grid */}
      {activeStandardDefs.length > 0 || customSections.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {activeStandardDefs.map((def) => {
            const seg = segments?.[def.key] || { enabled: true, primary: '', backup: '' };
            const SegIcon = SEGMENT_ICONS[def.key];

            return (
              <div
                key={def.key}
                className="p-3 rounded-xl border border-[#D4AF37]/70 bg-[#FAF7F2] space-y-2 transition-all min-w-0"
              >
                <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#EAE0D5]">
                  <label className="text-xs font-black text-[#7A1523] flex items-center gap-1.5 min-w-0 cursor-pointer flex-1">
                    <SegIcon className="w-3.5 h-3.5 text-[#A46714] shrink-0" />
                    <span className="truncate">{def.label}</span>
                  </label>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <label className="flex items-center gap-1 cursor-pointer">
                      <span className="text-[10px] font-bold text-emerald-700">مفعّلة</span>
                      <input
                        type="checkbox"
                        checked={seg.enabled}
                        onChange={() => onToggleStandard(def.key)}
                        className="rounded text-[#7A1523] focus:ring-[#7A1523]"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => onToggleStandard(def.key)}
                      title="إخفاء / إزالة هذه الفقرة من هذا الأسبوع"
                      aria-label={`إخفاء فقرة ${def.label}`}
                      className="p-1 rounded-lg text-[#755953] hover:text-red-700 hover:bg-red-50 transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <ServantSelectField
                  label={`${def.label} (أساسي):`}
                  value={seg.primary}
                  onChange={(val) => onUpdateStandardField(def.key, 'primary', val)}
                  servants={servants}
                />
                <ServantSelectField
                  label={`${def.label} (احتياطي):`}
                  value={seg.backup || ''}
                  onChange={(val) => onUpdateStandardField(def.key, 'backup', val)}
                  servants={servants}
                  isBackup
                />
              </div>
            );
          })}

          {customSections.map((sec) => (
            <div
              key={sec.id}
              className={`p-3 rounded-xl border space-y-2 transition-all min-w-0 ${
                sec.enabled
                  ? 'bg-[#FAF7F2] border-[#D4AF37]/70'
                  : 'bg-slate-50 border-slate-200 opacity-85'
              }`}
            >
              <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#EAE0D5]">
                <label className="text-xs font-black text-[#7A1523] flex items-center gap-1.5 min-w-0 cursor-pointer flex-1">
                  <Sparkles className="w-3.5 h-3.5 text-[#A46714] shrink-0" />
                  <span className="truncate">{sec.title}</span>
                </label>
                <div className="flex items-center gap-1.5 shrink-0">
                  <label className="flex items-center gap-1 cursor-pointer">
                    <span
                      className={`text-[10px] font-bold ${
                        sec.enabled ? 'text-emerald-700' : 'text-slate-500'
                      }`}
                    >
                      {sec.enabled ? 'مفعّلة' : 'غير مفعّلة'}
                    </span>
                    <input
                      type="checkbox"
                      checked={sec.enabled}
                      onChange={() => onToggleCustom(sec.id)}
                      className="rounded text-[#7A1523] focus:ring-[#7A1523]"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => onDeleteCustom(sec.id)}
                    title="حذف هذه الفقرة من هذا الأسبوع"
                    aria-label={`حذف فقرة ${sec.title}`}
                    className="p-1 rounded-lg text-red-600 hover:text-red-800 hover:bg-red-50 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {sec.enabled ? (
                <>
                  <ServantSelectField
                    label={`${sec.title} (أساسي):`}
                    value={sec.primaryServantId || ''}
                    onChange={(val) => onUpdateCustomField(sec.id, 'primaryServantId', val)}
                    servants={servants}
                    valueMode="id"
                  />
                  <ServantSelectField
                    label={`${sec.title} (احتياطي):`}
                    value={sec.backupServantId || ''}
                    onChange={(val) => onUpdateCustomField(sec.id, 'backupServantId', val)}
                    servants={servants}
                    isBackup
                    valueMode="id"
                  />
                </>
              ) : (
                <p className="text-[11px] text-slate-500 py-3 text-center">
                  تم تعطيل هذه الفقرة لهذا الأسبوع ولن تظهر في الجدول
                </p>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 text-center">
          لا توجد فقرات مفعّلة لهذا الأسبوع حالياً. يمكنك استعادة الفقرات الأساسية أو إضافة فقرة جديدة بالأسفل.
        </div>
      )}

      {/* Restore Hidden Standard Sections Bar */}
      {hiddenStandardDefs.length > 0 && (
        <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#EAE0D5] space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="font-bold text-[#614943]">
              فقرات أساسية مخفية من هذا الأسبوع (اضغط لإعادتها):
            </span>
            {hiddenStandardDefs.length > 1 && (
              <button
                type="button"
                onClick={onRestoreAllStandard}
                className="text-[11px] font-bold text-[#7A1523] hover:underline inline-flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" />
                استعادة الكل
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {hiddenStandardDefs.map((def) => {
              const SegIcon = SEGMENT_ICONS[def.key];
              return (
                <button
                  key={def.key}
                  type="button"
                  onClick={() => onToggleStandard(def.key)}
                  className="px-2.5 py-1.5 rounded-lg bg-white border border-[#EADBCE] hover:border-[#D4AF37] hover:bg-[#FAF6EE] text-[#7A1523] text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors shadow-2xs"
                >
                  <Plus className="w-3 h-3 text-[#A46714]" />
                  <SegIcon className="w-3 h-3 text-[#A46714]" />
                  <span>إعادة {def.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Add New Custom Section by Name Only */}
      <div className="p-3.5 rounded-2xl bg-[#FAF6EE] border border-dashed border-[#D4AF37] space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-1">
          <label className="text-xs font-black text-[#7A1523] flex items-center gap-1.5">
            <Plus className="w-3.5 h-3.5 text-[#A46714]" />
            إضافة فقرة جديدة
          </label>
          <span className="text-[10px] text-[#8C6B14] font-medium">
            اكتب اسم الفقرة فقط (مثال: ترنيمة، مسابقة، تمثيلية...)
          </span>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <input
            type="text"
            value={newSectionName}
            onChange={(e) => {
              setNewSectionName(e.target.value);
              if (addSectionError) setAddSectionError('');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAdd();
              }
            }}
            placeholder="اكتب اسم الفقرة فقط..."
            maxLength={120}
            className="flex-1 min-w-0 px-3 py-2 text-xs border border-[#EAE0D5] rounded-xl bg-white text-[#2C1813] focus:outline-hidden focus:ring-2 focus:ring-[#7A1523]"
          />
          <button
            type="button"
            onClick={handleAdd}
            className="min-h-[38px] px-4 py-2 bg-[#7A1523] hover:bg-[#620F1B] text-white rounded-xl text-xs font-bold transition-colors inline-flex items-center justify-center gap-1.5 shrink-0 shadow-2xs"
          >
            <Plus className="w-3.5 h-3.5 text-[#F5C542]" />
            <span>إضافة فقرة</span>
          </button>
        </div>

        {addSectionError && (
          <p className="text-[11px] font-bold text-red-700">{addSectionError}</p>
        )}
      </div>
    </div>
  );
};

function createDefaultSegments(servants: Servant[]): Record<ScheduleSegmentKey, ScheduleSegmentAssignment> {
  const pick = (idx: number) => servants[idx]?.name || '';
  return {
    openingPrayer: { enabled: true, primary: pick(0), backup: pick(1) },
    hymns: { enabled: true, primary: pick(1), backup: pick(2) },
    coptic: { enabled: true, primary: pick(2), backup: pick(3) },
    rites: { enabled: true, primary: pick(0), backup: pick(4) },
    behavior: { enabled: true, primary: pick(1), backup: pick(2) },
    weeklyReadings: { enabled: true, primary: pick(3), backup: pick(0) },
    visitationReview: { enabled: true, primary: pick(4), backup: pick(0) },
  };
}

function getFirstPrimaryTopic(week: Partial<WeeklyScheduleItem>): string {
  return (week.firstPrimaryLessonTopic ?? week.lessonTopic ?? week.weekTheme ?? '').trim();
}

function getFirstPrimaryVerse(week: Partial<WeeklyScheduleItem>): string {
  return (week.firstPrimaryVerse ?? week.memoryVerse ?? week.bibleVerse ?? '').trim();
}

function getSecondPrimaryTopic(week: Partial<WeeklyScheduleItem>): string {
  return (week.secondPrimaryLessonTopic ?? week.lessonTopic ?? week.weekTheme ?? '').trim();
}

function getSecondPrimaryVerse(week: Partial<WeeklyScheduleItem>): string {
  return (week.secondPrimaryVerse ?? week.memoryVerse ?? week.bibleVerse ?? '').trim();
}

function buildLegacyWeekTheme(firstTopic: string, secondTopic: string): string {
  const first = firstTopic.trim();
  const second = secondTopic.trim();
  if (first && second && first !== second) {
    return `${first} (أولى) · ${second} (ثانية)`;
  }
  return first || second || 'درس الأسبوع';
}

function buildLegacyBibleVerse(firstVerse: string, secondVerse: string): string {
  const first = firstVerse.trim();
  const second = secondVerse.trim();
  if (first && second && first !== second) {
    return `${first} | ${second}`;
  }
  return first || second || '';
}

export const MonthlyScheduleTab: React.FC = () => {
  const {
    schedules,
    isHeadOrAssistant,
    updateWeeklySchedule,
    addWeeklyScheduleItem,
    deleteWeeklyScheduleItem,
    servants,
  } = useApp();

  const [scheduleType, setScheduleType] = useState<'sunday_school' | 'visitation'>('sunday_school');
  const [selectedScheduleId, setSelectedScheduleId] = useState(schedules[0]?.id || '');
  const [editingWeek, setEditingWeek] = useState<WeeklyScheduleItem | null>(null);
  const [isAddingNewWeek, setIsAddingNewWeek] = useState(false);
  const [confirmDeleteWeekId, setConfirmDeleteWeekId] = useState<string | null>(null);

  // Active task details modal
  const [selectedTaskDetail, setSelectedTaskDetail] = useState<{
    week: WeeklyScheduleItem;
    mode: 'lesson_first' | 'lesson_second' | 'segment' | 'custom_segment';
    segmentKey?: ScheduleSegmentKey;
    customSectionId?: string;
    taskTitle: string;
    icon: React.ComponentType<{ className?: string }>;
    primaryName: string;
    backupName?: string;
  } | null>(null);

  const buildInitialNewWeek = (): Omit<WeeklyScheduleItem, 'id'> => {
    const defaultIso = getUpcomingFridayIso(0);
    const first = servants[0]?.name || '';
    const second = servants[1]?.name || '';
    return {
      weekNumber: 1,
      isoDate: defaultIso,
      date: formatArabicDateLabel(defaultIso),
      weekTheme: 'درس جديد وموضوع روحي مبارك',
      bibleVerse: '«آية الأسبوع الذهبية للحفظ»',
      firstPrimaryLessonTopic: '',
      firstPrimaryVerse: '',
      secondPrimaryLessonTopic: '',
      secondPrimaryVerse: '',
      lessonTeacher: first || second ? `${first} (أولى) & ${second} (ثانية)` : '',
      lessonTeacherFirst: first,
      lessonTeacherFirstBackup: servants[2]?.name || '',
      lessonTeacherSecond: second,
      lessonTeacherSecondBackup: servants[3]?.name || '',
      segments: createDefaultSegments(servants),
      customSections: [],
      notes: '',
    };
  };

  const [newWeekData, setNewWeekData] = useState<Omit<WeeklyScheduleItem, 'id'>>(buildInitialNewWeek);

  const activeSchedule = schedules.find((s) => s.id === selectedScheduleId) || schedules[0];

  const openEditWeekModal = (week: WeeklyScheduleItem) => {
    setEditingWeek({
      ...week,
      firstPrimaryLessonTopic: week.firstPrimaryLessonTopic ?? week.lessonTopic ?? week.weekTheme ?? '',
      firstPrimaryVerse: week.firstPrimaryVerse ?? week.memoryVerse ?? week.bibleVerse ?? '',
      secondPrimaryLessonTopic: week.secondPrimaryLessonTopic ?? week.lessonTopic ?? week.weekTheme ?? '',
      secondPrimaryVerse: week.secondPrimaryVerse ?? week.memoryVerse ?? week.bibleVerse ?? '',
      customSections: Array.isArray(week.customSections)
        ? week.customSections.map((sec) => ({ ...sec }))
        : [],
    });
  };

  const handleOpenAddWeekModal = () => {
    const nextIdx = activeSchedule?.weeks.length || 0;
    const targetIso = getUpcomingFridayIso(nextIdx);
    setNewWeekData({
      ...buildInitialNewWeek(),
      weekNumber: nextIdx + 1,
      isoDate: targetIso,
      date: formatArabicDateLabel(targetIso),
    });
    setIsAddingNewWeek(true);
  };

  const handleSaveWeekEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingWeek || !activeSchedule) return;

    const first = editingWeek.lessonTeacherFirst || '';
    const second = editingWeek.lessonTeacherSecond || '';
    const firstTopic = (editingWeek.firstPrimaryLessonTopic ?? '').trim();
    const firstVerse = (editingWeek.firstPrimaryVerse ?? '').trim();
    const secondTopic = (editingWeek.secondPrimaryLessonTopic ?? '').trim();
    const secondVerse = (editingWeek.secondPrimaryVerse ?? '').trim();
    const resolvedIso = editingWeek.isoDate || parseArabicDateToIso(editingWeek.date) || getUpcomingFridayIso(0);
    const combinedTeacher = [
      first ? `${first} (أولى)` : '',
      second ? `${second} (ثانية)` : '',
    ]
      .filter(Boolean)
      .join(' & ');

    const updated: WeeklyScheduleItem = {
      ...editingWeek,
      isoDate: resolvedIso,
      date: formatArabicDateLabel(resolvedIso),
      firstPrimaryLessonTopic: firstTopic,
      firstPrimaryVerse: firstVerse,
      secondPrimaryLessonTopic: secondTopic,
      secondPrimaryVerse: secondVerse,
      weekTheme: buildLegacyWeekTheme(firstTopic, secondTopic),
      bibleVerse: buildLegacyBibleVerse(firstVerse, secondVerse),
      lessonTeacher: combinedTeacher,
      customSections: Array.isArray(editingWeek.customSections) ? editingWeek.customSections : [],
    };

    updateWeeklySchedule(activeSchedule.id, editingWeek.id, updated);
    setEditingWeek(null);
  };

  const handleAddNewWeek = (e: React.FormEvent) => {
    e.preventDefault();

    const first = newWeekData.lessonTeacherFirst || '';
    const second = newWeekData.lessonTeacherSecond || '';
    const firstTopic = (newWeekData.firstPrimaryLessonTopic ?? '').trim();
    const firstVerse = (newWeekData.firstPrimaryVerse ?? '').trim();
    const secondTopic = (newWeekData.secondPrimaryLessonTopic ?? '').trim();
    const secondVerse = (newWeekData.secondPrimaryVerse ?? '').trim();
    const resolvedIso = newWeekData.isoDate || getUpcomingFridayIso(0);
    const combinedTeacher = [
      first ? `${first} (أولى)` : '',
      second ? `${second} (ثانية)` : '',
    ]
      .filter(Boolean)
      .join(' & ');

    const payload: Omit<WeeklyScheduleItem, 'id'> = {
      ...newWeekData,
      isoDate: resolvedIso,
      date: formatArabicDateLabel(resolvedIso),
      firstPrimaryLessonTopic: firstTopic,
      firstPrimaryVerse: firstVerse,
      secondPrimaryLessonTopic: secondTopic,
      secondPrimaryVerse: secondVerse,
      weekTheme: buildLegacyWeekTheme(firstTopic, secondTopic),
      bibleVerse: buildLegacyBibleVerse(firstVerse, secondVerse),
      lessonTeacher: combinedTeacher,
      customSections: Array.isArray(newWeekData.customSections) ? newWeekData.customSections : [],
    };

    addWeeklyScheduleItem(activeSchedule?.id || 'sch-current', payload);
    setIsAddingNewWeek(false);
  };

  const findServant = (nameOrId?: string) => {
    if (!nameOrId) return null;
    const trimmed = nameOrId.trim();
    return servants.find(
      (s) =>
        s.id === trimmed ||
        s.name.trim().toLowerCase() === trimmed.toLowerCase() ||
        trimmed.includes(s.name) ||
        s.name.includes(trimmed)
    );
  };

  const handleSwapPrimaryAndBackup = () => {
    if (!selectedTaskDetail || !activeSchedule) return;
    const { week, mode, segmentKey, customSectionId, primaryName, backupName } = selectedTaskDetail;
    if (!backupName) return;

    let updatedWeek: WeeklyScheduleItem = { ...week };

    if (mode === 'lesson_first') {
      updatedWeek.lessonTeacherFirst = backupName;
      updatedWeek.lessonTeacherFirstBackup = primaryName;
      updatedWeek.lessonTeacher = `${backupName} (أولى) & ${week.lessonTeacherSecond || ''} (ثانية)`;
    } else if (mode === 'lesson_second') {
      updatedWeek.lessonTeacherSecond = backupName;
      updatedWeek.lessonTeacherSecondBackup = primaryName;
      updatedWeek.lessonTeacher = `${week.lessonTeacherFirst || ''} (أولى) & ${backupName} (ثانية)`;
    } else if (mode === 'segment' && segmentKey && week.segments[segmentKey]) {
      updatedWeek = {
        ...week,
        segments: {
          ...week.segments,
          [segmentKey]: {
            ...week.segments[segmentKey],
            primary: backupName,
            backup: primaryName,
          },
        },
      };
    } else if (mode === 'custom_segment' && customSectionId && Array.isArray(week.customSections)) {
      updatedWeek = {
        ...week,
        customSections: week.customSections.map((sec) =>
          sec.id === customSectionId
            ? {
                ...sec,
                primaryServantId: sec.backupServantId,
                backupServantId: sec.primaryServantId,
              }
            : sec
        ),
      };
    }

    updateWeeklySchedule(activeSchedule.id, week.id, updatedWeek);

    setSelectedTaskDetail({
      ...selectedTaskDetail,
      week: updatedWeek,
      primaryName: backupName,
      backupName: primaryName,
    });
  };

  const toggleEditSegment = (key: ScheduleSegmentKey) => {
    if (!editingWeek) return;
    const current = editingWeek.segments?.[key] || {
      enabled: false,
      primary: servants[0]?.name || '',
      backup: servants[1]?.name || '',
    };
    setEditingWeek({
      ...editingWeek,
      segments: {
        ...editingWeek.segments,
        [key]: {
          ...current,
          enabled: !current.enabled,
          primary: current.primary || servants[0]?.name || '',
        },
      },
    });
  };

  const restoreAllEditStandardSegments = () => {
    if (!editingWeek) return;
    const updatedSegments = { ...editingWeek.segments };
    for (const def of SCHEDULE_SEGMENT_DEFINITIONS) {
      const current = updatedSegments[def.key] || { enabled: false, primary: '', backup: '' };
      updatedSegments[def.key] = {
        ...current,
        enabled: true,
        primary: current.primary || servants[0]?.name || '',
      };
    }
    setEditingWeek({ ...editingWeek, segments: updatedSegments });
  };

  const updateEditSegmentField = (key: ScheduleSegmentKey, field: 'primary' | 'backup', val: string) => {
    if (!editingWeek) return;
    const current = editingWeek.segments?.[key] || { enabled: true, primary: '', backup: '' };
    setEditingWeek({
      ...editingWeek,
      segments: {
        ...editingWeek.segments,
        [key]: {
          ...current,
          [field]: val,
        },
      },
    });
  };

  const addEditCustomSection = (title: string) => {
    if (!editingWeek) return;
    const newSec: CustomScheduleSection = {
      id: `csec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title,
      enabled: true,
      primaryServantId: '',
      backupServantId: '',
    };
    setEditingWeek({
      ...editingWeek,
      customSections: [...(editingWeek.customSections || []), newSec],
    });
  };

  const toggleEditCustomSection = (id: string) => {
    if (!editingWeek) return;
    setEditingWeek({
      ...editingWeek,
      customSections: (editingWeek.customSections || []).map((sec) =>
        sec.id === id ? { ...sec, enabled: !sec.enabled } : sec
      ),
    });
  };

  const updateEditCustomSectionField = (
    id: string,
    field: 'primaryServantId' | 'backupServantId',
    val: string
  ) => {
    if (!editingWeek) return;
    setEditingWeek({
      ...editingWeek,
      customSections: (editingWeek.customSections || []).map((sec) =>
        sec.id === id ? { ...sec, [field]: val } : sec
      ),
    });
  };

  const deleteEditCustomSection = (id: string) => {
    if (!editingWeek) return;
    setEditingWeek({
      ...editingWeek,
      customSections: (editingWeek.customSections || []).filter((sec) => sec.id !== id),
    });
  };

  const toggleNewSegment = (key: ScheduleSegmentKey) => {
    const current = newWeekData.segments[key];
    setNewWeekData({
      ...newWeekData,
      segments: {
        ...newWeekData.segments,
        [key]: {
          ...current,
          enabled: !current.enabled,
          primary: current.primary || servants[0]?.name || '',
        },
      },
    });
  };

  const restoreAllNewStandardSegments = () => {
    const updatedSegments = { ...newWeekData.segments };
    for (const def of SCHEDULE_SEGMENT_DEFINITIONS) {
      const current = updatedSegments[def.key] || { enabled: false, primary: '', backup: '' };
      updatedSegments[def.key] = {
        ...current,
        enabled: true,
        primary: current.primary || servants[0]?.name || '',
      };
    }
    setNewWeekData({ ...newWeekData, segments: updatedSegments });
  };

  const updateNewSegmentField = (key: ScheduleSegmentKey, field: 'primary' | 'backup', val: string) => {
    setNewWeekData({
      ...newWeekData,
      segments: {
        ...newWeekData.segments,
        [key]: {
          ...newWeekData.segments[key],
          [field]: val,
        },
      },
    });
  };

  const addNewCustomSection = (title: string) => {
    const newSec: CustomScheduleSection = {
      id: `csec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title,
      enabled: true,
      primaryServantId: '',
      backupServantId: '',
    };
    setNewWeekData({
      ...newWeekData,
      customSections: [...(newWeekData.customSections || []), newSec],
    });
  };

  const toggleNewCustomSection = (id: string) => {
    setNewWeekData({
      ...newWeekData,
      customSections: (newWeekData.customSections || []).map((sec) =>
        sec.id === id ? { ...sec, enabled: !sec.enabled } : sec
      ),
    });
  };

  const updateNewCustomSectionField = (
    id: string,
    field: 'primaryServantId' | 'backupServantId',
    val: string
  ) => {
    setNewWeekData({
      ...newWeekData,
      customSections: (newWeekData.customSections || []).map((sec) =>
        sec.id === id ? { ...sec, [field]: val } : sec
      ),
    });
  };

  const deleteNewCustomSection = (id: string) => {
    setNewWeekData({
      ...newWeekData,
      customSections: (newWeekData.customSections || []).filter((sec) => sec.id !== id),
    });
  };

  return (
    <div className="w-full max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-5 sm:space-y-6 overflow-x-hidden animate-in fade-in">
      {/* Top Main Schedule Switcher */}
      <div className="bg-white p-2 rounded-3xl border border-[#EAE0D5] shadow-xs flex flex-col sm:flex-row items-center gap-2">
        <button
          onClick={() => setScheduleType('sunday_school')}
          className={`w-full sm:flex-1 py-3 px-4 rounded-2xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all ${
            scheduleType === 'sunday_school'
              ? 'bg-[#7A1523] text-white shadow-xs font-black'
              : 'text-[#614943] hover:bg-[#FAF4EB]'
          }`}
        >
          <Calendar className="w-4 h-4 shrink-0 text-[#D4AF37]" />
          <span>جدول مدارس الأحد والفقرات الأسبوعية</span>
        </button>

        <button
          onClick={() => setScheduleType('visitation')}
          className={`w-full sm:flex-1 py-3 px-4 rounded-2xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all ${
            scheduleType === 'visitation'
              ? 'bg-[#7A1523] text-white shadow-xs font-black'
              : 'text-[#614943] hover:bg-[#FAF4EB]'
          }`}
        >
          <Users className="w-4 h-4 shrink-0 text-[#D4AF37]" />
          <span>جدول الافتقاد والمتابعة الثابت</span>
          <span
            className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
              scheduleType === 'visitation' ? 'bg-white/20 text-white' : 'bg-[#FAF4EB] text-[#7A1523]'
            }`}
          >
            توزيع ثابت
          </span>
        </button>
      </div>

      {scheduleType === 'visitation' ? (
        <WeeklyVisitationTab />
      ) : (
        <>
          {/* Top Banner & Month Selector */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-[#2C1813] flex items-center gap-2">
                <Calendar className="w-6 h-6 text-[#7A1523]" />
                جداول الخدمة الشهرية وتوزيع فقرات اليوم الروحي
              </h1>
              <p className="text-xs sm:text-sm text-[#755953] mt-0.5">
                كنيسة ماريوحنا المعمدان بالمعراج · فقرات اختيارية مرنة لكل أسبوع مع خادم أساسي واحتياطي
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {schedules.map((sch) => (
                <button
                  key={sch.id}
                  onClick={() => setSelectedScheduleId(sch.id)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    activeSchedule?.id === sch.id
                      ? 'bg-[#7A1523] text-white shadow-2xs'
                      : 'bg-white text-[#614943] border border-[#EAE0D5] hover:bg-[#FAF4EB]'
                  }`}
                >
                  {sch.monthName}
                </button>
              ))}
            </div>
          </div>

          {/* Access Control Notice Box */}
          {isHeadOrAssistant ? (
            <div className="p-4 rounded-2xl bg-[#FAF6EE] border border-[#D4AF37]/60 text-[#2C1813] text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs">
              <div className="flex items-center gap-2.5">
                <Unlock className="w-5 h-5 text-[#A46714] shrink-0" />
                <div>
                  <span className="font-bold block text-sm text-[#7A1523]">
                    وضع التحكم والتعديل نشط (أمين الفصل ومساعد أمين الفصل)
                  </span>
                  <span className="text-[#755953]">
                    يمكنك اختيار الفقرات المطلوبة لكل أسبوع وتحديد الخادم الأساسي والاحتياطي بحرية (كل فقرة اختيارية). كما تُحذف الجداول المنتهية تاريخياً تلقائياً.
                  </span>
                </div>
              </div>

              <button
                onClick={handleOpenAddWeekModal}
                className="px-3.5 py-2 bg-[#7A1523] hover:bg-[#620F1B] text-white rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 shrink-0 shadow-xs"
              >
                <Plus className="w-4 h-4 text-[#F5C542]" />
                إضافة أسبوع للجدول
              </button>
            </div>
          ) : (
            <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#EAE0D5] text-[#2C1813] text-xs flex items-center gap-3">
              <Lock className="w-5 h-5 text-[#A46714] shrink-0" />
              <div>
                <span className="font-bold block text-sm text-[#7A1523]">
                  الجداول ثابتة وموثقة (للقراءة والاطلاع فقط)
                </span>
                <span className="text-[#755953]">
                  بصفتك خادم فصل، يمكنك تصفح التكليفات ومعرفة الخادم الاحتياطي لكل فقرة بالنقر على أي مهمة.
                </span>
              </div>
            </div>
          )}

          {!activeSchedule ? (
            <div className="bg-white rounded-3xl p-10 border border-[#EAE0D5] text-center space-y-3 shadow-xs">
              <Calendar className="w-12 h-12 text-[#A46714] mx-auto opacity-85" />
              <h3 className="text-base font-black text-[#2C1813]">
                لا توجد جداول خدمة مسجلة حالياً
              </h3>
              <p className="text-xs text-[#755953] max-w-md mx-auto">
                يمكن لأمين الفصل أو المساعد إضافة أول أسبوع لبدء جدول خدمة مدارس الأحد لهذا الشهر.
              </p>
              {isHeadOrAssistant && (
                <button
                  type="button"
                  onClick={handleOpenAddWeekModal}
                  className="mt-2 px-4 py-2 bg-[#7A1523] hover:bg-[#620F1B] text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shadow-2xs"
                >
                  <Plus className="w-4 h-4 text-[#F5C542]" />
                  إنشاء جدول وإضافة أول أسبوع
                </button>
              )}
            </div>
          ) : (
            <>
              {/* Schedule Info Header */}
              <div className="bg-white rounded-2xl p-4 border border-[#EAE0D5] shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between text-xs text-[#755953] gap-2">
                <div className="flex items-center flex-wrap gap-2">
                  <span>
                    جدول شهر: <strong className="text-[#2C1813] font-bold">{activeSchedule.monthName}</strong>
                  </span>
                  <span className="mx-1">·</span>
                  <span>
                    آخر تحديث: <span className="font-mono text-[#A46714] font-bold">{activeSchedule.updatedAt}</span> ({activeSchedule.updatedBy})
                  </span>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 font-bold border border-emerald-200 flex items-center gap-1 text-[11px]">
                    <Clock className="w-3 h-3 text-emerald-700" />
                    حذف تلقائي بالتاريخ فور انتهاء يوم الجمعة
                  </span>
                  <span className="font-bold text-[#7A1523]">
                    {activeSchedule.weeks.length} أسابيع قادمة
                  </span>
                </div>
              </div>

              {/* Weekly Schedule Cards List */}
              {activeSchedule.weeks.length === 0 ? (
                <div className="bg-white rounded-3xl p-10 border border-[#EAE0D5] text-center space-y-3">
                  <Calendar className="w-12 h-12 text-[#A46714] mx-auto opacity-80" />
                  <h3 className="text-base font-black text-[#2C1813]">
                    لا توجد أسابيع قادمة مسجلة في هذا الجدول حالياً
                  </h3>
                  <p className="text-xs text-[#755953] max-w-md mx-auto">
                    تم حذف الأسابيع التي انتهى تاريخها بالتقويم تلقائياً. يمكن لأمين الفصل أو المساعد إضافة أسبوع قادم جديد.
                  </p>
                  {isHeadOrAssistant && (
                    <button
                      onClick={handleOpenAddWeekModal}
                      className="mt-2 px-4 py-2 bg-[#7A1523] hover:bg-[#620F1B] text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Plus className="w-4 h-4 text-[#F5C542]" />
                      إضافة أسبوع جديد الآن
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  {activeSchedule.weeks.map((week) => {
                    const enabledSegments = SCHEDULE_SEGMENT_DEFINITIONS.filter(
                      (def) => week.segments?.[def.key]?.enabled
                    );
                    const allCustomSections = Array.isArray(week.customSections)
                      ? week.customSections
                      : [];
                    const enabledCustomSections = allCustomSections.filter((sec) => sec.enabled);
                    const totalEnabledCount = enabledSegments.length + enabledCustomSections.length;
                    const totalDefinedCount =
                      SCHEDULE_SEGMENT_DEFINITIONS.length + allCustomSections.length;
                    const firstTopic = getFirstPrimaryTopic(week);
                    const firstVerse = getFirstPrimaryVerse(week);
                    const secondTopic = getSecondPrimaryTopic(week);
                    const secondVerse = getSecondPrimaryVerse(week);

                    return (
                      <div
                        key={week.id}
                        className="bg-white rounded-2xl border border-[#EAE0D5] shadow-xs hover:border-[#D4AF37]/60 transition-all p-5 space-y-4 text-right"
                      >
                        {/* Week Title & Actions */}
                        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between pb-3 border-b border-[#EAE0D5] gap-2">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="w-7 h-7 rounded-lg bg-[#FAF6EE] text-[#7A1523] border border-[#EADCCE] font-black text-xs flex items-center justify-center font-mono">
                                #{week.weekNumber}
                              </span>
                              <h3 className="text-base font-extrabold text-[#2C1813]">{week.date}</h3>
                              {week.isoDate && (
                                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                                  {week.isoDate}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[11px] text-[#8C6B14] hidden md:inline font-medium">
                              💡 انقر على أي فقرة لعرض الخادم الاحتياطي وبيانات التواصل
                            </span>
                            {isHeadOrAssistant && (
                              <>
                                <button
                                  onClick={() => openEditWeekModal(week)}
                                  className="px-3 py-1.5 bg-[#FAF6EE] hover:bg-[#F4ECE0] text-[#7A1523] border border-[#EADBCE] rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 shrink-0"
                                >
                                  <Edit3 className="w-3.5 h-3.5 text-[#A46714]" />
                                  تعديل تكليفات الأسبوع
                                </button>
                                {confirmDeleteWeekId === week.id ? (
                                  <div className="flex items-center gap-1 bg-red-50 border border-red-200 rounded-lg px-2 py-1 text-[11px]">
                                    <span className="font-bold text-red-800">حذف؟</span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        deleteWeeklyScheduleItem(activeSchedule.id, week.id);
                                        setConfirmDeleteWeekId(null);
                                      }}
                                      className="px-2 py-0.5 bg-red-600 text-white rounded font-bold"
                                    >
                                      نعم
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteWeekId(null)}
                                      className="px-2 py-0.5 bg-white text-slate-700 border border-slate-200 rounded font-bold"
                                    >
                                      لا
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    onClick={() => setConfirmDeleteWeekId(week.id)}
                                    className="p-1.5 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-lg transition-colors"
                                    title="حذف الأسبوع"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </div>

                        {/* Joint Lesson & Opening Idea + Per-Grade Lesson Topic & Verse */}
                        <div className="p-3.5 rounded-2xl bg-gradient-to-r from-[#FAF4EB] via-[#FAF6EE] to-[#FFFDF9] border border-[#D4AF37]/70 shadow-2xs space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <div className="w-6 h-6 rounded-lg bg-[#7A1523] text-white flex items-center justify-center shrink-0">
                                <BookOpen className="w-3.5 h-3.5 text-[#F5C542]" />
                              </div>
                              <div>
                                <span className="font-black text-xs text-[#7A1523] block">
                                  الدروس والآيات وخادما الدرس
                                </span>
                                <span className="text-[10px] text-[#8C6B14] font-medium">
                                  درس وآية مستقلة لكل مرحلة (انقر للتفاصيل والخادم الاحتياطي)
                                </span>
                              </div>
                            </div>

                            <span className="px-2.5 py-0.5 rounded-full bg-[#FAF4EB] text-[#7A1523] border border-[#D4AF37] text-[10px] font-bold">
                              أولى ابتدائي + تانية ابتدائي
                            </span>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                            {/* 1st Grade Lesson, Verse & Teacher Card */}
                            <div
                              onClick={() =>
                                setSelectedTaskDetail({
                                  week,
                                  mode: 'lesson_first',
                                  taskTitle: 'درس وآية أولى ابتدائي',
                                  icon: BookOpen,
                                  primaryName: week.lessonTeacherFirst || 'غير محدد',
                                  backupName: week.lessonTeacherFirstBackup || '',
                                })
                              }
                              className="bg-white p-3.5 rounded-xl border border-[#EADBCE] hover:border-[#7A1523] hover:shadow-xs transition-all cursor-pointer group flex flex-col justify-between gap-2.5 text-right"
                            >
                              <div className="space-y-2">
                                <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#F0E6D8]">
                                  <div className="flex items-center gap-1.5">
                                    <span className="w-2.5 h-2.5 rounded-full bg-[#7A1523] shrink-0" />
                                    <span className="text-xs font-black text-[#7A1523]">أولى ابتدائي</span>
                                  </div>
                                  <span className="font-black text-[#2C1813] text-xs">
                                    {week.lessonTeacherFirst || 'غير محدد'}
                                  </span>
                                </div>

                                <div className="bg-[#FAF7F2] rounded-lg px-2.5 py-2 border border-[#F0E6D8] space-y-1">
                                  <div>
                                    <span className="text-[10px] font-bold text-[#7A1523] block">موضوع الدرس:</span>
                                    <p className="text-xs font-bold text-[#2C1813] leading-snug">
                                      {firstTopic || 'لم يُحدد موضوع الدرس بعد'}
                                    </p>
                                  </div>
                                  {firstVerse && (
                                    <div className="pt-1 border-t border-[#EAE0D5]/70">
                                      <span className="text-[10px] font-bold text-[#8C6B14] block">آية الحفظ:</span>
                                      <p className="text-[11px] font-semibold text-[#513B35] leading-relaxed">
                                        {firstVerse}
                                      </p>
                                    </div>
                                  )}
                                </div>
                              </div>

                              <div className="pt-2 border-t border-[#F0E6D8] flex items-center justify-between text-[10px]">
                                <span className="text-[#8C6B14] font-medium flex items-center gap-1">
                                  <ShieldCheck className="w-3 h-3 text-[#A46714]" />
                                  الاحتياطي: <strong className="text-[#2C1813]">{week.lessonTeacherFirstBackup || 'غير محدد'}</strong>
                                </span>
                                <span className="text-[#7A1523] group-hover:underline text-[10px] font-bold">
                                  عرض البديل والتواصل
                                </span>
                              </div>
                            </div>

                            {/* 2nd Grade Lesson, Verse & Teacher Card */}
                            <div
                              onClick={() =>
                                setSelectedTaskDetail({
                                  week,
                                  mode: 'lesson_second',
                                  taskTitle: 'درس وآية تانية ابتدائي',
                                  icon: BookOpen,
                                  primaryName: week.lessonTeacherSecond || 'غير محدد',
                                  backupName: week.lessonTeacherSecondBackup || '',
                                })
                              }
                              className="bg-white p-3.5 rounded-xl border border-[#EADBCE] hover:border-[#A46714] hover:shadow-xs transition-all cursor-pointer group flex flex-col justify-between gap-2.5 text-right"
                            >
                              <div className="space-y-2">
                                <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#F0E6D8]">
                                  <div className="flex items-center gap-1.5">
                                    <span className="w-2.5 h-2.5 rounded-full bg-[#A46714] shrink-0" />
                                    <span className="text-xs font-black text-[#A46714]">تانية ابتدائي</span>
                                  </div>
                                  <span className="font-black text-[#2C1813] text-xs">
                                    {week.lessonTeacherSecond || 'غير محدد'}
                                  </span>
                                </div>

                                <div className="bg-[#FAF7F2] rounded-lg px-2.5 py-2 border border-[#F0E6D8] space-y-1">
                                  <div>
                                    <span className="text-[10px] font-bold text-[#A46714] block">موضوع الدرس:</span>
                                    <p className="text-xs font-bold text-[#2C1813] leading-snug">
                                      {secondTopic || 'لم يُحدد موضوع الدرس بعد'}
                                    </p>
                                  </div>
                                  {secondVerse && (
                                    <div className="pt-1 border-t border-[#EAE0D5]/70">
                                      <span className="text-[10px] font-bold text-[#8C6B14] block">آية الحفظ:</span>
                                      <p className="text-[11px] font-semibold text-[#513B35] leading-relaxed">
                                        {secondVerse}
                                      </p>
                                    </div>
                                  )}
                                </div>
                              </div>

                              <div className="pt-2 border-t border-[#F0E6D8] flex items-center justify-between text-[10px]">
                                <span className="text-[#8C6B14] font-medium flex items-center gap-1">
                                  <ShieldCheck className="w-3 h-3 text-[#A46714]" />
                                  الاحتياطي: <strong className="text-[#2C1813]">{week.lessonTeacherSecondBackup || 'غير محدد'}</strong>
                                </span>
                                <span className="text-[#7A1523] group-hover:underline text-[10px] font-bold">
                                  عرض البديل والتواصل
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Optional Program Segments (Standard + Custom) */}
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-1 text-[11px]">
                            <span className="font-bold text-[#7A1523]">
                              فقرات اليوم الروحي المفعّلة لهذا الأسبوع ({totalEnabledCount} من {totalDefinedCount} فقرات):
                            </span>
                            <span className="text-[#755953]">كل فقرة اختيارية حسب ترتيب اليوم</span>
                          </div>

                          {totalEnabledCount > 0 ? (
                            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 text-xs">
                              {enabledSegments.map((def) => {
                                const seg = week.segments[def.key];
                                const SegIcon = SEGMENT_ICONS[def.key];
                                return (
                                  <button
                                    key={def.key}
                                    type="button"
                                    onClick={() =>
                                      setSelectedTaskDetail({
                                        week,
                                        mode: 'segment',
                                        segmentKey: def.key,
                                        taskTitle: def.modalTitle,
                                        icon: SegIcon,
                                        primaryName: seg.primary || 'غير محدد',
                                        backupName: seg.backup,
                                      })
                                    }
                                    className="p-2.5 rounded-xl bg-[#FAF7F2] border border-[#EAE0D5] hover:border-[#D4AF37] hover:bg-[#FFFDF9] transition-all text-right cursor-pointer group flex flex-col justify-between shadow-2xs hover:shadow-xs min-w-0"
                                  >
                                    <div className="min-w-0">
                                      <span className="text-[#755953] block text-[11px] mb-1 font-bold flex items-center gap-1 min-w-0">
                                        <SegIcon className="w-3.5 h-3.5 text-[#A46714] shrink-0" />
                                        <span className="truncate">{def.label}:</span>
                                      </span>
                                      <span className="font-bold text-[#2C1813] block truncate text-xs">
                                        {seg.primary || 'غير محدد'}
                                      </span>
                                    </div>
                                    <div className="mt-1.5 pt-1 border-t border-[#EAE0D5]/70 flex items-center justify-between text-[9px] min-w-0">
                                      <span className="text-[#8C6B14] font-medium truncate flex items-center gap-0.5">
                                        <ShieldCheck className="w-2.5 h-2.5 text-[#A46714] shrink-0" />
                                        <span className="truncate">احتياطي: {seg.backup || 'غير محدد'}</span>
                                      </span>
                                    </div>
                                  </button>
                                );
                              })}

                              {enabledCustomSections.map((sec) => {
                                const primaryDisplay = resolveServantDisplayName(
                                  sec.primaryServantId,
                                  servants
                                );
                                const backupDisplay = resolveServantDisplayName(
                                  sec.backupServantId,
                                  servants
                                );
                                return (
                                  <button
                                    key={sec.id}
                                    type="button"
                                    onClick={() =>
                                      setSelectedTaskDetail({
                                        week,
                                        mode: 'custom_segment',
                                        customSectionId: sec.id,
                                        taskTitle: sec.title,
                                        icon: Sparkles,
                                        primaryName: primaryDisplay || 'غير محدد',
                                        backupName: backupDisplay,
                                      })
                                    }
                                    className="p-2.5 rounded-xl bg-[#FAF7F2] border border-[#EAE0D5] hover:border-[#D4AF37] hover:bg-[#FFFDF9] transition-all text-right cursor-pointer group flex flex-col justify-between shadow-2xs hover:shadow-xs min-w-0"
                                  >
                                    <div className="min-w-0">
                                      <span className="text-[#755953] block text-[11px] mb-1 font-bold flex items-center gap-1 min-w-0">
                                        <Sparkles className="w-3.5 h-3.5 text-[#A46714] shrink-0" />
                                        <span className="truncate">{sec.title}:</span>
                                      </span>
                                      <span className="font-bold text-[#2C1813] block truncate text-xs">
                                        {primaryDisplay || 'غير محدد'}
                                      </span>
                                    </div>
                                    <div className="mt-1.5 pt-1 border-t border-[#EAE0D5]/70 flex items-center justify-between text-[9px] min-w-0">
                                      <span className="text-[#8C6B14] font-medium truncate flex items-center gap-0.5">
                                        <ShieldCheck className="w-2.5 h-2.5 text-[#A46714] shrink-0" />
                                        <span className="truncate">احتياطي: {backupDisplay || 'غير محدد'}</span>
                                      </span>
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          ) : (
                            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 text-center">
                              لم يتم تفعيل فقرات إضافية لهذا الأسبوع (جميع الفقرات اختيارية).
                            </div>
                          )}
                        </div>

                        {/* Notes */}
                        {week.notes && (
                          <div className="bg-[#FAF7F2] p-2.5 rounded-xl border border-[#EAE0D5] text-xs">
                            <span className="text-[#755953] font-bold ml-1.5">ملاحظات ومستلزمات:</span>
                            <span className="font-medium text-[#2C1813]">{week.notes}</span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {/* Task Details & Backup Servant Modal */}
          {selectedTaskDetail && (() => {
            const primaryServantObj = findServant(selectedTaskDetail.primaryName);
            const backupServantObj = findServant(selectedTaskDetail.backupName);
            const IconComponent = selectedTaskDetail.icon;

            return (
              <div className="fixed inset-0 w-full h-full z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-sm animate-in fade-in">
                <div
                  className="w-full max-w-[calc(100vw-24px)] sm:max-w-lg mx-auto bg-white rounded-3xl shadow-2xl border border-[#EAE0D5] overflow-hidden overflow-x-hidden flex flex-col max-h-[92vh]"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-[#EAE0D5] flex items-center justify-between gap-2 bg-gradient-to-r from-[#FAF4EB] via-[#FAF6EE] to-[#FFFDF9] shrink-0">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-xl bg-[#7A1523] text-white flex items-center justify-center shrink-0 shadow-2xs">
                        <IconComponent className="w-4 h-4 text-[#F5C542]" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-black text-[#7A1523] break-words">
                          {selectedTaskDetail.taskTitle}
                        </h3>
                        <p className="text-[11px] text-[#755953]">
                          #{selectedTaskDetail.week.weekNumber} · {selectedTaskDetail.week.date}
                        </p>
                      </div>
                    </div>

                    <button
                      onClick={() => setSelectedTaskDetail(null)}
                      className="min-w-[40px] min-h-[40px] flex items-center justify-center text-[#755953] hover:text-[#2C1813] rounded-xl transition-colors shrink-0"
                      aria-label="إغلاق"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <div className="p-4 sm:p-6 space-y-4 overflow-y-auto text-right">
                    {selectedTaskDetail.mode === 'lesson_first' ? (
                      <div className="p-3 rounded-xl bg-[#FAF6EE] border border-[#D4AF37]/50 text-xs space-y-1.5">
                        <div>
                          <span className="font-bold text-[#7A1523] block mb-0.5">موضوع درس أولى ابتدائي:</span>
                          <p className="text-[#2C1813] font-bold">
                            {getFirstPrimaryTopic(selectedTaskDetail.week) || 'غير محدد'}
                          </p>
                        </div>
                        {getFirstPrimaryVerse(selectedTaskDetail.week) && (
                          <div className="pt-1.5 border-t border-[#D4AF37]/30">
                            <span className="font-bold text-[#8C6B14] block mb-0.5">آية أولى ابتدائي للحفظ:</span>
                            <p className="text-[#2C1813] font-medium">
                              {getFirstPrimaryVerse(selectedTaskDetail.week)}
                            </p>
                          </div>
                        )}
                      </div>
                    ) : selectedTaskDetail.mode === 'lesson_second' ? (
                      <div className="p-3 rounded-xl bg-[#FAF6EE] border border-[#D4AF37]/50 text-xs space-y-1.5">
                        <div>
                          <span className="font-bold text-[#A46714] block mb-0.5">موضوع درس تانية ابتدائي:</span>
                          <p className="text-[#2C1813] font-bold">
                            {getSecondPrimaryTopic(selectedTaskDetail.week) || 'غير محدد'}
                          </p>
                        </div>
                        {getSecondPrimaryVerse(selectedTaskDetail.week) && (
                          <div className="pt-1.5 border-t border-[#D4AF37]/30">
                            <span className="font-bold text-[#8C6B14] block mb-0.5">آية تانية ابتدائي للحفظ:</span>
                            <p className="text-[#2C1813] font-medium">
                              {getSecondPrimaryVerse(selectedTaskDetail.week)}
                            </p>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                        <div className="p-3 rounded-xl bg-[#FAF6EE] border border-[#D4AF37]/50">
                          <span className="font-bold text-[#7A1523] block mb-0.5">درس أولى ابتدائي:</span>
                          <p className="text-[#2C1813] font-bold">
                            {getFirstPrimaryTopic(selectedTaskDetail.week) || 'غير محدد'}
                          </p>
                          {getFirstPrimaryVerse(selectedTaskDetail.week) && (
                            <p className="text-[11px] text-[#513B35] mt-1">
                              {getFirstPrimaryVerse(selectedTaskDetail.week)}
                            </p>
                          )}
                        </div>
                        <div className="p-3 rounded-xl bg-[#FAF6EE] border border-[#D4AF37]/50">
                          <span className="font-bold text-[#A46714] block mb-0.5">درس تانية ابتدائي:</span>
                          <p className="text-[#2C1813] font-bold">
                            {getSecondPrimaryTopic(selectedTaskDetail.week) || 'غير محدد'}
                          </p>
                          {getSecondPrimaryVerse(selectedTaskDetail.week) && (
                            <p className="text-[11px] text-[#513B35] mt-1">
                              {getSecondPrimaryVerse(selectedTaskDetail.week)}
                            </p>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Primary Servant Card */}
                    <div className="p-4 rounded-2xl bg-white border-2 border-[#7A1523]/30 shadow-xs space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="px-2.5 py-0.5 rounded-full bg-[#7A1523] text-white text-[11px] font-bold shadow-2xs">
                          🌟 الخادم الأساسي المكلف
                        </span>
                        <span className="text-[11px] text-[#755953]">المسؤول المباشر عن الفقرة</span>
                      </div>

                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="w-11 h-11 rounded-2xl bg-[#FAF6EE] border border-[#D4AF37] flex items-center justify-center text-xl shrink-0">
                            {selectedTaskDetail.primaryName.includes('ميس') ? '👩‍🏫' : '👨‍🏫'}
                          </div>
                          <div>
                            <h4 className="text-sm font-black text-[#2C1813]">
                              {selectedTaskDetail.primaryName}
                            </h4>
                            <p className="text-[11px] text-[#7A1523] font-bold">
                              {primaryServantObj?.title || 'خادم بأسرة أولى وثانية'}
                            </p>
                          </div>
                        </div>

                        {primaryServantObj?.phone && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <a
                              href={`tel:${primaryServantObj.phone}`}
                              className="p-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 transition-colors flex items-center gap-1 text-xs font-bold"
                            >
                              <Phone className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">اتصال</span>
                            </a>
                            {(() => {
                              const waUrl = formatWhatsAppUrl(primaryServantObj.phone);
                              return waUrl ? (
                                <a
                                  href={waUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="p-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white transition-colors flex items-center gap-1 text-xs font-bold shadow-2xs"
                                >
                                  <MessageCircle className="w-3.5 h-3.5" />
                                  <span className="hidden sm:inline">واتساب</span>
                                </a>
                              ) : null;
                            })()}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Backup Servant Card */}
                    <div className="p-4 rounded-2xl bg-gradient-to-r from-[#FAF4EB] via-[#FAF6EE] to-[#FFFDF9] border-2 border-[#D4AF37] shadow-xs space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="px-2.5 py-0.5 rounded-full bg-[#D4AF37] text-[#2C1813] text-[11px] font-black shadow-2xs flex items-center gap-1">
                          <ShieldCheck className="w-3.5 h-3.5 text-[#7A1523]" />
                          🛡️ الخادم الاحتياطي
                        </span>
                        <span className="text-[10px] text-[#8C6B14] font-bold">جاهز عند الاعتذار</span>
                      </div>

                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="w-11 h-11 rounded-2xl bg-white border border-[#D4AF37] flex items-center justify-center text-xl shrink-0 shadow-2xs">
                            {selectedTaskDetail.backupName?.includes('ميس') ? '👩‍🏫' : '👨‍🏫'}
                          </div>
                          <div>
                            <h4 className="text-sm font-black text-[#2C1813]">
                              {selectedTaskDetail.backupName || 'لم يتم تحديد خادم احتياطي'}
                            </h4>
                            <p className="text-[11px] text-[#8C6B14] font-bold">
                              {backupServantObj?.title || 'خادم احتياطي معتمد بالأسرة'}
                            </p>
                          </div>
                        </div>

                        {backupServantObj?.phone && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <a
                              href={`tel:${backupServantObj.phone}`}
                              className="p-2 rounded-xl bg-white hover:bg-amber-50 text-[#7A1523] border border-[#D4AF37] transition-colors flex items-center gap-1 text-xs font-bold"
                            >
                              <Phone className="w-3.5 h-3.5 text-[#A46714]" />
                              <span className="hidden sm:inline">اتصال</span>
                            </a>
                            {(() => {
                              const waUrl = formatWhatsAppUrl(backupServantObj.phone);
                              return waUrl ? (
                                <a
                                  href={waUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="p-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white transition-colors flex items-center gap-1 text-xs font-bold shadow-2xs"
                                >
                                  <MessageCircle className="w-3.5 h-3.5" />
                                  <span className="hidden sm:inline">واتساب</span>
                                </a>
                              ) : null;
                            })()}
                          </div>
                        )}
                      </div>
                    </div>

                    {isHeadOrAssistant && selectedTaskDetail.backupName && (
                      <div className="p-3 bg-[#FAF7F2] rounded-xl border border-[#EAE0D5] flex items-center justify-between gap-2">
                        <span className="text-[11px] text-[#755953]">
                          هل اعتذر الخادم الأساسي وتريد تبديله بالخادم الاحتياطي؟
                        </span>
                        <button
                          type="button"
                          onClick={handleSwapPrimaryAndBackup}
                          className="px-3 py-1.5 bg-[#FAF4EB] hover:bg-[#F4ECE0] text-[#7A1523] border border-[#D4AF37] rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 shrink-0"
                        >
                          <ArrowLeftRight className="w-3.5 h-3.5 text-[#A46714]" />
                          تبديل الأدوار
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="px-6 py-3 border-t border-[#EAE0D5] bg-[#FAF7F2] flex items-center justify-between">
                    {isHeadOrAssistant && (
                      <button
                        type="button"
                        onClick={() => {
                          const weekToEdit = selectedTaskDetail.week;
                          setSelectedTaskDetail(null);
                          openEditWeekModal(weekToEdit);
                        }}
                        className="text-xs text-[#7A1523] font-bold hover:underline flex items-center gap-1"
                      >
                        <Edit3 className="w-3.5 h-3.5 text-[#A46714]" />
                        تعديل كافة تكليفات هذا الأسبوع
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setSelectedTaskDetail(null)}
                      className="px-4 py-1.5 bg-white border border-[#EAE0D5] text-[#2C1813] hover:bg-[#FAF4EB] rounded-xl text-xs font-bold transition-colors mr-auto"
                    >
                      إغلاق
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Edit Week Modal (Head & Assistant) */}
          {editingWeek && (
            <div className="fixed inset-0 w-full h-full z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-sm animate-in fade-in">
              <div
                className="w-full max-w-[calc(100vw-24px)] sm:max-w-4xl mx-auto bg-white rounded-3xl shadow-2xl border border-[#EAE0D5] overflow-hidden overflow-x-hidden flex flex-col max-h-[92vh]"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-[#EAE0D5] flex items-center justify-between gap-2 bg-[#FAF6EE]">
                  <div className="min-w-0">
                    <h3 className="text-sm sm:text-base font-bold text-[#7A1523]">
                      تعديل تكليفات وفقرات الأسبوع ({editingWeek.date})
                    </h3>
                    <p className="text-[11px] text-[#755953]">
                      فعّل الفقرات المطلوبة لهذا الأسبوع فقط وعطّل غير المطلوب (كل فقرة اختيارية)
                    </p>
                  </div>
                  <button
                    onClick={() => setEditingWeek(null)}
                    className="p-1.5 text-[#755953] hover:text-[#2C1813] rounded-lg shrink-0"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <form onSubmit={handleSaveWeekEdit} className="p-4 sm:p-6 space-y-4 overflow-y-auto text-right">
                  {/* Date Picker */}
                  <div>
                    <label className="block text-xs font-bold text-[#2C1813] mb-1">
                      تاريخ اليوم بالتقويم (يُحذف تلقائياً بعد انتهائه):
                    </label>
                    <input
                      type="date"
                      required
                      value={editingWeek.isoDate || parseArabicDateToIso(editingWeek.date) || ''}
                      onChange={(e) =>
                        setEditingWeek({
                          ...editingWeek,
                          isoDate: e.target.value,
                          date: formatArabicDateLabel(e.target.value),
                        })
                      }
                      className="w-full px-3 py-1.5 text-xs border border-[#EAE0D5] rounded-xl bg-[#FAF7F2] text-[#2C1813] font-mono focus:outline-hidden focus:ring-2 focus:ring-[#7A1523]"
                    />
                    {editingWeek.isoDate && (
                      <span className="text-[10px] text-[#7A1523] font-bold block mt-1">
                        التسمية الظاهرة: {formatArabicDateLabel(editingWeek.isoDate)}
                      </span>
                    )}
                  </div>

                  {/* Per-Grade Lesson Topic, Verse & Teachers Section */}
                  <div className="p-3.5 rounded-2xl bg-[#FAF6EE] border border-[#D4AF37]/50 space-y-3">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <label className="block text-xs font-black text-[#7A1523] flex items-center gap-1.5">
                        <BookOpen className="w-3.5 h-3.5 text-[#A46714]" />
                        موضوع الدرس والآية وخدام الدرس لكل مرحلة:
                      </label>
                      <span className="text-[10px] text-[#8C6B14] font-semibold bg-white px-2 py-0.5 rounded-full border border-[#D4AF37]/40">
                        أولى ابتدائي مستقلة عن تانية ابتدائي
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                      {/* First Primary */}
                      <div className="p-3.5 bg-white rounded-xl border border-[#EADBCE] space-y-2.5">
                        <span className="text-xs font-black text-[#7A1523] block pb-1.5 border-b border-[#F0E6D8]">
                          أولى ابتدائي (الدرس والآية والخدام):
                        </span>
                        <div>
                          <label className="block text-[11px] font-bold text-[#2C1813] mb-1">
                            موضوع درس أولى ابتدائي:
                          </label>
                          <input
                            type="text"
                            required
                            value={editingWeek.firstPrimaryLessonTopic ?? ''}
                            onChange={(e) =>
                              setEditingWeek({ ...editingWeek, firstPrimaryLessonTopic: e.target.value })
                            }
                            placeholder="اكتب عنوان درس أولى ابتدائي..."
                            className="w-full px-3 py-1.5 text-xs border border-[#EAE0D5] rounded-xl bg-[#FAF7F2] text-[#2C1813] focus:outline-hidden focus:ring-2 focus:ring-[#7A1523]"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-[#2C1813] mb-1">
                            آية أولى ابتدائي للحفظ:
                          </label>
                          <input
                            type="text"
                            value={editingWeek.firstPrimaryVerse ?? ''}
                            onChange={(e) =>
                              setEditingWeek({ ...editingWeek, firstPrimaryVerse: e.target.value })
                            }
                            placeholder="اكتب آية الحفظ لأولى ابتدائي..."
                            className="w-full px-3 py-1.5 text-xs border border-[#EAE0D5] rounded-xl bg-[#FAF7F2] text-[#2C1813] focus:outline-hidden focus:ring-2 focus:ring-[#7A1523]"
                          />
                        </div>
                        <ServantSelectField
                          label="الخادم الأساسي (أولى):"
                          value={editingWeek.lessonTeacherFirst || ''}
                          onChange={(val) => setEditingWeek({ ...editingWeek, lessonTeacherFirst: val })}
                          servants={servants}
                        />
                        <ServantSelectField
                          label="الخادم الاحتياطي (أولى):"
                          value={editingWeek.lessonTeacherFirstBackup || ''}
                          onChange={(val) => setEditingWeek({ ...editingWeek, lessonTeacherFirstBackup: val })}
                          servants={servants}
                          isBackup
                        />
                      </div>

                      {/* Second Primary */}
                      <div className="p-3.5 bg-white rounded-xl border border-[#EADBCE] space-y-2.5">
                        <span className="text-xs font-black text-[#A46714] block pb-1.5 border-b border-[#F0E6D8]">
                          تانية ابتدائي (الدرس والآية والخدام):
                        </span>
                        <div>
                          <label className="block text-[11px] font-bold text-[#2C1813] mb-1">
                            موضوع درس تانية ابتدائي:
                          </label>
                          <input
                            type="text"
                            required
                            value={editingWeek.secondPrimaryLessonTopic ?? ''}
                            onChange={(e) =>
                              setEditingWeek({ ...editingWeek, secondPrimaryLessonTopic: e.target.value })
                            }
                            placeholder="اكتب عنوان درس تانية ابتدائي..."
                            className="w-full px-3 py-1.5 text-xs border border-[#EAE0D5] rounded-xl bg-[#FAF7F2] text-[#2C1813] focus:outline-hidden focus:ring-2 focus:ring-[#7A1523]"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-[#2C1813] mb-1">
                            آية تانية ابتدائي للحفظ:
                          </label>
                          <input
                            type="text"
                            value={editingWeek.secondPrimaryVerse ?? ''}
                            onChange={(e) =>
                              setEditingWeek({ ...editingWeek, secondPrimaryVerse: e.target.value })
                            }
                            placeholder="اكتب آية الحفظ لتانية ابتدائي..."
                            className="w-full px-3 py-1.5 text-xs border border-[#EAE0D5] rounded-xl bg-[#FAF7F2] text-[#2C1813] focus:outline-hidden focus:ring-2 focus:ring-[#7A1523]"
                          />
                        </div>
                        <ServantSelectField
                          label="الخادم الأساسي (ثانية):"
                          value={editingWeek.lessonTeacherSecond || ''}
                          onChange={(val) => setEditingWeek({ ...editingWeek, lessonTeacherSecond: val })}
                          servants={servants}
                        />
                        <ServantSelectField
                          label="الخادم الاحتياطي (ثانية):"
                          value={editingWeek.lessonTeacherSecondBackup || ''}
                          onChange={(val) => setEditingWeek({ ...editingWeek, lessonTeacherSecondBackup: val })}
                          servants={servants}
                          isBackup
                        />
                      </div>
                    </div>
                  </div>

                  {/* Optional Program Segments (Standard + Custom) */}
                  <OptionalSectionsEditor
                    segments={editingWeek.segments}
                    customSections={editingWeek.customSections || []}
                    servants={servants}
                    onToggleStandard={toggleEditSegment}
                    onRestoreAllStandard={restoreAllEditStandardSegments}
                    onUpdateStandardField={updateEditSegmentField}
                    onAddCustom={addEditCustomSection}
                    onToggleCustom={toggleEditCustomSection}
                    onUpdateCustomField={updateEditCustomSectionField}
                    onDeleteCustom={deleteEditCustomSection}
                  />

                  <div>
                    <label className="block text-xs font-bold text-[#2C1813] mb-1">
                      ملاحظات ومستلزمات:
                    </label>
                    <textarea
                      rows={2}
                      value={editingWeek.notes || ''}
                      onChange={(e) => setEditingWeek({ ...editingWeek, notes: e.target.value })}
                      className="w-full px-3 py-1.5 text-xs border border-[#EAE0D5] rounded-xl bg-[#FAF7F2] text-[#2C1813] focus:outline-hidden focus:ring-2 focus:ring-[#7A1523]"
                    />
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#EAE0D5]">
                    <button
                      type="button"
                      onClick={() => setEditingWeek(null)}
                      className="px-4 py-2 text-xs text-[#755953] hover:text-[#2C1813]"
                    >
                      إلغاء
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 bg-[#7A1523] hover:bg-[#620F1B] text-white rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 shadow-xs"
                    >
                      <Save className="w-4 h-4 text-[#F5C542]" />
                      حفظ تكليفات الأسبوع
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Add New Week Modal (Head & Assistant) */}
          {isAddingNewWeek && (
            <div className="fixed inset-0 w-full h-full z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-sm animate-in fade-in">
              <div
                className="w-full max-w-[calc(100vw-24px)] sm:max-w-4xl mx-auto bg-white rounded-3xl shadow-2xl border border-[#EAE0D5] overflow-hidden overflow-x-hidden flex flex-col max-h-[92vh]"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-[#EAE0D5] flex items-center justify-between gap-2 bg-[#FAF6EE]">
                  <div className="min-w-0">
                    <h3 className="text-sm sm:text-base font-bold text-[#7A1523]">
                      إضافة أسبوع جديد لجدول ({activeSchedule?.monthName || formatArabicMonthLabel(newWeekData.isoDate)})
                    </h3>
                    <p className="text-[11px] text-[#755953]">
                      حدد التاريخ والفقرات الاختيارية المطلوبة لهذا الأسبوع
                    </p>
                  </div>
                  <button
                    onClick={() => setIsAddingNewWeek(false)}
                    className="p-1.5 text-[#755953] hover:text-[#2C1813] rounded-lg shrink-0"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <form onSubmit={handleAddNewWeek} className="p-4 sm:p-6 space-y-4 overflow-y-auto text-right">
                  <div>
                    <label className="block text-xs font-bold text-[#2C1813] mb-1">
                      تاريخ اليوم بالتقويم (يُحذف تلقائياً بعد انتهائه):
                    </label>
                    <input
                      type="date"
                      required
                      min={getTodayLocalIsoDate()}
                      value={newWeekData.isoDate}
                      onChange={(e) =>
                        setNewWeekData({
                          ...newWeekData,
                          isoDate: e.target.value,
                          date: formatArabicDateLabel(e.target.value),
                        })
                      }
                      className="w-full px-3 py-1.5 text-xs border border-[#EAE0D5] rounded-xl bg-[#FAF7F2] text-[#2C1813] font-mono focus:outline-hidden focus:ring-2 focus:ring-[#7A1523]"
                    />
                    {newWeekData.isoDate && (
                      <span className="text-[10px] text-[#7A1523] font-bold block mt-1">
                        التسمية الظاهرة: {formatArabicDateLabel(newWeekData.isoDate)}
                      </span>
                    )}
                  </div>

                  {/* Per-Grade Lesson Topic, Verse & Teachers */}
                  <div className="p-3.5 rounded-2xl bg-[#FAF6EE] border border-[#D4AF37]/50 space-y-3">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <label className="block text-xs font-black text-[#7A1523] flex items-center gap-1.5">
                        <BookOpen className="w-3.5 h-3.5 text-[#A46714]" />
                        موضوع الدرس والآية وخدام الدرس لكل مرحلة:
                      </label>
                      <span className="text-[10px] text-[#8C6B14] font-semibold bg-white px-2 py-0.5 rounded-full border border-[#D4AF37]/40">
                        أولى ابتدائي مستقلة عن تانية ابتدائي
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                      {/* First Primary */}
                      <div className="p-3.5 bg-white rounded-xl border border-[#EADBCE] space-y-2.5">
                        <span className="text-xs font-black text-[#7A1523] block pb-1.5 border-b border-[#F0E6D8]">
                          أولى ابتدائي (الدرس والآية والخدام):
                        </span>
                        <div>
                          <label className="block text-[11px] font-bold text-[#2C1813] mb-1">
                            موضوع درس أولى ابتدائي:
                          </label>
                          <input
                            type="text"
                            required
                            value={newWeekData.firstPrimaryLessonTopic ?? ''}
                            onChange={(e) =>
                              setNewWeekData({ ...newWeekData, firstPrimaryLessonTopic: e.target.value })
                            }
                            placeholder="اكتب عنوان درس أولى ابتدائي..."
                            className="w-full px-3 py-1.5 text-xs border border-[#EAE0D5] rounded-xl bg-[#FAF7F2] text-[#2C1813] focus:outline-hidden focus:ring-2 focus:ring-[#7A1523]"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-[#2C1813] mb-1">
                            آية أولى ابتدائي للحفظ:
                          </label>
                          <input
                            type="text"
                            value={newWeekData.firstPrimaryVerse ?? ''}
                            onChange={(e) =>
                              setNewWeekData({ ...newWeekData, firstPrimaryVerse: e.target.value })
                            }
                            placeholder="اكتب آية الحفظ لأولى ابتدائي..."
                            className="w-full px-3 py-1.5 text-xs border border-[#EAE0D5] rounded-xl bg-[#FAF7F2] text-[#2C1813] focus:outline-hidden focus:ring-2 focus:ring-[#7A1523]"
                          />
                        </div>
                        <ServantSelectField
                          label="الخادم الأساسي (أولى):"
                          value={newWeekData.lessonTeacherFirst || ''}
                          onChange={(val) => setNewWeekData({ ...newWeekData, lessonTeacherFirst: val })}
                          servants={servants}
                        />
                        <ServantSelectField
                          label="الخادم الاحتياطي (أولى):"
                          value={newWeekData.lessonTeacherFirstBackup || ''}
                          onChange={(val) => setNewWeekData({ ...newWeekData, lessonTeacherFirstBackup: val })}
                          servants={servants}
                          isBackup
                        />
                      </div>

                      {/* Second Primary */}
                      <div className="p-3.5 bg-white rounded-xl border border-[#EADBCE] space-y-2.5">
                        <span className="text-xs font-black text-[#A46714] block pb-1.5 border-b border-[#F0E6D8]">
                          تانية ابتدائي (الدرس والآية والخدام):
                        </span>
                        <div>
                          <label className="block text-[11px] font-bold text-[#2C1813] mb-1">
                            موضوع درس تانية ابتدائي:
                          </label>
                          <input
                            type="text"
                            required
                            value={newWeekData.secondPrimaryLessonTopic ?? ''}
                            onChange={(e) =>
                              setNewWeekData({ ...newWeekData, secondPrimaryLessonTopic: e.target.value })
                            }
                            placeholder="اكتب عنوان درس تانية ابتدائي..."
                            className="w-full px-3 py-1.5 text-xs border border-[#EAE0D5] rounded-xl bg-[#FAF7F2] text-[#2C1813] focus:outline-hidden focus:ring-2 focus:ring-[#7A1523]"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-[#2C1813] mb-1">
                            آية تانية ابتدائي للحفظ:
                          </label>
                          <input
                            type="text"
                            value={newWeekData.secondPrimaryVerse ?? ''}
                            onChange={(e) =>
                              setNewWeekData({ ...newWeekData, secondPrimaryVerse: e.target.value })
                            }
                            placeholder="اكتب آية الحفظ لتانية ابتدائي..."
                            className="w-full px-3 py-1.5 text-xs border border-[#EAE0D5] rounded-xl bg-[#FAF7F2] text-[#2C1813] focus:outline-hidden focus:ring-2 focus:ring-[#7A1523]"
                          />
                        </div>
                        <ServantSelectField
                          label="الخادم الأساسي (ثانية):"
                          value={newWeekData.lessonTeacherSecond || ''}
                          onChange={(val) => setNewWeekData({ ...newWeekData, lessonTeacherSecond: val })}
                          servants={servants}
                        />
                        <ServantSelectField
                          label="الخادم الاحتياطي (ثانية):"
                          value={newWeekData.lessonTeacherSecondBackup || ''}
                          onChange={(val) => setNewWeekData({ ...newWeekData, lessonTeacherSecondBackup: val })}
                          servants={servants}
                          isBackup
                        />
                      </div>
                    </div>
                  </div>

                  {/* Optional Program Segments (Standard + Custom) */}
                  <OptionalSectionsEditor
                    segments={newWeekData.segments}
                    customSections={newWeekData.customSections || []}
                    servants={servants}
                    onToggleStandard={toggleNewSegment}
                    onRestoreAllStandard={restoreAllNewStandardSegments}
                    onUpdateStandardField={updateNewSegmentField}
                    onAddCustom={addNewCustomSection}
                    onToggleCustom={toggleNewCustomSection}
                    onUpdateCustomField={updateNewCustomSectionField}
                    onDeleteCustom={deleteNewCustomSection}
                  />

                  <div>
                    <label className="block text-xs font-bold text-[#2C1813] mb-1">
                      ملاحظات ومستلزمات:
                    </label>
                    <textarea
                      rows={2}
                      value={newWeekData.notes || ''}
                      onChange={(e) => setNewWeekData({ ...newWeekData, notes: e.target.value })}
                      className="w-full px-3 py-1.5 text-xs border border-[#EAE0D5] rounded-xl bg-[#FAF7F2] text-[#2C1813] focus:outline-hidden focus:ring-2 focus:ring-[#7A1523]"
                    />
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#EAE0D5]">
                    <button
                      type="button"
                      onClick={() => setIsAddingNewWeek(false)}
                      className="px-4 py-2 text-xs text-[#755953] hover:text-[#2C1813]"
                    >
                      إلغاء
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 bg-[#7A1523] hover:bg-[#620F1B] text-white rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 shadow-xs"
                    >
                      <Plus className="w-4 h-4 text-[#F5C542]" />
                      إضافة الأسبوع للجدول
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
