import React, { useState } from 'react';
import { ArrowUpRight, Check, Copy, HeartHandshake, Radio } from 'lucide-react';
import { ParentSyncedRoom } from '../lib/parentSync';
import { ThemeId } from '../lib/theme';
import { ParentPortalView } from './ParentPortalView';
import { ThemeSwitcher } from './ThemeSwitcher';

interface ParentAppShellProps {
  initialCode?: string;
  theme: ThemeId;
  onChangeTheme: (theme: ThemeId) => void;
  onSwitchToStudentApp?: () => void;
}

export const ParentAppShell: React.FC<ParentAppShellProps> = ({
  initialCode = '',
  theme,
  onChangeTheme,
  onSwitchToStudentApp,
}) => {
  const [pairedRoom, setPairedRoom] = useState<ParentSyncedRoom | null>(null);
  const [copiedUrl, setCopiedUrl] = useState<boolean>(false);

  const handleCopyAppUrl = async () => {
    try {
      const targetUrl = pairedRoom
        ? `${window.location.origin}/parent?code=${pairedRoom.shareCode}`
        : `${window.location.origin}/parent`;
      await navigator.clipboard.writeText(targetUrl);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2200);
    } catch {
      setCopiedUrl(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Dedicated Standalone Parent App Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-blue-700 text-white flex items-center justify-center shrink-0">
            <HeartHandshake className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="min-w-0">
            <div className="font-display font-bold text-sm sm:text-base tracking-tight text-slate-900 truncate">
              Parent Monitor
            </div>
            <div className="hidden sm:flex items-center gap-2 text-[11px] text-slate-500">
              <span>Live Student Desk Companion</span>
              {pairedRoom && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                    <Radio
                      className={`w-3 h-3 ${
                        pairedRoom.studentOnline ? 'text-teal-600' : 'text-slate-400'
                      }`}
                    />
                    <span>
                      {pairedRoom.studentName.split(' ')[0]} ({pairedRoom.shareCode})
                    </span>
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopyAppUrl}
            className="min-h-[36px] px-2.5 sm:px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap"
            title="Copy standalone Parent App link for another phone or bookmark"
          >
            {copiedUrl ? (
              <Check className="w-3.5 h-3.5 text-teal-700" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-blue-700" />
            )}
            <span className="hidden sm:inline">
              {copiedUrl ? 'Parent URL Copied' : 'Copy Parent Link'}
            </span>
          </button>

          <ThemeSwitcher theme={theme} onChangeTheme={onChangeTheme} compact />

          {onSwitchToStudentApp && (
            <button
              type="button"
              onClick={onSwitchToStudentApp}
              className="min-h-[36px] px-2.5 sm:px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 inline-flex items-center gap-1 whitespace-nowrap"
              title="Open Student Study Desk on this device"
            >
              <span>Student Desk</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </header>

      {/* Main Parent Monitor Viewport */}
      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">
        <ParentPortalView
          standaloneMode
          initialCode={initialCode}
          onPairedRoomChange={setPairedRoom}
        />
      </main>
    </div>
  );
};
