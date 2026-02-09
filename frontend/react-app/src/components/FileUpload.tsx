import type { ChangeEvent } from 'react';

type FileUploadProps = {
  id: string;
  label: string;
  accept?: string;
  description?: string;
  onChange: (file: File | null) => void;
};

export function FileUpload({ id, label, accept, description, onChange }: FileUploadProps) {
  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    onChange(file);
  };

  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-sm font-medium text-slate-900">
        {label}
      </label>
      {description && <p className="text-xs text-slate-600">{description}</p>}
      <input
        id={id}
        type="file"
        accept={accept}
        onChange={handleChange}
        className="block w-full cursor-pointer rounded-xl border border-dashed border-slate-300 bg-white px-3 py-2 text-xs text-slate-700 file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-slate-900 hover:border-slate-400"
      />
    </div>
  );
}

