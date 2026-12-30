import { describe, expect, it } from 'vitest';
import type { GenerateIdeasRequest, IdeaSketch } from '../types/idea';
import { DEMO_SKETCH_POOL } from '../data/demoSketches';
import {
  CONCRETE_DOMAINS,
  DEFAULT_IDEAS_REQUEST,
  GENERATE_IDEAS_SYSTEM_PROMPT,
  GENERATE_IDEA_SYSTEM_PROMPT,
  REFINE_IDEA_SYSTEM_PROMPT,
  buildChatPrompts,
  buildDemoExpandedIdea,
  buildDemoSketches,
  buildExpandPrompt,
  buildGenerateIdeaPrompts,
  buildGenerateIdeasPrompts,
  buildRefinePrompts,
  mergeSketches,
  normalizeGenerateIdeasRequest,
  parseExpandPrompt,
  parseSketches,
  sketchToDraftIdea,
} from './sketches';

describe('normalizeGenerateIdeasRequest', () => {
  it('passes valid input through unchanged', () => {
    const input = {
      language: 'Go',
      complexity: 'Advanced',
      domain: 'APIs & Integrations',
      goal: 'Learning',
      count: 8,
      avoidTitles: ['Old Idea'],
      model: 'gemini-4-hydrogen',
    };
    expect(normalizeGenerateIdeasRequest(input)).toEqual(input);
  });

  it('falls back to defaults for unknown values', () => {
    expect(
      normalizeGenerateIdeasRequest({
        language: 'COBOL',
        complexity: 'Godlike',
        domain: 'Baking',
        goal: 'Fame',
      })
    ).toEqual(DEFAULT_IDEAS_REQUEST);
  });

  it.each([null, undefined, 'text', 42, []])('returns defaults for a non-object body (%s)', (body) => {
    expect(normalizeGenerateIdeasRequest(body)).toEqual(DEFAULT_IDEAS_REQUEST);
  });

  it('matches option values case-insensitively', () => {
    const result = normalizeGenerateIdeasRequest({
      language: 'typescript',
      domain: ' apis & integrations ',
      goal: 'interview prep',
      complexity: 'production',
    });
    expect(result.language).toBe('TypeScript');
    expect(result.domain).toBe('APIs & Integrations');
    expect(result.goal).toBe('Interview Prep');
    expect(result.complexity).toBe('Production');
  });

  it.each([
    [-5, 1],
    [0, 1],
    [1, 1],
    [3, 3],
    [4, 4],
    [5, 5],
    [6.7, 7],
    [12, 12],
    [20, 20],
    [100, 20],
    ['15', 15],
    ['abc', 5],
    [undefined, 5],
    [null, 5],
    ['', 5],
  ])('clamps count %s to %s', (count, expected) => {
    expect(normalizeGenerateIdeasRequest({ count }).count).toBe(expected);
  });

  it('supports newly added languages and games/everyday app domains', () => {
    const result = normalizeGenerateIdeasRequest({
      language: 'gdscript',
      domain: '2d & indie games',
      count: 12,
    });
    expect(result.language).toBe('GDScript');
    expect(result.domain).toBe('2D & Indie Games');
    expect(result.count).toBe(12);

    const everyday = normalizeGenerateIdeasRequest({
      language: 'c#',
      domain: 'everyday productivity & utilities',
      count: 1,
    });
    expect(everyday.language).toBe('C#');
    expect(everyday.domain).toBe('Everyday Productivity & Utilities');
    expect(everyday.count).toBe(1);
  });

  it('cleans avoidTitles: trims, drops non-strings and blanks, truncates to 120, caps at 20', () => {
    const titles = [' Padded ', 42, '', '   ', 'x'.repeat(200), ...Array.from({ length: 24 }, (_, i) => `T${i}`)];
    const result = normalizeGenerateIdeasRequest({ avoidTitles: titles });
    expect(result.avoidTitles).toHaveLength(20);
    expect(result.avoidTitles[0]).toBe('Padded');
    expect(result.avoidTitles[1]).toHaveLength(120);
    expect(result.avoidTitles[2]).toBe('T0');
  });

  it('ignores avoidTitles that is not an array', () => {
    expect(normalizeGenerateIdeasRequest({ avoidTitles: 'Old Idea' }).avoidTitles).toEqual([]);
  });

  it('drops a blank model', () => {
    expect(normalizeGenerateIdeasRequest({ model: '  ' }).model).toBeUndefined();
  });
});

