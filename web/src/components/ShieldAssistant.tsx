import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  Loader2,
  Search,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { SSRShieldCrest } from './SSRLogo';
import { Dropdown } from './Dropdown';
import { useStore } from '../lib/store';
import {
  ASSISTANT_MODEL_OPTIONS,
  DEFAULT_ASSISTANT_MODEL,
  runAssistantTurn,
  type AssistantModelId,
  type GeminiContent,
} from '../lib/assistantClient';
import type { AppNavTab, ToolActivity } from '../lib/assistantTools';
import { extractAssistantOptions } from '../lib/assistantOptions';

const MODEL_STORAGE_KEY = 'ssr_assistant_model_v1';

function loadSavedModel(): AssistantModelId {
  try {
    const saved = localStorage.getItem(MODEL_STORAGE_KEY);
    if (saved && ASSISTANT_MODEL_OPTIONS.some((o) => o.value === saved)) {
      return saved as AssistantModelId;
    }
  } catch {
    // Ignore storage errors
  }
  return DEFAULT_ASSISTANT_MODEL;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'error';
  text: string;
  activities?: ToolActivity[];
  timestamp: string;
}

const STARTER_PROMPTS = [
  'Add incline dumbbell fly to exercises',
  'Add chicken caesar salad as a meal',
  'Log 182.4 lbs bodyweight today',
  'Schedule Push Day for tomorrow',
];

const TAB_LABELS: Record<AppNavTab, string> = {
  dashboard: 'Dashboard',
  calendar: 'Calendar',
  nutrition: 'Nutrition',
  exercises: 'Exercises',
  templates: 'Workouts',
  media: 'Media Vault',
  rebirth: 'Body',
  history: 'History & PRs',
};

function renderInlineFormatting(line: string): React.ReactNode {
  const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[#EDE4CE]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="rounded bg-[#0E110E] px-1 py-0.5 font-mono text-[11px] text-[#67E8F9]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function FormattedMessage({ text }: { text: string }) {
  const lines = text.split('\n');
  return (
    <div className="space-y-1.5 text-[13px] leading-relaxed text-[#D8D0BE]">
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={idx} className="h-1" />;
        const bulletMatch = trimmed.match(/^[-*•]\s+(.*)$/);
        if (bulletMatch) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#38BDF8]" />
              <span>{renderInlineFormatting(bulletMatch[1])}</span>
            </div>
          );
        }
        return <p key={idx}>{renderInlineFormatting(line)}</p>;
      })}
    </div>
  );
}

