export type VoicePersona = 'Zephyr' | 'Kore' | 'Puck';

export const VOICE_PERSONA_OPTIONS: Array<{
  id: VoicePersona;
  label: string;
  description: string;
}> = [
  {
    id: 'Zephyr',
    label: 'Sweet & Clear',
    description: 'Gentle, sweet English pronunciation',
  },
  {
    id: 'Kore',
    label: 'Warm & Calm',
    description: 'Soothing, steady mentor voice',
  },
  {
    id: 'Puck',
    label: 'Friendly Guide',
    description: 'Upbeat, encouraging tutor voice',
  },
];

let activeAudioElement: HTMLAudioElement | null = null;
let activeSpeechToken = 0;
let studioTtsCooldownUntil = 0;

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  window.speechSynthesis.getVoices();
}

export function preparePronunciationText(rawText: string): string {
  return rawText
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/[#_~]/g, ' ')
    .replace(/(\w)\^2\b/g, '$1 squared')
    .replace(/(\w)\^3\b/g, '$1 cubed')
    .replace(/\^2\b/g, ' squared')
    .replace(/\^3\b/g, ' cubed')
    .replace(/->|→/g, ' leads to ')
    .replace(/>=|≥/g, ' greater than or equal to ')
    .replace(/<=|≤/g, ' less than or equal to ')
    .replace(/!=/g, ' not equal to ')
    .replace(/\s*=\s*/g, ' equals ')
    .replace(/\s*\+\s*/g, ' plus ')
    .replace(/(\d+)%/g, '$1 percent')
    .replace(/Q&A/gi, 'question and answer')
    .replace(/&/g, ' and ')
    .replace(/[•·]/g, ', ')
    .replace(/\s*—\s*/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function pickSweetBrowserVoice(
  langMode: 'english' | 'hinglish' = 'english'
): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices || voices.length === 0) return null;

  const preferredKeywords =
    langMode === 'hinglish'
      ? [
          'microsoft neerja',
          'neerja',
          'heera',
          'veena',
          'aditi',
          'raveena',
          'google uk english female',
          'microsoft aria',
          'samantha',
        ]
      : [
          'microsoft aria',
          'microsoft jenny',
          'google uk english female',
          'google us english',
          'samantha',
          'karen',
          'tessa',
          'moira',
          'serena',
          'natural',
          'zira',
        ];

  for (const kw of preferredKeywords) {
    const match = voices.find((v) => v.name.toLowerCase().includes(kw));
    if (match) return match;
  }

  return (
    voices.find((v) =>
      langMode === 'hinglish'
        ? v.lang.toLowerCase().startsWith('en-in')
        : v.lang.toLowerCase().startsWith('en')
    ) ||
    voices.find((v) => v.lang.toLowerCase().startsWith('en')) ||
    null
  );
}

export function stopAllSweetSpeech(): void {
  activeSpeechToken++;
  if (activeAudioElement) {
    try {
      activeAudioElement.pause();
      activeAudioElement.src = '';
    } catch {
      // Ignore cleanup errors
    }
    activeAudioElement = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export function speakBrowserFallback(
  rawText: string,
  options?: {
    langMode?: 'english' | 'hinglish';
    onStart?: () => void;
    onEnd?: () => void;
  }
): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    options?.onEnd?.();
    return;
  }
  const cleanText = preparePronunciationText(rawText);
  if (!cleanText) {
    options?.onEnd?.();
    return;
  }

  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(cleanText);
  const langMode = options?.langMode || 'english';
  const chosenVoice = pickSweetBrowserVoice(langMode);
  if (chosenVoice) {
    utter.voice = chosenVoice;
    utter.lang = chosenVoice.lang;
  } else {
    utter.lang = langMode === 'hinglish' ? 'en-IN' : 'en-GB';
  }
  // Slightly gentler pace & sweeter tone for clear pronunciation
  utter.rate = 0.93;
  utter.pitch = 1.08;
  utter.onstart = () => options?.onStart?.();
  utter.onend = () => options?.onEnd?.();
  utter.onerror = () => options?.onEnd?.();
  window.speechSynthesis.speak(utter);
}

export async function speakWithSweetVoice(
  rawText: string,
  options?: {
    voicePersona?: VoicePersona;
    langMode?: 'english' | 'hinglish';
    onStart?: () => void;
    onEnd?: () => void;
  }
): Promise<'gemini-tts' | 'browser-voice'> {
  stopAllSweetSpeech();
  const myToken = activeSpeechToken;
  const cleanText = preparePronunciationText(rawText);
  if (!cleanText) {
    options?.onEnd?.();
    return 'browser-voice';
  }

  if (Date.now() < studioTtsCooldownUntil) {
    speakBrowserFallback(cleanText, options);
    return 'browser-voice';
  }

  try {
    const res = await fetch('/api/teacher-tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: cleanText.slice(0, 1400),
        voiceName: options?.voicePersona || 'Zephyr',
        language: options?.langMode || 'english',
      }),
    });

    if (myToken !== activeSpeechToken) return 'gemini-tts';

    if (res.ok) {
      const data = await res.json();
      if (data?.fallback === 'browser-voice') {
        studioTtsCooldownUntil =
          Date.now() + (data.reason === 'quota_cooldown' ? 30 * 60 * 1000 : 60 * 1000);
        speakBrowserFallback(cleanText, options);
        return 'browser-voice';
      }
      if (data?.audioBase64 && typeof data.audioBase64 === 'string') {
        const audio = new Audio(`data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`);
        activeAudioElement = audio;
        audio.onplay = () => {
          if (myToken === activeSpeechToken) options?.onStart?.();
        };
        audio.onended = () => {
          if (activeAudioElement === audio) activeAudioElement = null;
          if (myToken === activeSpeechToken) options?.onEnd?.();
        };
        audio.onerror = () => {
          if (activeAudioElement === audio) activeAudioElement = null;
          if (myToken === activeSpeechToken) {
            speakBrowserFallback(cleanText, options);
          }
        };
        options?.onStart?.();
        await audio.play();
        return 'gemini-tts';
      }
    } else if (res.status === 429) {
      studioTtsCooldownUntil = Date.now() + 30 * 60 * 1000;
    } else if (res.status === 503) {
      studioTtsCooldownUntil = Date.now() + 60 * 1000;
    }
  } catch {
    // Fall back gracefully to sweet natural browser voice
  }

  if (myToken === activeSpeechToken) {
    speakBrowserFallback(cleanText, options);
  }
  return 'browser-voice';
}
