import React, { useState, useEffect, useRef } from 'react';
import { Navbar, ActiveTab } from './components/Navbar';
import { GeneratorView } from './components/GeneratorView';
import { RefinerView, RefinementMode } from './components/RefinerView';
import { RepositoryView } from './components/RepositoryView';
import { ProjectTimelineView } from './components/ProjectTimelineView';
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
  fetchLlmStatus,
  fetchLmStudioModels,
  generateProjectSpec,
  GenerateSpecPayload,
  refineProjectSpec,
  requestIdeas,
  sendArchitectChat,
} from './lib/ideasApi';
import { DEFAULT_EXPAND_MODEL } from './lib/sketches';
import {
  DEFAULT_GEMINI_DISPLAY_NAME,
  DEFAULT_GEMINI_MODEL,
  LMSTUDIO_AUTO_MODEL,
  type LlmStatusResponse,
} from './lib/models';
import type { LmStudioPickerState } from './components/LmStudioModelPicker';
import { useRequestTracker } from './lib/useRequestTracker';
import { User } from 'firebase/auth';
import { initAuth, googleSignIn, logout } from './lib/auth';

const LMSTUDIO_MODEL_STORAGE_KEY = 'ideafactory.lmstudio.model';

function readStoredLmStudioModel(): string {
  try {
    return window.localStorage.getItem(LMSTUDIO_MODEL_STORAGE_KEY) || LMSTUDIO_AUTO_MODEL;
  } catch {
    return LMSTUDIO_AUTO_MODEL;
  }
}

const REFINER_MODE_TITLES: Record<RefinementMode, string> = {
  starter_code: 'Drafting Starter Code',
  sql_schema: 'Designing Data Model',
  pitfalls_edge_cases: 'Analyzing Edge Cases',
  implementation_roadmap: 'Building Step-by-Step Plan',
  interview_defense: 'Drafting Launch & Portfolio Kit',
  custom_query: 'Running Custom Inquiry',
};

