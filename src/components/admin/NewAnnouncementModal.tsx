import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { X, Send, Megaphone, Users, BookOpen, Shield } from 'lucide-react';
import { TargetAudience } from '../../types';

interface NewAnnouncementModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const NewAnnouncementModal: React.FC<NewAnnouncementModalProps> = ({ isOpen, onClose }) => {
  const { addAnnouncement, currentUser } = useApp();

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [targetAudience, setTargetAudience] = useState<TargetAudience>('all');
  const [tag, setTag] = useState('إعلان عام');
  const [isImportant, setIsImportant] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;

    addAnnouncement({
      title: title.trim(),
      content: content.trim(),
      targetAudience,
      tag,
      isImportant,
    });

    setTitle('');
    setContent('');
    setIsImportant(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 w-full h-full z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-sm animate-in fade-in">
      <div 
        className="w-full max-w-[calc(100vw-24px)] sm:max-w-xl mx-auto bg-white rounded-3xl shadow-2xl border border-[#EAE0D5] overflow-hidden overflow-x-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#EAE0D5] flex items-center justify-between bg-[#FAF6EE]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#7A1523] text-white flex items-center justify-center shadow-2xs">
              <Megaphone className="w-4 h-4 text-[#F5C542]" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#7A1523]">نشر إشعار / إعلان جديد</h3>
              <p className="text-xs text-[#755953]">بواسطة: {currentUser.name}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-[#755953] hover:text-[#2C1813] rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
          {/* Target Audience Selector */}
          <div>
            <label className="block text-xs font-bold text-[#2C1813] mb-2">
              الجمهور المستهدف (من يرى هذا الإشعار؟):
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setTargetAudience('all')}
                className={`py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                  targetAudience === 'all'
                    ? 'border-[#7A1523] bg-[#FAF6EE] text-[#7A1523] ring-2 ring-[#7A1523]/20 shadow-2xs'
                    : 'border-[#EAE0D5] bg-[#FAF7F2] text-[#614943] hover:bg-[#FAF4EB]'
                }`}
              >
                <Users className="w-3.5 h-3.5 text-[#A46714]" />
                للجميع (مخدومين وخدام)
              </button>

              <button
                type="button"
                onClick={() => setTargetAudience('students_only')}
                className={`py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                  targetAudience === 'students_only'
                    ? 'border-[#7A1523] bg-[#FAF6EE] text-[#7A1523] ring-2 ring-[#7A1523]/20 shadow-2xs'
                    : 'border-[#EAE0D5] bg-[#FAF7F2] text-[#614943] hover:bg-[#FAF4EB]'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5 text-[#A46714]" />
                للمخدومين فقط
              </button>

              <button
                type="button"
                onClick={() => setTargetAudience('servants_only')}
                className={`py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                  targetAudience === 'servants_only'
                    ? 'border-[#7A1523] bg-[#FAF6EE] text-[#7A1523] ring-2 ring-[#7A1523]/20 shadow-2xs'
                    : 'border-[#EAE0D5] bg-[#FAF7F2] text-[#614943] hover:bg-[#FAF4EB]'
                }`}
              >
                <Shield className="w-3.5 h-3.5 text-[#A46714]" />
                للخدام فقط
              </button>
            </div>
          </div>

          {/* Title */}
          <div>
            <label className="block text-xs font-bold text-[#2C1813] mb-1.5">
              عنوان الإشعار:
            </label>
            <input
              type="text"
              required
              placeholder="مثال: رحلة دير المقطم، مسابقة الآية الذهبية، اجتماع تحضير..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-[#EAE0D5] rounded-xl focus:outline-hidden focus:ring-2 focus:ring-[#7A1523] bg-[#FAF7F2] text-[#2C1813]"
            />
          </div>

          {/* Category Tag & Important Checkbox */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#2C1813] mb-1.5">
                تصنيف الإشعار:
              </label>
              <select
                value={tag}
                onChange={(e) => setTag(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-[#EAE0D5] rounded-xl focus:outline-hidden focus:ring-2 focus:ring-[#7A1523] bg-[#FAF7F2] text-[#2C1813]"
              >
                <option value="إعلان عام">📢 إعلان عام</option>
                <option value="حفظ الآية">📖 حفظ الآية</option>
                <option value="رحلة سنوية">🚌 رحلة وأنشطة</option>
                <option value="اجتماع خدام">📋 اجتماع خدام</option>
                <option value="افتقاد ومتابعة">📞 افتقاد ومتابعة</option>
                <option value="تكريم وجوائز">🎉 تكريم وجوائز</option>
              </select>
            </div>

            <div className="flex items-center pt-6">
              <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-[#2C1813]">
                <input
                  type="checkbox"
                  checked={isImportant}
                  onChange={(e) => setIsImportant(e.target.checked)}
                  className="w-4 h-4 rounded text-[#7A1523] focus:ring-[#7A1523] border-[#EAE0D5]"
                />
                <span>تثبيت كإعلان عاجل ومهم 🔴</span>
              </label>
            </div>
          </div>

          {/* Content */}
          <div>
            <label className="block text-xs font-bold text-[#2C1813] mb-1.5">
              تفاصيل ونص الإشعار:
            </label>
            <textarea
              required
              rows={4}
              placeholder="اكتب تفاصيل التنبيه، المواعيد، مكان التجمع، أو المطلوب من الأولاد أو الخدام..."
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-[#EAE0D5] rounded-xl focus:outline-hidden focus:ring-2 focus:ring-[#7A1523] bg-[#FAF7F2] text-[#2C1813]"
            />
          </div>

          {/* Submit */}
          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs text-[#755953] hover:text-[#2C1813]"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-[#7A1523] hover:bg-[#620F1B] text-white text-xs font-bold rounded-xl transition-colors flex items-center gap-1.5 shadow-xs"
            >
              <Send className="w-3.5 h-3.5 text-[#F5C542]" />
              نشر الإشعار الآن
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
