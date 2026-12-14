import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { GradeLevel } from '../../types';
import { ParsedImportStudent, parseStudentImportFile } from '../../utils/attendanceHelper';
import { X, Upload, FileSpreadsheet, CheckCircle2, AlertCircle } from 'lucide-react';

interface ExcelImportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ExcelImportModal: React.FC<ExcelImportModalProps> = ({ isOpen, onClose }) => {
  const { students, importStudentsBatch } = useApp();

  const [defaultGrade, setDefaultGrade] = useState<GradeLevel>('first_primary');
  const [selectedFileName, setSelectedFileName] = useState('');
  const [parsedRows, setParsedRows] = useState<ParsedImportStudent[]>([]);
  const [selectedRowIndices, setSelectedRowIndices] = useState<Set<number>>(new Set());
  const [parseError, setParseError] = useState<string | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [importResult, setImportResult] = useState<{
    successCount: number;
    failed: Array<{ name: string; error: string }>;
  } | null>(null);

  if (!isOpen) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setParseError(null);
    setImportResult(null);
    setIsParsing(true);
    setSelectedFileName(file.name);

    try {
      const rows = await parseStudentImportFile(file, defaultGrade, students);
      if (rows.length === 0) {
        setParseError('لم يتم العثور على صفوف مخدومين صالحة داخل الملف.');
        setParsedRows([]);
        setSelectedRowIndices(new Set());
      } else {
        setParsedRows(rows);
        // Auto-select non-duplicate rows
        const initialSelected = new Set<number>();
        rows.forEach((r, idx) => {
          if (!r.isDuplicateWarning) initialSelected.add(idx);
        });
        setSelectedRowIndices(initialSelected);
      }
    } catch (err: unknown) {
      setParseError(err instanceof Error ? err.message : 'تعذر قراءة ملف Excel / CSV');
      setParsedRows([]);
      setSelectedRowIndices(new Set());
    } finally {
      setIsParsing(false);
      e.target.value = '';
    }
  };

  const toggleRow = (idx: number) => {
    setSelectedRowIndices((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const handleConfirmImport = async () => {
    const toImport = parsedRows.filter((_, idx) => selectedRowIndices.has(idx));
    if (toImport.length === 0 || isImporting) return;

    setIsImporting(true);
    const result = await importStudentsBatch(
      toImport.map((r) => ({
        name: r.name,
        grade: r.grade,
        gender: r.gender,
        className: r.className,
        birthDate: r.birthDate,
        parentPhone: r.parentPhone,
        motherPhone: r.motherPhone,
        address: r.address,
        deaconOrChoir: r.deaconOrChoir,
        healthNotes: r.healthNotes,
        spiritualNotes: r.spiritualNotes,
      }))
    );
    setIsImporting(false);
    setImportResult(result);

    if (result.successCount > 0 && result.failed.length === 0) {
      setTimeout(() => {
        setParsedRows([]);
        setSelectedRowIndices(new Set());
        setSelectedFileName('');
        setImportResult(null);
        onClose();
      }, 1600);
    }
  };

  const duplicateCount = parsedRows.filter((r) => r.isDuplicateWarning).length;

  return (
    <div
      className="fixed inset-0 w-full h-full z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-sm animate-in fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[calc(100vw-24px)] sm:max-w-3xl mx-auto bg-white rounded-3xl shadow-2xl border border-[#EAE0D5] overflow-hidden overflow-x-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#EAE0D5] bg-[#FAF6EE] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#7A1523] text-white flex items-center justify-center shadow-xs">
              <FileSpreadsheet className="w-5 h-5 text-[#F5C542]" />
            </div>
            <div>
              <h3 className="text-base font-black text-[#2C1813]">
                استيراد وتسجيل المخدومين من ملف Excel / CSV
              </h3>
              <p className="text-xs text-[#755953]">
                ارفع كشف الأسماء للمراجعة ثم اعتماد التسجيل دفعة واحدة
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[#755953] hover:text-[#2C1813] rounded-lg hover:bg-[#FAF4EB]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1 text-right text-xs">
          {/* Default Grade & File Picker */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#FAF7F2] p-4 rounded-2xl border border-[#EAE0D5]">
            <div>
              <label className="block font-bold text-[#2C1813] mb-1.5">
                المرحلة الافتراضية (إذا لم ترد بالملف):
              </label>
              <select
                value={defaultGrade}
                onChange={(e) => setDefaultGrade(e.target.value as GradeLevel)}
                className="w-full px-3 py-2 bg-white border border-[#EAE0D5] rounded-xl font-bold text-[#2C1813] focus:outline-hidden focus:ring-2 focus:ring-[#7A1523]"
              >
                <option value="first_primary">الصف الأول الابتدائي (أولى ابتدائي)</option>
                <option value="second_primary">الصف الثاني الابتدائي (ثانية ابتدائي)</option>
              </select>
            </div>

            <div>
              <label className="block font-bold text-[#2C1813] mb-1.5">
                اختر ملف Excel أو CSV (.xlsx / .xls / .csv):
              </label>
              <label className="w-full px-4 py-2 rounded-xl bg-[#7A1523] hover:bg-[#620F1B] text-white font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-2xs">
                <Upload className="w-4 h-4 text-[#F5C542]" />
                <span>{isParsing ? 'جاري قراءة الملف...' : selectedFileName || 'اختيار ملف من الجهاز'}</span>
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={(e) => void handleFileChange(e)}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {parseError && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 font-bold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{parseError}</span>
            </div>
          )}

          {importResult && (
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 space-y-1">
              <div className="font-black flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                <span>تم تسجيل {importResult.successCount} مخدوم بنجاح في قاعدة البيانات!</span>
              </div>
              {importResult.failed.length > 0 && (
                <p className="text-xs text-red-700 font-bold pt-1">
                  تعذر تسجيل {importResult.failed.length} صفوف:{' '}
                  {importResult.failed.map((f) => `${f.name} (${f.error})`).join('، ')}
                </p>
              )}
            </div>
          )}

          {/* Preview Table */}
          {parsedRows.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-bold text-[#2C1813]">
                  تم قراءة {parsedRows.length} سجل — المحدد للتسجيل:{' '}
                  <span className="text-[#7A1523] font-black">{selectedRowIndices.size}</span>
                  {duplicateCount > 0 && (
                    <span className="mr-2 text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-lg">
                      ({duplicateCount} اسم موجود مسبقاً ومُلغى تحديده تلقائياً)
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedRowIndices(new Set(parsedRows.map((_, i) => i)))}
                    className="px-2.5 py-1 rounded-lg bg-[#FAF6EE] border border-[#D4AF37]/50 font-bold text-[#7A1523]"
                  >
                    تحديد الكل
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedRowIndices(new Set())}
                    className="px-2.5 py-1 rounded-lg bg-white border border-[#EAE0D5] font-bold text-[#614943]"
                  >
                    إلغاء التحديد
                  </button>
                </div>
              </div>

              <div className="border border-[#EAE0D5] rounded-2xl overflow-x-auto overflow-y-auto max-h-72">
                <table className="w-full text-right border-collapse">
                  <thead className="bg-[#FAF6EE] text-[#7A1523] border-b border-[#EAE0D5] sticky top-0">
                    <tr>
                      <th className="p-2.5 font-black w-10">اختيار</th>
                      <th className="p-2.5 font-black">الاسم</th>
                      <th className="p-2.5 font-black">المرحلة</th>
                      <th className="p-2.5 font-black">النوع</th>
                      <th className="p-2.5 font-black">التليفون</th>
                      <th className="p-2.5 font-black">تاريخ الميلاد</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAE0D5]">
                    {parsedRows.map((row, idx) => {
                      const isChecked = selectedRowIndices.has(idx);
                      return (
                        <tr
                          key={`${row.rowNumber}-${row.name}`}
                          onClick={() => toggleRow(idx)}
                          className={`cursor-pointer transition-colors ${
                            row.isDuplicateWarning
                              ? 'bg-amber-50/50 hover:bg-amber-50'
                              : isChecked
                              ? 'bg-white hover:bg-[#FAF7F2]'
                              : 'bg-slate-50 text-slate-400'
                          }`}
                        >
                          <td className="p-2.5 text-center" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => toggleRow(idx)}
                              className="rounded-sm text-[#7A1523] focus:ring-[#7A1523]"
                            />
                          </td>
                          <td className="p-2.5 font-bold text-[#2C1813]">
                            <span>{row.name}</span>
                            {row.isDuplicateWarning && (
                              <span className="mr-1.5 text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300">
                                مسجل مسبقاً
                              </span>
                            )}
                          </td>
                          <td className="p-2.5">
                            {row.grade === 'first_primary' ? 'أولى ابتدائي' : 'ثانية ابتدائي'}
                          </td>
                          <td className="p-2.5">{row.gender === 'boy' ? 'ذكر' : 'أنثى'}</td>
                          <td className="p-2.5 font-mono" dir="ltr">
                            {row.parentPhone}
                          </td>
                          <td className="p-2.5 font-mono">{row.birthDate || '—'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-[#FAF6EE] border-t border-[#EAE0D5] flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            disabled={isImporting}
            className="px-4 py-2 rounded-xl border border-[#EAE0D5] bg-white text-[#614943] text-xs font-bold hover:bg-slate-50"
          >
            إغلاق
          </button>

          <button
            type="button"
            disabled={selectedRowIndices.size === 0 || isImporting}
            onClick={() => void handleConfirmImport()}
            className="px-5 py-2.5 rounded-xl bg-[#7A1523] hover:bg-[#620F1B] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-black flex items-center gap-2 shadow-xs transition-colors"
          >
            <CheckCircle2 className="w-4 h-4 text-[#F5C542]" />
            <span>
              {isImporting
                ? 'جاري تسجيل المخدومين...'
                : `تسجيل المحددين الآن (${selectedRowIndices.size})`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
