import React, { useState, useEffect, useRef } from 'react';
import { Navbar, ActiveTab } from './components/Navbar';
import { GeneratorView } from './components/GeneratorView';
import { RefinerView, RefinementMode } from './components/RefinerView';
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
import { RequestStatusDock } from './components/RequestStatusDock';
import { ChatMessage, ChatRole, IdeaItem, IdeaSketch } from './types/idea';
import { SEED_IDEAS } from './data/seedIdeas';
import {
  expandToSpec,
  generateProjectSpec,
  GenerateSpecPayload,
  refineProjectSpec,
  requestIdeas,
  sendArchitectChat,
} from './lib/ideasApi';
import { DEFAULT_EXPAND_MODEL } from './lib/sketches';
import { DEFAULT_GEMINI_DISPLAY_NAME, DEFAULT_GEMINI_MODEL } from './lib/models';
import { useRequestTracker } from './lib/useRequestTracker';
import { User } from 'firebase/auth';
import { initAuth, googleSignIn, logout } from './lib/auth';

const REFINER_MODE_TITLES: Record<RefinementMode, string> = {
  starter_code: 'Refining Starter Code',
  sql_schema: 'Refining PostgreSQL DDL',
  pitfalls_edge_cases: 'Analyzing Failure Modes',
  implementation_roadmap: 'Building Engineering Plan',
  interview_defense: 'Drafting Interview Defense',
  custom_query: 'Running Custom Inquiry',
};

