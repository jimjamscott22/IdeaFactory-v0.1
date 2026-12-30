export type ComplexityLevel = 'Beginner' | 'Intermediate' | 'Advanced' | 'Production';

export type DomainCategory =
  | 'CLI & DevTools'
  | 'Web Apps & SaaS'
  | 'APIs & Integrations'
  | 'AI Tools & Workflows'
  | 'Data & Visualization'
  | 'Real-Time & Collaborative Apps'
  | 'Browser Extensions & Plugins'
  | 'Automation & Scripting'
  | 'Everyday Productivity & Utilities'
  | 'Personal Finance & Budgeting'
  | 'Health, Fitness & Habit Apps'
  | 'Creative, Audio & Media Tools'
  | 'Education & Study Helpers'
  | '2D & Indie Games'
  | 'Multiplayer & Board Games'
  | 'Home Automation & IoT';

export type DomainGroupId = 'dev_tools' | 'everyday_games';

export type ProgrammingLanguage =
  | 'TypeScript'
  | 'Python'
  | 'JavaScript'
  | 'Go'
  | 'Swift'
  | 'Kotlin'
  | 'C#'
  | 'Java'
  | 'Rust'
  | 'Ruby'
  | 'PHP'
  | 'Dart'
  | 'Elixir'
  | 'Lua'
  | 'GDScript'
  | 'C++'
  | 'Any Language';

export type ProjectGoal = 'Learning' | 'Portfolio' | 'Interview Prep' | 'Real-World Tool';

export type DomainChoice = DomainCategory | 'Any Domain';

export type IdeaCount = number;

export interface IdeaSketch {
  id: string;
  title: string;
  pitch: string;
  whyItFits: string;
  estimatedHours: string;
  tags: string[];
  language: ProgrammingLanguage;
  domain: DomainCategory;
  complexity: ComplexityLevel;
  goal: ProjectGoal;
}

export interface GenerateIdeasRequest {
  language: ProgrammingLanguage;
  complexity: ComplexityLevel;
  domain: DomainChoice;
  goal: ProjectGoal;
  count: IdeaCount;
  avoidTitles: string[];
  model?: string;
}

export interface TechStackConfig {
  language: string;
  framework?: string;
  database?: string;
  protocols: string[];
  libraries: string[];
}

export interface MvpPhase {
  phase: string;
  name: string;
  duration: string;
  goals: string[];
  deliverables: string[];
}

export interface TechnicalChallenge {
  title: string;
  description: string;
  solutionHint: string;
}

export type ChatRole =
  | 'product_strategist'
  | 'tech_lead'
  | 'code_reviewer'
  | 'launch_coach';

export interface IdeaItem {
  id: string;
  title: string;
  tagline: string;
  language: ProgrammingLanguage;
  domain: DomainCategory;
  complexity: ComplexityLevel;
  estimatedHours: string;
  problemStatement: string;
  coreArchitecture: string;
  techStack: TechStackConfig;
  architectureFlow: string[];
  keyChallenges: TechnicalChallenge[];
  mvpPhases: MvpPhase[];
  learningOutcomes: string[];
  interviewTalkingPoints: string[];
  tags: string[];
  isBookmarked?: boolean;
  isDraft?: boolean;
  goal?: ProjectGoal;
  milestoneProgress?: Record<string, boolean>;
  createdAt: string;
  codeSnippet?: {
    filename: string;
    language: string;
    code: string;
  };
  sqlSchema?: string;
  dockerCompose?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model' | 'system';
  content: string;
  timestamp: string;
  modelUsed?: string;
  isError?: boolean;
}

export type CatalogImportMode = 'merge' | 'append' | 'replace';

export interface CatalogImportPayload {
  mode: CatalogImportMode;
  ideas: Partial<IdeaItem>[];
}

export interface CatalogImportResult {
  success: boolean;
  importedCount: number;
  addedCount: number;
  updatedCount: number;
  totalCatalogCount: number;
  ideas: IdeaItem[];
  mode: CatalogImportMode;
}

export interface CatalogValidationSummary {
  isValid: boolean;
  errors: string[];
  parsedIdeas: IdeaItem[];
  fullSpecsCount: number;
  draftsCount: number;
  languages: string[];
  duplicateCount: number;
}