function createInitialChatMessages(
  model: string = DEFAULT_GEMINI_MODEL,
  providerDisplay: string = DEFAULT_GEMINI_DISPLAY_NAME
): ChatMessage[] {
  return [
    {
      id: 'init-1',
      role: 'model',
      content: `Hello! I am your IdeaFactory Co-Builder assistant, powered by ${providerDisplay}.\n\nI can help you:\n- Scope realistic MVPs for dev tools, web apps, AI workflows, everyday utilities, or indie games\n- Design clean APIs, CLI ergonomics, data models, and intuitive UI flows\n- Draft starter scaffolds, tests, and work through tricky edge cases\n- Prepare clear demos, READMEs, and portfolio talking points\n\nWhat are we building today?`,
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
  const [refinerModel, setRefinerModel] = useState<string>(DEFAULT_GEMINI_MODEL);
  const [refinementResult, setRefinementResult] = useState('');
  const [refinementError, setRefinementError] = useState('');

  // Chat tab state lives here so in-flight turns & history survive tab switches.
  const [chatRole, setChatRole] = useState<ChatRole>('product_strategist');
  const [chatModel, setChatModel] = useState<string>(DEFAULT_GEMINI_MODEL);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(() =>
    createInitialChatMessages(DEFAULT_GEMINI_MODEL)
  );
  const chatMessagesRef = useRef<ChatMessage[]>(chatMessages);
  useEffect(() => {
    chatMessagesRef.current = chatMessages;
  }, [chatMessages]);

  // Active server LLM provider status & dedicated LM Studio model switcher state.
  const [llmStatus, setLlmStatus] = useState<LlmStatusResponse>({
    provider: 'gemini',
    label: DEFAULT_GEMINI_DISPLAY_NAME,
    model: DEFAULT_GEMINI_MODEL,
  });
  const [lmStudioModel, setLmStudioModel] = useState<string>(() => readStoredLmStudioModel());
  const [isRefreshingLmStudioModels, setIsRefreshingLmStudioModels] = useState(false);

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
    let active = true;
    fetchLlmStatus()
      .then((status) => {
        if (!active) return;
        setLlmStatus(status);
        if (status.provider === 'lmstudio') {
          const initialLmModel = readStoredLmStudioModel() || status.model || 'LM Studio';
          setChatMessages((prev) =>
            prev.length === 1 && prev[0].id === 'init-1'
              ? createInitialChatMessages(initialLmModel, 'LM Studio')
              : prev
          );
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleSelectLmStudioModel = (nextModel: string) => {
    const cleaned = nextModel.trim();
    setLmStudioModel(cleaned);
    try {
      if (cleaned) {
        window.localStorage.setItem(LMSTUDIO_MODEL_STORAGE_KEY, cleaned);
      } else {
        window.localStorage.removeItem(LMSTUDIO_MODEL_STORAGE_KEY);
      }
    } catch {
      // Ignore storage failures in restricted browsing contexts.
    }
  };

  const handleRefreshLmStudioModels = async () => {
    if (isRefreshingLmStudioModels) return;
    setIsRefreshingLmStudioModels(true);
    try {
      const data = await fetchLmStudioModels();
      setLlmStatus((prev) => ({
        ...prev,
        provider: data.provider,
        reachable: data.reachable,
        model: data.defaultModel,
        models: data.models,
        label:
          data.provider === 'lmstudio'
            ? data.reachable && data.defaultModel
              ? `LM Studio · ${data.defaultModel}`
              : 'LM Studio · not ready'
            : prev.label,
      }));
    } catch {
      // Keep previous status if refresh call itself fails.
    } finally {
      setIsRefreshingLmStudioModels(false);
    }
  };

  const isLmStudio = llmStatus.provider === 'lmstudio';
  const lmStudioPickerState: LmStudioPickerState = {
    selectedModel: lmStudioModel,
    onSelectModel: handleSelectLmStudioModel,
    models: llmStatus.models ?? [],
    defaultModel: llmStatus.model,
    reachable: Boolean(llmStatus.reachable),
    isRefreshing: isRefreshingLmStudioModels,
    onRefresh: handleRefreshLmStudioModels,
  };

  const providerDisplayLabel = isLmStudio
    ? 'LM Studio'
    : llmStatus.provider === 'demo'
      ? 'Demo Mode'
      : DEFAULT_GEMINI_DISPLAY_NAME;

  const activeLmStudioDisplayModel = lmStudioModel || llmStatus.model || 'LM Studio (auto)';

  const llmLabel = isLmStudio
    ? lmStudioModel
      ? `LM Studio · ${lmStudioModel}`
      : llmStatus.reachable && llmStatus.model
        ? `LM Studio · ${llmStatus.model}`
        : llmStatus.label
    : llmStatus.label;

  const resolveRequestModel = (geminiModel: string) =>
    isLmStudio ? lmStudioModel : geminiModel;

  const resolveTrackedModelLabel = (geminiModel: string) =>
    isLmStudio ? activeLmStudioDisplayModel : geminiModel;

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
    const requestModel = resolveRequestModel(snapshotOptions.model);
    const trackedModel = resolveTrackedModelLabel(snapshotOptions.model);
    setIdeasError('');

    void tracker.runTracked({
      tab: 'ideas',
      kind: 'generate-ideas',
      title: `Generating ${effectiveCount} ${effectiveCount === 1 ? 'idea' : 'ideas'}`,
      model: trackedModel,
      run: (signal) => {
        const { model: _ignoredGeminiModel, ...params } = snapshotOptions;
        return requestIdeas(
          {
            ...params,
            count: effectiveCount,
            avoidTitles,
            model: requestModel,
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
    const requestModel = resolveRequestModel(model);
    const trackedModel = resolveTrackedModelLabel(model);
    await tracker.runTracked({
      tab: 'ideas',
      kind: 'expand-sketch',
      title: `Expanding "${sketch.title}"`,
      model: trackedModel,
      replacePendingSameKind: false,
      run: (signal) => expandToSpec(sketch, requestModel, signal),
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
    const requestModel = resolveRequestModel(DEFAULT_EXPAND_MODEL);
    const trackedModel = resolveTrackedModelLabel(DEFAULT_EXPAND_MODEL);
    const result = await tracker.runTracked({
      tab: 'repository',
      kind: 'expand-draft',
      title: `Expanding "${draft.title}"`,
      model: trackedModel,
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
          requestModel,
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
    const requestModel = resolveRequestModel(payload.model);
    const trackedModel = resolveTrackedModelLabel(payload.model);
    setGeneratorError('');

    void tracker.runTracked({
      tab: 'generator',
      kind: 'generate-spec',
      title: `Generating ${payload.language} spec`,
      model: trackedModel,
      run: (signal) => generateProjectSpec({ ...payload, model: requestModel }, signal),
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
    const requestModel = resolveRequestModel(refinerModel);
    const trackedModel = resolveTrackedModelLabel(refinerModel);
    setRefinerMode(mode);
    setRefinementError('');
    setRefinementResult('');

    void tracker.runTracked({
      tab: 'refiner',
      kind: 'refine-spec',
      hintDetail: mode,
      title: REFINER_MODE_TITLES[mode],
      model: trackedModel,
      run: (signal) =>
        refineProjectSpec(
          {
            idea: targetIdea,
            refinementType: mode,
            customQuestion: customQ,
            model: requestModel,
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
    const requestModel = resolveRequestModel(modelSnapshot);
    const trackedModel = resolveTrackedModelLabel(modelSnapshot);
    const apiMessages = historyForModel
      .filter((m) => !m.isError)
      .map((m) => ({ role: m.role, content: m.content }));

    void tracker.runTracked({
      tab: 'chat',
      kind: 'chat-reply',
      hintDetail: roleSnapshot,
      title: 'Co-Builder reply',
      model: trackedModel,
      onRetry: () => handleRetryLastChat(),
      run: (signal) =>
        sendArchitectChat(
          {
            messages: apiMessages,
            role: roleSnapshot,
            currentIdeaContext: contextSnapshot,
            model: requestModel,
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
          modelUsed: model || trackedModel,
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
          'Conversation reset. I am ready to brainstorm features, design clean APIs or workflows, and draft starter code with you.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        modelUsed: resolveTrackedModelLabel(chatModel),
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
    activeTab !== 'roadmap' ? tracker.getTabRequests(activeTab) : [];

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
        llmProvider={llmStatus.provider}
        lmStudio={lmStudioPickerState}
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
            llmProvider={llmStatus.provider}
            lmStudio={lmStudioPickerState}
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
            llmProvider={llmStatus.provider}
            providerLabel={providerDisplayLabel}
            lmStudio={lmStudioPickerState}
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
            selectedModel={refinerModel}
            setSelectedModel={setRefinerModel}
            llmProvider={llmStatus.provider}
            providerLabel={providerDisplayLabel}
            lmStudio={lmStudioPickerState}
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

        {activeTab === 'roadmap' && (
          <ProjectTimelineView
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
            llmProvider={llmStatus.provider}
            providerLabel={providerDisplayLabel}
            lmStudio={lmStudioPickerState}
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
            <span>App &amp; Dev Tools Idea Generator &amp; Project Planner</span>
          </div>

          <div className="flex items-center gap-4 text-[11px] font-mono text-slate-400">
            <span>Powered by {llmLabel}</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