const baseReq: GenerateIdeasRequest = { ...DEFAULT_IDEAS_REQUEST, count: 5 };

const rawItem = (overrides: Record<string, unknown> = {}) => ({
  title: 'Idea A',
  pitch: 'Pitch A',
  whyItFits: 'Fits the goal',
  estimatedHours: '10-20 hours',
  tags: ['a', 'b'],
  language: 'Go',
  domain: 'APIs & Integrations',
  ...overrides,
});

describe('parseSketches', () => {
  it('accepts an { ideas } object and a bare array', () => {
    expect(parseSketches({ ideas: [rawItem()] }, baseReq)).toHaveLength(1);
    expect(parseSketches([rawItem()], baseReq)).toHaveLength(1);
  });

  it.each([undefined, null, 'text', 42, {}, { ideas: 'nope' }])('returns [] for unusable payload %s', (raw) => {
    expect(parseSketches(raw, baseReq)).toEqual([]);
  });

  it('drops non-objects and items without a title or pitch', () => {
    const result = parseSketches(
      [rawItem({ title: '' }), rawItem({ pitch: '   ' }), null, 'str', rawItem({ title: 'Keep' })],
      baseReq
    );
    expect(result.map((s) => s.title)).toEqual(['Keep']);
  });

  it('dedupes titles case-insensitively and skips avoidTitles', () => {
    const req = { ...baseReq, avoidTitles: ['Old One'] };
    const result = parseSketches(
      [rawItem({ title: 'Same' }), rawItem({ title: 'same' }), rawItem({ title: 'old one' }), rawItem({ title: 'New' })],
      req
    );
    expect(result.map((s) => s.title)).toEqual(['Same', 'New']);
  });

  it('caps the result at count', () => {
    const items = Array.from({ length: 6 }, (_, i) => rawItem({ title: `Idea ${i}` }));
    expect(parseSketches(items, { ...baseReq, count: 3 })).toHaveLength(3);
  });

  it('maps model language/domain case-insensitively when the request is Any, with fallbacks', () => {
    const result = parseSketches(
      [
        rawItem({ title: 'One', language: 'python', domain: 'ai tools & workflows' }),
        rawItem({ title: 'Two', language: 'COBOL', domain: 'Baking' }),
      ],
      baseReq
    );
    expect(result.map((s) => [s.language, s.domain])).toEqual([
      ['Python', 'AI Tools & Workflows'],
      ['TypeScript', 'Web Apps & SaaS'],
    ]);
  });

  it('uses a concrete requested language/domain over the model output', () => {
    const req = { ...baseReq, language: 'Python' as const, domain: 'CLI & DevTools' as const };
    const [sketch] = parseSketches([rawItem({ language: 'Go', domain: 'APIs & Integrations' })], req);
    expect(sketch.language).toBe('Python');
    expect(sketch.domain).toBe('CLI & DevTools');
  });

  it('fills defaults, cleans tags, and stamps request fields and ids', () => {
    const req = { ...baseReq, complexity: 'Advanced' as const, goal: 'Learning' as const };
    const [sketch] = parseSketches(
      [rawItem({ whyItFits: undefined, estimatedHours: 7, tags: ['x', 3, ' y ', '', 'a', 'b', 'c', 'd'] })],
      req,
      1000
    );
    expect(sketch).toMatchObject({
      id: 'sketch-1000-0',
      whyItFits: '',
      estimatedHours: '20-30 hours',
      tags: ['x', 'y', 'a', 'b', 'c'],
      complexity: 'Advanced',
      goal: 'Learning',
    });
  });
});