function createInitialChatMessages(model = DEFAULT_GEMINI_MODEL): ChatMessage[] {
  return [
    {
      id: 'init-1',
      role: 'model',
      content: `Hello! I am your IdeaFactory Systems Architect assistant, powered by ${DEFAULT_GEMINI_DISPLAY_NAME}.\n\nI can help you:\n- Dissect difficult distributed systems protocols (Raft, Paxos, 2PC)\n- Design lock-free data structures, LSM-Trees, and zero-copy pipelines\n- Draft idiomatic Rust traits, Go channels, or Zig memory allocators\n- Simulate tough technical interview questions on your chosen project\n\nHow can we engineer your system today?`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      modelUsed: model,
    },
  ];
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('ideas');
  const activeTabRef = useRef<ActiveTab>(activeTab);
  useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);

  const [ideas, setIdeas] = useState<IdeaItem[]>(SEED_IDEAS);
  const [currentIdea, setCurrentIdea] = useState<IdeaItem | null>(SEED_IDEAS[0]);
  const [inspectingIdea, setInspectingIdea] = useState<IdeaItem | null>(null);
  const [chatIdeaContext, setChatIdeaContext] = useState<IdeaItem | null>(SEED_IDEAS[0]);

  // Ideas tab state lives here so it survives tab switches.
  const [ideasOptions, setIdeasOptions] = useState<IdeasOptions>(DEFAULT_IDEAS_OPTIONS);
  const [sketchBatch, setSketchBatch] = useState<SketchBatch>(EMPTY_SKETCH_BATCH);
  const [ideasError, setIdeasError] = useState('');

  // Generator tab error state (persists across tab switches).
  const [generatorError, setGeneratorError] = useState('');

  // Refiner tab state lives here so in-flight refinements & outputs survive tab switches.
  const [refinerMode, setRefinerMode] = useState<RefinementMode>('starter_code');
  const [refinerCustomQuestion, setRefinerCustomQuestion] = useState('');
  const [refinementResult, setRefinementResult] = useState('');
  const [refinementError, setRefinementError] = useState('');

  // Chat tab state lives here so in-flight turns & history survive tab switches.
  const [chatRole, setChatRole] = useState<ChatRole>('system_architect');
  const [chatModel, setChatModel] = useState<string>(DEFAULT_GEMINI_MODEL);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(() =>
    createInitialChatMessages(DEFAULT_GEMINI_MODEL)
  );
  const chatMessagesRef = useRef<ChatMessage[]>(chatMessages);
  useEffect(() => {
    chatMessagesRef.current = chatMessages;
  }, [chatMessages]);

  const [llmLabel, setLlmLabel] = useState<string>(DEFAULT_GEMINI_DISPLAY_NAME);

  // Unified tab-scoped model request tracker (powers the bottom-right turn status dock).
  const tracker = useRequestTracker();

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

  const upsertIdea = (idea: IdeaItem, draftId?: string) => {
    setIdeas((prev) => [
      idea,
      ...prev.filter((item) => item.id !== idea.id && item.id !== draftId),
    ]);
    setCurrentIdea(idea);
  };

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

  // A freshly expanded spec replaces its draft (if any) and opens in the Generator if user stayed on origin tab.
  const handleExpanded = (idea: IdeaItem, draftId: string | undefined, openNow: boolean) => {
    upsertIdea(idea, draftId);
    if (openNow) {
      setActiveTab('generator');
    }
    if (draftId) {
      void handleDeleteIdea(draftId);
    }
  };

  // ----------------------------------------------------
  // Tracked Model Operations (tab-scoped, background-safe)
  // ----------------------------------------------------

  const handleGenerateIdeas = (effectiveCount: number) => {
    const snapshotOptions = { ...ideasOptions, count: effectiveCount };
    const avoidTitles = sketchBatch.sketches.map((sketch) => sketch.title);
    setIdeasError('');

    void tracker.runTracked({
      tab: 'ideas',
      kind: 'generate-ideas',
      title: `Generating ${effectiveCount} ${effectiveCount === 1 ? 'idea' : 'ideas'}`,
      model: snapshotOptions.model,
      run: (signal) => {
        const { model, ...params } = snapshotOptions;
        return requestIdeas(
          {
            ...params,
            count: effectiveCount,
            avoidTitles,
            model,
          },
          signal
        );
      },
      getSuccessSummary: (result) =>
        `${result.sketches.length} ${result.sketches.length === 1 ? 'idea' : 'ideas'} ready`,
      onSuccess: (result) => {
        setBatchAndClearError(result);
      },
      onError: (msg) => {
        setIdeasError(msg);
      },
    });
  };

  const setBatchAndClearError = (result: { sketches: IdeaSketch[]; isMock: boolean }) => {
    setIdeasError('');
    setSketchBatch({ sketches: result.sketches, isMock: result.isMock, savedDraftIds: {} });
  };

  const handleExpandSketch = async (sketch: IdeaSketch, model: string) => {
    const draftId = sketchBatch.savedDraftIds[sketch.id];
    await tracker.runTracked({
      tab: 'ideas',
      kind: 'expand-sketch',
      title: `Expanding "${sketch.title}"`,
      model,
      replacePendingSameKind: false,
      run: (signal) => expandToSpec(sketch, model, signal),
      getSuccessSummary: (idea) => `Spec ready: ${idea.title}`,
      getSuccessAction: (idea) =>
        activeTabRef.current === 'ideas'
          ? undefined
          : {
              label: 'Open spec',
              onClick: () => {
                setCurrentIdea(idea);
                setActiveTab('generator');
              },
            },
      onSuccess: (idea) => {
        handleExpanded(idea, draftId, activeTabRef.current === 'ideas');
      },
    });
  };

  const handleExpandDraft = async (draft: IdeaItem) => {
    const result = await tracker.runTracked({
      tab: 'repository',
      kind: 'expand-draft',
      title: `Expanding "${draft.title}"`,
      model: DEFAULT_EXPAND_MODEL,
      replacePendingSameKind: false,
      run: (signal) =>
        expandToSpec(
          {
            title: draft.title,
            pitch: draft.tagline,
            language: draft.language,
            domain: draft.domain,
            complexity: draft.complexity,
            goal: draft.goal,
          },
          DEFAULT_EXPAND_MODEL,
          signal
        ),
      getSuccessSummary: (idea) => `Spec ready: ${idea.title}`,
      getSuccessAction: (idea) =>
        activeTabRef.current === 'repository'
          ? undefined
          : {
              label: 'Open spec',
              onClick: () => {
                setCurrentIdea(idea);
                setActiveTab('generator');
              },
            },
      onSuccess: (idea) => {
        setInspectingIdea(null);
        handleExpanded(idea, draft.id, activeTabRef.current === 'repository');
      },
    });
    if (!result) {
      // Status dock surfaces the exact error or cancellation with Retry.
      return;
    }
  };

  const handleGenerateSpec = (payload: GenerateSpecPayload) => {
    setGeneratorError('');

    void tracker.runTracked({
      tab: 'generator',
      kind: 'generate-spec',
      title: `Generating ${payload.language} spec`,
      model: payload.model,
      run: (signal) => generateProjectSpec(payload, signal),
      getSuccessSummary: ({ idea }) => `Spec ready: ${idea.title}`,
      onSuccess: ({ idea }) => {
        setGeneratorError('');
        upsertIdea(idea);
      },
      onError: (msg) => {
        setGeneratorError(msg);
      },
    });
  };

  const handleRunRefine = (mode: RefinementMode, customQ = refinerCustomQuestion) => {
    if (!currentIdea) return;
    const targetIdea = currentIdea;
    setRefinerMode(mode);
    setRefinementError('');
    setRefinementResult('');

    void tracker.runTracked({
      tab: 'refiner',
      kind: 'refine-spec',
      hintDetail: mode,
      title: REFINER_MODE_TITLES[mode],
      model: DEFAULT_GEMINI_MODEL,
      run: (signal) =>
        refineProjectSpec(
          {
            idea: targetIdea,
            refinementType: mode,
            customQuestion: customQ,
            model: DEFAULT_GEMINI_MODEL,
          },
          signal
        ),
      getSuccessSummary: () => `${REFINER_MODE_TITLES[mode].replace(/^Refining |^Building |^Drafting |^Running |^Analyzing /, '')} ready`,
      onSuccess: ({ content }) => {
        setRefinementError('');
        setRefinementResult(content);
      },
      onError: (msg) => {
        setRefinementError(msg);
      },
    });
  };

  const runChatHistory = (historyForModel: ChatMessage[], roleSnapshot: ChatRole, modelSnapshot: string) => {
    const contextSnapshot = chatIdeaContext;
    const apiMessages = historyForModel
      .filter((m) => !m.isError)
      .map((m) => ({ role: m.role, content: m.content }));

    void tracker.runTracked({
      tab: 'chat',
      kind: 'chat-reply',
      hintDetail: roleSnapshot,
      title: 'AI Architect reply',
      model: modelSnapshot,
      onRetry: () => handleRetryLastChat(),
      run: (signal) =>
        sendArchitectChat(
          {
            messages: apiMessages,
            role: roleSnapshot,
            currentIdeaContext: contextSnapshot,
            model: modelSnapshot,
          },
          signal
        ),
      getSuccessSummary: () => 'Reply received',
      onSuccess: ({ reply, model }) => {
        const modelMsg: ChatMessage = {
          id: `ai-${Date.now()}`,
          role: 'model',
          content: reply,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          modelUsed: model || modelSnapshot,
        };
        setChatMessages((prev) => [...prev, modelMsg]);
      },
      onError: (msg) => {
        const errMsg: ChatMessage = {
          id: `err-${Date.now()}`,
          role: 'model',
          content: msg,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          isError: true,
        };
        setChatMessages((prev) => [...prev, errMsg]);
      },
    });
  };

  const handleSendChatMessage = (text: string) => {
    if (!text.trim() || tracker.isTabPending('chat', 'chat-reply')) return;

    const userMsg: ChatMessage = {
      id: `usr-${Date.now()}`,
      role: 'user',
      content: text.trim(),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const nextHistory = [...chatMessagesRef.current, userMsg];
    setChatMessages(nextHistory);
    runChatHistory(nextHistory, chatRole, chatModel);
  };

  const handleRetryLastChat = () => {
    if (tracker.isTabPending('chat', 'chat-reply')) return;
    const current = chatMessagesRef.current;
    // Strip trailing error bubbles before replaying the last user turn.
    let end = current.length;
    while (end > 0 && current[end - 1].isError) {
      end -= 1;
    }
    const cleaned = current.slice(0, end);
    if (!cleaned.some((m) => m.role === 'user')) return;
    setChatMessages(cleaned);
    runChatHistory(cleaned, chatRole, chatModel);
  };

  const handleResetChat = () => {
    tracker.cancelTabRequests('chat', 'chat-reply');
    setChatMessages([
      {
        id: `init-${Date.now()}`,
        role: 'model',
        content:
          'Conversation reset. I am ready to review architectures, inspect memory layouts, or draft code blueprints with you.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        modelUsed: chatModel,
      },
    ]);
  };

  const handleOpenInRefiner = (idea: IdeaItem) => {
    if (currentIdea?.id !== idea.id) {
      setRefinementResult('');
      setRefinementError('');
    }
    setCurrentIdea(idea);
    setActiveTab('refiner');
  };

  const handleOpenInChat = (idea: IdeaItem) => {
    setChatIdeaContext(idea);
    setActiveTab('chat');
  };

  // Only show status dialogs belonging to the active page; switching back restores them.
  const activeTabRequests =
    activeTab !== 'architecture' ? tracker.getTabRequests(activeTab) : [];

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
            isGenerating={tracker.isTabPending('ideas', 'generate-ideas')}
            error={ideasError}
            onGenerateIdeas={handleGenerateIdeas}
            onCancelGenerateIdeas={() => tracker.cancelTabRequests('ideas', 'generate-ideas')}
            onSaveDraft={handleSaveDraft}
            onExpandSketch={handleExpandSketch}
          />
        )}

        {activeTab === 'generator' && (
          <GeneratorView
            currentIdea={currentIdea}
            isGenerating={tracker.isTabPending('generator', 'generate-spec')}
            errorMsg={generatorError}
            onGenerateSpec={handleGenerateSpec}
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
            activeMode={refinerMode}
            setActiveMode={setRefinerMode}
            customQuestion={refinerCustomQuestion}
            setCustomQuestion={setRefinerCustomQuestion}
            isRefining={tracker.isTabPending('refiner', 'refine-spec')}
            refinementResult={refinementResult}
            refinementError={refinementError}
            onRunRefine={handleRunRefine}
            onClearResult={() => {
              setRefinementResult('');
              setRefinementError('');
            }}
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
            messages={chatMessages}
            selectedRole={chatRole}
            setSelectedRole={setChatRole}
            selectedModel={chatModel}
            setSelectedModel={setChatModel}
            isLoading={tracker.isTabPending('chat', 'chat-reply')}
            onSendMessage={handleSendChatMessage}
            onResetChat={handleResetChat}
            onRetryLastMessage={handleRetryLastChat}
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

      {/* Bottom-Right Turn Status Dock (scoped to active tab) */}
      <RequestStatusDock
        requests={activeTabRequests}
        onCancel={tracker.cancelRequest}
        onRetry={tracker.retryRequest}
        onDismiss={tracker.dismissRequest}
        onRunAction={tracker.runRequestAction}
      />

      {/* Footer with comfortable bottom clearance so the status dock never covers content */}
      <footer className="border-t border-slate-900 bg-slate-950 pt-6 pb-20 text-xs text-slate-400">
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
