'use client';

import { useState } from 'react';
import { uploadToCloudinary } from '@/lib/cloudinary';
import { FaCloudUploadAlt } from 'react-icons/fa';

interface CloudinaryUploadProps {
  onUpload: (url: string) => void;
  onUploadMany?: (urls: string[]) => void;
  accept?: string;
  folder: string;
  label: string;
  multiple?: boolean;
}

export default function CloudinaryUpload({ onUpload, onUploadMany, accept = 'image/*', folder, label, multiple = false }: CloudinaryUploadProps) {
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [progress, setProgress] = useState('');

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    const isVideo = files.some((f) => f.type.startsWith('video/'));
    const max = isVideo ? 50 * 1024 * 1024 : 10 * 1024 * 1024;
    for (const file of files) {
      if (file.size > max) {
        alert(isVideo ? 'Video must be 50MB or less.' : 'Each image must be 10MB or less.');
        e.target.value = '';
        return;
      }
    }

    setUploading(true);
    setProgress(multiple && files.length > 1 ? `Uploading 0/${files.length}...` : '');
    try {
      const urls: string[] = [];
      for (let i = 0; i < files.length; i++) {
        if (multiple && files.length > 1) setProgress(`Uploading ${i + 1}/${files.length}...`);
        const url = await uploadToCloudinary(files[i], folder);
        urls.push(url);
      }
      setPreview(urls[0] || null);
      if (multiple && onUploadMany) onUploadMany(urls);
      else urls.forEach((u) => onUpload(u));
    } catch (error) {
      console.error('Upload error:', error);
      alert('Upload failed');
    } finally {
      setUploading(false);
      setProgress('');
      e.target.value = '';
    }
  };

  return (
    <div>
      <label className="block font-cinzel text-xs tracking-widest uppercase text-gold mb-2">
        {label}
      </label>
      <label className="border-2 border-dashed border-emerald hover:border-gold bg-primary p-6 sm:p-8 text-center cursor-pointer transition-colors block">
        <input
          type="file"
          accept={accept}
          multiple={multiple}
          onChange={handleFileChange}
          className="hidden"
          disabled={uploading}
        />
        {uploading ? (
          <p className="text-textSecondary">{progress || 'Uploading...'}</p>
        ) : preview ? (
          <div>
            {accept.includes('image') && !accept.includes('video') ? (
              <img src={preview} alt="Preview" className="h-20 mx-auto object-cover" />
            ) : (
              <video src={preview} className="h-20 mx-auto" />
            )}
            <p className="text-textSecondary text-sm mt-2">{multiple ? 'Click to upload more' : 'Click to upload another'}</p>
          </div>
        ) : (
          <div>
            <FaCloudUploadAlt size={32} className="mx-auto text-gold mb-2" />
            <p className="text-textSecondary text-sm">{multiple ? 'Click to upload images (select multiple)' : 'Click to upload'}</p>
          </div>
        )}
      </label>
    </div>
  );
}
