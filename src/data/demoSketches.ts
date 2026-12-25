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
  Learning: 'Teaches core concepts you can build up one piece at a time.',
  Portfolio: 'Produces a visible, demo-able result that stands out on a portfolio.',
  'Interview Prep': 'Touches classic design trade-offs that come up in technical interviews.',
  'Real-World Tool': 'Solves a real problem you could use day to day once it is built.',
};

// Hand-written ideas used when no Gemini key is configured. Keep three or more per domain.
export const DEMO_SKETCH_POOL: DemoSketchSeed[] = [
  // CLI & DevTools
  { title: 'Git Time Machine', pitch: "A TUI that replays a repository's history as an animated timeline of file churn, authorship, and hotspots.", estimatedHours: '15-25 hours', tags: ['TUI', 'Git', 'Visualization'], domain: 'CLI & DevTools', languages: ['Rust', 'Go', 'Python'] },
  { title: 'Shell History Miner', pitch: 'Mines your shell history to suggest aliases, detect repeated command chains, and generate scripts for them.', estimatedHours: '10-20 hours', tags: ['CLI', 'Automation', 'Text Mining'], domain: 'CLI & DevTools', languages: ['Python', 'Go', 'Rust'] },
  { title: 'Dotfile Drift Detector', pitch: 'Compares dotfiles across machines over SSH and shows a three-way diff with one-key sync.', estimatedHours: '15-20 hours', tags: ['SSH', 'Diffing', 'Config'], domain: 'CLI & DevTools', languages: ['Go', 'Rust', 'Python'] },
  // Distributed Systems
  { title: 'Gossip-Powered Feature Flags', pitch: 'A feature-flag service whose nodes converge through a SWIM-style gossip protocol instead of a central database.', estimatedHours: '30-45 hours', tags: ['Gossip', 'SWIM', 'Eventual Consistency'], domain: 'Distributed Systems', languages: ['Go', 'Rust', 'Elixir'] },
  { title: 'Raft Playground', pitch: 'A Raft implementation with a web visualizer that lets you partition nodes and watch leader elections live.', estimatedHours: '35-50 hours', tags: ['Raft', 'Consensus', 'Visualization'], domain: 'Distributed Systems', languages: ['Go', 'Rust', 'TypeScript'] },
  { title: 'Distributed Rate Limiter', pitch: 'A sliding-window rate limiter shared across instances with CRDT counters and no single point of failure.', estimatedHours: '25-35 hours', tags: ['CRDT', 'Rate Limiting', 'Resilience'], domain: 'Distributed Systems', languages: ['Go', 'Rust', 'Kotlin'] },
  // Compilers & Interpreters
  { title: 'Regex-to-WASM Compiler', pitch: "Compiles regular expressions into DFAs and emits WebAssembly matchers you can benchmark against the browser's engine.", estimatedHours: '25-40 hours', tags: ['Automata', 'WebAssembly', 'Codegen'], domain: 'Compilers & Interpreters', languages: ['Rust', 'Zig', 'TypeScript'] },
  { title: 'Spreadsheet Formula Engine', pitch: 'A parser and evaluator for spreadsheet formulas with dependency tracking and incremental recalculation.', estimatedHours: '20-30 hours', tags: ['Parsing', 'Dependency Graph', 'Evaluation'], domain: 'Compilers & Interpreters', languages: ['TypeScript', 'Rust', 'Haskell'] },
  { title: 'Tiny Lisp with a Debugger', pitch: 'A small Lisp interpreter with a step debugger, call-stack viewer, and time-travel through evaluation.', estimatedHours: '20-35 hours', tags: ['Interpreter', 'Lisp', 'Debugging'], domain: 'Compilers & Interpreters', languages: ['Haskell', 'Python', 'Rust'] },
  // Networking Protocols
  { title: 'DNS Resolver from Scratch', pitch: 'A recursive DNS resolver that walks from the root servers, caches answers, and explains each hop.', estimatedHours: '20-30 hours', tags: ['DNS', 'UDP', 'Caching'], domain: 'Networking Protocols', languages: ['Go', 'Rust', 'Zig'] },
  { title: 'LAN Chat over Multicast', pitch: 'Serverless chat for a local network using UDP multicast discovery and end-to-end encrypted rooms.', estimatedHours: '15-25 hours', tags: ['Multicast', 'UDP', 'P2P'], domain: 'Networking Protocols', languages: ['Go', 'Rust', 'Elixir'] },
  { title: 'HTTP/1.1 Server Kata', pitch: 'A from-scratch HTTP/1.1 server with keep-alive, chunked encoding, and a conformance test suite.', estimatedHours: '15-25 hours', tags: ['HTTP', 'TCP', 'Testing'], domain: 'Networking Protocols', languages: ['C++', 'Zig', 'Go'] },
  // AI Agents & MCP
  { title: 'Repo Q&A MCP Server', pitch: 'An MCP server that indexes a codebase and exposes tools for symbol lookup, call graphs, and test discovery.', estimatedHours: '20-30 hours', tags: ['MCP', 'Code Search', 'Tooling'], domain: 'AI Agents & MCP', languages: ['Python', 'TypeScript', 'Go'] },
  { title: 'Agent Eval Harness', pitch: 'A harness that replays recorded tasks against an AI agent and scores tool usage, cost, and correctness.', estimatedHours: '25-35 hours', tags: ['Evaluation', 'Agents', 'Benchmarking'], domain: 'AI Agents & MCP', languages: ['Python', 'TypeScript'] },
  { title: 'Local RAG Notebook', pitch: 'Turns a folder of notes into a local retrieval-augmented assistant with citations back to the source lines.', estimatedHours: '20-30 hours', tags: ['RAG', 'Embeddings', 'Local-First'], domain: 'AI Agents & MCP', languages: ['Python', 'Rust', 'TypeScript'] },
  // Database Engines
  { title: 'Append-Only KV Store', pitch: 'A Bitcask-style key-value store with an in-memory index, crash recovery, and background compaction.', estimatedHours: '25-35 hours', tags: ['Storage', 'WAL', 'Compaction'], domain: 'Database Engines', languages: ['Rust', 'Go', 'C++', 'Zig'] },
  { title: 'SQL Query Visualizer', pitch: 'Parses SQL, builds a logical plan, and animates how rows flow through joins and filters.', estimatedHours: '20-30 hours', tags: ['SQL', 'Query Planning', 'Visualization'], domain: 'Database Engines', languages: ['TypeScript', 'Python', 'Kotlin'] },
  { title: 'Time-Series Mini Engine', pitch: 'A columnar time-series store with Gorilla compression and downsampling queries.', estimatedHours: '30-45 hours', tags: ['Time Series', 'Compression', 'Columnar'], domain: 'Database Engines', languages: ['Rust', 'Go', 'C++'] },
  // Security & Cryptography
  { title: 'Password Vault CLI', pitch: 'A local-first password vault using Argon2 key derivation, authenticated encryption, and Git-based sync.', estimatedHours: '20-30 hours', tags: ['Cryptography', 'Argon2', 'CLI'], domain: 'Security & Cryptography', languages: ['Rust', 'Go', 'Python'] },
  { title: 'Supply-Chain Auditor', pitch: 'Scans lockfiles, checks packages against advisories, and flags suspicious install scripts.', estimatedHours: '15-25 hours', tags: ['Supply Chain', 'SBOM', 'Static Analysis'], domain: 'Security & Cryptography', languages: ['Go', 'Python', 'TypeScript'] },
  { title: 'TOTP Authenticator Service', pitch: 'An RFC 6238 TOTP service with QR-code enrollment and rate-limited verification.', estimatedHours: '10-20 hours', tags: ['TOTP', '2FA', 'RFC 6238'], domain: 'Security & Cryptography', languages: ['Go', 'Kotlin', 'TypeScript', 'Python'] },
  // Real-Time & Streaming
  { title: 'Collaborative Whiteboard', pitch: 'A multiplayer whiteboard that syncs strokes with CRDTs and keeps working offline.', estimatedHours: '25-40 hours', tags: ['CRDT', 'WebSockets', 'Offline'], domain: 'Real-Time & Streaming', languages: ['TypeScript', 'Elixir', 'Rust'] },
  { title: 'Live Log Tail Dashboard', pitch: 'Streams logs from many services, parses them on the fly, and highlights anomalies in a browser dashboard.', estimatedHours: '20-30 hours', tags: ['Streaming', 'Log Parsing', 'WebSockets'], domain: 'Real-Time & Streaming', languages: ['Go', 'Elixir', 'TypeScript'] },
  { title: 'Market Data Replay Engine', pitch: 'Replays historical market data as a real-time stream with backpressure and configurable speed.', estimatedHours: '20-30 hours', tags: ['Backpressure', 'Event Streams', 'Replay'], domain: 'Real-Time & Streaming', languages: ['Rust', 'Kotlin', 'Go'] },
  // Systems & OS / eBPF
  { title: 'Process Tree Profiler', pitch: 'Uses eBPF to trace process spawns and file opens, then renders a live tree of what each command touched.', estimatedHours: '30-45 hours', tags: ['eBPF', 'Tracing', 'Linux'], domain: 'Systems & OS / eBPF', languages: ['Rust', 'Go', 'C++'] },
  { title: 'Green Thread Scheduler', pitch: 'A green-thread library with a work-stealing scheduler and benchmarks against OS threads.', estimatedHours: '25-40 hours', tags: ['Scheduling', 'Concurrency', 'Benchmarks'], domain: 'Systems & OS / eBPF', languages: ['C++', 'Zig', 'Rust'] },
  { title: 'Container from Scratch', pitch: 'A minimal container runtime built from namespaces, cgroups, and an overlay filesystem.', estimatedHours: '30-40 hours', tags: ['Namespaces', 'cgroups', 'Linux'], domain: 'Systems & OS / eBPF', languages: ['Go', 'Rust', 'C++'] },
  // Full-Stack Architecture
  { title: 'Habit Pattern Coach', pitch: 'A habit tracker that detects streak-breaking patterns and suggests realistic schedule changes.', estimatedHours: '15-25 hours', tags: ['Full-Stack', 'Analytics', 'UX'], domain: 'Full-Stack Architecture', languages: ['TypeScript', 'Kotlin', 'Swift', 'Python', 'Ruby'] },
  { title: 'Self-Hosted Link Shortener', pitch: 'A link shortener with click analytics, QR codes, and an admin dashboard, deployable with one command.', estimatedHours: '10-20 hours', tags: ['Web', 'Analytics', 'Docker'], domain: 'Full-Stack Architecture', languages: ['Go', 'TypeScript', 'Python', 'Elixir', 'PHP'] },
  { title: 'Open Source Issue Matchmaker', pitch: 'Matches developers with beginner-friendly issues using their GitHub activity and preferred languages.', estimatedHours: '20-30 hours', tags: ['GitHub API', 'Recommendations', 'Full-Stack'], domain: 'Full-Stack Architecture', languages: ['TypeScript', 'Python', 'Kotlin', 'Java'] },
  // 2D & Indie Games
  { title: 'Procedural Dungeon Roguelike', pitch: 'A turn-based dungeon crawler with BSP room generation, line-of-sight fog of war, and deterministic daily seeds.', estimatedHours: '25-40 hours', tags: ['Roguelike', 'Procedural Gen', '2D Game'], domain: '2D & Indie Games', languages: ['GDScript', 'C#', 'Lua', 'Rust', 'Python'] },
  { title: 'Rhythm Tap Beat Lab', pitch: 'A 2D rhythm game with audio beat detection, a built-in chart editor, and millisecond hit-timing feedback.', estimatedHours: '20-35 hours', tags: ['Rhythm', 'Audio Sync', 'Level Editor'], domain: '2D & Indie Games', languages: ['GDScript', 'C#', 'TypeScript', 'JavaScript'] },
  { title: 'Physics Sand & Alchemy Toy', pitch: 'A falling-sand cellular automaton where water, fire, steam, and circuits react in real time on a pixel grid.', estimatedHours: '15-25 hours', tags: ['Cellular Automata', 'Simulation', 'Pixel Art'], domain: '2D & Indie Games', languages: ['C++', 'C', 'Rust', 'JavaScript', 'Lua'] },
  // Multiplayer & Board Games
  { title: 'Async Correspondence Chess Club', pitch: 'A turn-based chess & variant server with Elo ratings, move validation, PGN replay, and push turn reminders.', estimatedHours: '25-40 hours', tags: ['Chess', 'Elo', 'Turn-Based'], domain: 'Multiplayer & Board Games', languages: ['TypeScript', 'Elixir', 'Go', 'Java', 'C#'] },
  { title: 'Couch Co-op Party Trivia', pitch: 'A jackbox-style trivia and drawing game where phones join a room code on the TV screen over WebSockets.', estimatedHours: '20-30 hours', tags: ['Party Game', 'WebSockets', 'Room Codes'], domain: 'Multiplayer & Board Games', languages: ['TypeScript', 'JavaScript', 'Elixir', 'Python'] },
  { title: 'Tactical Hex Board Skirmish', pitch: 'A networked 2-player hex strategy game with fog of war, replay scrubbing, and an optional heuristic AI bot.', estimatedHours: '30-45 hours', tags: ['Hex Grid', 'Strategy', 'Game AI'], domain: 'Multiplayer & Board Games', languages: ['C#', 'GDScript', 'TypeScript', 'Rust', 'Java'] },
  // Everyday Productivity & Utilities
  { title: 'Smart Clipboard & Snippet Vault', pitch: 'A searchable local clipboard history tool with regex redaction for secrets, pinned templates, and quick paste hotkeys.', estimatedHours: '15-25 hours', tags: ['Clipboard', 'Desktop Tool', 'Shortcuts'], domain: 'Everyday Productivity & Utilities', languages: ['Swift', 'Rust', 'C#', 'Python', 'TypeScript'] },
  { title: 'Smart Grocery & Pantry Planner', pitch: 'Tracks pantry staples, flags expiring ingredients, and turns weekly meal ideas into aisle-sorted shopping lists.', estimatedHours: '15-25 hours', tags: ['Meal Planning', 'Offline-First', 'Utility'], domain: 'Everyday Productivity & Utilities', languages: ['Dart', 'TypeScript', 'Swift', 'Kotlin', 'Ruby'] },
  { title: 'Focus Session & Distraction Log', pitch: 'A Pomodoro timer that logs interruption reasons, blocks chosen sites during deep work, and charts peak focus hours.', estimatedHours: '12-20 hours', tags: ['Focus', 'Time Tracking', 'Productivity'], domain: 'Everyday Productivity & Utilities', languages: ['TypeScript', 'JavaScript', 'Swift', 'Dart', 'Python'] },
  // Personal Finance & Budgeting
  { title: 'Envelope Budget & Receipt Scanner', pitch: 'A zero-based envelope budget app that imports bank CSVs, auto-categorizes merchants, and forecasts monthly cash flow.', estimatedHours: '20-30 hours', tags: ['Budgeting', 'CSV Import', 'Local-First'], domain: 'Personal Finance & Budgeting', languages: ['TypeScript', 'Python', 'Ruby', 'PHP', 'Dart'] },
  { title: 'Subscription & Recurring Bill Radar', pitch: 'Detects recurring charges, alerts before free trials renew, and calculates true annual cost per category.', estimatedHours: '12-20 hours', tags: ['Bills', 'Alerts', 'Personal Finance'], domain: 'Personal Finance & Budgeting', languages: ['TypeScript', 'JavaScript', 'Swift', 'Kotlin', 'Python'] },
  { title: 'Fair Shared-Expense Splitter', pitch: 'Splits trip and roommate expenses with weighted shares, multi-currency conversion, and minimum-transfer settlement math.', estimatedHours: '15-25 hours', tags: ['Graph Settlement', 'Currency', 'Everyday App'], domain: 'Personal Finance & Budgeting', languages: ['TypeScript', 'Dart', 'Go', 'Java', 'Kotlin'] },
  // Health, Fitness & Habit Apps
  { title: 'Adaptive Strength Workout Log', pitch: 'Logs sets, reps, and RPE, auto-calculates plate loading, and suggests progressive overload targets each session.', estimatedHours: '15-25 hours', tags: ['Fitness', 'Progressive Overload', 'Mobile'], domain: 'Health, Fitness & Habit Apps', languages: ['Dart', 'Swift', 'Kotlin', 'TypeScript'] },
  { title: 'Sleep & Caffeine Correlation Diary', pitch: 'Pairs quick daily logs of sleep quality, caffeine timing, and exercise to highlight personal energy patterns.', estimatedHours: '15-20 hours', tags: ['Wellness', 'Data Viz', 'Personal Analytics'], domain: 'Health, Fitness & Habit Apps', languages: ['Python', 'TypeScript', 'Dart', 'Swift'] },
  { title: 'Guided Mobility & Desk Break Coach', pitch: 'Schedules short posture and stretch routines around calendar meetings with voice cues and customizable timers.', estimatedHours: '10-18 hours', tags: ['Mobility', 'Timers', 'Accessibility'], domain: 'Health, Fitness & Habit Apps', languages: ['Swift', 'Dart', 'JavaScript', 'TypeScript'] },
  // Creative, Audio & Media Tools
  { title: 'Browser Chiptune Step Sequencer', pitch: 'A 4-channel retro synth and drum machine with pattern chaining, waveform synthesis, and WAV/MIDI export.', estimatedHours: '20-35 hours', tags: ['Web Audio', 'Synthesizer', 'Music'], domain: 'Creative, Audio & Media Tools', languages: ['TypeScript', 'JavaScript', 'C++', 'Rust'] },
  { title: 'Sprite Sheet & Pixel Palette Studio', pitch: 'A lightweight pixel art editor with onion-skin animation frames, palette swapping, and one-click spritesheet export.', estimatedHours: '20-30 hours', tags: ['Pixel Art', 'Animation', 'Canvas'], domain: 'Creative, Audio & Media Tools', languages: ['TypeScript', 'JavaScript', 'C#', 'GDScript', 'Rust'] },
  { title: 'Podcast Chapter & Clip Cutter', pitch: 'Imports audio files, visualizes waveforms, auto-detects silences, and exports trimmed clips with ID3 chapter markers.', estimatedHours: '20-30 hours', tags: ['Audio', 'Waveform', 'FFmpeg'], domain: 'Creative, Audio & Media Tools', languages: ['Python', 'Rust', 'Go', 'Swift', 'C++'] },
  // Education & Study Helpers
  { title: 'Spaced-Repetition Code Flashcards', pitch: 'An FSRS spaced-repetition deck trainer with syntax-highlighted cards, cloze deletions, and daily review heatmaps.', estimatedHours: '15-25 hours', tags: ['Spaced Repetition', 'Learning', 'Markdown'], domain: 'Education & Study Helpers', languages: ['TypeScript', 'Python', 'Dart', 'Ruby', 'Kotlin'] },
  { title: 'Interactive Algorithm Stepping Lab', pitch: 'Visualizes sorting, pathfinding, and graph algorithms step-by-step with custom maze drawing and pseudocode sync.', estimatedHours: '18-28 hours', tags: ['Algorithms', 'Visualization', 'Education'], domain: 'Education & Study Helpers', languages: ['TypeScript', 'JavaScript', 'Python', 'Java'] },
  { title: 'Language Immersion Reading Companion', pitch: 'Reads EPUB or pasted articles with tap-to-translate popups, frequency highlighting, and instant vocabulary deck export.', estimatedHours: '20-30 hours', tags: ['Languages', 'EPUB', 'Vocabulary'], domain: 'Education & Study Helpers', languages: ['TypeScript', 'Dart', 'Swift', 'Python', 'PHP'] },
  // Home Automation & IoT
  { title: 'Local-First Smart Home Rule Engine', pitch: 'Connects MQTT sensors and smart plugs with a visual trigger-condition-action rule editor that runs entirely on a LAN.', estimatedHours: '25-35 hours', tags: ['MQTT', 'IoT', 'Local-First'], domain: 'Home Automation & IoT', languages: ['Go', 'Python', 'Rust', 'TypeScript', 'Elixir'] },
  { title: 'Plant Care & Soil Moisture Dashboard', pitch: 'Collects microcontroller sensor readings over Wi-Fi, tracks watering schedules, and alerts when light or moisture drops.', estimatedHours: '15-25 hours', tags: ['ESP32', 'Sensors', 'Dashboard'], domain: 'Home Automation & IoT', languages: ['C', 'C++', 'Python', 'JavaScript', 'Lua'] },
  { title: 'Home Energy & Appliance Watt Tracker', pitch: 'Logs smart-plug wattage data, identifies standby power hogs, and estimates monthly utility costs by tariff tier.', estimatedHours: '20-30 hours', tags: ['Energy', 'Time Series', 'Home IoT'], domain: 'Home Automation & IoT', languages: ['Python', 'Go', 'TypeScript', 'C#', 'PHP'] },
];