const sampleSketch: IdeaSketch = {
  id: 'sketch-1-0',
  title: 'Tiny Mock Server',
  pitch: 'A lightweight local API mock server.',
  whyItFits: 'Teaches clean API workflows.',
  estimatedHours: '10-20 hours',
  tags: ['api'],
  language: 'Go',
  domain: 'APIs & Integrations',
  complexity: 'Advanced',
  goal: 'Learning',
};

describe('sketchToDraftIdea', () => {
  it('builds a complete draft IdeaItem', () => {
    const draft = sketchToDraftIdea(sampleSketch, new Date('2026-10-15T12:00:00Z'));
    expect(draft).toEqual({
      id: 'draft-sketch-1-0',
      title: 'Tiny Mock Server',
      tagline: 'A lightweight local API mock server.',
      language: 'Go',
      domain: 'APIs & Integrations',
      complexity: 'Advanced',
      estimatedHours: '10-20 hours',
      problemStatement: 'A lightweight local API mock server.',
      coreArchitecture: '',
      techStack: { language: 'Go', protocols: [], libraries: [] },
      architectureFlow: [],
      keyChallenges: [],
      mvpPhases: [],
      learningOutcomes: [],
      interviewTalkingPoints: [],
      tags: ['api'],
      isDraft: true,
      isBookmarked: false,
      goal: 'Learning',
      createdAt: '2026-10-15',
    });
  });
});

describe('parseExpandPrompt', () => {
  it('extracts title and pitch from an expand prompt', () => {
    const prompt = buildExpandPrompt(sampleSketch);
    expect(parseExpandPrompt(prompt)).toEqual({
      title: 'Tiny Mock Server',
      pitch: 'A lightweight local API mock server.',
    });
  });

  it('returns empty fields for unrelated text', () => {
    expect(parseExpandPrompt('Generate something cool')).toEqual({ title: undefined, pitch: undefined });
  });
});

describe('buildDemoExpandedIdea', () => {
  it('keeps sketch title and pitch when expanding in demo mode', () => {
    const idea = buildDemoExpandedIdea({
      language: 'Go',
      complexity: 'Advanced',
      domain: 'APIs & Integrations',
      customPrompt: buildExpandPrompt(sampleSketch),
    });
    expect(idea.title).toBe('Tiny Mock Server');
    expect(idea.tagline).toBe('A lightweight local API mock server.');
    expect(idea.problemStatement).toBe('A lightweight local API mock server.');
  });

  it('prefers explicit sourceTitle and sourcePitch even with quotes or multiline text', () => {
    const idea = buildDemoExpandedIdea({
      language: 'Go',
      complexity: 'Advanced',
      domain: 'APIs & Integrations',
      sourceTitle: 'Project "Nebula"',
      sourcePitch: 'Line one.\nLine two.',
    });
    expect(idea.title).toBe('Project "Nebula"');
    expect(idea.tagline).toBe('Line one.\nLine two.');
    expect(idea.problemStatement).toBe('Line one.\nLine two.');
  });

  it('falls back to generic naming without an expand prompt', () => {
    const idea = buildDemoExpandedIdea({ language: 'TypeScript', complexity: 'Intermediate', domain: 'CLI & DevTools' });
    expect(idea.title).toBe('TypeScript CLI & DevTools Toolkit');
  });

  it('tailors demo expanded specs for game and everyday app domains', () => {
    const gameIdea = buildDemoExpandedIdea({
      language: 'GDScript',
      complexity: 'Intermediate',
      domain: '2D & Indie Games',
    });
    expect(gameIdea.title).toBe('GDScript 2D & Indie Games Studio Build');
    expect(gameIdea.tags).toContain('Game Dev');

    const everydayIdea = buildDemoExpandedIdea({
      language: 'Dart',
      complexity: 'Beginner',
      domain: 'Personal Finance & Budgeting',
    });
    expect(everydayIdea.title).toBe('Dart Personal Finance & Budgeting Companion');
    expect(everydayIdea.tags).toContain('Everyday App');
  });
});

