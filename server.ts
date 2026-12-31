import express, { Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';
import { Type } from '@google/genai';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import { SEED_IDEAS } from './src/data/seedIdeas.ts';
import { IdeaItem } from './src/types/idea.ts';
import {
  DEFAULT_SKETCH_MODEL,
  SKETCH_ANGLES,
  buildChatPrompts,
  buildDemoExpandedIdea,
  buildDemoSketches,
  buildGenerateIdeaPrompts,
  buildGenerateIdeasPrompts,
  buildRefinePrompts,
  mergeSketches,
  normalizeGenerateIdeasRequest,
  parseSketches,
} from './src/lib/sketches.ts';
import { createLlmClient } from './src/lib/llm.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '10mb' }));

// In-memory repository seeded with initial high-caliber ideas
let repository: IdeaItem[] = [...SEED_IDEAS];

// LLM client (server-side only): Gemini or LM Studio per env, null means demo mode.
const llm = createLlmClient();
console.log(
  llm ? `LLM provider: ${llm.provider}` : 'LLM provider: none (demo mode, set GEMINI_API_KEY or LLM_PROVIDER=lmstudio)'
);

app.get('/api/llm-status', async (_req: Request, res: Response) => {
  res.json(llm ? await llm.status() : { provider: 'demo', label: 'Demo mode' });
});

app.get('/api/lmstudio/models', async (_req: Request, res: Response) => {
  if (!llm || llm.provider !== 'lmstudio') {
    return res.json({
      provider: llm?.provider ?? 'demo',
      reachable: false,
      models: [],
    });
  }

  const status = await llm.status();
  res.json({
    provider: 'lmstudio',
    reachable: Boolean(status.reachable),
    defaultModel: status.model,
    models: status.models ?? [],
  });
});

// ----------------------------------------------------
// 1. API: Generate Idea
// ----------------------------------------------------
app.post('/api/generate-idea', async (req: Request, res: Response) => {
  try {
    const {
      customPrompt = '',
      constraints = [],
      model,
    } = req.body;
    const { system, userPrompt, language, complexity, domain } = buildGenerateIdeaPrompts({
      language: req.body?.language,
      complexity: req.body?.complexity,
      domain: req.body?.domain,
      customPrompt,
      constraints,
    });

    if (!llm) {
      const fallbackIdea = buildDemoExpandedIdea({
        language,
        complexity,
        domain,
        customPrompt,
        sourceTitle: req.body?.sourceTitle,
        sourcePitch: req.body?.sourcePitch,
      });
      repository.unshift(fallbackIdea);
      return res.json({ idea: fallbackIdea, isMock: true });
    }

    const response = await llm.generate(
      {
        system,
        messages: [{ role: 'user', content: userPrompt }],
        schemaName: 'project_specification',
        schema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING, description: 'Catchy, realistic project name and subtitle' },
            tagline: { type: Type.STRING, description: 'One-sentence compelling product or tool elevator pitch' },
            estimatedHours: { type: Type.STRING, description: 'Realistic build time estimate, e.g. 20-35 hours' },
            problemStatement: { type: Type.STRING, description: 'Concrete real-world pain point or workflow gap the project solves' },
            coreArchitecture: { type: Type.STRING, description: 'Clear high-level app structure and technical design description' },
            techStack: {
              type: Type.OBJECT,
              properties: {
                language: { type: Type.STRING },
                framework: { type: Type.STRING },
                database: { type: Type.STRING },
                protocols: { type: Type.ARRAY, items: { type: Type.STRING } },
                libraries: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: ['language', 'protocols', 'libraries'],
            },
            architectureFlow: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Step-by-step 4-6 component lifecycle flow',
            },
            keyChallenges: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  description: { type: Type.STRING },
                  solutionHint: { type: Type.STRING },
                },
                required: ['title', 'description', 'solutionHint'],
              },
            },
            mvpPhases: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  phase: { type: Type.STRING },
                  name: { type: Type.STRING },
                  duration: { type: Type.STRING },
                  goals: { type: Type.ARRAY, items: { type: Type.STRING } },
                  deliverables: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
                required: ['phase', 'name', 'duration', 'goals', 'deliverables'],
              },
            },
            learningOutcomes: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            interviewTalkingPoints: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            tags: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
          required: [
            'title',
            'tagline',
            'estimatedHours',
            'problemStatement',
            'coreArchitecture',
            'techStack',
            'architectureFlow',
            'keyChallenges',
            'mvpPhases',
            'learningOutcomes',
            'interviewTalkingPoints',
            'tags',
          ],
        },
      },
      model
    );

    const parsed = JSON.parse(response.text || '{}');
    const newIdea: IdeaItem = {
      id: `idea-${Date.now()}`,
      title: parsed.title || `${language} ${domain} App`,
      tagline: parsed.tagline || '',
      language,
      domain,
      complexity,
      estimatedHours: parsed.estimatedHours || '25 hours',
      problemStatement: parsed.problemStatement || '',
      coreArchitecture: parsed.coreArchitecture || '',
      techStack: parsed.techStack || { language, protocols: [], libraries: [] },
      architectureFlow: parsed.architectureFlow || [],
      keyChallenges: parsed.keyChallenges || [],
      mvpPhases: parsed.mvpPhases || [],
      learningOutcomes: parsed.learningOutcomes || [],
      interviewTalkingPoints: parsed.interviewTalkingPoints || [],
      tags: parsed.tags || [language, domain],
      createdAt: new Date().toISOString().split('T')[0],
      isBookmarked: false,
    };

    // Auto-persist in current session
    repository.unshift(newIdea);

    res.json({ idea: newIdea, model: response.model });
  } catch (error: any) {
    console.error('Error generating idea:', error);
    res.status(500).json({ error: error.message || 'Failed to generate idea' });
  }
});

