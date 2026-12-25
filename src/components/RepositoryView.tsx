import React, { useState } from 'react';
import {
  Search,
  Filter,
  Bookmark,
  BookmarkCheck,
  FileCode2,
  MessageSquareCode,
  Sparkles,
  Trash2,
  Download,
  Upload,
  Share2,
  ExternalLink,
  Plus,
  LayoutGrid,
  List,
  Clock,
  Layers,
  CheckCircle2,
  X,
  UploadCloud,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  IdeaItem,
  CatalogImportResult,
} from '../types/idea';
import { COMPLEXITY_OPTIONS, CONCRETE_LANGUAGES, DOMAIN_GROUPS } from '../lib/sketches';
import { formatIdeaAsMarkdown, downloadFile } from '../utils/export';
import { DraftBadge } from './DraftBadge';
import { ImportCatalogModal } from './ImportCatalogModal';
import { SaveToDriveModal } from './SaveToDriveModal';

interface RepositoryViewProps {
  ideas: IdeaItem[];
  onSelectIdea: (idea: IdeaItem) => void;
  onOpenInRefiner: (idea: IdeaItem) => void;
  onOpenInChat: (idea: IdeaItem) => void;
  onToggleBookmark: (idea: IdeaItem) => void;
  onDeleteIdea: (id: string) => void;
  onAddNewManualIdea: (idea: IdeaItem) => void;
  onImportSuccess?: (result: CatalogImportResult) => void;
  user?: User | null;
  token?: string | null;
  onAuthChange?: (user: User | null, token: string | null) => void;
}


