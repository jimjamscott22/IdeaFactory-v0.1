import type { DomainCategory, ProgrammingLanguage, ProjectGoal } from '../types/idea';

export interface DemoSketchSeed {
  title: string;
  pitch: string;
  estimatedHours: string;
  tags: string[];
  domain: DomainCategory;
  languages: ProgrammingLanguage[];
}

export const GOAL_REASONS: Record<ProjectGoal, string> = {
  Learning: 'Teaches practical concepts you can build up one piece at a time.',
  Portfolio: 'Produces a visible, demo-able result that stands out on a portfolio.',
  'Interview Prep': 'Highlights realistic API design, state management, and UX trade-offs.',
  'Real-World Tool': 'Solves a genuine problem you could use day to day once it is built.',
};

// Hand-written ideas used when no Gemini key is configured. Keep three or more per domain.
export const DEMO_SKETCH_POOL: DemoSketchSeed[] = [
  // CLI & DevTools
  { title: 'Git Time Machine', pitch: "A terminal UI that replays a repository's history as an animated timeline of file churn, authorship, and hotspots.", estimatedHours: '15-25 hours', tags: ['TUI', 'Git', 'Visualization'], domain: 'CLI & DevTools', languages: ['TypeScript', 'Go', 'Rust', 'Python'] },
  { title: 'Shell History Miner', pitch: 'Mines your shell history to suggest aliases, detect repeated command chains, and generate reusable scripts for them.', estimatedHours: '10-20 hours', tags: ['CLI', 'Automation', 'Productivity'], domain: 'CLI & DevTools', languages: ['Python', 'Go', 'TypeScript', 'Rust'] },
  { title: 'Dotfile Drift Detector', pitch: 'Compares dotfiles and editor configs across machines and shows an interactive diff with one-key sync.', estimatedHours: '15-20 hours', tags: ['CLI', 'Diffing', 'Config'], domain: 'CLI & DevTools', languages: ['Go', 'TypeScript', 'Python', 'Rust'] },

  // Web Apps & SaaS
  { title: 'Self-Hosted Link Shortener', pitch: 'A link shortener with click analytics, QR codes, custom slugs, and a clean admin dashboard deployable in one command.', estimatedHours: '12-20 hours', tags: ['Web App', 'Analytics', 'QR Codes'], domain: 'Web Apps & SaaS', languages: ['TypeScript', 'Go', 'Python', 'Ruby', 'PHP'] },
  { title: 'Open Source Issue Matchmaker', pitch: 'Matches developers with beginner-friendly open-source issues based on their GitHub activity and preferred languages.', estimatedHours: '20-30 hours', tags: ['GitHub API', 'Recommendations', 'Web App'], domain: 'Web Apps & SaaS', languages: ['TypeScript', 'Python', 'JavaScript', 'Kotlin', 'Java'] },
  { title: 'Micro-Changelog & Release Notes Hub', pitch: 'Turns merged PR labels into a clean public product changelog page with RSS feeds and embeddable release widgets.', estimatedHours: '18-28 hours', tags: ['SaaS', 'Markdown', 'GitHub'], domain: 'Web Apps & SaaS', languages: ['TypeScript', 'Ruby', 'Python', 'Go', 'PHP'] },

  // APIs & Integrations
  { title: 'Webhook Inspector & Replay Bench', pitch: 'Captures incoming webhooks locally, validates signatures, and lets you edit and replay payloads against your dev server.', estimatedHours: '15-25 hours', tags: ['Webhooks', 'HTTP', 'DevTools'], domain: 'APIs & Integrations', languages: ['Go', 'TypeScript', 'Python', 'Elixir'] },
  { title: 'OpenAPI Breaking-Change Guard', pitch: 'Diffs two OpenAPI specs in CI, flags breaking endpoint or field changes, and posts a clear migration summary on PRs.', estimatedHours: '15-25 hours', tags: ['OpenAPI', 'CI/CD', 'Contracts'], domain: 'APIs & Integrations', languages: ['TypeScript', 'Go', 'Python', 'Java', 'C#'] },
  { title: 'Unified OAuth & API Token Sandbox', pitch: 'A local developer helper for testing OAuth flows, inspecting JWT claims, and rotating test API credentials cleanly.', estimatedHours: '15-22 hours', tags: ['OAuth', 'JWT', 'API Testing'], domain: 'APIs & Integrations', languages: ['TypeScript', 'Go', 'Python', 'Kotlin'] },

  // AI Tools & Workflows
  { title: 'Codebase Q&A Assistant', pitch: 'Indexes a local project folder and answers architecture and symbol questions with exact file-and-line citations.', estimatedHours: '20-30 hours', tags: ['AI Tools', 'Code Search', 'Local-First'], domain: 'AI Tools & Workflows', languages: ['Python', 'TypeScript', 'Go'] },
  { title: 'Prompt Eval & Diff Harness', pitch: 'Replays test datasets against prompt versions and scores JSON validity, latency, cost, and side-by-side quality.', estimatedHours: '20-30 hours', tags: ['Evaluation', 'Prompts', 'Benchmarking'], domain: 'AI Tools & Workflows', languages: ['Python', 'TypeScript'] },
  { title: 'Local Knowledge Notebook', pitch: 'Turns a folder of Markdown notes and PDFs into a searchable personal research assistant with inline source links.', estimatedHours: '20-30 hours', tags: ['RAG', 'Notes', 'Local-First'], domain: 'AI Tools & Workflows', languages: ['Python', 'TypeScript', 'Swift', 'Rust'] },

  // Data & Visualization
  { title: 'Interactive CSV & JSON Explorer', pitch: 'Loads multi-megabyte CSV or JSON files right in the browser with instant column stats, charts, and SQL-like filters.', estimatedHours: '18-28 hours', tags: ['Data Viz', 'CSV', 'Browser Tool'], domain: 'Data & Visualization', languages: ['TypeScript', 'JavaScript', 'Python'] },
  { title: 'SQL Query Plan Visualizer', pitch: 'Turns EXPLAIN output into an interactive node graph that highlights slow scans, joins, and missing indexes.', estimatedHours: '20-30 hours', tags: ['SQL', 'Visualization', 'DevTools'], domain: 'Data & Visualization', languages: ['TypeScript', 'Python', 'Go', 'Kotlin'] },
  { title: 'Bundle Size Treemap Tracker', pitch: 'Visualizes frontend or package dependency weights across commits as interactive treemaps and alerts on sudden bloat.', estimatedHours: '15-25 hours', tags: ['Treemap', 'Performance', 'CI'], domain: 'Data & Visualization', languages: ['TypeScript', 'JavaScript', 'Go', 'Python'] },

  // Real-Time & Collaborative Apps
  { title: 'Collaborative Whiteboard', pitch: 'A multiplayer canvas that syncs sticky notes and sketches in real time over WebSockets and keeps working offline.', estimatedHours: '25-38 hours', tags: ['Canvas', 'WebSockets', 'Offline'], domain: 'Real-Time & Collaborative Apps', languages: ['TypeScript', 'JavaScript', 'Elixir'] },
  { title: 'Live Log Tail Dashboard', pitch: 'Streams logs from multiple local dev services into one filterable browser view with regex highlights and bookmarks.', estimatedHours: '18-28 hours', tags: ['Streaming', 'Logs', 'DevTools'], domain: 'Real-Time & Collaborative Apps', languages: ['Go', 'TypeScript', 'Elixir', 'Python'] },
  { title: 'Team Planning Poker Room', pitch: 'A zero-signup real-time estimation room with instant room links, simultaneous card reveals, and Jira/CSV export.', estimatedHours: '12-20 hours', tags: ['WebSockets', 'Team Tool', 'Real-Time'], domain: 'Real-Time & Collaborative Apps', languages: ['TypeScript', 'JavaScript', 'Elixir', 'Go'] },

  // Browser Extensions & Plugins
  { title: 'Tab Workspace & Session Switcher', pitch: 'Groups browser tabs by project context, suspends idle tabs to save memory, and lets you switch workspaces via hotkey.', estimatedHours: '12-20 hours', tags: ['Browser Extension', 'Productivity', 'Hotkeys'], domain: 'Browser Extensions & Plugins', languages: ['TypeScript', 'JavaScript'] },
  { title: 'GitHub PR Review Checklist Overlay', pitch: 'A browser extension that adds file-type review checklists, keyboard navigation, and quick diff filters directly on PR pages.', estimatedHours: '15-22 hours', tags: ['Extension', 'GitHub', 'Code Review'], domain: 'Browser Extensions & Plugins', languages: ['TypeScript', 'JavaScript'] },
  { title: 'CSS Inspector & Design Token Copier', pitch: 'Hover over any element on a webpage to inspect spacing, typography, and contrast ratios and copy Tailwind or CSS tokens.', estimatedHours: '15-25 hours', tags: ['CSS', 'Design Tools', 'Extension'], domain: 'Browser Extensions & Plugins', languages: ['TypeScript', 'JavaScript'] },

  // Automation & Scripting
  { title: 'Smart Folder & Screenshot Organizer', pitch: 'Watches Downloads and Desktop folders, extracts text/dates from receipts or screenshots, and files them cleanly by rule.', estimatedHours: '12-20 hours', tags: ['Automation', 'Files', 'Desktop'], domain: 'Automation & Scripting', languages: ['Python', 'Swift', 'Go', 'TypeScript'] },
  { title: 'PR & Issue Triage Bot', pitch: 'Automates repository labeling, stale-issue nudges, and contributor welcome guides from a simple YAML rules file.', estimatedHours: '15-25 hours', tags: ['GitHub Actions', 'Bots', 'Workflow'], domain: 'Automation & Scripting', languages: ['TypeScript', 'Python', 'Go', 'Ruby'] },
  { title: 'Personal RSS-to-Digest Builder', pitch: 'Fetches chosen blogs, release feeds, and newsletters on a schedule and compiles a clean distraction-free weekend digest.', estimatedHours: '12-18 hours', tags: ['RSS', 'Scripting', 'Digest'], domain: 'Automation & Scripting', languages: ['Python', 'Go', 'TypeScript', 'Ruby', 'PHP'] },

  // Everyday Productivity & Utilities
  { title: 'Smart Clipboard & Snippet Vault', pitch: 'A searchable local clipboard history tool with regex redaction for secrets, pinned templates, and quick paste hotkeys.', estimatedHours: '15-25 hours', tags: ['Clipboard', 'Desktop Tool', 'Shortcuts'], domain: 'Everyday Productivity & Utilities', languages: ['Swift', 'TypeScript', 'C#', 'Python', 'Rust'] },
  { title: 'Smart Grocery & Pantry Planner', pitch: 'Tracks pantry staples, flags expiring ingredients, and turns weekly meal ideas into aisle-sorted shopping lists.', estimatedHours: '15-25 hours', tags: ['Meal Planning', 'Offline-First', 'Utility'], domain: 'Everyday Productivity & Utilities', languages: ['Dart', 'TypeScript', 'Swift', 'Kotlin', 'Ruby'] },
  { title: 'Focus Session & Distraction Log', pitch: 'A Pomodoro timer that logs interruption reasons, blocks chosen sites during deep work, and charts peak focus hours.', estimatedHours: '12-20 hours', tags: ['Focus', 'Time Tracking', 'Productivity'], domain: 'Everyday Productivity & Utilities', languages: ['TypeScript', 'JavaScript', 'Swift', 'Dart', 'Python'] },

  // Personal Finance & Budgeting
  { title: 'Envelope Budget & Receipt Scanner', pitch: 'A zero-based envelope budget app that imports bank CSVs, auto-categorizes merchants, and forecasts monthly cash flow.', estimatedHours: '20-30 hours', tags: ['Budgeting', 'CSV Import', 'Local-First'], domain: 'Personal Finance & Budgeting', languages: ['TypeScript', 'Python', 'Ruby', 'PHP', 'Dart'] },
  { title: 'Subscription & Recurring Bill Radar', pitch: 'Detects recurring charges, alerts before free trials renew, and calculates true annual cost per category.', estimatedHours: '12-20 hours', tags: ['Bills', 'Alerts', 'Personal Finance'], domain: 'Personal Finance & Budgeting', languages: ['TypeScript', 'JavaScript', 'Swift', 'Kotlin', 'Python'] },
  { title: 'Fair Shared-Expense Splitter', pitch: 'Splits trip and roommate expenses with weighted shares, multi-currency conversion, and minimum-transfer settlement math.', estimatedHours: '15-25 hours', tags: ['Settlement', 'Currency', 'Everyday App'], domain: 'Personal Finance & Budgeting', languages: ['TypeScript', 'Dart', 'Go', 'Java', 'Kotlin'] },

  // Health, Fitness & Habit Apps
  { title: 'Adaptive Strength Workout Log', pitch: 'Logs sets, reps, and RPE, auto-calculates plate loading, and suggests progressive overload targets each session.', estimatedHours: '15-25 hours', tags: ['Fitness', 'Progressive Overload', 'Mobile'], domain: 'Health, Fitness & Habit Apps', languages: ['Dart', 'Swift', 'Kotlin', 'TypeScript'] },
  { title: 'Sleep & Caffeine Correlation Diary', pitch: 'Pairs quick daily logs of sleep quality, caffeine timing, and exercise to highlight personal energy patterns.', estimatedHours: '15-20 hours', tags: ['Wellness', 'Data Viz', 'Personal Analytics'], domain: 'Health, Fitness & Habit Apps', languages: ['Python', 'TypeScript', 'Dart', 'Swift'] },
  { title: 'Guided Mobility & Desk Break Coach', pitch: 'Schedules short posture and stretch routines around calendar meetings with voice cues and customizable timers.', estimatedHours: '10-18 hours', tags: ['Mobility', 'Timers', 'Accessibility'], domain: 'Health, Fitness & Habit Apps', languages: ['Swift', 'Dart', 'JavaScript', 'TypeScript'] },

  // Creative, Audio & Media Tools
  { title: 'Browser Chiptune Step Sequencer', pitch: 'A 4-channel retro synth and drum machine with pattern chaining, waveform synthesis, and WAV/MIDI export.', estimatedHours: '20-35 hours', tags: ['Web Audio', 'Synthesizer', 'Music'], domain: 'Creative, Audio & Media Tools', languages: ['TypeScript', 'JavaScript', 'C++', 'Rust'] },
  { title: 'Sprite Sheet & Pixel Palette Studio', pitch: 'A lightweight pixel art editor with onion-skin animation frames, palette swapping, and one-click spritesheet export.', estimatedHours: '20-30 hours', tags: ['Pixel Art', 'Animation', 'Canvas'], domain: 'Creative, Audio & Media Tools', languages: ['TypeScript', 'JavaScript', 'C#', 'GDScript'] },
  { title: 'Podcast Chapter & Clip Cutter', pitch: 'Imports audio files, visualizes waveforms, auto-detects silences, and exports trimmed clips with ID3 chapter markers.', estimatedHours: '20-30 hours', tags: ['Audio', 'Waveform', 'FFmpeg'], domain: 'Creative, Audio & Media Tools', languages: ['Python', 'Go', 'Swift', 'TypeScript', 'C++'] },

  // Education & Study Helpers
  { title: 'Spaced-Repetition Code Flashcards', pitch: 'An FSRS spaced-repetition deck trainer with syntax-highlighted cards, cloze deletions, and daily review heatmaps.', estimatedHours: '15-25 hours', tags: ['Spaced Repetition', 'Learning', 'Markdown'], domain: 'Education & Study Helpers', languages: ['TypeScript', 'Python', 'Dart', 'Ruby', 'Kotlin'] },
  { title: 'Interactive Algorithm Stepping Lab', pitch: 'Visualizes sorting, pathfinding, and graph algorithms step-by-step with custom maze drawing and pseudocode sync.', estimatedHours: '18-28 hours', tags: ['Algorithms', 'Visualization', 'Education'], domain: 'Education & Study Helpers', languages: ['TypeScript', 'JavaScript', 'Python', 'Java'] },
  { title: 'Language Immersion Reading Companion', pitch: 'Reads EPUB or pasted articles with tap-to-translate popups, frequency highlighting, and instant vocabulary deck export.', estimatedHours: '20-30 hours', tags: ['Languages', 'EPUB', 'Vocabulary'], domain: 'Education & Study Helpers', languages: ['TypeScript', 'Dart', 'Swift', 'Python', 'PHP'] },

  // 2D & Indie Games
  { title: 'Procedural Dungeon Roguelike', pitch: 'A turn-based dungeon crawler with room generation, line-of-sight fog of war, and deterministic daily seeds.', estimatedHours: '25-40 hours', tags: ['Roguelike', 'Procedural Gen', '2D Game'], domain: '2D & Indie Games', languages: ['GDScript', 'C#', 'Lua', 'Python', 'TypeScript'] },
  { title: 'Rhythm Tap Beat Lab', pitch: 'A 2D rhythm game with audio beat detection, a built-in chart editor, and millisecond hit-timing feedback.', estimatedHours: '20-35 hours', tags: ['Rhythm', 'Audio Sync', 'Level Editor'], domain: '2D & Indie Games', languages: ['GDScript', 'C#', 'TypeScript', 'JavaScript'] },
  { title: 'Physics Sand & Alchemy Toy', pitch: 'A falling-sand cellular automaton where water, fire, steam, and circuits react in real time on a pixel grid.', estimatedHours: '15-25 hours', tags: ['Cellular Automata', 'Simulation', 'Pixel Art'], domain: '2D & Indie Games', languages: ['JavaScript', 'TypeScript', 'Lua', 'C++', 'Rust'] },

  // Multiplayer & Board Games
  { title: 'Async Correspondence Chess Club', pitch: 'A turn-based chess & variant server with Elo ratings, move validation, PGN replay, and turn reminders.', estimatedHours: '25-40 hours', tags: ['Chess', 'Elo', 'Turn-Based'], domain: 'Multiplayer & Board Games', languages: ['TypeScript', 'Elixir', 'Go', 'Java', 'C#'] },
  { title: 'Couch Co-op Party Trivia', pitch: 'A living-room trivia and drawing game where phones join a room code on the TV screen over WebSockets.', estimatedHours: '20-30 hours', tags: ['Party Game', 'WebSockets', 'Room Codes'], domain: 'Multiplayer & Board Games', languages: ['TypeScript', 'JavaScript', 'Elixir', 'Python'] },
  { title: 'Tactical Hex Board Skirmish', pitch: 'A networked 2-player hex strategy game with fog of war, replay scrubbing, and an optional AI bot.', estimatedHours: '30-45 hours', tags: ['Hex Grid', 'Strategy', 'Game AI'], domain: 'Multiplayer & Board Games', languages: ['C#', 'GDScript', 'TypeScript', 'Java', 'Rust'] },

  // Home Automation & IoT
  { title: 'Local-First Smart Home Rule Engine', pitch: 'Connects MQTT sensors and smart plugs with a visual trigger-condition-action rule editor that runs entirely on your LAN.', estimatedHours: '25-35 hours', tags: ['MQTT', 'IoT', 'Local-First'], domain: 'Home Automation & IoT', languages: ['Go', 'Python', 'TypeScript', 'Elixir'] },
  { title: 'Plant Care & Soil Moisture Dashboard', pitch: 'Collects sensor readings over Wi-Fi, tracks watering schedules, and alerts when light or moisture drops.', estimatedHours: '15-25 hours', tags: ['Sensors', 'Dashboard', 'Home IoT'], domain: 'Home Automation & IoT', languages: ['Python', 'JavaScript', 'TypeScript', 'Lua', 'C++'] },
  { title: 'Home Energy & Appliance Watt Tracker', pitch: 'Logs smart-plug wattage data, spots standby power hogs, and estimates monthly utility costs by tariff tier.', estimatedHours: '20-30 hours', tags: ['Energy', 'Charts', 'Home IoT'], domain: 'Home Automation & IoT', languages: ['Python', 'Go', 'TypeScript', 'C#', 'PHP'] },
];
