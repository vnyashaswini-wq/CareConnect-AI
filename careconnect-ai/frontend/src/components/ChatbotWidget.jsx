import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  Bot,
  Globe,
  MessageCircleHeart,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { careApi, extractApiError } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { useSpeechRecognition } from '../hooks/useSpeechRecognition';
import PriorityBadge from './PriorityBadge';

const SUGGESTED_CHIPS = {
  en: [
    'Chest pain and difficulty breathing',
    'High fever for 3 days',
    'Mild cold and runny nose',
    'It started 20 minutes ago',
    'No chest pain anymore',
  ],
  te: [
    'ఛాతీ నొప్పి మరియు శ్వాస తీసుకోవడంలో ఇబ్బంది',
    'తీవ్ర జ్వరం మరియు చలి',
    'తేలికపాటి జలుబు మరియు దగ్గు',
  ],
  hi: [
    'सीने में दर्द और सांस लेने में तकलीफ',
    'तेज बुखार और लगातार उल्टी',
    'हल्की सर्दी और खांसी',
  ],
};

export default function ChatbotWidget({ externalOpen, onExternalClose }) {
  const { language, changeLanguage, t } = useLanguage();
  const { addToast } = useToast();

  const [isOpen, setIsOpen] = useState(false);
  const [sessionId, setSessionId] = useState(() => localStorage.getItem('careconnect-chat-session') || null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [aiMode, setAiMode] = useState('Local NLP Demo Mode');
  const [lastPriority, setLastPriority] = useState(null);
  const [translationNote, setTranslationNote] = useState('');
  const endRef = useRef(null);

  useEffect(() => {
    if (externalOpen) {
      setIsOpen(true);
    }
  }, [externalOpen]);

  const closeChat = () => {
    setIsOpen(false);
    if (onExternalClose) onExternalClose();
  };

  const handleVoiceResult = useCallback((transcript) => {
    setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
  }, []);

  const { isSupported: voiceSupported, isListening, error: voiceError, startListening, stopListening } =
    useSpeechRecognition(language, handleVoiceResult);

  useEffect(() => {
    if (voiceError) {
      addToast(voiceError, 'warning');
    }
  }, [voiceError, addToast]);

  const loadOrCreateSession = useCallback(async () => {
    try {
      if (sessionId) {
        const res = await careApi.getChatSession(sessionId);
        if (res?.session?.messages?.length) {
          setMessages(res.session.messages);
          return;
        }
      }
      const created = await careApi.createChatSession({ language });
      setSessionId(created.session.session_id);
      localStorage.setItem('careconnect-chat-session', created.session.session_id);
      setMessages(created.session.messages || []);
    } catch {
      // Fallback greeting if backend is temporarily unreachable
      setMessages([
        {
          id: 'local-welcome',
          sender: 'assistant',
          message: t.chatGreeting,
          timestamp: new Date().toISOString(),
          metadata: {},
        },
      ]);
    }
  }, [language, sessionId, t.chatGreeting]);

  useEffect(() => {
    if (isOpen && messages.length === 0) {
      loadOrCreateSession();
    }
  }, [isOpen, messages.length, loadOrCreateSession]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const handleSend = async (overrideText) => {
    const text = (overrideText ?? input).trim();
    if (!text || sending) return;

    const tempUser = {
      id: `tmp-${Date.now()}`,
      sender: 'patient',
      message: text,
      timestamp: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, tempUser]);
    if (!overrideText) setInput('');
    setSending(true);

    try {
      const resp = await careApi.sendChatMessage({
        session_id: sessionId,
        message: text,
        language,
      });

      if (resp.session_id && resp.session_id !== sessionId) {
        setSessionId(resp.session_id);
        localStorage.setItem('careconnect-chat-session', resp.session_id);
      }

      setAiMode(resp.ai_mode || 'Local NLP Demo Mode');
      setLastPriority(resp.triage?.priority || null);
      setTranslationNote(resp.translation_note || '');

      setMessages((prev) => [
        ...prev.filter((m) => m.id !== tempUser.id),
        resp.user_message,
        resp.assistant_message,
      ]);

      if (resp.alert) {
        addToast(
          `Priority Alert created (${resp.alert.alert_code}) and sent to Doctor Dashboard.`,
          'error',
          6000
        );
      }
    } catch (err) {
      addToast(`Chat error: ${extractApiError(err)}`, 'error');
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          sender: 'assistant',
          message:
            'Sorry, I could not reach the CareConnect triage server right now. If you have emergency symptoms, please contact local emergency services immediately.',
          timestamp: new Date().toISOString(),
          metadata: { priority: 'GREY' },
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleClear = async () => {
    localStorage.removeItem('careconnect-chat-session');
    setSessionId(null);
    setLastPriority(null);
    setTranslationNote('');
    setMessages([]);
    try {
      const created = await careApi.createChatSession({ language });
      setSessionId(created.session.session_id);
      localStorage.setItem('careconnect-chat-session', created.session.session_id);
      setMessages(created.session.messages || []);
    } catch {
      setMessages([
        {
          id: 'local-welcome-reset',
          sender: 'assistant',
          message: t.chatGreeting,
          timestamp: new Date().toISOString(),
          metadata: {},
        },
      ]);
    }
  };

  const chips = SUGGESTED_CHIPS[language] || SUGGESTED_CHIPS.en;

  return (
    <div className="no-print">
      {/* Floating Launch Button */}
      <AnimatePresence>
        {!isOpen && (
          <motion.button
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.8, opacity: 0 }}
            whileHover={{ scale: 1.06 }}
            whileTap={{ scale: 0.96 }}
            onClick={() => setIsOpen(true)}
            className="fixed bottom-5 right-5 z-[70] flex items-center gap-2.5 pl-4 pr-5 py-3.5 rounded-full gradient-btn text-white shadow-xl border border-white/30"
            aria-label="Open CareConnect Assistant chatbot"
          >
            <MessageCircleHeart className="w-5 h-5" />
            <span className="text-sm font-bold hidden sm:inline">CareConnect Assistant</span>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Expandable Chat Window */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.95 }}
            transition={{ duration: 0.22 }}
            className="fixed bottom-4 right-4 z-[80] w-[calc(100vw-2rem)] sm:w-[420px] h-[min(640px,calc(100vh-6rem))] rounded-[1.75rem] bg-white dark:bg-slate-900 border border-violet-200/80 dark:border-slate-700 shadow-2xl flex flex-col overflow-hidden"
            role="dialog"
            aria-label="CareConnect Assistant"
          >
            {/* Header */}
            <div className="px-4 py-3.5 bg-gradient-to-r from-[#C4B5FD] via-[#A78BFA] to-[#BAE6FD] dark:from-violet-900 dark:via-indigo-900 dark:to-sky-900 text-slate-900 dark:text-white flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-2xl bg-white/80 dark:bg-slate-800/80 flex items-center justify-center shadow-sm shrink-0">
                  <Bot className="w-5 h-5 text-violet-600 dark:text-violet-300" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-extrabold truncate">CareConnect Assistant</div>
                  <div className="text-[11px] font-medium opacity-85 flex items-center gap-1 truncate">
                    <Sparkles className="w-3 h-3 shrink-0" />
                    {aiMode}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <div className="flex items-center gap-1 px-1.5 py-1 rounded-xl bg-white/60 dark:bg-slate-800/60">
                  <Globe className="w-3 h-3 text-violet-700 dark:text-violet-200" />
                  <select
                    value={language}
                    onChange={(e) => changeLanguage(e.target.value)}
                    className="bg-transparent text-[11px] font-bold focus:outline-none cursor-pointer"
                    aria-label="Chatbot language"
                  >
                    <option value="en">EN</option>
                    <option value="te">తె</option>
                    <option value="hi">हि</option>
                  </select>
                </div>
                <button
                  onClick={handleClear}
                  className="p-1.5 rounded-xl bg-white/50 hover:bg-white/80 dark:bg-slate-800/60 dark:hover:bg-slate-700 transition"
                  title="Clear conversation"
                  aria-label="Clear conversation"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={closeChat}
                  className="p-1.5 rounded-xl bg-white/50 hover:bg-white/80 dark:bg-slate-800/60 dark:hover:bg-slate-700 transition"
                  aria-label="Close chatbot"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Active triage status bar */}
            {(lastPriority || translationNote) && (
              <div className="px-3.5 py-2 bg-violet-50/70 dark:bg-slate-800/70 border-b border-violet-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                {lastPriority ? <PriorityBadge priority={lastPriority} compact /> : <span />}
                {translationNote && (
                  <span className="text-[10px] text-slate-500 dark:text-slate-400">
                    Built-in localized reply
                  </span>
                )}
              </div>
            )}

            {/* Safety disclaimer inside chat */}
            <div className="px-3.5 py-1.5 text-[10px] bg-amber-50/70 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 border-b border-amber-100 dark:border-amber-900/50 flex items-center gap-1.5">
              <AlertTriangle className="w-3 h-3 shrink-0" />
              <span>Decision-support only — no diagnosis or prescriptions. For emergencies call local services.</span>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto px-3.5 py-4 space-y-3 bg-gradient-to-b from-[#F8FAFC] to-white dark:from-slate-950 dark:to-slate-900">
              {messages.map((msg) => {
                const isBot = msg.sender !== 'patient';
                const meta = msg.metadata || {};
                return (
                  <div
                    key={msg.id}
                    className={`flex items-end gap-2 ${isBot ? 'justify-start' : 'justify-end'}`}
                  >
                    {isBot && (
                      <div className="w-7 h-7 rounded-xl bg-gradient-to-br from-[#C4B5FD] to-[#BAE6FD] flex items-center justify-center shrink-0 mb-1">
                        <Bot className="w-4 h-4 text-violet-900" />
                      </div>
                    )}
                    <div
                      className={`max-w-[80%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed shadow-sm ${
                        isBot
                          ? meta.priority === 'RED'
                            ? 'bg-rose-50 border border-rose-200 text-rose-950 dark:bg-rose-950/60 dark:border-rose-800 dark:text-rose-100 rounded-bl-md'
                            : 'bg-white border border-violet-100 text-slate-800 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-100 rounded-bl-md'
                          : 'bg-gradient-to-r from-[#8B5CF6] to-[#6366F1] text-white rounded-br-md'
                      }`}
                    >
                      <p className="whitespace-pre-wrap">{msg.message}</p>
                      {isBot && (meta.priority || meta.intent) && (
                        <div className="mt-2 pt-1.5 border-t border-slate-200/60 dark:border-slate-700/60 flex flex-wrap items-center gap-1.5">
                          {meta.priority && <PriorityBadge priority={meta.priority} compact />}
                          {meta.intent && (
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-violet-100/80 dark:bg-slate-700 text-violet-800 dark:text-violet-200 font-semibold">
                              {meta.intent}
                            </span>
                          )}
                          {meta.alert_code && (
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-bold">
                              Alert {meta.alert_code}
                            </span>
                          )}
                        </div>
                      )}
                      <div
                        className={`text-[10px] mt-1 ${
                          isBot ? 'text-slate-400' : 'text-violet-100/80 text-right'
                        }`}
                      >
                        {msg.timestamp
                          ? new Date(msg.timestamp).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : ''}
                      </div>
                    </div>
                    {!isBot && (
                      <div className="w-7 h-7 rounded-xl bg-violet-100 dark:bg-violet-900 flex items-center justify-center shrink-0 mb-1">
                        <User className="w-4 h-4 text-violet-700 dark:text-violet-200" />
                      </div>
                    )}
                  </div>
                );
              })}

              {sending && (
                <div className="flex items-end gap-2">
                  <div className="w-7 h-7 rounded-xl bg-gradient-to-br from-[#C4B5FD] to-[#BAE6FD] flex items-center justify-center">
                    <Bot className="w-4 h-4 text-violet-900" />
                  </div>
                  <div className="rounded-2xl rounded-bl-md bg-white dark:bg-slate-800 border border-violet-100 dark:border-slate-700 px-4 py-3 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-violet-400 animate-bounce" />
                    <span className="w-2 h-2 rounded-full bg-indigo-400 animate-bounce [animation-delay:150ms]" />
                    <span className="w-2 h-2 rounded-full bg-sky-400 animate-bounce [animation-delay:300ms]" />
                  </div>
                </div>
              )}
              <div ref={endRef} />
            </div>

            {/* Suggested Symptom Chips */}
            <div className="px-3 py-2 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 flex gap-1.5 overflow-x-auto">
              {chips.map((chip) => (
                <button
                  key={chip}
                  onClick={() => handleSend(chip)}
                  disabled={sending}
                  className="shrink-0 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-violet-50 hover:bg-violet-100 text-violet-700 border border-violet-200/70 dark:bg-slate-800 dark:text-violet-200 dark:border-slate-700 dark:hover:bg-slate-700 transition"
                >
                  {chip}
                </button>
              ))}
            </div>

            {/* Input Bar */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSend();
              }}
              className="p-3 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center gap-2"
            >
              {voiceSupported && (
                <button
                  type="button"
                  onClick={isListening ? stopListening : startListening}
                  className={`p-2.5 rounded-xl border transition shrink-0 ${
                    isListening
                      ? 'bg-rose-500 text-white border-rose-500 animate-pulse'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-violet-50'
                  }`}
                  title={isListening ? 'Stop voice input' : 'Speak symptoms'}
                  aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
                >
                  {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                </button>
              )}
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={t.chatPlaceholder}
                className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"
              />
              <button
                type="submit"
                disabled={sending || !input.trim()}
                className="p-2.5 rounded-xl gradient-btn text-white disabled:opacity-40 transition shrink-0"
                aria-label="Send message"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