// ----------------------------------------------------
// 1b. API: Quick Idea Sketches (batch of short ideas)
// ----------------------------------------------------
app.post('/api/generate-ideas', async (req: Request, res: Response) => {
  try {
    const ideasReq = normalizeGenerateIdeasRequest(req.body);

    if (!llm) {
      return res.json({ sketches: buildDemoSketches(ideasReq), isMock: true });
    }

    const sketchSchema = {
      type: Type.OBJECT,
      properties: {
        ideas: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING, description: 'Short, catchy project name' },
              pitch: { type: Type.STRING, description: 'One or two sentence elevator pitch' },
              whyItFits: { type: Type.STRING, description: "One sentence on why it suits the builder's goal" },
              estimatedHours: { type: Type.STRING, description: 'Realistic time estimate, e.g. 15-25 hours' },
              tags: { type: Type.ARRAY, items: { type: Type.STRING }, description: '2-5 short tags' },
              language: { type: Type.STRING, description: 'Primary programming language' },
              domain: { type: Type.STRING, description: 'Technical domain' },
            },
            required: ['title', 'pitch', 'whyItFits', 'estimatedHours', 'tags', 'language', 'domain'],
          },
        },
      },
      required: ['ideas'],
    };

    const MAX_PER_CALL = 10;
    const maxAttempts = ideasReq.count > MAX_PER_CALL ? 5 : 3;
    let sketches: ReturnType<typeof parseSketches> = [];
    let avoidTitles = [...ideasReq.avoidTitles];
    const requestedSketchModel =
      llm.provider === 'lmstudio' ? ideasReq.model : (ideasReq.model ?? DEFAULT_SKETCH_MODEL);
    let responseModel = requestedSketchModel ?? '';

    for (let attempt = 0; attempt < maxAttempts && sketches.length < ideasReq.count; attempt++) {
      const angle = SKETCH_ANGLES[Math.floor(Math.random() * SKETCH_ANGLES.length)];
      const stillNeeded = Math.min(ideasReq.count - sketches.length, MAX_PER_CALL);
      const { system, userPrompt } = buildGenerateIdeasPrompts({
        req: ideasReq,
        stillNeeded,
        angle,
        avoidTitles,
      });

      const response = await llm.generate(
        {
          system,
          messages: [
            {
              role: 'user',
              content: userPrompt,
            },
          ],
          schemaName: 'idea_sketches',
          schema: sketchSchema,
        },
        requestedSketchModel
      );
      responseModel = response.model;

      let parsed: unknown = {};
      try {
        parsed = JSON.parse(response.text || '{}');
      } catch {
        parsed = {};
      }

      const batch = parseSketches(parsed, { ...ideasReq, count: stillNeeded, avoidTitles }, Date.now() + attempt);
      sketches = mergeSketches(sketches, batch, ideasReq.count);
      avoidTitles = [...ideasReq.avoidTitles, ...sketches.map((sketch) => sketch.title)];
    }

    if (sketches.length === 0) {
      return res.status(502).json({ error: 'Model returned no usable ideas' });
    }
    if (sketches.length < ideasReq.count) {
      return res.status(502).json({
        error: `Model returned only ${sketches.length} of ${ideasReq.count} usable ideas`,
      });
    }

    res.json({ sketches, model: responseModel });
  } catch (error: any) {
    console.error('Error generating idea sketches:', error);
    res.status(500).json({ error: error.message || 'Failed to generate ideas' });
  }
});

