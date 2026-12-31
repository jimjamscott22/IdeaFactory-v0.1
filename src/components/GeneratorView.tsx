import React, { useState } from 'react';
import {
  Sparkles,
  Zap,
  Layers,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Download,
  Share2,
  FileCode2,
  MessageSquareCode,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Code2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  RotateCcw,
  UploadCloud,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  IdeaItem,
  ProgrammingLanguage,
  ComplexityLevel,
  DomainCategory,
} from '../types/idea';
import {
  COMPLEXITY_OPTIONS,
  CONCRETE_LANGUAGES,
  DOMAIN_GROUPS,
  LANGUAGE_OPTIONS,
  PRIMARY_LANGUAGE_OPTIONS,
  isEverydayOrGameDomain,
} from '../lib/sketches';
import {
  DEFAULT_GEMINI_MODEL,
  GENERATOR_MODEL_OPTIONS,
  type ActiveLlmProvider,
} from '../lib/models';
import { formatIdeaAsMarkdown, formatIdeaAsGitHubIssue, downloadFile } from '../utils/export';
import { SaveToDriveModal } from './SaveToDriveModal';
import { ModelPicker } from './ModelPicker';
import type { LmStudioPickerState } from './LmStudioModelPicker';

import type { GenerateSpecPayload } from '../lib/ideasApi';

interface GeneratorViewProps {
  currentIdea: IdeaItem | null;
  isGenerating: boolean;
  errorMsg: string;
  onGenerateSpec: (payload: GenerateSpecPayload) => void;
  onOpenInRefiner: (idea: IdeaItem) => void;
  onOpenInChat: (idea: IdeaItem) => void;
  onToggleBookmark: (idea: IdeaItem) => void;
  isBookmarked: boolean;
  llmProvider: ActiveLlmProvider;
  providerLabel: string;
  lmStudio: LmStudioPickerState;
  user?: User | null;
  token?: string | null;
  onAuthChange?: (user: User | null, token: string | null) => void;
}

const DEV_TOOLS_CONSTRAINTS = [
  'Zero-config setup with sensible defaults',
  'Fast CLI / TUI experience with clear help output',
  'Interactive web dashboard or live preview',
  'Plugin or extension API for custom workflows',
  'Works offline / local-first with file sync',
  'Git or CI pipeline integration ready',
  'One-click JSON, CSV, or Markdown export',
];

const EVERYDAY_AND_GAMES_CONSTRAINTS = [
  'Offline-first local persistence (SQLite / IndexedDB)',
  'Smooth 60fps animations & responsive interactions',
  'Keyboard-first shortcuts & accessible UI',
  'One-click JSON / CSV import and backup',
  'Shareable state, templates, or daily seeds',
  'Mobile-responsive PWA / cross-platform layout',
  'Runs 100% locally with zero paid cloud backend',
];

