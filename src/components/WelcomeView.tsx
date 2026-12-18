import { useRef, useState } from 'react';
import { BarChart3, Eye, FileJson, Image as ImageIcon, ShieldCheck, Upload } from 'lucide-react';
import { InstagramLoginForm, type InstagramAuthSuccessPayload } from './InstagramLoginForm';
import { Logo } from './Logo';
import { DiscordLink } from './DiscordLink';
import { GitHubMark, SiteFooter } from './SiteFooter';
import { APP_NAME, GITHUB_URL } from '../version';

interface WelcomeViewProps {
  onImportZipFile: (files: FileList) => Promise<void>;
  onInstagramLoginSuccess: (payload: InstagramAuthSuccessPayload) => Promise<void>;
  isBusy: boolean;
  errorMessage: string | null;
}

export function WelcomeView({
  onImportZipFile,
  onInstagramLoginSuccess,
  isBusy,
  errorMessage,
}: WelcomeViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFilesChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      await onImportZipFile(files);
      e.target.value = '';
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      await onImportZipFile(files);
    }
  };

  return (
    <div className="max-w-5xl mx-auto py-8 sm:py-12 space-y-10">
      {/* Hero section */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-5">
          <div className="flex items-center gap-2.5">
            <Logo className="w-10 h-10" />
            <span className="text-lg font-display font-extrabold tracking-tight text-slate-900">
              {APP_NAME}
            </span>
          </div>
          <p className="text-xs font-medium text-rose-600 tracking-wide">
            Local-first Instagram DM analytics · Join the community on Discord
          </p>
          <div className="flex flex-wrap items-center gap-2.5">
            <DiscordLink variant="pill" />
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold px-4 py-2.5 transition-all active:scale-[0.98] cursor-pointer"
            >
              <GitHubMark className="w-4 h-4" />
              <span>Support on GitHub</span>
            </a>
          </div>
          <h1 className="text-3xl sm:text-5xl font-display font-extrabold tracking-tight text-slate-900 leading-[1.1] text-balance">
            See who actually runs your Instagram Reels inbox.
          </h1>
          <p className="text-base text-slate-600 leading-relaxed max-w-xl">
            Sign in with Instagram inside the app, or import your official Instagram export ZIP. Every conversation is read on this device: multi-part threads merge automatically, reactions are counted, and everything stays in local storage.
          </p>

          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 space-y-2">
            <div className="flex items-center gap-2 text-sm font-display font-bold text-emerald-900">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>Your data does not leave your phone</span>
            </div>
            <ul className="text-xs text-emerald-900/90 leading-relaxed space-y-1 list-disc pl-4">
              <li>Chats, likes and reactions stay on this device in local storage. Nothing is uploaded or shared.</li>
              <li>No encryption is needed for local data: there is no server copy to protect because nothing leaves the device.</li>
              <li>Only outside services: GitHub for app updates and releases, and Instagram only when you choose to sign in inside the app.</li>
            </ul>
          </div>

          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`p-6 rounded-2xl border-2 border-dashed transition-all ${
              isDragging
                ? 'border-rose-500 bg-rose-50/70 scale-[1.01]'
                : 'border-slate-300 hover:border-slate-400 bg-slate-50/50'
            }`}
          >
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="space-y-1 text-center sm:text-left">
                <div className="text-sm font-semibold text-slate-800">
                  {isDragging ? 'Drop your Instagram export ZIP here' : 'Drop your Instagram export .ZIP here'}
                </div>
                <div className="text-xs text-slate-500">
                  {isBusy
                    ? 'Large exports can take 1–2 minutes on a phone. Keep the app open and wait for the import to finish for the most accurate result.'
                    : 'From Instagram: Settings → Your activity → Download your information → Export to device, then upload the ZIP here. HTML and JSON exports both work.'}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => fileInputRef.current?.click()}
                  className="px-4 py-2.5 rounded-xl brand-gradient text-white font-semibold text-xs shadow-xs hover:opacity-95 active:scale-[0.99] transition-all inline-flex items-center gap-2 cursor-pointer disabled:opacity-60 whitespace-nowrap"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Choose export ZIP</span>
                </button>
              </div>
            </div>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".zip,application/zip,application/x-zip-compressed"
            onChange={handleFilesChange}
            className="hidden"
            aria-label="Select Instagram export ZIP file"
          />
        </div>

        {/* Right: Instagram Login */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
          <InstagramLoginForm onSuccess={onInstagramLoginSuccess} />

          {errorMessage && (
            <div role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs leading-relaxed">
              {errorMessage}
            </div>
          )}
        </div>
      </section>

      {/* Feature breakdown — flat clean hairline grid */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 pt-6 border-t border-slate-200">
        <div className="space-y-1.5">
          <h3 className="flex items-center gap-2 text-slate-900 font-display font-bold text-sm">
            <FileJson className="w-4 h-4 text-rose-600 shrink-0" />
            <span>Full Export ZIP Read</span>
          </h3>
          <p className="text-sm text-slate-600 leading-relaxed">
            Reads HTML and JSON chat exports, merges split threads, drops duplicates and skips photos and videos
            before unpacking so the ZIP opens fast on a phone.
          </p>
        </div>
        <div className="space-y-1.5">
          <h3 className="flex items-center gap-2 text-sm font-display font-bold text-slate-900">
            <BarChart3 className="w-4 h-4 text-rose-600 shrink-0" />
            <span>Honest Ratios &amp; Streaks</span>
          </h3>
          <p className="text-sm text-slate-600 leading-relaxed">
            Active and peak day streaks plus median reply speed calculated strictly from message timestamps.
          </p>
        </div>
        <div className="space-y-1.5">
          <h3 className="flex items-center gap-2 text-sm font-display font-bold text-slate-900">
            <Eye className="w-4 h-4 text-rose-600 shrink-0" />
            <span>Ghost Radar Viewer</span>
          </h3>
          <p className="text-sm text-slate-600 leading-relaxed">
            Browse shared reels and chat snippets per friend and inspect them inside the 9:16 spectator modal.
          </p>
        </div>
        <div className="space-y-1.5">
          <h3 className="flex items-center gap-2 text-sm font-display font-bold text-slate-900">
            <ImageIcon className="w-4 h-4 text-rose-600 shrink-0" />
            <span>1080×1920 PNG Export</span>
          </h3>
          <p className="text-sm text-slate-600 leading-relaxed">
            Render high-DPI Story cards across 6 themes directly on HTML5 Canvas for instant download.
          </p>
        </div>
      </section>
      <SiteFooter />
    </div>
  );
}