// ----------------------------------------------------
// 2. API: Refine Idea (Deep Dive Technical Breakdown)
// ----------------------------------------------------
app.post('/api/refine-idea', async (req: Request, res: Response) => {
  try {
    const {
      idea,
      refinementType = 'architecture_flow',
      customQuestion = '',
      model,
    } = req.body;

    if (!llm) {
      return res.json({
        content: `### Refinement Blueprint: ${idea?.title}\n\n*Note: Running in offline demo mode.*\n\n**Key Design Highlights:**\n- Primary language: ${idea?.language}\n- App Domain: ${idea?.domain}\n\n1. Separate core app logic from the CLI/UI layer so features stay easy to test.\n2. Add clear schema validation and friendly error messages for user inputs and configs.\n3. Ship a focused vertical slice first with automated smoke tests and sample fixtures.`,
      });
    }

    const { system, userPrompt } = buildRefinePrompts({
      idea,
      refinementType,
      customQuestion,
    });

    const response = await llm.generate(
      { system, messages: [{ role: 'user', content: userPrompt }], temperature: 0.7 },
      model
    );

    res.json({ content: response.text, model: response.model });
  } catch (error: any) {
    console.error('Error refining idea:', error);
    res.status(500).json({ error: error.message || 'Failed to refine idea' });
  }
});

// ----------------------------------------------------
// 3. API: Multi-turn Chat
// ----------------------------------------------------
app.post('/api/chat', async (req: Request, res: Response) => {
  try {
    const {
      messages = [],
      role = 'product_strategist',
      currentIdeaContext = null,
      model,
    } = req.body;

    if (!llm) {
      return res.json({
        reply: `Hello! I am your IdeaFactory Co-Builder assistant. (Running in local demo mode). You asked about: "${messages[messages.length - 1]?.content || 'your project idea'}". To get live AI responses, configure GEMINI_API_KEY (or LLM_PROVIDER=lmstudio) in the environment.`,
      });
    }

    const { system, messages: history } = buildChatPrompts({
      role,
      currentIdeaContext,
      messages,
    });

    const response = await llm.generate({ system, messages: history }, model);

    res.json({ reply: response.text, model: response.model });
  } catch (error: any) {
    console.error('Error in chat:', error);
    res.status(500).json({ error: error.message || 'Chat service encountered an error' });
  }
});

// ----------------------------------------------------
// 4. API: Repository CRUD
// ----------------------------------------------------
app.get('/api/ideas', (_req: Request, res: Response) => {
  res.json({ ideas: repository, total: repository.length });
});

app.post('/api/ideas', (req: Request, res: Response) => {
  const newIdea = req.body;
  if (!newIdea.id) newIdea.id = `idea-${Date.now()}`;
  if (!newIdea.createdAt) newIdea.createdAt = new Date().toISOString().split('T')[0];
  repository.unshift(newIdea);
  res.status(201).json({ idea: newIdea, success: true });
});

app.put('/api/ideas/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const index = repository.findIndex((item) => item.id === id);
  if (index === -1) {
    return res.status(404).json({ error: 'Idea not found' });
  }
  repository[index] = { ...repository[index], ...req.body };
  res.json({ idea: repository[index], success: true });
});

app.delete('/api/ideas/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  repository = repository.filter((item) => item.id !== id);
  res.json({ success: true, remaining: repository.length });
});