export const GeneratorView: React.FC<GeneratorViewProps> = ({
  currentIdea,
  isGenerating,
  errorMsg,
  onGenerateSpec,
  onOpenInRefiner,
  onOpenInChat,
  onToggleBookmark,
  isBookmarked,
  llmProvider,
  providerLabel,
  lmStudio,
  user,
  token,
  onAuthChange,
}) => {
  const [selectedLanguage, setSelectedLanguage] = useState<ProgrammingLanguage>('TypeScript');
  const [selectedComplexity, setSelectedComplexity] = useState<ComplexityLevel>('Intermediate');
  const [selectedDomain, setSelectedDomain] = useState<DomainCategory>('CLI & DevTools');
  const [showAllLanguages, setShowAllLanguages] = useState(false);
  const [customPrompt, setCustomPrompt] = useState('');
  const [selectedConstraints, setSelectedConstraints] = useState<string[]>([
    'Zero-config setup with sensible defaults',
  ]);
  const [selectedModel, setSelectedModel] = useState<string>(DEFAULT_GEMINI_MODEL);
  const [activeTab, setActiveTab] = useState<'overview' | 'flow' | 'challenges' | 'roadmap' | 'interview'>('overview');
  const [copiedStatus, setCopiedStatus] = useState('');
  const [showDriveModal, setShowDriveModal] = useState(false);

  const activeModelDisplay =
    llmProvider === 'lmstudio'
      ? lmStudio.selectedModel || lmStudio.defaultModel || 'LM Studio (auto)'
      : selectedModel;

  const isEverydayOrGame = isEverydayOrGameDomain(selectedDomain);
  const activeConstraintsList = isEverydayOrGame ? EVERYDAY_AND_GAMES_CONSTRAINTS : DEV_TOOLS_CONSTRAINTS;
  const isSecondaryLanguageSelected = !PRIMARY_LANGUAGE_OPTIONS.includes(selectedLanguage);
  const languagesExpanded = showAllLanguages || isSecondaryLanguageSelected;
  const visibleLanguages = languagesExpanded ? LANGUAGE_OPTIONS : PRIMARY_LANGUAGE_OPTIONS;

  const handleDomainChange = (nextDomain: DomainCategory) => {
    const prevIsEverydayOrGame = isEverydayOrGameDomain(selectedDomain);
    const nextIsEverydayOrGame = isEverydayOrGameDomain(nextDomain);
    setSelectedDomain(nextDomain);
    if (prevIsEverydayOrGame !== nextIsEverydayOrGame) {
      setSelectedConstraints(
        nextIsEverydayOrGame
          ? ['Offline-first local persistence (SQLite / IndexedDB)']
          : ['Zero-config setup with sensible defaults']
      );
    }
  };

  const toggleConstraint = (item: string) => {
    setSelectedConstraints((prev) =>
      prev.includes(item) ? prev.filter((c) => c !== item) : [...prev, item]
    );
  };

  const handleGenerate = (presetSeed?: {
    lang: ProgrammingLanguage;
    comp: ComplexityLevel;
    dom: DomainCategory;
    prompt: string;
  }) => {
    const lang = presetSeed ? presetSeed.lang : selectedLanguage;
    const comp = presetSeed ? presetSeed.comp : selectedComplexity;
    const dom = presetSeed ? presetSeed.dom : selectedDomain;
    const pmt = presetSeed ? presetSeed.prompt : customPrompt;
    const effectiveConstraints = presetSeed
      ? isEverydayOrGameDomain(dom)
        ? ['Offline-first local persistence (SQLite / IndexedDB)']
        : ['Zero-config setup with sensible defaults']
      : selectedConstraints;

    if (presetSeed) {
      setSelectedLanguage(lang);
      setSelectedComplexity(comp);
      setSelectedDomain(dom);
      setCustomPrompt(pmt);
      setSelectedConstraints(effectiveConstraints);
    }

    onGenerateSpec({
      language: lang,
      complexity: comp,
      domain: dom,
      customPrompt: pmt,
      constraints: effectiveConstraints,
      model: llmProvider === 'lmstudio' ? lmStudio.selectedModel : selectedModel,
    });
  };

  const handleCopyMarkdown = () => {
    if (!currentIdea) return;
    const md = formatIdeaAsMarkdown(currentIdea);
    navigator.clipboard.writeText(md);
    setCopiedStatus('Markdown Copied!');
    setTimeout(() => setCopiedStatus(''), 2500);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Editorial Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-emerald-400 mb-1.5 uppercase tracking-wider">
            <span>Spec Builder</span>
            <span>·</span>
            <span>{providerLabel}</span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-100">
            Project Spec Builder
          </h1>
          <p className="mt-1 text-sm text-slate-400 max-w-2xl">
            Generate build-ready specifications for developer tools, web apps, AI workflows, everyday utilities, and indie games tailored to your stack and scope.
          </p>
        </div>

        {/* Quick Inspiration Presets */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-slate-400 text-xs mr-1 hidden lg:inline">Quick Start:</span>
          <button
            onClick={() =>
              handleGenerate({
                lang: 'TypeScript',
                comp: 'Intermediate',
                dom: 'CLI & DevTools',
                prompt: 'Interactive CLI that diffs .env files against a typed schema and guides local onboarding',
              })
            }
            className="px-2.5 py-1 text-xs rounded-md bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 transition-colors"
          >
            TS Dev CLI
          </button>
          <button
            onClick={() =>
              handleGenerate({
                lang: 'Python',
                comp: 'Intermediate',
                dom: 'AI Tools & Workflows',
                prompt: 'Local prompt regression runner with YAML test suites, response caching, and side-by-side diffs',
              })
            }
            className="px-2.5 py-1 text-xs rounded-md bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 transition-colors"
          >
            Python AI Eval Tool
          </button>
          <button
            onClick={() =>
              handleGenerate({
                lang: 'TypeScript',
                comp: 'Intermediate',
                dom: 'Personal Finance & Budgeting',
                prompt: 'Local-first envelope budget planner with bank CSV import, merchant rules, and bill radar',
              })
            }
            className="px-2.5 py-1 text-xs rounded-md bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 transition-colors"
          >
            TS Budget Planner
          </button>
          <button
            onClick={() =>
              handleGenerate({
                lang: 'GDScript',
                comp: 'Intermediate',
                dom: '2D & Indie Games',
                prompt: 'Turn-based dungeon roguelike with procedural rooms, fog of war, and daily seeded runs',
              })
            }
            className="px-2.5 py-1 text-xs rounded-md bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 transition-colors"
          >
            GDScript Roguelike
          </button>
        </div>
      </div>

      {/* Main Grid: Control Panel (Left) & Active Spec Inspector (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Parameter Configuration Workbench */}
        <div className="lg:col-span-5 bg-slate-900/70 border border-slate-800 rounded-2xl p-6 shadow-sm space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
            <h2 className="text-sm font-semibold text-slate-200 uppercase tracking-wider flex items-center gap-2">
              <Zap className="w-4 h-4 text-emerald-400" />
              Generation Parameters
            </h2>
            <ModelPicker
              provider={llmProvider}
              geminiModel={selectedModel}
              onChangeGeminiModel={setSelectedModel}
              geminiOptions={GENERATOR_MODEL_OPTIONS}
              lmStudio={lmStudio}
              accent="emerald"
            />
          </div>

          {/* Language Selection */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-slate-300">
                Primary Programming Language
              </label>
              <button
                type="button"
                onClick={() => setShowAllLanguages((prev) => !prev)}
                disabled={isSecondaryLanguageSelected && languagesExpanded}
                className="text-[11px] font-medium text-emerald-400 hover:text-emerald-300 inline-flex items-center gap-0.5 disabled:opacity-50 disabled:cursor-default transition-colors"
                aria-expanded={languagesExpanded}
              >
                {languagesExpanded ? (
                  <>
                    <span>Show fewer</span>
                    <ChevronUp className="w-3 h-3" />
                  </>
                ) : (
                  <>
                    <span>Show all ({CONCRETE_LANGUAGES.length})</span>
                    <ChevronDown className="w-3 h-3" />
                  </>
                )}
              </button>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
              {visibleLanguages.map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setSelectedLanguage(lang)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-all text-center whitespace-nowrap truncate focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
                    selectedLanguage === lang
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/50 shadow-sm'
                      : 'bg-slate-950/60 text-slate-400 border-slate-800/80 hover:text-slate-200 hover:border-slate-700'
                  }`}
                >
                  {lang === 'Any Language' ? 'Any' : lang}
                </button>
              ))}
            </div>
          </div>

          {/* Complexity Level */}
          <div className="space-y-2">
            <label className="text-xs font-medium text-slate-300">
              Scope &amp; Complexity Level
            </label>
            <div className="grid grid-cols-2 gap-2">
              {COMPLEXITY_OPTIONS.map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setSelectedComplexity(lvl)}
                  className={`px-3 py-2 text-xs font-medium rounded-lg border text-left transition-all ${
                    selectedComplexity === lvl
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/50'
                      : 'bg-slate-950/60 text-slate-400 border-slate-800/80 hover:text-slate-200'
                  }`}
                >
                  <div className="font-semibold">{lvl}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    {lvl === 'Beginner' && 'Weekend build & clean fundamentals'}
                    {lvl === 'Intermediate' && 'Polished app with real-world UX'}
                    {lvl === 'Advanced' && 'Rich workflows, integrations & polish'}
                    {lvl === 'Production' && 'Multi-user, scalable & launch-ready'}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Domain Category */}
          <div className="space-y-2">
            <label htmlFor="spec-domain-select" className="text-xs font-medium text-slate-300">
              Domain Category
            </label>
            <select
              id="spec-domain-select"
              value={selectedDomain}
              onChange={(e) => handleDomainChange(e.target.value as DomainCategory)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-emerald-400"
            >
              {DOMAIN_GROUPS.map((group) => (
                <optgroup key={group.id} label={group.label}>
                  {group.domains.map((domain) => (
                    <option key={domain} value={domain}>
                      {domain}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>

          {/* Custom Seed Vision */}
          <div className="space-y-2">
            <label className="text-xs font-medium text-slate-300 flex items-center justify-between">
              <span>Specific Angle or Feature Focus</span>
              <span className="text-[10px] text-slate-400 font-normal">Optional</span>
            </label>
            <textarea
              value={customPrompt}
              onChange={(e) => setCustomPrompt(e.target.value)}
              placeholder="e.g. Local webhook replay dashboard, GitHub PR review extension, offline pantry & meal planner, or daily seeded puzzle game..."
              rows={3}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 placeholder-slate-600 focus:outline-none focus:ring-1 focus:ring-emerald-400 resize-none font-mono"
            />
          </div>

          {/* Design Constraints */}
          <div className="space-y-2">
            <label className="text-xs font-medium text-slate-300 flex items-center justify-between">
              <span>{isEverydayOrGame ? 'Design & Product Preferences' : 'Developer Experience & Feature Goals'}</span>
              {selectedConstraints.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedConstraints([])}
                  className="text-[11px] text-slate-400 hover:text-slate-200 font-normal transition-colors"
                >
                  Clear ({selectedConstraints.length})
                </button>
              )}
            </label>
            <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
              {activeConstraintsList.map((constraint) => {
                const active = selectedConstraints.includes(constraint);
                return (
                  <button
                    key={constraint}
                    type="button"
                    onClick={() => toggleConstraint(constraint)}
                    className={`w-full flex items-center justify-between px-3 py-1.5 rounded-md text-xs text-left transition-colors border ${
                      active
                        ? 'bg-slate-800/90 text-emerald-300 border-emerald-500/40'
                        : 'bg-slate-950/40 text-slate-400 border-slate-900 hover:text-slate-300 hover:border-slate-800'
                    }`}
                  >
                    <span className="truncate pr-2">{constraint}</span>
                    <span
                      className={`w-3.5 h-3.5 rounded flex items-center justify-center text-[10px] ${
                        active ? 'bg-emerald-500 text-slate-950 font-bold' : 'border border-slate-700'
                      }`}
                    >
                      {active ? '✓' : ''}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Submit Action Button */}
          <div className="pt-2">
            <button
              onClick={() => handleGenerate()}
              disabled={isGenerating}
              className="w-full py-3 px-4 rounded-xl font-semibold text-xs tracking-wide uppercase bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-md shadow-emerald-500/10 flex items-center justify-center gap-2 transition-all disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.99] focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            >
              {isGenerating ? (
                <>
                  <div className="w-4 h-4 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                  <span>Generating Project Spec...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Generate Project Specification</span>
                </>
              )}
            </button>
            {errorMsg && (
              <div
                role="alert"
                className="mt-2.5 text-xs text-rose-300 bg-rose-950/35 border border-rose-500/30 rounded-lg px-3 py-2 flex items-start justify-between gap-2"
              >
                <span className="flex items-start gap-1.5 leading-relaxed">
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-400 flex-shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </span>
                <button
                  type="button"
                  onClick={() => handleGenerate()}
                  className="inline-flex items-center gap-1 text-rose-200 hover:text-white underline shrink-0"
                >
                  <RotateCcw className="w-3 h-3" />
                  Retry
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Generated Specification Blueprint */}
        <div
          aria-busy={isGenerating}
          className="lg:col-span-7 bg-slate-900/70 border border-slate-800 rounded-2xl p-6 shadow-sm min-h-[640px] flex flex-col justify-between"
        >
          {isGenerating && (
            <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-emerald-950/30 border border-emerald-500/25 flex items-center justify-between gap-3 text-xs text-emerald-200">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-3.5 h-3.5 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin shrink-0" />
                <span className="truncate">
                  Generating new {selectedLanguage} · {selectedDomain} specification…
                </span>
              </div>
              <span className="text-[11px] font-mono text-emerald-400/90 shrink-0 max-w-[180px] truncate" title={activeModelDisplay}>
                {activeModelDisplay}
              </span>
            </div>
          )}
          {currentIdea ? (
            <div className={`space-y-6 transition-opacity duration-200 ${isGenerating ? 'opacity-55' : 'opacity-100'}`}>
              {/* Card Header & Unboxed Metadata per Zero-Pill Rules */}
              <div className="space-y-3 pb-5 border-b border-slate-800">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {/* Clean unboxed metadata with typographic separators */}
                  <div className="flex items-center gap-2 text-xs font-mono text-slate-400">
                    <span className="text-emerald-400 font-semibold">{currentIdea.language}</span>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span>{currentIdea.domain}</span>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span className="text-amber-400/90">{currentIdea.complexity}</span>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3 text-slate-500" />
                      {currentIdea.estimatedHours}
                    </span>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => onToggleBookmark(currentIdea)}
                      className={`p-1.5 rounded-lg border text-xs transition-colors ${
                        isBookmarked
                          ? 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                          : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
                      }`}
                      title={isBookmarked ? 'Bookmarked' : 'Bookmark Idea'}
                    >
                      {isBookmarked ? (
                        <BookmarkCheck className="w-4 h-4" />
                      ) : (
                        <Bookmark className="w-4 h-4" />
                      )}
                    </button>
                    <button
                      onClick={handleCopyMarkdown}
                      className="p-1.5 rounded-lg bg-slate-950 text-slate-400 border border-slate-800 hover:text-slate-200 text-xs transition-colors"
                      title="Copy Markdown"
                    >
                      <Share2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() =>
                        downloadFile(
                          `${currentIdea.title.toLowerCase().replace(/[^a-z0-9]/g, '-')}-spec.md`,
                          formatIdeaAsMarkdown(currentIdea)
                        )
                      }
                      className="p-1.5 rounded-lg bg-slate-950 text-slate-400 border border-slate-800 hover:text-slate-200 text-xs transition-colors"
                      title="Download Markdown Spec"
                      aria-label="Download Markdown Spec"
                    >
                      <Download className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setShowDriveModal(true)}
                      className="p-1.5 rounded-lg bg-slate-950 text-slate-400 border border-slate-800 hover:text-emerald-400 hover:border-emerald-500/30 text-xs transition-colors"
                      title="Save Spec to Google Drive"
                      aria-label="Save Spec to Google Drive"
                    >
                      <UploadCloud className="w-4 h-4" />
                    </button>
                  </div>

                </div>

                <div>
                  <h2 className="text-2xl font-bold tracking-tight text-slate-100">
                    {currentIdea.title}
                  </h2>
                  <p className="mt-1 text-sm text-slate-300 leading-relaxed font-normal">
                    {currentIdea.tagline}
                  </p>
                </div>

                {copiedStatus && (
                  <div className="text-xs text-emerald-400 flex items-center gap-1 font-mono">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{copiedStatus}</span>
                  </div>
                )}
              </div>

              {/* Spec Breakdown Tabs */}
              <div className="flex items-center gap-1 border-b border-slate-800 pb-2 overflow-x-auto text-xs">
                {[
                  { id: 'overview', label: 'Overview & Stack' },
                  { id: 'flow', label: 'App Flow' },
                  { id: 'challenges', label: 'Key Challenges' },
                  { id: 'roadmap', label: 'MVP Roadmap' },
                  { id: 'interview', label: 'Portfolio & Showcase' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id as any)}
                    className={`px-3 py-1.5 rounded-md font-medium transition-colors whitespace-nowrap ${
                      activeTab === tab.id
                        ? 'bg-slate-800 text-slate-100 border border-slate-700/60'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Tab Contents */}
              <div className="space-y-4 min-h-[300px]">
                {/* 1. Overview */}
                {activeTab === 'overview' && (
                  <div className="space-y-4">
                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                        Problem Statement &amp; Value
                      </h3>
                      <p className="text-xs text-slate-300 leading-relaxed bg-slate-950/60 p-3 rounded-lg border border-slate-800/80">
                        {currentIdea.problemStatement}
                      </p>
                    </div>

                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                        Core Design &amp; Structure
                      </h3>
                      <p className="text-xs text-slate-300 leading-relaxed bg-slate-950/60 p-3 rounded-lg border border-slate-800/80">
                        {currentIdea.coreArchitecture}
                      </p>
                    </div>

                    {/* Tech Stack Component Breakdown */}
                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                        Recommended Tech Stack
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-mono">
                        <div className="p-2.5 rounded-lg bg-slate-950/80 border border-slate-800">
                          <span className="text-slate-400 text-[11px] block">Primary Language</span>
                          <span className="text-emerald-300 font-semibold">{currentIdea.techStack.language}</span>
                        </div>
                        {currentIdea.techStack.framework && (
                          <div className="p-2.5 rounded-lg bg-slate-950/80 border border-slate-800">
                            <span className="text-slate-400 text-[11px] block">Framework / Runtime</span>
                            <span className="text-cyan-300 font-semibold">{currentIdea.techStack.framework}</span>
                          </div>
                        )}
                        <div className="p-2.5 rounded-lg bg-slate-950/80 border border-slate-800">
                          <span className="text-slate-400 text-[11px] block">APIs &amp; Formats</span>
                          <span className="text-indigo-300">{currentIdea.techStack.protocols.join(', ')}</span>
                        </div>
                        <div className="p-2.5 rounded-lg bg-slate-950/80 border border-slate-800">
                          <span className="text-slate-400 text-[11px] block">Key Libraries &amp; Packages</span>
                          <span className="text-amber-300">{currentIdea.techStack.libraries.join(', ')}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* 2. App Data Flow */}
                {activeTab === 'flow' && (
                  <div className="space-y-3">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      End-to-End User &amp; Data Flow
                    </h3>
                    <div className="space-y-2">
                      {currentIdea.architectureFlow.map((step, idx) => (
                        <div
                          key={idx}
                          className="flex items-start gap-3 p-3 rounded-lg bg-slate-950/70 border border-slate-800/80 text-xs"
                        >
                          <span className="w-5 h-5 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center font-mono text-[11px] text-emerald-400 flex-shrink-0">
                            {idx + 1}
                          </span>
                          <p className="text-slate-300 leading-relaxed">{step}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 3. Key Challenges */}
                {activeTab === 'challenges' && (
                  <div className="space-y-3">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Technical Hurdles & Mitigation Strategies
                    </h3>
                    <div className="space-y-2.5">
                      {currentIdea.keyChallenges.map((challenge, idx) => (
                        <div
                          key={idx}
                          className="p-3.5 rounded-lg bg-slate-950/80 border border-slate-800 text-xs space-y-1.5"
                        >
                          <div className="font-semibold text-slate-200 flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-amber-400" />
                            <span>{challenge.title}</span>
                          </div>
                          <p className="text-slate-400 leading-relaxed text-[11px]">
                            {challenge.description}
                          </p>
                          <div className="pt-1.5 border-t border-slate-900 flex items-start gap-1.5 text-emerald-300/90 text-[11px]">
                            <span className="font-semibold text-emerald-400">Mitigation:</span>
                            <span>{challenge.solutionHint}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 4. MVP Roadmap */}
                {activeTab === 'roadmap' && (
                  <div className="space-y-3">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Phased Implementation Plan
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      {currentIdea.mvpPhases.map((phase, idx) => (
                        <div
                          key={idx}
                          className="p-3.5 rounded-lg bg-slate-950/80 border border-slate-800 text-xs flex flex-col justify-between space-y-2"
                        >
                          <div>
                            <div className="flex items-center justify-between text-[11px] font-mono text-emerald-400">
                              <span>{phase.phase}</span>
                              <span className="text-slate-400">{phase.duration}</span>
                            </div>
                            <h4 className="font-semibold text-slate-200 text-xs mt-0.5">
                              {phase.name}
                            </h4>
                            <div className="mt-2 space-y-1">
                              <span className="text-[10px] uppercase font-mono text-slate-400">Deliverables:</span>
                              {phase.deliverables.map((del, dIdx) => (
                                <div key={dIdx} className="text-[11px] text-slate-300 flex items-start gap-1">
                                  <span className="text-slate-600">↳</span>
                                  <span>{del}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 5. Interview & Portfolio */}
                {activeTab === 'interview' && (
                  <div className="space-y-4 text-xs">
                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                        Technical Interview Talking Points
                      </h3>
                      <div className="space-y-2">
                        {currentIdea.interviewTalkingPoints.map((pt, idx) => (
                          <div
                            key={idx}
                            className="p-3 rounded-lg bg-slate-950/70 border border-slate-800 text-slate-300 leading-relaxed flex items-start gap-2"
                          >
                            <span className="text-purple-400 font-bold">#</span>
                            <span>{pt}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                        Key Skills &amp; Takeaways
                      </h3>
                      <div className="p-3 rounded-lg bg-slate-950/70 border border-slate-800 space-y-1">
                        {currentIdea.learningOutcomes.map((lo, idx) => (
                          <div key={idx} className="text-slate-300 flex items-center gap-2">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
                            <span>{lo}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Bottom Call to Actions: Push into Refiner or Chat */}
              <div className="pt-4 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => onOpenInRefiner(currentIdea)}
                    className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-medium border border-slate-700 flex items-center gap-1.5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                  >
                    <FileCode2 className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Deep Dive in Refiner</span>
                  </button>
                  <button
                    onClick={() => onOpenInChat(currentIdea)}
                    className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-medium border border-slate-700 flex items-center gap-1.5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-400"
                  >
                    <MessageSquareCode className="w-3.5 h-3.5 text-purple-400" />
                    <span>Discuss in Co-Builder Chat</span>
                  </button>
                </div>

                <div className="flex items-center gap-3 flex-wrap">
                  <button
                    onClick={() => setShowDriveModal(true)}
                    className="text-xs text-emerald-400 hover:text-emerald-300 transition-colors flex items-center gap-1 font-medium"
                  >
                    <UploadCloud className="w-3.5 h-3.5" />
                    <span>Save to Google Drive</span>
                  </button>
                  <span className="text-slate-700 hidden sm:inline">·</span>
                  <button
                    onClick={() =>
                      downloadFile(
                        `${currentIdea.title.toLowerCase().replace(/[^a-z0-9]/g, '-')}-issue.md`,
                        formatIdeaAsGitHubIssue(currentIdea)
                      )
                    }
                    className="text-xs text-slate-400 hover:text-slate-200 transition-colors flex items-center gap-1"
                  >
                    <span>Export GitHub Issue Template</span>
                    <ChevronRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-center p-8 text-slate-500 space-y-3">
              <div className="w-12 h-12 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-center text-slate-600">
                <Code2 className="w-6 h-6" />
              </div>
              <h3 className="text-base font-medium text-slate-300">
                Ready to Plan Your Next App or Dev Tool
              </h3>
              <p className="text-xs text-slate-400 max-w-sm">
                Select your language, scope, and domain on the left, then click{' '}
                <span className="text-emerald-400">Generate Project Specification</span> to create a build-ready project plan.
              </p>
            </div>
          )}
        </div>
      </div>

      {currentIdea && (
        <SaveToDriveModal
          isOpen={showDriveModal}
          onClose={() => setShowDriveModal(false)}
          title={currentIdea.title}
          defaultFilename={`${currentIdea.title.toLowerCase().replace(/[^a-z0-9]/g, '-')}-spec.md`}
          content={formatIdeaAsMarkdown(currentIdea)}
          mimeType="text/markdown"
          description={`Technical specification and architecture blueprint for ${currentIdea.title}`}
          user={user || null}
          token={token || null}
          onAuthChange={onAuthChange || (() => {})}
        />
      )}
    </div>
  );
};

