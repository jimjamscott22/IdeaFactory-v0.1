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
import { createLlmClient, DEFAULT_GEMINI_MODEL } from './src/lib/llm.ts';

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

// ----------------------------------------------------
// 1. API: Generate Idea using Gemini Helium
// ----------------------------------------------------
app.post('/api/generate-idea', async (req: Request, res: Response) => {
  try {
    const {
      customPrompt = '',
      constraints = [],
      model = DEFAULT_GEMINI_MODEL,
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
            tagline: { type: Type.STRING, description: 'One-sentence compelling technical elevator pitch' },
            estimatedHours: { type: Type.STRING, description: 'Realistic engineering time estimate, e.g. 35-50 hours' },
            problemStatement: { type: Type.STRING, description: 'Concrete real-world pain point or computer science challenge' },
            coreArchitecture: { type: Type.STRING, description: 'Detailed high-level architectural design description' },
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
      title: parsed.title || `${language} ${domain} System`,
      tagline: parsed.tagline || '',
      language,
      domain,
      complexity,
      estimatedHours: parsed.estimatedHours || '40 hours',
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
    let responseModel = ideasReq.model ?? DEFAULT_SKETCH_MODEL;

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
        ideasReq.model ?? DEFAULT_SKETCH_MODEL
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
      model = DEFAULT_GEMINI_MODEL,
    } = req.body;

    if (!llm) {
      return res.json({
        content: `### Refinement Specification: ${idea?.title}\n\n*Note: Running in offline simulation mode.*\n\n**Key Architecture Highlight:**\n- Primary language: ${idea?.language}\n- Target Domain: ${idea?.domain}\n\n1. Establish robust zero-copy memory buffers.\n2. Implement crash recovery with strict checksum validation.\n3. Validate concurrency limits under simulated network jitter.`,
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
// 3. API: Multi-turn Chat using Gemini Helium
// ----------------------------------------------------
app.post('/api/chat', async (req: Request, res: Response) => {
  try {
    const {
      messages = [],
      role = 'system_architect',
      currentIdeaContext = null,
      model = DEFAULT_GEMINI_MODEL,
    } = req.body;

    if (!llm) {
      return res.json({
        reply: `Hello! I am your IdeaFactory Architect assistant. (Running in local simulation mode). You asked about: "${messages[messages.length - 1]?.content || 'software architecture'}". To get real-time AI responses, configure GEMINI_API_KEY (or LLM_PROVIDER=lmstudio) in the environment.`,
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
      const language = raw.language || 'Rust';
      const domain = raw.domain || 'CLI & DevTools';
      const complexity = raw.complexity || 'Intermediate';

      return {
        id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : `idea-imported-${timestamp}-${idx}`,
        title,
        tagline: typeof raw.tagline === 'string' && raw.tagline.trim() ? raw.tagline.trim() : title,
        language,
        domain,
        complexity,
        estimatedHours: typeof raw.estimatedHours === 'string' && raw.estimatedHours.trim() ? raw.estimatedHours.trim() : '25-40 hours',
        problemStatement: typeof raw.problemStatement === 'string' && raw.problemStatement.trim() ? raw.problemStatement.trim() : title,
        coreArchitecture: typeof raw.coreArchitecture === 'string' && raw.coreArchitecture.trim() ? raw.coreArchitecture.trim() : 'Architecture breakdown in progress.',
        techStack: {
          language: raw.techStack?.language || language,
          framework: raw.techStack?.framework,
          database: raw.techStack?.database,
          protocols: Array.isArray(raw.techStack?.protocols) ? raw.techStack.protocols : ['HTTP/REST'],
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
// 5. API: Model Context Protocol (MCP) Simulator
// ----------------------------------------------------
app.post('/api/mcp-invoke', (req: Request, res: Response) => {
  const { tool, params } = req.body;

  switch (tool) {
    case 'list_ideas': {
      const limit = params?.limit || 10;
      const results = repository.slice(0, limit).map((i) => ({
        id: i.id,
        title: i.title,
        language: i.language,
        domain: i.domain,
        complexity: i.complexity,
      }));
      return res.json({
        tool,
        status: 'success',
        result: { count: results.length, ideas: results },
      });
    }

    case 'search_by_stack': {
      const lang = (params?.language || '').toLowerCase();
      const domain = (params?.domain || '').toLowerCase();
      const matches = repository.filter((i) => {
        const matchLang = !lang || i.language.toLowerCase().includes(lang);
        const matchDomain = !domain || i.domain.toLowerCase().includes(domain);
        return matchLang && matchDomain;
      });
      return res.json({
        tool,
        status: 'success',
        result: { count: matches.length, matches },
      });
    }

    case 'check_duplicates': {
      const title = (params?.title || '').toLowerCase();
      const duplicate = repository.find((i) => i.title.toLowerCase().includes(title));
      return res.json({
        tool,
        status: 'success',
        result: {
          hasDuplicate: !!duplicate,
          similarIdea: duplicate ? { id: duplicate.id, title: duplicate.title } : null,
        },
      });
    }

    case 'get_idea_by_id': {
      const match = repository.find((i) => i.id === params?.id);
      if (!match) {
        return res.status(404).json({ tool, status: 'error', error: 'Idea not found' });
      }
      return res.json({ tool, status: 'success', result: match });
    }

    default:
      return res.status(400).json({ tool, status: 'error', error: `Unknown tool: ${tool}` });
  }
});

// ----------------------------------------------------
// 6. API: Simulated PostgreSQL Relational Query Runner
// ----------------------------------------------------
app.post('/api/simulate-sql', (req: Request, res: Response) => {
  const { query = '' } = req.body;
  const q = query.trim().toLowerCase();

  if (q.includes('select') && q.includes('from ideas')) {
    const rows = repository.slice(0, 10).map((item, idx) => ({
      id: idx + 1,
      uuid: item.id,
      title: item.title,
      language: item.language,
      domain: item.domain,
      complexity: item.complexity,
      created_at: item.createdAt,
    }));
    return res.json({
      rows,
      rowCount: rows.length,
      fields: ['id', 'uuid', 'title', 'language', 'domain', 'complexity', 'created_at'],
      executionTimeMs: 1.4,
    });
  }

  if (q.includes('select') && q.includes('count')) {
    return res.json({
      rows: [{ count: repository.length }],
      rowCount: 1,
      fields: ['count'],
      executionTimeMs: 0.8,
    });
  }

  if (q.includes('select') && q.includes('from tags')) {
    const allTags = Array.from(new Set(repository.flatMap((i) => i.tags)));
    const rows = allTags.map((tag, idx) => ({ id: idx + 1, name: tag, usage_count: Math.floor(Math.random() * 8) + 1 }));
    return res.json({
      rows,
      rowCount: rows.length,
      fields: ['id', 'name', 'usage_count'],
      executionTimeMs: 1.1,
    });
  }

  return res.json({
    rows: repository.slice(0, 5).map((i) => ({ title: i.title, language: i.language, complexity: i.complexity })),
    rowCount: 5,
    fields: ['title', 'language', 'complexity'],
    executionTimeMs: 1.2,
  });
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

if (process.env.NODE_ENV !== 'test') {
  startServer();
}

export { app };
