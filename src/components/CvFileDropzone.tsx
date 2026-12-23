import React, { useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, FileUp, Loader2, Upload } from 'lucide-react';
import type { CandidateProfile, UiLanguage } from '../types.ts';
import { UI_COPY } from '../lib/i18n.ts';
import { apiJson } from '../lib/apiClient.ts';
import {
  ALLOWED_DOCUMENT_ACCEPT,
  formatFileSize,
  readDocumentFileAsBase64,
} from '../lib/documentUpload.ts';

interface CvFileDropzoneProps {
  uiLang: UiLanguage;
  currentProfile: CandidateProfile;
  onParsed: (result: {
    profile: CandidateProfile;
    extractedText?: string;
    fileName: string;
  }) => void;
}

export const CvFileDropzone: React.FC<CvFileDropzoneProps> = ({
  uiLang,
  currentProfile,
  onParsed,
}) => {
  const copy = UI_COPY[uiLang].profile;
  const dropCopy = copy.fileDrop;

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [error, setError] = useState('');
  const [successInfo, setSuccessInfo] = useState('');

  const processFile = async (file: File | null | undefined) => {
    if (!file || parsing) return;
    setError('');
    setSuccessInfo('');
    setParsing(true);
    try {
      const encoded = await readDocumentFileAsBase64(file, uiLang, 'cv');
      const data = await apiJson<{
        profile?: CandidateProfile;
        extractedText?: string;
        fileName?: string;
        error?: string;
      }>('/api/cv/parse-file', {
        method: 'POST',
        uiLang,
        body: {
          fileName: encoded.name,
          mimeType: encoded.mimeType,
          dataBase64: encoded.dataBase64,
          currentProfile,
          uiLang,
        },
      });
      if (!data.profile) {
        throw new Error(data.error || 'Failed to extract profile from file');
      }
      const p = data.profile;
      const summary = [
        `${encoded.name} (${formatFileSize(encoded.sizeBytes)})`,
        `${p.experience.length} ${copy.experienceTitle}`,
        `${p.education.length} ${copy.educationTitle}`,
        `${p.skills.length} ${uiLang === 'az' ? 'bacarıq' : uiLang === 'ru' ? 'навыков' : 'skills'}`,
      ].join(' · ');
      setSuccessInfo(`${dropCopy.successPrefix} ${summary}`);
      onParsed({
        profile: data.profile,
        extractedText: data.extractedText,
        fileName: data.fileName || encoded.name,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'File upload failed');
    } finally {
      setParsing(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  return (
    <section
      data-testid="cv-file-dropzone"
      onDragOver={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!parsing) setDragging(true);
      }}
      onDragLeave={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setDragging(false);
        const dropped = e.dataTransfer.files?.[0];
        void processFile(dropped);
      }}
      className={`bg-white dark:bg-slate-900 border-2 border-dashed rounded-lg p-5 transition-colors space-y-3 ${
        dragging
          ? 'border-teal-600 bg-teal-50/60 dark:border-teal-400 dark:bg-teal-950/30'
          : 'border-slate-300 dark:border-slate-700'
      }`}
    >
      <input
        ref={fileInputRef}
        id="cv-file-upload-input"
        type="file"
        accept={ALLOWED_DOCUMENT_ACCEPT}
        className="hidden"
        onChange={(e) => {
          const picked = e.target.files?.[0];
          void processFile(picked);
        }}
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-lg bg-teal-50 dark:bg-teal-950/70 border border-teal-200 dark:border-teal-800 flex items-center justify-center shrink-0">
            {parsing ? (
              <Loader2 className="w-5 h-5 text-teal-700 dark:text-teal-300 animate-spin" />
            ) : (
              <FileUp className="w-5 h-5 text-teal-700 dark:text-teal-300" />
            )}
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {dragging ? dropCopy.dropActive : dropCopy.title}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
              {parsing ? dropCopy.parsing : dropCopy.subtitle}
            </p>
          </div>
        </div>

        <button
          id="cv-file-browse-btn"
          type="button"
          disabled={parsing}
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-teal-700 dark:bg-teal-600 rounded-md hover:bg-teal-800 dark:hover:bg-teal-500 disabled:opacity-50 whitespace-nowrap shrink-0 self-start sm:self-center"
        >
          <Upload className="w-3.5 h-3.5" />
          <span>{parsing ? dropCopy.parsing : dropCopy.browseBtn}</span>
        </button>
      </div>

      {error && (
        <div className="flex items-start gap-2 text-xs text-red-800 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-md p-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {successInfo && (
        <div className="flex items-start gap-2 text-xs text-teal-900 dark:text-teal-200 bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 rounded-md p-2.5">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-teal-700 dark:text-teal-400" />
          <span>{successInfo}</span>
        </div>
      )}
    </section>
  );
};