export const RepositoryView: React.FC<RepositoryViewProps> = ({
  ideas,
  onSelectIdea,
  onOpenInRefiner,
  onOpenInChat,
  onToggleBookmark,
  onDeleteIdea,
  onAddNewManualIdea,
  onImportSuccess,
  user,
  token,
  onAuthChange,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLanguage, setSelectedLanguage] = useState<string>('All');
  const [selectedComplexity, setSelectedComplexity] = useState<string>('All');
  const [selectedDomain, setSelectedDomain] = useState<string>('All');
  const [onlyBookmarked, setOnlyBookmarked] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [showManualModal, setShowManualModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [importNotification, setImportNotification] = useState<string | null>(null);
  const [showDriveModal, setShowDriveModal] = useState(false);
  const [driveModalConfig, setDriveModalConfig] = useState<{
    title: string;
    filename: string;
    content: string;
    mimeType: string;
    description: string;
  } | null>(null);



  // Filtered Ideas
  const filteredIdeas = ideas.filter((item) => {
    const matchesSearch =
      !searchQuery ||
      item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.tagline.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.domain.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.tags.some((t) => t.toLowerCase().includes(searchQuery.toLowerCase())) ||
      item.language.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesLang = selectedLanguage === 'All' || item.language === selectedLanguage;
    const matchesComp = selectedComplexity === 'All' || item.complexity === selectedComplexity;
    const matchesDomain = selectedDomain === 'All' || item.domain === selectedDomain;
    const matchesBookmarked = !onlyBookmarked || item.isBookmarked;

    return matchesSearch && matchesLang && matchesComp && matchesDomain && matchesBookmarked;
  });

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    selectedLanguage !== 'All' ||
    selectedDomain !== 'All' ||
    selectedComplexity !== 'All' ||
    onlyBookmarked;

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedLanguage('All');
    setSelectedDomain('All');
    setSelectedComplexity('All');
    setOnlyBookmarked(false);
  };

  const complexities = ['All', ...COMPLEXITY_OPTIONS];

  const handleExportAll = () => {
    const jsonStr = JSON.stringify(filteredIdeas, null, 2);
    downloadFile(`ideafactory-export-${Date.now()}.json`, jsonStr, 'application/json');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Editorial Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-indigo-400 mb-1.5 uppercase tracking-wider">
            <span>The Repository</span>
            <span>·</span>
            <span>Relational Catalog</span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-100 flex items-center gap-2">
            <span>Project Repository</span>
            <span className="text-xs font-mono font-normal text-slate-500 bg-slate-900 border border-slate-800 px-2 py-0.5 rounded-full">
              {filteredIdeas.length} {filteredIdeas.length === 1 ? 'idea' : 'ideas'}
            </span>
          </h1>
          <p className="mt-1 text-sm text-slate-400 max-w-2xl">
            A persistent, searchable catalog of software development concepts. Query by language, domain, complexity, or custom architecture tags.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => {
              setDriveModalConfig({
                title: 'Catalog Backup',
                filename: `ideafactory-catalog-${Date.now()}.json`,
                content: JSON.stringify(filteredIdeas, null, 2),
                mimeType: 'application/json',
                description: `Exported IdeaFactory catalog backup (${filteredIdeas.length} concepts)`,
              });
              setShowDriveModal(true);
            }}
            className="px-3 py-1.5 rounded-lg bg-emerald-600/10 hover:bg-emerald-600/20 text-emerald-300 border border-emerald-500/30 text-xs font-medium flex items-center gap-1.5 transition-colors"
            title="Save Catalog JSON to Google Drive"
          >
            <UploadCloud className="w-3.5 h-3.5 text-emerald-400" />
            <span>Backup to Drive</span>
          </button>
          <button
            onClick={() => setShowImportModal(true)}
            className="px-3 py-1.5 rounded-lg bg-indigo-600/10 hover:bg-indigo-600/20 text-indigo-300 border border-indigo-500/30 text-xs font-medium flex items-center gap-1.5 transition-colors"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Import Backup (JSON)</span>
          </button>
          <button
            onClick={handleExportAll}
            className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 text-xs font-medium flex items-center gap-1.5 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Catalog (JSON)</span>
          </button>
        </div>

      </div>

      {/* Restore Notification Toast */}
      {importNotification && (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-300 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{importNotification}</span>
          </div>
          <button
            onClick={() => setImportNotification(null)}
            className="p-1 text-emerald-400 hover:text-emerald-200 transition-colors"
            aria-label="Dismiss notification"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}


      {/* Filter and Search Bar */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex flex-col sm:flex-row gap-2">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search concepts by title, technology, domain, or tags (e.g. Raft, WAL, eBPF)..."
              className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-9 pr-3 py-2 text-xs text-slate-200 placeholder-slate-600 focus:outline-none focus:ring-1 focus:ring-indigo-400"
            />
          </div>

          {/* View toggle & Bookmark toggle */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => setOnlyBookmarked(!onlyBookmarked)}
              className={`px-3 py-2 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors ${
                onlyBookmarked
                  ? 'bg-amber-500/10 text-amber-300 border-amber-500/30'
                  : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" />
              <span>Starred</span>
            </button>

            <div className="flex bg-slate-950 rounded-lg border border-slate-800 p-0.5">
              <button
                onClick={() => setViewMode('grid')}
                className={`p-1.5 rounded text-xs transition-colors ${
                  viewMode === 'grid' ? 'bg-slate-800 text-slate-200' : 'text-slate-500 hover:text-slate-300'
                }`}
                title="Grid View"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('table')}
                className={`p-1.5 rounded text-xs transition-colors ${
                  viewMode === 'table' ? 'bg-slate-800 text-slate-200' : 'text-slate-500 hover:text-slate-300'
                }`}
                title="Table View"
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Filter Segment Bars */}
        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-800/80 text-xs">
          <label className="flex items-center gap-1.5 text-slate-400">
            <span>Language:</span>
            <select
              value={selectedLanguage}
              onChange={(e) => setSelectedLanguage(e.target.value)}
              aria-label="Filter by programming language"
              className="bg-slate-950 border border-slate-800 rounded-md px-2.5 py-1 text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-400"
            >
              <option value="All">All Languages</option>
              {CONCRETE_LANGUAGES.map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center gap-1.5 text-slate-400">
            <span>Domain:</span>
            <select
              value={selectedDomain}
              onChange={(e) => setSelectedDomain(e.target.value)}
              aria-label="Filter by domain"
              className="bg-slate-950 border border-slate-800 rounded-md px-2.5 py-1 text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-400"
            >
              <option value="All">All Domains</option>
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
          </label>

          <div className="w-px h-4 bg-slate-800 hidden sm:block" />

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-slate-400 text-xs">Complexity:</span>
            <div className="flex flex-wrap gap-1">
              {complexities.map((comp) => (
                <button
                  key={comp}
                  type="button"
                  onClick={() => setSelectedComplexity(comp)}
                  className={`px-2.5 py-1 rounded-md text-xs whitespace-nowrap transition-colors ${
                    selectedComplexity === comp
                      ? 'bg-indigo-600/20 text-indigo-300 border border-indigo-500/40 font-semibold'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                  }`}
                >
                  {comp}
                </button>
              ))}
            </div>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="ml-auto text-xs text-slate-400 hover:text-slate-200 underline transition-colors"
            >
              Reset filters
            </button>
          )}
        </div>
      </div>

      {/* Grid View */}
      {viewMode === 'grid' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredIdeas.map((idea) => (
            <div
              key={idea.id}
              className="bg-slate-900/70 border border-slate-800 rounded-2xl p-5 hover:border-slate-700/80 transition-all flex flex-col justify-between space-y-4 group"
            >
              <div className="space-y-2.5">
                {/* Unboxed Metadata with Typographic Separator */}
                <div className="flex items-center justify-between text-xs font-mono text-slate-400">
                  <div className="flex items-center gap-1.5">
                    <span className="text-emerald-400 font-semibold">{idea.language}</span>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span className="text-slate-400">{idea.domain}</span>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span className="text-amber-400/90">{idea.complexity}</span>
                  </div>

                  <button
                    onClick={() => onToggleBookmark(idea)}
                    className="p-1 text-slate-500 hover:text-amber-400 transition-colors"
                  >
                    {idea.isBookmarked ? (
                      <BookmarkCheck className="w-4 h-4 text-amber-400" />
                    ) : (
                      <Bookmark className="w-4 h-4" />
                    )}
                  </button>
                </div>

                {/* Title & Tagline */}
                <div>
                  <h3
                    onClick={() => onSelectIdea(idea)}
                    className="text-base font-bold text-slate-100 group-hover:text-indigo-300 cursor-pointer transition-colors"
                  >
                    {idea.title}
                    {idea.isDraft && <DraftBadge />}
                  </h3>
                  <p className="mt-1 text-xs text-slate-400 leading-relaxed line-clamp-2">
                    {idea.tagline}
                  </p>
                </div>

                {/* Subsystem Flow Sneak Peek */}
                <div className="bg-slate-950/60 p-2.5 rounded-lg border border-slate-800/80 text-[11px] font-mono text-slate-400 space-y-1">
                  <span className="text-slate-400 text-[10px] uppercase block tracking-wider font-sans">
                    Architecture Highlights:
                  </span>
                  <p className="text-slate-300 line-clamp-2 leading-relaxed">
                    {idea.coreArchitecture || 'Draft idea. Open it and expand it to generate the architecture.'}
                  </p>
                </div>

                {/* Clean unboxed tags */}
                <div className="flex flex-wrap gap-x-2 gap-y-1 text-[11px] text-slate-400 font-mono">
                  {idea.tags.slice(0, 4).map((tag, idx) => (
                    <span key={idx} className="hover:text-indigo-400 transition-colors">
                      #{tag}
                    </span>
                  ))}
                </div>
              </div>

              {/* Bottom Actions */}
              <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => onOpenInRefiner(idea)}
                    className="px-2.5 py-1.5 rounded-md bg-slate-800/80 hover:bg-slate-700 text-slate-200 border border-slate-700 text-[11px] font-medium flex items-center gap-1 transition-colors"
                  >
                    <FileCode2 className="w-3 h-3 text-cyan-400" />
                    <span>Refine Spec</span>
                  </button>
                  <button
                    onClick={() => onOpenInChat(idea)}
                    className="px-2.5 py-1.5 rounded-md bg-slate-800/80 hover:bg-slate-700 text-slate-200 border border-slate-700 text-[11px] font-medium flex items-center gap-1 transition-colors"
                  >
                    <MessageSquareCode className="w-3 h-3 text-purple-400" />
                    <span>Chat</span>
                  </button>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    onClick={() => {
                      setDriveModalConfig({
                        title: idea.title,
                        filename: `${idea.title.toLowerCase().replace(/[^a-z0-9]/g, '-')}-spec.md`,
                        content: formatIdeaAsMarkdown(idea),
                        mimeType: 'text/markdown',
                        description: `Technical specification and architecture for ${idea.title}`,
                      });
                      setShowDriveModal(true);
                    }}
                    className="p-1.5 text-slate-400 hover:text-emerald-400 rounded border border-transparent hover:border-slate-800 transition-colors"
                    title="Save Spec to Google Drive"
                    aria-label="Save Spec to Google Drive"
                  >
                    <UploadCloud className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() =>
                      downloadFile(
                        `${idea.title.toLowerCase().replace(/[^a-z0-9]/g, '-')}-spec.md`,
                        formatIdeaAsMarkdown(idea)
                      )
                    }
                    className="p-1.5 text-slate-400 hover:text-slate-200 rounded border border-transparent hover:border-slate-800"
                    title="Export Markdown"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => onDeleteIdea(idea.id)}
                    className="p-1.5 text-slate-400 hover:text-rose-400 rounded border border-transparent hover:border-slate-800"
                    title="Delete Idea"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

              </div>
            </div>
          ))}
        </div>
      )}

      {/* Table View */}
      {viewMode === 'table' && (
        <div className="bg-slate-900/70 border border-slate-800 rounded-2xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950 text-slate-400 border-b border-slate-800 font-mono text-[11px]">
                <tr>
                  <th className="py-3 px-4">Title & Concept</th>
                  <th className="py-3 px-4">Language</th>
                  <th className="py-3 px-4">Domain</th>
                  <th className="py-3 px-4">Complexity</th>
                  <th className="py-3 px-4">Est. Time</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 text-slate-300">
                {filteredIdeas.map((idea) => (
                  <tr key={idea.id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-100">
                        {idea.title}
                        {idea.isDraft && <DraftBadge />}
                      </div>
                      <div className="text-[11px] text-slate-400 line-clamp-1 mt-0.5">{idea.tagline}</div>
                    </td>
                    <td className="py-3 px-4 font-mono text-emerald-400">{idea.language}</td>
                    <td className="py-3 px-4 text-slate-400">{idea.domain}</td>
                    <td className="py-3 px-4 text-amber-400/90 font-mono">{idea.complexity}</td>
                    <td className="py-3 px-4 text-slate-400 font-mono">{idea.estimatedHours}</td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => onSelectIdea(idea)}
                          className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-[11px]"
                        >
                          View
                        </button>
                        <button
                          onClick={() => onOpenInRefiner(idea)}
                          className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-[11px]"
                        >
                          Refine
                        </button>
                        <button
                          onClick={() => onDeleteIdea(idea.id)}
                          className="p-1 text-slate-500 hover:text-rose-400 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {filteredIdeas.length === 0 && (
        <div className="p-12 text-center text-slate-500 border border-dashed border-slate-800 rounded-2xl space-y-2">
          <p className="text-sm text-slate-300">No project ideas matched the current filter criteria.</p>
          <p className="text-xs text-slate-500">Try clearing your search query or adjusting the language and domain filters.</p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="mt-2 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700 transition-colors"
            >
              Reset all filters
            </button>
          )}
        </div>
      )}

      <ImportCatalogModal
        isOpen={showImportModal}
        onClose={() => setShowImportModal(false)}
        existingIdeas={ideas}
        onImportSuccess={(result) => {
          const msg = `Successfully restored ${result.importedCount} ideas (${result.addedCount} added, ${result.updatedCount} updated). Total catalog: ${result.totalCatalogCount} concepts.`;
          setImportNotification(msg);
          if (onImportSuccess) {
            onImportSuccess(result);
          }
        }}
      />

      {driveModalConfig && (
        <SaveToDriveModal
          isOpen={showDriveModal}
          onClose={() => setShowDriveModal(false)}
          title={driveModalConfig.title}
          defaultFilename={driveModalConfig.filename}
          content={driveModalConfig.content}
          mimeType={driveModalConfig.mimeType}
          description={driveModalConfig.description}
          user={user || null}
          token={token || null}
          onAuthChange={onAuthChange || (() => {})}
        />
      )}
    </div>
  );
};