export function ShieldAssistant({
  onNavigate,
}: {
  onNavigate?: (tab: AppNavTab) => void;
}) {
  const store = useStore();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [history, setHistory] = useState<GeminiContent[]>([]);
  const [busy, setBusy] = useState(false);
  const [statusLabel, setStatusLabel] = useState<string>('Thinking...');
  const [model, setModel] = useState<AssistantModelId>(() => loadSavedModel());

  function handleModelChange(nextModel: AssistantModelId) {
    setModel(nextModel);
    try {
      localStorage.setItem(MODEL_STORAGE_KEY, nextModel);
    } catch {
      // Ignore storage errors
    }
  }

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (open) {
      inputRef.current?.focus();
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  useEffect(() => {
    if (!scrollRef.current) return;
    scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, busy, statusLabel, open]);

  async function sendMessage(rawText: string) {
    const trimmed = rawText.trim();
    if (!trimmed || busy) return;

    const userMsg: ChatMessage = {
      id: `msg-user-${Date.now()}`,
      role: 'user',
      text: trimmed,
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setBusy(true);
    setStatusLabel('Thinking...');

    try {
      const result = await runAssistantTurn({
        userMessage: trimmed,
        history,
        dataset: store.data,
        model,
        store: {
          upsertExercise: store.upsertExercise,
          upsertFood: store.upsertFood,
          upsertMeal: store.upsertMeal,
          addFoodLogEntries: store.addFoodLogEntries,
          upsertTemplate: store.upsertTemplate,
          upsertScheduledWorkout: store.upsertScheduledWorkout,
          addBiometricReadings: store.addBiometricReadings,
          upsertNutritionProfile: store.upsertNutritionProfile,
        },
        onStatus: setStatusLabel,
      });

      setHistory(result.updatedHistory);
      setMessages((prev) => [
        ...prev,
        {
          id: `msg-assistant-${Date.now()}`,
          role: 'assistant',
          text: result.replyText,
          activities: result.activities,
          timestamp: new Date().toISOString(),
        },
      ]);
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      setMessages((prev) => [
        ...prev,
        {
          id: `msg-err-${Date.now()}`,
          role: 'error',
          text: errMsg,
          timestamp: new Date().toISOString(),
        },
      ]);
    } finally {
      setBusy(false);
    }
  }

  function clearConversation() {
    setMessages([]);
    setHistory([]);
    inputRef.current?.focus();
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendMessage(input);
    }
  }

  return (
    <>
      {/* Chat Popover Window */}
      <section
        aria-label="Project: Rebirth Database Assistant"
        aria-hidden={!open}
        inert={!open}
        className={`fixed bottom-22 right-5 z-40 flex h-[min(600px,calc(100vh-7.5rem))] w-[calc(100vw-2.5rem)] max-w-107.5 origin-bottom-right flex-col rounded-xl border border-[#2E382E] bg-[#121612] shadow-2xl shadow-black/70 transition-all will-change-transform ${
          open
            ? 'pointer-events-auto translate-y-0 scale-100 opacity-100 duration-200 ease-out'
            : 'pointer-events-none translate-y-3 scale-95 opacity-0 duration-150 ease-in'
        }`}
      >
          {/* Header */}
          <header className="flex items-center justify-between gap-3 rounded-t-xl border-b border-[#2E382E] bg-[#151A15] px-4 py-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <SSRShieldCrest className="h-8 w-8 shrink-0" />
              <div className="min-w-0">
                <h2 className="truncate font-[Oswald] text-sm font-bold uppercase tracking-wider text-[#EDE4CE]">
                  PROJECT: REBIRTH // DB ASSISTANT
                </h2>
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#C5A059]">
                  {store.syncMode === 'supabase' ? 'Supabase Live · Gemini' : 'Local Sandbox · Gemini'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={clearConversation}
                  disabled={busy}
                  title="Clear conversation"
                  aria-label="Clear conversation"
                  className="rounded-lg border border-transparent p-1.5 text-[#7A7566] transition hover:border-[#2E382E] hover:bg-[#1C221C] hover:text-[#EDE4CE] disabled:opacity-40 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                title="Close assistant"
                aria-label="Close assistant"
                className="rounded-lg border border-transparent p-1.5 text-[#7A7566] transition hover:border-[#2E382E] hover:bg-[#1C221C] hover:text-[#EDE4CE] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </header>

          {/* Thread Body */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-3.5">
            {messages.length === 0 ? (
              <div className="space-y-4">
                <div className="rounded-lg border border-[#2E382E] bg-[#151A15] p-3.5">
                  <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-[#67E8F9]">
                    <Sparkles className="h-3.5 w-3.5" />
                    Natural-Language DB Builder
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#B3AA95]">
                    Add or update exercises, foods, composite meals, daily food logs, workout
                    blueprints, scheduled workouts, or biometrics. I&apos;ll check for existing
                    entries first and clarify if anything looks ambiguous.
                  </p>
                </div>

                <div>
                  <p className="mb-2 font-mono text-[10px] uppercase tracking-widest text-[#7A7566]">
                    Try Asking
                  </p>
                  <div className="space-y-1.5">
                    {STARTER_PROMPTS.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => void sendMessage(prompt)}
                        className="relative flex w-full items-center justify-between gap-2 rounded-lg border border-[#2E382E] bg-[#151A15] px-3 py-2 text-left text-xs text-[#D8D0BE] transition hover:border-[#38BDF8]/50 hover:bg-[#1C221C] hover:text-[#EDE4CE] cursor-pointer not-first:before:content-[''] not-first:before:absolute not-first:before:inset-x-0 not-first:before:bottom-full not-first:before:h-1.75"
                      >
                        <span>&ldquo;{prompt}&rdquo;</span>
                        <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#7A7566]" />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              messages.map((msg, msgIdx) => {
                if (msg.role === 'user') {
                  return (
                    <div key={msg.id} className="flex justify-end">
                      <div className="max-w-[85%] rounded-xl rounded-br-sm border border-[#38BDF8]/40 bg-[#0E3A4D]/75 px-3.5 py-2.5 text-[13px] leading-relaxed text-[#EDE4CE]">
                        {msg.text}
                      </div>
                    </div>
                  );
                }

                if (msg.role === 'error') {
                  return (
                    <div
                      key={msg.id}
                      className="flex items-start gap-2 rounded-lg border border-[#C83232]/50 bg-[#471515]/50 px-3 py-2.5 text-xs text-[#FCA5A5]"
                    >
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{msg.text}</span>
                    </div>
                  );
                }

                const activities = msg.activities ?? [];
                const isLatestMessage = msgIdx === messages.length - 1;
                const parsed = isLatestMessage
                  ? extractAssistantOptions(msg.text)
                  : { bodyText: msg.text, options: [] };
                const showOptions = isLatestMessage && !busy && parsed.options.length > 0;

                return (
                  <div key={msg.id} className="space-y-2">
                    {activities.length > 0 && (
                      <div className="space-y-1">
                        {activities.map((act) => (
                          <div
                            key={act.id}
                            className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 font-mono text-[10px] ${
                              act.status === 'error'
                                ? 'border-[#C83232]/40 bg-[#471515]/30 text-[#FCA5A5]'
                                : act.kind === 'write'
                                  ? 'border-[#4ADE80]/30 bg-[#0F2417] text-[#86EFAC]'
                                  : 'border-[#2E382E] bg-[#0E110E] text-[#9A9380]'
                            }`}
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              {act.status === 'error' ? (
                                <AlertCircle className="h-3 w-3 shrink-0" />
                              ) : act.kind === 'write' ? (
                                <CheckCircle2 className="h-3 w-3 shrink-0 text-[#4ADE80]" />
                              ) : (
                                <Search className="h-3 w-3 shrink-0 text-[#7A7566]" />
                              )}
                              <span className="truncate font-medium">{act.label}</span>
                              <span className="hidden truncate text-[#7A7566] sm:inline">
                                · {act.detail}
                              </span>
                            </div>

                            {act.kind === 'write' && act.navTab && onNavigate && (
                              <button
                                type="button"
                                onClick={() => onNavigate(act.navTab!)}
                                className="flex shrink-0 items-center gap-0.5 rounded border border-[#38BDF8]/40 bg-[#0E3A4D]/60 px-1.5 py-0.5 text-[10px] text-[#67E8F9] transition hover:bg-[#0E3A4D] cursor-pointer"
                              >
                                {TAB_LABELS[act.navTab]}
                                <ArrowUpRight className="h-2.5 w-2.5" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="rounded-xl rounded-bl-sm border border-[#2E382E] bg-[#161C16] px-3.5 py-2.5">
                      <FormattedMessage text={showOptions ? parsed.bodyText : msg.text} />
                    </div>

                    {showOptions && (
                      <div className="space-y-1.5" role="group" aria-label="Suggested responses">
                        {parsed.options.map((opt) => (
                          <button
                            key={`${msg.id}-opt-${opt.key}`}
                            type="button"
                            onClick={() => void sendMessage(opt.submitText)}
                            className="group relative flex w-full items-center justify-between gap-2.5 rounded-lg border border-[#2E382E] bg-[#151A15] px-3 py-2 text-left text-xs text-[#D8D0BE] transition hover:border-[#38BDF8]/50 hover:bg-[#1C221C] hover:text-[#EDE4CE] cursor-pointer not-first:before:content-[''] not-first:before:absolute not-first:before:inset-x-0 not-first:before:bottom-full not-first:before:h-[calc(0.375rem+1px)]"
                          >
                            <span className="flex items-start gap-2 min-w-0">
                              <span className="mt-0.5 flex h-4 min-w-4 shrink-0 items-center justify-center rounded border border-[#2E382E] bg-[#0E110E] px-1 font-mono text-[10px] uppercase text-[#67E8F9] transition group-hover:border-[#38BDF8]/50">
                                {opt.key}
                              </span>
                              <span className="leading-snug">{opt.label}</span>
                            </span>
                            <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#7A7566] transition group-hover:text-[#67E8F9]" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}

            {busy && (
              <div className="flex items-center gap-2 rounded-lg border border-[#2E382E] bg-[#151A15] px-3 py-2 font-mono text-[11px] text-[#67E8F9]">
                <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                <span>{statusLabel}</span>
              </div>
            )}
          </div>

          {/* Input Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage(input);
            }}
            className="rounded-b-xl border-t border-[#2E382E] bg-[#151A15] p-3"
          >
            <div className="flex items-end gap-2">
              <textarea
                ref={inputRef}
                rows={2}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                disabled={busy}
                placeholder='e.g. "Add incline dumbbell fly to exercises"'
                className="max-h-28 flex-1 resize-none rounded-lg border border-[#2E382E] bg-[#0E110E] px-3 py-2 text-xs text-[#EDE4CE] placeholder-[#6E695B] outline-none transition focus:border-[#38BDF8]/60 disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={busy || !input.trim()}
                aria-label="Send message"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#38BDF8]/50 bg-[#0E3A4D] text-[#67E8F9] transition hover:bg-[#134E68] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              </button>
            </div>
            <div className="mt-2 flex items-center justify-between gap-2">
              <Dropdown
                value={model}
                onChange={handleModelChange}
                options={ASSISTANT_MODEL_OPTIONS}
                disabled={busy}
                aria-label="Gemini model"
                className="w-40"
                triggerClassName="px-2.5 py-1 font-mono text-[11px] bg-[#0E110E]"
                menuClassName="w-64"
              />
              <p className="font-mono text-[10px] text-[#6E695B]">
                Enter to send · Esc to close
              </p>
            </div>
          </form>
      </section>

      {/* Persistent Clickable Shield FAB */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={
          open
            ? 'Close Project: Rebirth Database Assistant'
            : 'Open Project: Rebirth Database Assistant'
        }
        aria-expanded={open}
        title="Project: Rebirth DB Assistant"
        className={`group fixed bottom-5 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full border-2 bg-[#121612]/95 shadow-xl shadow-black/60 backdrop-blur transition-all duration-200 hover:scale-105 active:scale-95 cursor-pointer ${
          open
            ? 'border-[#38BDF8] ring-4 ring-[#38BDF8]/25'
            : 'border-[#C5A059]/70 hover:border-[#38BDF8] hover:ring-4 hover:ring-[#38BDF8]/20'
        }`}
      >
        <SSRShieldCrest className="h-11 w-11 transition-transform duration-200 group-hover:rotate-6" />
        {busy && (
          <span
            aria-hidden="true"
            className="absolute -top-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-[#121612] bg-[#38BDF8] animate-pulse"
          />
        )}
      </button>
    </>
  );
}
