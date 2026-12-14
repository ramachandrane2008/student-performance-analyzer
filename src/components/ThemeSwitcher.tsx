import React, { useState } from 'react';
import { Moon, Palette, Sun } from 'lucide-react';
import { THEME_OPTIONS, ThemeId } from '../lib/theme';

interface ThemeSwitcherProps {
  theme: ThemeId;
  onChangeTheme: (next: ThemeId) => void;
  compact?: boolean;
}

export const ThemeSwitcher: React.FC<ThemeSwitcherProps> = ({
  theme,
  onChangeTheme,
  compact = false,
}) => {
  const [open, setOpen] = useState(false);
  const current = THEME_OPTIONS.find((t) => t.id === theme) || THEME_OPTIONS[0];

  if (compact) {
    return (
      <div className="relative">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="min-h-[36px] px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-800 flex items-center gap-1.5 whitespace-nowrap"
          aria-label="Switch visual theme"
        >
          {current.isDark ? (
            <Moon className="w-3.5 h-3.5 text-indigo-400" />
          ) : (
            <Palette className="w-3.5 h-3.5 text-blue-700" />
          )}
          <span className="hidden sm:inline">{current.name}</span>
        </button>

        {open && (
          <>
            <div
              className="fixed inset-0 z-40"
              onClick={() => setOpen(false)}
              aria-hidden="true"
            />
            <div className="absolute right-0 mt-1.5 w-60 rounded-xl border border-slate-200 bg-white shadow-lg p-2 z-50 space-y-1">
              <div className="px-2 py-1 text-[11px] font-semibold text-slate-500">
                Choose UI Theme
              </div>
              {THEME_OPTIONS.map((opt) => {
                const active = opt.id === theme;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      onChangeTheme(opt.id);
                      setOpen(false);
                    }}
                    className={`w-full px-2.5 py-2 rounded-lg text-left flex items-center gap-2.5 transition-colors ${
                      active
                        ? 'bg-blue-50 text-blue-800 border border-blue-200'
                        : 'hover:bg-slate-100 text-slate-800 border border-transparent'
                    }`}
                  >
                    <span className="flex items-center -space-x-1 shrink-0">
                      {opt.swatches.map((hex, i) => (
                        <span
                          key={i}
                          className="w-3.5 h-3.5 rounded-full border border-black/10"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold truncate">{opt.name}</div>
                      <div className="text-[10px] text-slate-500 truncate">{opt.tagline}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs font-medium text-slate-500">
        <span className="flex items-center gap-1.5">
          {current.isDark ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
          <span>Appearance Theme</span>
        </span>
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        {THEME_OPTIONS.map((opt) => {
          const active = opt.id === theme;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChangeTheme(opt.id)}
              className={`px-2.5 py-2 rounded-xl border text-left transition-colors ${
                active
                  ? 'bg-blue-50 border-blue-200 text-blue-800'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <span className="flex items-center -space-x-1 shrink-0">
                  {opt.swatches.map((hex, i) => (
                    <span
                      key={i}
                      className="w-2.5 h-2.5 rounded-full border border-black/15"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </span>
                <span className="text-[11px] font-semibold truncate">{opt.name}</span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