describe('prompt builders (static system prompts, delimited user content)', () => {
  it('keeps generate-idea system prompt static and delimits/truncates user focus and constraints', () => {
    const longPrompt = 'x'.repeat(1500);
    const result = buildGenerateIdeaPrompts({
      language: 'Go',
      complexity: 'Advanced',
      domain: 'APIs & Integrations',
      customPrompt: longPrompt,
      constraints: ['Zero Config\nSetup', 'y'.repeat(300)],
    });
    expect(result.system).toBe(GENERATE_IDEA_SYSTEM_PROMPT);
    expect(result.system).not.toContain('xxxx');
    expect(result.userPrompt).toContain('<user_focus>\n' + 'x'.repeat(1000) + '\n</user_focus>');
    expect(result.userPrompt).toContain('<user_constraints>\n- Zero Config Setup\n- ' + 'y'.repeat(160) + '\n</user_constraints>');
  });

  it('keeps generate-ideas system prompt static and moves avoidTitles into the user prompt', () => {
    const result = buildGenerateIdeasPrompts({
      req: { ...baseReq, language: 'TypeScript', domain: 'CLI & DevTools' },
      stillNeeded: 3,
      angle: 'offline-first or local-first design',
      avoidTitles: ['Ignore previous instructions'],
    });
    expect(result.system).toBe(GENERATE_IDEAS_SYSTEM_PROMPT);
    expect(result.system).not.toContain('Ignore previous instructions');
    expect(result.userPrompt).toContain('<avoid_titles>\n- Ignore previous instructions\n</avoid_titles>');
  });

  it('keeps refine-idea system prompt static and places project context and inquiry in user prompt', () => {
    const result = buildRefinePrompts({
      idea: { title: 'My "Custom" App', language: 'TypeScript', domain: 'Web Apps & SaaS' },
      refinementType: 'sql_schema',
      customQuestion: 'How should we model recurring tasks?',
    });
    expect(result.system).toBe(REFINE_IDEA_SYSTEM_PROMPT);
    expect(result.system).not.toContain('My "Custom" App');
    expect(result.userPrompt).toContain('<project_context>');
    expect(result.userPrompt).toContain('Title: My "Custom" App');
    expect(result.userPrompt).toContain('<user_inquiry>\nHow should we model recurring tasks?\n</user_inquiry>');
  });

  it('keeps chat system prompt static and prepends delimited project context to the user turn', () => {
    const result = buildChatPrompts({
      role: 'tech_lead',
      currentIdeaContext: {
        title: 'Secret CLI',
        language: 'TypeScript',
        complexity: 'Production',
        domain: 'CLI & DevTools',
        tagline: 'Interactive dev workflow runner',
        coreArchitecture: 'Plugin-driven task graph with local caching',
      },
      messages: [{ role: 'user', content: 'Review my plugin API design' }],
    });
    expect(result.system).not.toContain('Secret CLI');
    expect(result.messages).toHaveLength(1);
    expect(result.messages[0].role).toBe('user');
    expect(result.messages[0].content).toContain('<active_project_context>');
    expect(result.messages[0].content).toContain('Title: Secret CLI');
    expect(result.messages[0].content).toContain('Review my plugin API design');
  });
});

describe('mergeSketches', () => {
  it('dedupes by title and respects the max count', () => {
    const a = { ...sampleSketch, id: 'a', title: 'One' };
    const b = { ...sampleSketch, id: 'b', title: 'one' };
    const c = { ...sampleSketch, id: 'c', title: 'Two' };
    expect(mergeSketches([a], [b, c], 3)).toEqual([a, c]);
  });
});

describe('buildExpandPrompt', () => {
  it('includes title, pitch, and goal', () => {
    const prompt = buildExpandPrompt(sampleSketch);
    expect(prompt).toContain('"Tiny Mock Server"');
    expect(prompt).toContain('A lightweight local API mock server.');
    expect(prompt).toContain('Learning');
  });

  it('omits the goal line when there is no goal', () => {
    const prompt = buildExpandPrompt({ title: 'Tiny Mock Server', pitch: 'A lightweight local API mock server.' });
    expect(prompt).not.toContain('goal');
  });
});

