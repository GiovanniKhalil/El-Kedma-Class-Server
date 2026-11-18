import React, { useEffect, useRef, useState } from 'react';
import { User, Upload, Trash2 } from 'lucide-react';
import { compressImageToDataUrl } from '../../utils/imageHelper';

interface AvatarProps {
  src?: string | null;
  name: string;
  className?: string;
  iconClassName?: string;
}

/**
 * Renders a user's uploaded avatar if present, or a clean initials/icon
 * placeholder without ever injecting automatic external stock photos.
 */
export const Avatar: React.FC<AvatarProps> = ({
  src,
  name,
  className = 'w-12 h-12 rounded-2xl bg-[#FAF6EE] border-2 border-[#D4AF37] text-[#7A1523]',
  iconClassName = 'w-5 h-5',
}) => {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [src]);

  const cleanSrc = typeof src === 'string' ? src.trim() : '';
  const showImage = Boolean(cleanSrc) && !hasError;

  const cleanName = name.replace(/^(أ\/|ميس)\s*/u, '').trim();
  const initial = cleanName ? cleanName.charAt(0) : '';

  return (
    <div
      className={`overflow-hidden shrink-0 flex items-center justify-center font-black select-none ${className}`}
    >
      {showImage ? (
        <img
          src={cleanSrc}
          alt={name}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
          onError={() => setHasError(true)}
        />
      ) : initial ? (
        <span className="leading-none">{initial}</span>
      ) : (
        <User className={iconClassName} />
      )}
    </div>
  );
};

interface AvatarUploadFieldProps {
  value: string;
  name?: string;
  onChange: (nextDataUrl: string) => void;
  label?: string;
}

/**
 * Optional image upload from device (compressed locally to small Data URL).
 * Never requires or asks for an image URL, and defaults to empty (no auto photo).
 */
export const AvatarUploadField: React.FC<AvatarUploadFieldProps> = ({
  value,
  name = '',
  onChange,
  label = 'الصورة الشخصية (اختياري - من الجهاز)',
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError(null);
    setIsProcessing(true);
    try {
      const dataUrl = await compressImageToDataUrl(file);
      onChange(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر معالجة الصورة المختارة');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="space-y-1.5">
      <label className="block font-bold text-[#2C1813] text-xs">{label}</label>
      <div className="flex flex-wrap items-center gap-3 p-2.5 bg-white border border-[#EADBCE] rounded-xl">
        <Avatar
          src={value}
          name={name || '؟'}
          className="w-11 h-11 rounded-xl bg-[#FAF6EE] border border-[#D4AF37] text-[#7A1523] text-base"
        />

        <div className="flex items-center gap-2 flex-wrap flex-1">
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />

          <button
            type="button"
            disabled={isProcessing}
            onClick={() => inputRef.current?.click()}
            className="px-3 py-1.5 rounded-lg bg-[#FAF6EE] hover:bg-[#F3E7D3] text-[#7A1523] border border-[#D4AF37]/60 text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-60"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>
              {isProcessing
                ? 'جاري تجهيز الصورة...'
                : value.trim()
                ? 'تغيير الصورة'
                : 'اختيار صورة من الجهاز'}
            </span>
          </button>

          {value.trim() && (
            <button
              type="button"
              onClick={() => {
                setError(null);
                onChange('');
              }}
              className="px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-bold flex items-center gap-1 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>حذف الصورة</span>
            </button>
          )}

          {!value.trim() && (
            <span className="text-[11px] text-[#755953]">
              بدون صورة (لن يتم وضع أي صورة تلقائياً)
            </span>
          )}
        </div>
      </div>

      {error && <p className="text-[11px] font-bold text-red-600">{error}</p>}
    </div>
  );
};
