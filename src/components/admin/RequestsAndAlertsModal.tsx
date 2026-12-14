import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  X,
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  UserCheck,
  ShieldAlert,
  Sparkles,
  Trash2,
} from 'lucide-react';

interface RequestsAndAlertsModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: 'requests' | 'servant_logs';
}

export const RequestsAndAlertsModal: React.FC<RequestsAndAlertsModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'requests',
}) => {
  const {
    changeRequests,
    reviewChangeRequest,
    deleteChangeRequest,
    clearReviewedChangeRequests,
    servantLogs,
    markServantLogAsRead,
    deleteServantLog,
    clearAllServantLogs,
    isHeadOrAssistant,
  } = useApp();

  const [activeSubTab, setActiveSubTab] = useState<'requests' | 'servant_logs'>(initialTab);
  const [rejectNote, setRejectNote] = useState<Record<string, string>>({});
  const [showRejectInput, setShowRejectInput] = useState<string | null>(null);
  const [confirmClearLogs, setConfirmClearLogs] = useState(false);
  const [confirmClearReviewed, setConfirmClearReviewed] = useState(false);

  if (!isOpen) return null;

  const pendingRequests = changeRequests.filter((r) => r.status === 'pending');
  const pastRequests = changeRequests.filter((r) => r.status !== 'pending');
  const unreadLogs = servantLogs.filter((l) => !l.isReadByHead);

  return (
    <div className="fixed inset-0 w-full h-full z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-sm animate-in fade-in">
      <div
        className="w-full max-w-[calc(100vw-24px)] sm:max-w-2xl mx-auto bg-white rounded-3xl shadow-2xl border border-[#EAE0D5] overflow-hidden overflow-x-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#EAE0D5] flex items-center justify-between bg-[#FAF6EE]">
          <div>
            <h3 className="text-lg font-bold text-[#7A1523] flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-[#A46714]" />
              صندوق الإشعارات والموافقات (أمين ومساعد أمين الفصل)
            </h3>
            <p className="text-xs text-[#755953] mt-0.5">
              متابعة طلبات تعديل بيانات المخدومين وإشعارات التعديلات الشخصية للخدام
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-[#755953] hover:text-[#2C1813] hover:bg-[#FAF4EB] rounded-xl transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-[#EAE0D5] px-6 pt-2 bg-[#FAF7F2] gap-6">
          <button
            onClick={() => {
              setActiveSubTab('requests');
              setConfirmClearLogs(false);
            }}
            className={`pb-3 text-sm font-bold transition-colors flex items-center gap-2 relative ${
              activeSubTab === 'requests'
                ? 'text-[#7A1523] border-b-2 border-[#7A1523]'
                : 'text-[#755953] hover:text-[#2C1813]'
            }`}
          >
            <span>طلبات تعديل بيانات المخدومين</span>
            {pendingRequests.length > 0 && (
              <span className="w-5 h-5 rounded-full bg-[#7A1523] text-white text-[11px] font-bold flex items-center justify-center tabular-nums">
                {pendingRequests.length}
              </span>
            )}
          </button>

          <button
            onClick={() => {
              setActiveSubTab('servant_logs');
              setConfirmClearReviewed(false);
            }}
            className={`pb-3 text-sm font-bold transition-colors flex items-center gap-2 relative ${
              activeSubTab === 'servant_logs'
                ? 'text-[#7A1523] border-b-2 border-[#7A1523]'
                : 'text-[#755953] hover:text-[#2C1813]'
            }`}
          >
            <span>إشعارات تعديلات الخدام لبياناتهم</span>
            {unreadLogs.length > 0 && (
              <span className="w-5 h-5 rounded-full bg-[#A46714] text-white text-[11px] font-bold flex items-center justify-center tabular-nums">
                {unreadLogs.length}
              </span>
            )}
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto space-y-4 flex-1">
          {activeSubTab === 'requests' && (
            <div className="space-y-4">
              <div className="bg-[#FAF6EE] border border-[#D4AF37]/60 rounded-2xl p-3.5 text-xs text-[#2C1813] flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-[#A46714] shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-[#7A1523]">سياسة أمانة الخدمة لتعديل بيانات المخدوم:</p>
                  <p className="text-[#755953] mt-0.5">
                    البيانات لا تتغير تلقائياً في السجل. عند الضغط على "موافقة"، سيتم اعتماد التعديل وتحديث سجل المخدوم فوراً.
                  </p>
                </div>
              </div>

              {pendingRequests.length === 0 && pastRequests.length === 0 ? (
                <div className="text-center py-12 text-[#755953]">
                  <UserCheck className="w-12 h-12 mx-auto stroke-1 mb-2 text-[#D4AF37]" />
                  <p className="text-sm font-bold text-[#2C1813]">لا توجد طلبات تعديل بيانات حالياً</p>
                </div>
              ) : null}

              {/* Pending Requests */}
              {pendingRequests.length > 0 && (
                <div className="space-y-3">
                  <h4 className="text-xs font-bold text-[#7A1523] uppercase tracking-wider">
                    طلبات معلقة بانتظار الموافقة ({pendingRequests.length})
                  </h4>

                  {pendingRequests.map((req) => (
                    <div
                      key={req.id}
                      className="border border-[#D4AF37]/50 bg-[#FAF6EE]/50 rounded-2xl p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-[#2C1813]">{req.studentName}</span>
                            <span className="text-xs text-[#755953]">·</span>
                            <span className="text-xs font-bold text-[#7A1523] bg-[#FAF6EE] border border-[#EADCCE] px-2 py-0.5 rounded-lg">
                              تعديل: {req.fieldToChange}
                            </span>
                          </div>
                          <span className="text-[11px] text-[#755953] block mt-0.5 flex items-center gap-1">
                            <Clock className="w-3 h-3 text-[#A46714]" />
                            تاريخ تقديم الطلب: {req.requestedAt}
                          </span>
                        </div>

                        {isHeadOrAssistant && (
                          <button
                            type="button"
                            onClick={() => deleteChangeRequest(req.id)}
                            className="p-1.5 text-[#755953] hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors shrink-0"
                            title="حذف هذا الطلب"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>

                      {/* Diff boxes */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                        <div className="bg-[#FAF7F2] p-2.5 rounded-xl border border-[#EAE0D5]">
                          <span className="text-[#755953] font-medium block mb-1">القيمة الحالية المسجلة:</span>
                          <span className="text-[#755953] line-through font-mono font-medium block break-all">
                            {req.oldValue || 'فارغ'}
                          </span>
                        </div>
                        <div className="bg-emerald-50 p-2.5 rounded-xl border border-emerald-200">
                          <span className="text-emerald-800 font-medium block mb-1">القيمة الجديدة المطلوبة:</span>
                          <span className="text-emerald-950 font-mono font-bold block break-all">
                            {req.requestedValue}
                          </span>
                        </div>
                      </div>

                      {/* Description provided by student/parent */}
                      <div className="bg-white p-3 rounded-xl border border-[#EAE0D5] text-xs">
                        <span className="font-bold text-[#2C1813] block mb-1">وصف وسبب التعديل المرسل من المخدوم/ولي الأمر:</span>
                        <p className="text-[#755953] leading-relaxed">{req.description}</p>
                      </div>

                      {/* Action buttons */}
                      {isHeadOrAssistant ? (
                        <div className="pt-1 flex flex-wrap items-center gap-2">
                          <button
                            onClick={() => reviewChangeRequest(req.id, 'approved', 'تمت الموافقة وتحديث السجل')}
                            className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-xl transition-colors flex items-center gap-1.5 shadow-2xs"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            موافقة وتحديث البيانات فوراً
                          </button>

                          {showRejectInput === req.id ? (
                            <div className="w-full mt-2 flex items-center gap-2">
                              <input
                                type="text"
                                placeholder="سبب الرفض (اختياري)..."
                                value={rejectNote[req.id] || ''}
                                onChange={(e) => setRejectNote({ ...rejectNote, [req.id]: e.target.value })}
                                className="flex-1 px-3 py-1.5 text-xs border border-[#EAE0D5] rounded-xl bg-[#FAF7F2] text-[#2C1813] focus:outline-hidden focus:ring-2 focus:ring-[#7A1523]"
                              />
                              <button
                                onClick={() => {
                                  reviewChangeRequest(req.id, 'rejected', rejectNote[req.id]);
                                  setShowRejectInput(null);
                                }}
                                className="px-3.5 py-1.5 bg-[#7A1523] text-white text-xs font-bold rounded-xl hover:bg-[#620F1B]"
                              >
                                تأكيد الرفض
                              </button>
                              <button
                                onClick={() => setShowRejectInput(null)}
                                className="px-2 py-1.5 text-xs text-[#755953] hover:text-[#2C1813]"
                              >
                                إلغاء
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => setShowRejectInput(req.id)}
                              className="px-3 py-2 bg-[#FAF7F2] hover:bg-red-50 text-[#755953] hover:text-red-700 border border-[#EAE0D5] text-xs font-bold rounded-xl transition-colors flex items-center gap-1"
                            >
                              <XCircle className="w-4 h-4" />
                              رفض الطلب
                            </button>
                          )}
                        </div>
                      ) : (
                        <p className="text-xs text-[#755953] italic">
                          (فقط أمين الفصل أو مساعد أمين الفصل يمكنهم اعتماد أو رفض هذا الطلب)
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Past Reviewed Requests */}
              {pastRequests.length > 0 && (
                <div className="space-y-3 pt-4 border-t border-[#EAE0D5]">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <h4 className="text-xs font-bold text-[#755953] uppercase tracking-wider">
                      سجل الطلبات السابقة التي تمت مراجعتها ({pastRequests.length})
                    </h4>

                    {isHeadOrAssistant && (
                      confirmClearReviewed ? (
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-bold text-red-700">مسح السجل السابق؟</span>
                          <button
                            type="button"
                            onClick={() => {
                              clearReviewedChangeRequests();
                              setConfirmClearReviewed(false);
                            }}
                            className="px-2.5 py-1 bg-red-600 hover:bg-red-700 text-white rounded-lg font-bold"
                          >
                            تأكيد المسح
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmClearReviewed(false)}
                            className="px-2.5 py-1 bg-[#FAF7F2] border border-[#EAE0D5] text-[#614943] rounded-lg font-bold"
                          >
                            إلغاء
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmClearReviewed(true)}
                          className="px-2.5 py-1 text-xs font-bold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg flex items-center gap-1 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>مسح السجل السابق</span>
                        </button>
                      )
                    )}
                  </div>

                  <div className="space-y-2">
                    {pastRequests.map((req) => (
                      <div
                        key={req.id}
                        className="p-3 rounded-xl border border-[#EAE0D5] bg-[#FAF7F2] flex items-start justify-between gap-2 text-xs"
                      >
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-[#2C1813]">{req.studentName}</span>
                            <span className="text-[#755953]">·</span>
                            <span className="text-[#755953]">{req.fieldToChange}</span>
                            <span className="text-[#755953]">·</span>
                            <span
                              className={`px-2 py-0.5 rounded-lg text-[11px] font-bold ${
                                req.status === 'approved'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-red-100 text-red-800'
                              }`}
                            >
                              {req.status === 'approved' ? 'تمت الموافقة والتحديث' : 'تم الرفض'}
                            </span>
                          </div>
                          <p className="text-[#755953] mt-1">
                            {req.reviewNotes} (بواسطة: {req.reviewedBy} في {req.reviewedAt})
                          </p>
                        </div>

                        {isHeadOrAssistant && (
                          <button
                            type="button"
                            onClick={() => deleteChangeRequest(req.id)}
                            className="p-1.5 text-[#755953] hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors shrink-0"
                            title="حذف من السجل"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Tab 2: Servant Profile Changes Notifications */}
          {activeSubTab === 'servant_logs' && (
            <div className="space-y-4">
              <div className="bg-[#FAF6EE] border border-[#D4AF37]/60 rounded-2xl p-3.5 text-xs text-[#2C1813] flex items-start gap-2.5">
                <Sparkles className="w-4 h-4 text-[#A46714] shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-[#7A1523]">إشعارات تلقائية بتعديلات بيانات الخدام:</p>
                  <p className="text-[#755953] mt-0.5">
                    يقوم الخادم بتعديل بياناته الشخصية بحرية بدون إذن، ويصلك إشعار فوري هنا بتفاصيل التعديل لمتابعة وتحديث دليل الخدام.
                  </p>
                </div>
              </div>

              {servantLogs.length > 0 && isHeadOrAssistant && (
                <div className="flex items-center justify-between gap-2 flex-wrap bg-[#FAF7F2] px-3.5 py-2.5 rounded-xl border border-[#EAE0D5]">
                  <span className="text-xs font-bold text-[#614943]">
                    إجمالي الإشعارات ({servantLogs.length})
                  </span>

                  {confirmClearLogs ? (
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-bold text-red-700">تأكيد مسح جميع الإشعارات؟</span>
                      <button
                        type="button"
                        onClick={() => {
                          clearAllServantLogs();
                          setConfirmClearLogs(false);
                        }}
                        className="px-3 py-1 bg-red-600 hover:bg-red-700 text-white rounded-lg font-bold"
                      >
                        تأكيد المسح
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClearLogs(false)}
                        className="px-2.5 py-1 bg-white border border-[#EAE0D5] text-[#614943] rounded-lg font-bold"
                      >
                        إلغاء
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmClearLogs(true)}
                      className="px-3 py-1.5 text-xs font-bold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-xl flex items-center gap-1.5 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>مسح جميع الإشعارات</span>
                    </button>
                  )}
                </div>
              )}

              {servantLogs.length === 0 ? (
                <div className="text-center py-12 text-[#755953]">
                  <UserCheck className="w-12 h-12 mx-auto stroke-1 mb-2 text-[#D4AF37]" />
                  <p className="text-sm font-bold text-[#2C1813]">لا توجد إشعارات تعديلات سابقة للخدام</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {servantLogs.map((log) => (
                    <div
                      key={log.id}
                      className={`p-4 rounded-2xl border text-xs transition-colors space-y-2.5 ${
                        !log.isReadByHead
                          ? 'bg-[#FAF6EE] border-[#D4AF37]/70 shadow-2xs'
                          : 'bg-white border-[#EAE0D5] opacity-85'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-[#2C1813] text-sm">{log.servantName}</span>
                          <span className="text-[#755953]">·</span>
                          <span className="font-bold text-[#7A1523] bg-white border border-[#EAE0D5] px-2 py-0.5 rounded-lg">
                            عدّل {log.changedField}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] text-[#755953] font-mono">{log.timestamp}</span>
                          {isHeadOrAssistant && (
                            <button
                              type="button"
                              onClick={() => deleteServantLog(log.id)}
                              className="p-1.5 text-[#755953] hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors"
                              title="حذف هذا الإشعار"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                        <div className="bg-[#FAF7F2] p-2 rounded-xl border border-[#EAE0D5]">
                          <span className="text-[#755953] block text-[11px] mb-0.5">قبل التعديل:</span>
                          <span className="text-[#755953] font-medium font-mono line-through block truncate">
                            {log.oldValue || '—'}
                          </span>
                        </div>
                        <div className="bg-[#FAF6EE] p-2 rounded-xl border border-[#D4AF37]/50">
                          <span className="text-[#A46714] font-bold block text-[11px] mb-0.5">القيمة المحدثة الجديدة:</span>
                          <span className="text-[#7A1523] font-bold font-mono block truncate">
                            {log.newValue}
                          </span>
                        </div>
                      </div>

                      {!log.isReadByHead && (
                        <div className="flex justify-end pt-1">
                          <button
                            onClick={() => markServantLogAsRead(log.id)}
                            className="text-xs text-[#7A1523] hover:text-[#620F1B] font-bold flex items-center gap-1 hover:underline"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            تعيين كمقروء
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 bg-[#FAF6EE] border-t border-[#EAE0D5] flex items-center justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 bg-[#7A1523] text-white rounded-xl text-xs font-bold hover:bg-[#620F1B] transition-colors shadow-2xs"
          >
            إغلاق النافذة
          </button>
        </div>
      </div>
    </div>
  );
};