app.post('/api/ideas/import', (req: Request, res: Response) => {
  try {
    let mode: 'merge' | 'append' | 'replace' = 'merge';
    let incomingList: any[] = [];

    if (Array.isArray(req.body)) {
      incomingList = req.body;
    } else if (req.body && typeof req.body === 'object') {
      if (req.body.mode && ['merge', 'append', 'replace'].includes(req.body.mode)) {
        mode = req.body.mode;
      }
      if (Array.isArray(req.body.ideas)) {
        incomingList = req.body.ideas;
      }
    }

    if (!Array.isArray(incomingList) || incomingList.length === 0) {
      return res.status(400).json({ error: 'No ideas provided for import.' });
    }

    const timestamp = Date.now();
    const normalizedIdeas: IdeaItem[] = incomingList.map((raw, idx) => {
      const title = String(raw.title || `Imported Idea ${idx + 1}`).trim();
      const isDraft = Boolean(
        raw.isDraft ||
          (!raw.problemStatement && (!Array.isArray(raw.mvpPhases) || raw.mvpPhases.length === 0))
      );
      const language = raw.language || 'TypeScript';
      const domain = raw.domain || 'CLI & DevTools';
      const complexity = raw.complexity || 'Intermediate';

      return {
        id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : `idea-imported-${timestamp}-${idx}`,
        title,
        tagline: typeof raw.tagline === 'string' && raw.tagline.trim() ? raw.tagline.trim() : title,
        language,
        domain,
        complexity,
        estimatedHours: typeof raw.estimatedHours === 'string' && raw.estimatedHours.trim() ? raw.estimatedHours.trim() : '20-35 hours',
        problemStatement: typeof raw.problemStatement === 'string' && raw.problemStatement.trim() ? raw.problemStatement.trim() : title,
        coreArchitecture: typeof raw.coreArchitecture === 'string' && raw.coreArchitecture.trim() ? raw.coreArchitecture.trim() : 'Design breakdown in progress.',
        techStack: {
          language: raw.techStack?.language || language,
          framework: raw.techStack?.framework,
          database: raw.techStack?.database,
          protocols: Array.isArray(raw.techStack?.protocols) ? raw.techStack.protocols : ['REST / JSON'],
          libraries: Array.isArray(raw.techStack?.libraries) ? raw.techStack.libraries : [],
        },
        architectureFlow: Array.isArray(raw.architectureFlow) ? raw.architectureFlow : [],
        keyChallenges: Array.isArray(raw.keyChallenges) ? raw.keyChallenges : [],
        mvpPhases: Array.isArray(raw.mvpPhases) ? raw.mvpPhases : [],
        learningOutcomes: Array.isArray(raw.learningOutcomes) ? raw.learningOutcomes : [],
        interviewTalkingPoints: Array.isArray(raw.interviewTalkingPoints) ? raw.interviewTalkingPoints : [],
        tags: Array.isArray(raw.tags) ? raw.tags : [language, domain],
        isBookmarked: Boolean(raw.isBookmarked),
        isDraft,
        goal: raw.goal,
        milestoneProgress:
          raw.milestoneProgress && typeof raw.milestoneProgress === 'object' && !Array.isArray(raw.milestoneProgress)
            ? raw.milestoneProgress
            : undefined,
        createdAt: typeof raw.createdAt === 'string' && raw.createdAt.trim() ? raw.createdAt : new Date().toISOString().split('T')[0],
        codeSnippet: raw.codeSnippet,
        sqlSchema: raw.sqlSchema,
        dockerCompose: raw.dockerCompose,
      };
    });

    let addedCount = 0;
    let updatedCount = 0;

    if (mode === 'replace') {
      repository = [...normalizedIdeas];
      addedCount = normalizedIdeas.length;
      updatedCount = 0;
    } else if (mode === 'append') {
      const existingIdSet = new Set(repository.map((i) => i.id));
      const freshIdeas: IdeaItem[] = [];

      normalizedIdeas.forEach((item, idx) => {
        let finalId = item.id;
        if (existingIdSet.has(finalId)) {
          finalId = `idea-imported-${timestamp}-${idx}-${Math.random().toString(36).substring(2, 6)}`;
        }
        existingIdSet.add(finalId);
        freshIdeas.push({ ...item, id: finalId });
        addedCount++;
      });

      repository = [...freshIdeas, ...repository];
    } else {
      // Default: 'merge' mode
      normalizedIdeas.forEach((item) => {
        const itemTitleLower = item.title.trim().toLowerCase();
        const existingIdx = repository.findIndex(
          (i) => i.id === item.id || i.title.trim().toLowerCase() === itemTitleLower
        );

        if (existingIdx !== -1) {
          const existing = repository[existingIdx];
          repository[existingIdx] = {
            ...existing,
            ...item,
            // Retain user's existing bookmark if set
            isBookmarked: existing.isBookmarked || item.isBookmarked,
          };
          updatedCount++;
        } else {
          repository.unshift(item);
          addedCount++;
        }
      });
    }

    res.json({
      success: true,
      mode,
      importedCount: normalizedIdeas.length,
      addedCount,
      updatedCount,
      totalCatalogCount: repository.length,
      ideas: repository,
    });
  } catch (error: any) {
    console.error('Error importing ideas:', error);
    res.status(500).json({ error: error.message || 'Failed to import ideas catalog' });
  }
});


// ----------------------------------------------------
// Setup Vite in Dev or Static Serving in Prod
// ----------------------------------------------------
const isProd = process.env.NODE_ENV === 'production';
const PORT = process.env.PORT || 3000;

async function startServer() {
  if (!isProd && process.env.NODE_ENV !== 'test') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        host: '0.0.0.0',
        port: Number(PORT),
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.resolve(distPath, 'index.html'));
      });
    }
  }

  app.listen(Number(PORT), '0.0.0.0', () => {
    console.log(`IdeaFactory server running on http://0.0.0.0:${PORT}`);
  });
}

if (process.env.NODE_ENV !== 'test' && !process.env.VITEST) {
  startServer();
}

export { app };
