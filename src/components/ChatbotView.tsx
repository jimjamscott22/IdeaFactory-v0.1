import React, { useState, useRef, useEffect } from 'react';
import {
  MessageSquareCode,
  Send,
  Sparkles,
  Bot,
  User,
  Copy,
  Check,
  RotateCcw,
  Zap,
  Terminal,
  FileCode2,
  AlertCircle,
  HelpCircle,
  ChevronRight,
  Shield,
  Layers,
} from 'lucide-react';
import { ChatMessage, ChatRole, IdeaItem } from '../types/idea';
import { CHAT_MODEL_OPTIONS, type ActiveLlmProvider } from '../lib/models';
import { ModelPicker } from './ModelPicker';
import type { LmStudioPickerState } from './LmStudioModelPicker';

interface ChatbotViewProps {
  currentIdeaContext: IdeaItem | null;
  onSelectIdeaContext: (idea: IdeaItem | null) => void;
  allIdeas: IdeaItem[];
  messages: ChatMessage[];
  selectedRole: ChatRole;
  setSelectedRole: (role: ChatRole) => void;
  selectedModel: string;
  setSelectedModel: (model: string) => void;
  llmProvider: ActiveLlmProvider;
  providerLabel: string;
  lmStudio: LmStudioPickerState;
  isLoading: boolean;
  onSendMessage: (text: string) => void;
  onResetChat: () => void;
  onRetryLastMessage: () => void;
}

