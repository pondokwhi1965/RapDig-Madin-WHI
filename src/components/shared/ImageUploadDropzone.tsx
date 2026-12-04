import React, { useRef, useState } from 'react';
import { ImagePlus, Trash2, UploadCloud } from 'lucide-react';

interface ImageUploadDropzoneProps {
  label: string;
  helperText?: string;
  previewUrl: string | null;
  onUpload: (dataUrl: string) => Promise<void> | void;
  onRemove: () => Promise<void> | void;
}

export const ImageUploadDropzone: React.FC<ImageUploadDropzoneProps> = ({
  label,
  helperText,
  previewUrl,
  onUpload,
  onRemove,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const processFile = (file: File) => {
    setError(null);
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setError('Format gambar harus PNG, JPG, atau WebP.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('Ukuran gambar maksimal 10 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result === 'string') {
        await onUpload(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-sm font-bold text-slate-800">{label}</p>
          {helperText && <p className="text-xs text-slate-500">{helperText}</p>}
        </div>
        {previewUrl && (
          <button
            type="button"
            onClick={() => onRemove()}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold border border-rose-200"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Hapus</span>
          </button>
        )}
      </div>

      {error && <p className="text-xs text-rose-600 font-medium">{error}</p>}

      {previewUrl ? (
        <div className="bg-white border border-emerald-200 rounded-lg p-3 flex flex-col items-center gap-2">
          <img
            src={previewUrl}
            alt={label}
            className="max-h-32 max-w-full object-contain rounded"
          />
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="text-xs text-whi-primary font-semibold hover:underline inline-flex items-center gap-1"
          >
            <ImagePlus className="w-3.5 h-3.5" />
            <span>Ganti Gambar</span>
          </button>
        </div>
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            const file = e.dataTransfer.files?.[0];
            if (file) processFile(file);
          }}
          onClick={() => inputRef.current?.click()}
          className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors ${
            dragging
              ? 'border-whi-primary bg-whi-soft'
              : 'border-emerald-200 bg-white hover:border-whi-primary hover:bg-whi-soft/40'
          }`}
        >
          <UploadCloud className="w-7 h-7 text-whi-primary mx-auto mb-1.5" />
          <p className="text-xs font-semibold text-slate-700">
            Klik atau seret gambar ke sini
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">PNG, JPG, WebP (maks. 10 MB)</p>
        </div>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) processFile(file);
          e.target.value = '';
        }}
        className="hidden"
      />
    </div>
  );
};
