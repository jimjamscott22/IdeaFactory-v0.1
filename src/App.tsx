import React, { useState, useEffect } from 'react';
import { Navbar, ActiveTab } from './components/Navbar';
import { GeneratorView } from './components/GeneratorView';
import { RefinerView } from './components/RefinerView';
import { RepositoryView } from './components/RepositoryView';
import { ArchitectureView } from './components/ArchitectureView';
import { ChatbotView } from './components/ChatbotView';
import {
  IdeasView,
  IdeasOptions,
  SketchBatch,
  DEFAULT_IDEAS_OPTIONS,
  EMPTY_SKETCH_BATCH,
} from './components/IdeasView';
import { IdeaDetailModal } from './components/IdeaDetailModal';
import { IdeaItem } from './types/idea';
import { SEED_IDEAS } from './data/seedIdeas';
import { expandToSpec } from './lib/ideasApi';
import { DEFAULT_EXPAND_MODEL } from './lib/sketches';
import { DEFAULT_GEMINI_DISPLAY_NAME } from './lib/models';
import { User } from 'firebase/auth';
import { initAuth, googleSignIn, logout } from './lib/auth';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('ideas');
  const [ideas, setIdeas] = useState<IdeaItem[]>(SEED_IDEAS);
  const [currentIdea, setCurrentIdea] = useState<IdeaItem | null>(SEED_IDEAS[0]);
  const [inspectingIdea, setInspectingIdea] = useState<IdeaItem | null>(null);
  const [chatIdeaContext, setChatIdeaContext] = useState<IdeaItem | null>(SEED_IDEAS[0]);
  // Ideas tab state lives here so it survives tab switches.
  const [ideasOptions, setIdeasOptions] = useState<IdeasOptions>(DEFAULT_IDEAS_OPTIONS);
  const [sketchBatch, setSketchBatch] = useState<SketchBatch>(EMPTY_SKETCH_BATCH);
  const [llmLabel, setLlmLabel] = useState<string>(DEFAULT_GEMINI_DISPLAY_NAME);

  // Google Drive auth state
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [googleToken, setGoogleToken] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = initAuth(
      (user, token) => {
        setGoogleUser(user);
        setGoogleToken(token);
      },
      () => {
        setGoogleUser(null);
        setGoogleToken(null);
      }
    );
    return () => unsubscribe();
  }, []);

  const handleConnectDrive = async () => {
    try {
      const res = await googleSignIn();
      if (res) {
        setGoogleUser(res.user);
        setGoogleToken(res.accessToken);
      }
    } catch (err) {
      console.error('Failed to sign in to Google Drive:', err);
    }
  };

  const handleDisconnectDrive = async () => {
    try {
      await logout();
      setGoogleUser(null);
      setGoogleToken(null);
    } catch (err) {
      console.error('Failed to disconnect Google Drive:', err);
    }
  };

  const handleAuthChange = (user: User | null, token: string | null) => {
    setGoogleUser(user);
    setGoogleToken(token);
  };

  // Load ideas from backend API on mount
  useEffect(() => {
    fetch('/api/ideas')
      .then((res) => res.json())
      .then((data) => {
        if (data.ideas && data.ideas.length > 0) {
          setIdeas(data.ideas);
          if (!currentIdea) {
            setCurrentIdea(data.ideas[0]);
          }
        }
      })
      .catch((err) => {
        console.warn('Could not fetch ideas from server, using pre-seeded catalog:', err);
      });
  }, []);

  // Which provider answers (Gemini, LM Studio, or demo) is decided by the server's env.
  useEffect(() => {
    fetch('/api/llm-status')
      .then((res) => res.json())
      .then((status) => {
        if (typeof status.label === 'string') setLlmLabel(status.label);
      })
      .catch(() => {});
  }, []);

  const handleToggleBookmark = async (targetIdea: IdeaItem) => {
    const updatedStatus = !targetIdea.isBookmarked;
    const updatedIdea: IdeaItem = { ...targetIdea, isBookmarked: updatedStatus };

    setIdeas((prev) =>
      prev.map((item) => (item.id === targetIdea.id ? updatedIdea : item))
    );

    if (currentIdea && currentIdea.id === targetIdea.id) {
      setCurrentIdea(updatedIdea);
    }
    if (inspectingIdea && inspectingIdea.id === targetIdea.id) {
      setInspectingIdea(updatedIdea);
    }

    try {
      await fetch(`/api/ideas/${targetIdea.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isBookmarked: updatedStatus }),
      });
    } catch (err) {
      console.error('Failed to update bookmark on server:', err);
    }
  };

  const handleDeleteIdea = async (id: string) => {
    setIdeas((prev) => prev.filter((item) => item.id !== id));
    if (currentIdea && currentIdea.id === id) {
      setCurrentIdea(ideas.find((i) => i.id !== id) || null);
    }
    if (chatIdeaContext && chatIdeaContext.id === id) {
      setChatIdeaContext(null);
    }

    try {
      await fetch(`/api/ideas/${id}`, { method: 'DELETE' });
    } catch (err) {
      console.error('Failed to delete idea on server:', err);
    }
  };

  const handleAddNewManualIdea = (newIdea: IdeaItem) => {
    setIdeas((prev) => [newIdea, ...prev]);
    setCurrentIdea(newIdea);
    setActiveTab('generator');
  };

  const handleSaveDraft = (draft: IdeaItem) => {
    setIdeas((prev) => [draft, ...prev.filter((item) => item.id !== draft.id)]);
  };

  // A freshly expanded spec replaces its draft (if any) and opens in the Generator.
  const handleExpanded = (idea: IdeaItem, draftId?: string) => {
    setIdeas((prev) => [idea, ...prev.filter((item) => item.id !== idea.id && item.id !== draftId)]);
    setCurrentIdea(idea);
    setActiveTab('generator');
    if (draftId) {
      void handleDeleteIdea(draftId);
    }
  };

  // Errors propagate so the modal can show them next to its Expand button.
  const handleExpandDraft = async (draft: IdeaItem) => {
    const idea = await expandToSpec(
      {
        title: draft.title,
        pitch: draft.tagline,
        language: draft.language,
        domain: draft.domain,
        complexity: draft.complexity,
        goal: draft.goal,
      },
      DEFAULT_EXPAND_MODEL
    );
    setInspectingIdea(null);
    handleExpanded(idea, draft.id);
  };

  const handleOpenInRefiner = (idea: IdeaItem) => {
    setCurrentIdea(idea);
    setActiveTab('refiner');
  };

  const handleOpenInChat = (idea: IdeaItem) => {
    setChatIdeaContext(idea);
    setActiveTab('chat');
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-emerald-500/30 selection:text-emerald-200">
      {/* Top Application Bar */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        repositoryCount={ideas.length}
        onNewBrainstorm={() => {
          setActiveTab('generator');
        }}
        hasActiveIdea={!!currentIdea}
        llmLabel={llmLabel}
        user={googleUser}
        token={googleToken}
        onConnectDrive={handleConnectDrive}
        onDisconnectDrive={handleDisconnectDrive}
      />

      {/* Main Content Area */}
      <main className="flex-1">
        {activeTab === 'ideas' && (
          <IdeasView
            options={ideasOptions}
            setOptions={setIdeasOptions}
            batch={sketchBatch}
            setBatch={setSketchBatch}
            onSaveDraft={handleSaveDraft}
            onExpanded={handleExpanded}
          />
        )}

        {activeTab === 'generator' && (
          <GeneratorView
            currentIdea={currentIdea}
            setCurrentIdea={(idea) => {
              setCurrentIdea(idea);
              // Auto update list
              setIdeas((prev) => {
                const existingIdx = prev.findIndex((i) => i.id === idea.id);
                if (existingIdx >= 0) {
                  const updated = [...prev];
                  updated[existingIdx] = idea;
                  return updated;
                }
                return [idea, ...prev];
              });
            }}
            onOpenInRefiner={handleOpenInRefiner}
            onOpenInChat={handleOpenInChat}
            onToggleBookmark={handleToggleBookmark}
            isBookmarked={!!currentIdea?.isBookmarked}
            user={googleUser}
            token={googleToken}
            onAuthChange={handleAuthChange}
          />
        )}

        {activeTab === 'refiner' && (
          <RefinerView
            idea={currentIdea}
            onUpdateIdea={(updated) => {
              setCurrentIdea(updated);
              setIdeas((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
            }}
            allIdeas={ideas}
            onSelectIdea={(selected) => setCurrentIdea(selected)}
            onOpenInChat={handleOpenInChat}
            user={googleUser}
            token={googleToken}
            onAuthChange={handleAuthChange}
          />
        )}

        {activeTab === 'repository' && (
          <RepositoryView
            ideas={ideas}
            onSelectIdea={(idea) => setInspectingIdea(idea)}
            onOpenInRefiner={handleOpenInRefiner}
            onOpenInChat={handleOpenInChat}
            onToggleBookmark={handleToggleBookmark}
            onDeleteIdea={handleDeleteIdea}
            onAddNewManualIdea={handleAddNewManualIdea}
            onImportSuccess={(result) => {
              setIdeas(result.ideas);
              if (
                result.ideas.length > 0 &&
                (!currentIdea || !result.ideas.some((i) => i.id === currentIdea.id))
              ) {
                setCurrentIdea(result.ideas[0]);
              }
            }}
            user={googleUser}
            token={googleToken}
            onAuthChange={handleAuthChange}
          />
        )}


        {activeTab === 'architecture' && (
          <ArchitectureView
            ideas={ideas}
            currentIdea={currentIdea}
            onSelectIdea={(selected) => setCurrentIdea(selected)}
            onUpdateIdea={(updated) => {
              setCurrentIdea(updated);
              setIdeas((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
              if (inspectingIdea && inspectingIdea.id === updated.id) {
                setInspectingIdea(updated);
              }
              fetch(`/api/ideas/${updated.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ milestoneProgress: updated.milestoneProgress }),
              }).catch((err) => {
                console.error('Failed to persist milestone progress on server:', err);
              });
            }}
            onNavigateTab={setActiveTab}
            user={googleUser}
            token={googleToken}
            onAuthChange={handleAuthChange}
          />
        )}

        {activeTab === 'chat' && (
          <ChatbotView
            currentIdeaContext={chatIdeaContext}
            onSelectIdeaContext={setChatIdeaContext}
            allIdeas={ideas}
          />
        )}
      </main>

      {/* Modal Inspector */}
      {inspectingIdea && (
        <IdeaDetailModal
          idea={inspectingIdea}
          onClose={() => setInspectingIdea(null)}
          onOpenInRefiner={handleOpenInRefiner}
          onOpenInChat={handleOpenInChat}
          onToggleBookmark={handleToggleBookmark}
          onExpandDraft={handleExpandDraft}
          user={googleUser}
          token={googleToken}
          onAuthChange={handleAuthChange}
        />
      )}

      {/* Footer */}
      <footer className="border-t border-slate-900 bg-slate-950 py-6 text-xs text-slate-400">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-300">IdeaFactory</span>
            <span>—</span>
            <span>Software Concept Engine & Technical Spec Repository</span>
          </div>

          <div className="flex items-center gap-4 text-[11px] font-mono text-slate-400">
            <span>Powered by {llmLabel}</span>
            <span aria-hidden="true">·</span>
            <span>Model Context Protocol (MCP)</span>
            <span aria-hidden="true">·</span>
            <span>PostgreSQL</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