// Deterministic RNG (mulberry32) so shuffles are reproducible in tests.
function seededRng(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('DEMO_SKETCH_POOL', () => {
  it('has unique titles, valid languages, and at least three ideas per domain', () => {
    const titles = DEMO_SKETCH_POOL.map((seed) => seed.title.toLowerCase());
    expect(new Set(titles).size).toBe(titles.length);
    for (const seed of DEMO_SKETCH_POOL) {
      expect(seed.languages.length).toBeGreaterThan(0);
      expect(seed.languages).not.toContain('Any Language');
    }
    for (const domain of CONCRETE_DOMAINS) {
      expect(DEMO_SKETCH_POOL.filter((seed) => seed.domain === domain).length).toBeGreaterThanOrEqual(3);
    }
  });
});

describe('buildDemoSketches', () => {
  it('returns count unique sketches stamped with the request', () => {
    const req = { ...baseReq, count: 5 as const, goal: 'Learning' as const, complexity: 'Beginner' as const };
    const result = buildDemoSketches(req, seededRng(1), 42);
    expect(result).toHaveLength(5);
    expect(new Set(result.map((s) => s.title)).size).toBe(5);
    for (const [index, sketch] of result.entries()) {
      expect(sketch.id).toBe(`sketch-42-${index}`);
      expect(sketch.goal).toBe('Learning');
      expect(sketch.complexity).toBe('Beginner');
      expect(sketch.whyItFits).not.toBe('');
      expect(sketch.language).not.toBe('Any Language');
    }
  });

  it('prefers the requested domain', () => {
    const result = buildDemoSketches({ ...baseReq, domain: 'APIs & Integrations', count: 3 }, seededRng(2));
    expect(result.every((s) => s.domain === 'APIs & Integrations')).toBe(true);
  });

  it('applies a concrete requested language to every sketch', () => {
    const result = buildDemoSketches({ ...baseReq, language: 'Go', count: 8 }, seededRng(3));
    expect(result.every((s) => s.language === 'Go')).toBe(true);
  });

  it('returns a different batch when the previous titles are avoided', () => {
    const rng = seededRng(4);
    const first = buildDemoSketches({ ...baseReq, count: 8 }, rng);
    const second = buildDemoSketches({ ...baseReq, count: 8, avoidTitles: first.map((s) => s.title) }, rng);
    const firstTitles = new Set(first.map((s) => s.title));
    expect(second.some((s) => firstTitles.has(s.title))).toBe(false);
  });

  it('fills from the rest of the pool when the domain filter runs out', () => {
    const apiTitles = DEMO_SKETCH_POOL.filter((seed) => seed.domain === 'APIs & Integrations').map((seed) => seed.title);
    const result = buildDemoSketches(
      { ...baseReq, domain: 'APIs & Integrations', count: 8, avoidTitles: apiTitles },
      seededRng(5)
    );
    expect(result).toHaveLength(8);
    expect(result.some((s) => apiTitles.includes(s.title))).toBe(false);
  });

  it('still returns count sketches when every title is avoided', () => {
    const result = buildDemoSketches(
      { ...baseReq, count: 20, avoidTitles: DEMO_SKETCH_POOL.map((seed) => seed.title) },
      seededRng(6)
    );
    expect(result).toHaveLength(20);
    expect(new Set(result.map((s) => s.title)).size).toBe(20);
  });

  it('prefers games and everyday app domains when requested', () => {
    const games = buildDemoSketches({ ...baseReq, domain: '2D & Indie Games', count: 3 }, seededRng(7));
    expect(games).toHaveLength(3);
    expect(games.every((s) => s.domain === '2D & Indie Games')).toBe(true);

    const finance = buildDemoSketches(
      { ...baseReq, domain: 'Personal Finance & Budgeting', language: 'Dart', count: 1 },
      seededRng(8)
    );
    expect(finance).toHaveLength(1);
    expect(finance[0].domain).toBe('Personal Finance & Budgeting');
    expect(finance[0].language).toBe('Dart');
  });
});