export const ChatbotView: React.FC<ChatbotViewProps> = ({
  currentIdeaContext,
  onSelectIdeaContext,
  allIdeas,
  messages,
  selectedRole,
  setSelectedRole,
  selectedModel,
  setSelectedModel,
  llmProvider,
  providerLabel,
  lmStudio,
  isLoading,
  onSendMessage,
  onResetChat,
  onRetryLastMessage,
}) => {
  const [inputMessage, setInputMessage] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const handleSendMessage = (textToSend = inputMessage) => {
    if (!textToSend.trim() || isLoading) return;
    setInputMessage('');
    onSendMessage(textToSend.trim());
  };

  const handleCopyMessage = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleResetChat = () => {
    onResetChat();
  };

  const rolesConfig: { id: ChatRole; label: string; desc: string; icon: React.ReactNode }[] = [
    {
      id: 'product_strategist',
      label: 'Product & UX Strategist',
      desc: 'Scope MVPs, user workflows, and standout product hooks',
      icon: <Layers className="w-3.5 h-3.5 text-amber-400" />,
    },
    {
      id: 'tech_lead',
      label: 'Tech Lead & Builder',
      desc: 'Clean architecture, APIs, CLI ergonomics, and starter code',
      icon: <Terminal className="w-3.5 h-3.5 text-emerald-400" />,
    },
    {
      id: 'code_reviewer',
      label: 'Code & Edge-Case Reviewer',
      desc: 'Spot state bugs, UX pitfalls, security issues, and test gaps',
      icon: <Shield className="w-3.5 h-3.5 text-rose-400" />,
    },
    {
      id: 'launch_coach',
      label: 'Portfolio & Launch Coach',
      desc: 'Demo scripts, README polish, and interview talking points',
      icon: <HelpCircle className="w-3.5 h-3.5 text-purple-400" />,
    },
  ];

  const suggestedPrompts = [
    currentIdeaContext
      ? `How should I scope a weekend MVP for ${currentIdeaContext.title}?`
      : 'How should I design a CLI tool with great defaults and clear help output?',
    currentIdeaContext
      ? `Sketch the core ${currentIdeaContext.language} module structure for this project.`
      : 'What is a clean local-first storage setup for a web or desktop utility?',
    currentIdeaContext
      ? `What edge cases or UX traps should I watch out for in this build?`
      : 'Help me narrow down a dev tool idea I can realistically ship in two weeks.',
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Editorial Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-purple-400 mb-1.5 uppercase tracking-wider">
            <span>Co-Builder Workspace</span>
            <span>·</span>
            <span>{providerLabel} Assistant</span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-100 flex items-center gap-2.5">
            <span>AI Co-Builder Chat</span>
          </h1>
          <p className="mt-1 text-sm text-slate-400 max-w-2xl">
            Brainstorm features, narrow MVP scope, design clean APIs and UI flows, draft starter code, and polish your launch or portfolio story.
          </p>
        </div>

        {/* Model Picker */}
        <ModelPicker
          provider={llmProvider}
          geminiModel={selectedModel}
          onChangeGeminiModel={setSelectedModel}
          geminiOptions={CHAT_MODEL_OPTIONS}
          lmStudio={lmStudio}
          accent="purple"
          boxed
        />
      </div>

      {/* Role Switcher Toolbar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {rolesConfig.map((role) => {
          const isActive = selectedRole === role.id;
          return (
            <button
              key={role.id}
              onClick={() => setSelectedRole(role.id)}
              className={`p-3 rounded-xl border text-left transition-all flex flex-col justify-between ${
                isActive
                  ? 'bg-slate-800 text-slate-100 border-purple-500/50 shadow-sm'
                  : 'bg-slate-900/50 text-slate-400 border-slate-800 hover:bg-slate-800/40 hover:text-slate-200'
              }`}
            >
              <div className="flex items-center gap-1.5 font-semibold text-xs text-slate-200 mb-1">
                {role.icon}
                <span>{role.label}</span>
              </div>
              <p className="text-[10px] text-slate-400 line-clamp-1">{role.desc}</p>
            </button>
          );
        })}
      </div>

      {/* Active Project Context Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-slate-900/60 border border-slate-800 rounded-xl text-xs">
        <div className="flex items-center gap-2">
          <span className="text-slate-400">Context Project:</span>
          {currentIdeaContext ? (
            <div className="flex items-center gap-2">
              <span className="font-semibold text-emerald-400 font-mono">
                {currentIdeaContext.title}
              </span>
              <span className="text-slate-500">({currentIdeaContext.language})</span>
              <button
                onClick={() => onSelectIdeaContext(null)}
                className="text-[11px] text-slate-500 hover:text-slate-300 ml-1 underline"
              >
                Clear Context
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-slate-500 italic">No specific project attached</span>
              {allIdeas.length > 0 && (
                <button
                  onClick={() => onSelectIdeaContext(allIdeas[0])}
                  className="text-[11px] text-purple-400 hover:text-purple-300 underline"
                >
                  Attach "{allIdeas[0].title}"
                </button>
              )}
            </div>
          )}
        </div>

        <button
          onClick={handleResetChat}
          className="text-[11px] text-slate-400 hover:text-slate-200 flex items-center gap-1 transition-colors"
        >
          <RotateCcw className="w-3 h-3" />
          <span>Reset Thread</span>
        </button>
      </div>

      {/* Chat Thread Container */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl overflow-hidden shadow-sm flex flex-col h-[580px]">
        {/* Messages Scrollable Thread */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {messages.map((msg) => {
            const isUser = msg.role === 'user';
            const isError = !!msg.isError;
            return (
              <div
                key={msg.id}
                className={`flex gap-3 text-xs leading-relaxed ${
                  isUser ? 'justify-end' : 'justify-start'
                }`}
              >
                {!isUser && (
                  <div
                    className={`w-7 h-7 rounded-lg border flex items-center justify-center flex-shrink-0 mt-0.5 ${
                      isError
                        ? 'bg-rose-500/10 border-rose-500/35 text-rose-400'
                        : 'bg-purple-500/10 border-purple-500/30 text-purple-400'
                    }`}
                  >
                    {isError ? <AlertCircle className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
                  </div>
                )}

                <div
                  role={isError ? 'alert' : undefined}
                  className={`max-w-[85%] sm:max-w-[75%] rounded-2xl p-4 space-y-2 ${
                    isUser
                      ? 'bg-purple-600 text-slate-100 rounded-tr-sm'
                      : isError
                        ? 'bg-rose-950/35 text-rose-100 border border-rose-500/35 rounded-tl-sm shadow-sm'
                        : 'bg-slate-950/90 text-slate-200 border border-slate-800 rounded-tl-sm shadow-sm'
                  }`}
                >
                  <div
                    className={`flex items-center justify-between text-[10px] font-mono gap-4 pb-1 border-b ${
                      isError
                        ? 'text-rose-300 border-rose-500/20'
                        : 'text-slate-400 border-white/10'
                    }`}
                  >
                    <span>
                      {isUser
                        ? 'You'
                        : isError
                          ? 'Model request failed'
                          : `Co-Builder (${
                              msg.modelUsed ||
                              (llmProvider === 'lmstudio'
                                ? lmStudio.selectedModel || lmStudio.defaultModel || 'LM Studio'
                                : selectedModel)
                            })`}
                    </span>
                    <span>{msg.timestamp}</span>
                  </div>

                  {/* Message Body */}
                  <div className="whitespace-pre-wrap font-sans text-xs sm:text-[13px] leading-relaxed selection:bg-purple-500/30">
                    {msg.content}
                  </div>

                  {!isUser && (
                    <div className="pt-2 flex items-center justify-end gap-3">
                      {isError && (
                        <button
                          type="button"
                          onClick={onRetryLastMessage}
                          disabled={isLoading}
                          className="text-[11px] text-rose-200 hover:text-white inline-flex items-center gap-1 font-medium transition-colors disabled:opacity-50"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Retry</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleCopyMessage(msg.id, msg.content)}
                        className="text-[10px] text-slate-500 hover:text-slate-300 flex items-center gap-1 transition-colors"
                      >
                        {copiedId === msg.id ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-400" />
                            <span className="text-emerald-400">Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>

                {isUser && (
                  <div className="w-7 h-7 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center text-slate-300 flex-shrink-0 mt-0.5">
                    <User className="w-4 h-4" />
                  </div>
                )}
              </div>
            );
          })}

          {isLoading && (
            <div className="flex gap-3 text-xs justify-start">
              <div className="w-7 h-7 rounded-lg bg-purple-500/10 border border-purple-500/30 flex items-center justify-center text-purple-400 flex-shrink-0">
                <Bot className="w-4 h-4" />
              </div>
              <div className="bg-slate-950/90 border border-slate-800 rounded-2xl rounded-tl-sm p-4 text-slate-400 flex items-center gap-2">
                <div className="w-3.5 h-3.5 border-2 border-purple-400 border-t-transparent rounded-full animate-spin" />
                <span className="font-mono text-xs">Co-Builder is thinking...</span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Suggested Quick Prompts */}
        <div className="px-4 py-2 bg-slate-950/60 border-t border-slate-800/80 flex items-center gap-1.5 overflow-x-auto text-xs">
          <span className="text-slate-400 text-[11px] whitespace-nowrap mr-1">Suggested:</span>
          {suggestedPrompts.map((prompt, idx) => (
            <button
              key={idx}
              onClick={() => handleSendMessage(prompt)}
              className="px-2.5 py-1 text-[11px] rounded-md bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 whitespace-nowrap transition-colors"
            >
              {prompt}
            </button>
          ))}
        </div>

        {/* Input Bar */}
        <div className="p-3 bg-slate-950 border-t border-slate-800">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              placeholder="Ask about MVP scope, CLI/UI design, data models, edge cases, or starter code..."
              className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-purple-400"
            />
            <button
              type="submit"
              disabled={isLoading || !inputMessage.trim()}
              className="px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-slate-100 font-semibold text-xs flex items-center gap-1.5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Send</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
