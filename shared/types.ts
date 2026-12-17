import { z } from 'zod';
export const literatureFiltersSchema = z.object({
  fromYear: z.number().int().min(1800).max(2100).optional(),
  toYear: z.number().int().min(1800).max(2100).optional(),
  limit: z.number().int().min(1).max(50).default(20),
});
export type LiteratureFilters = z.input<typeof literatureFiltersSchema>;
export const providerSchema = z.object({
  id: z.string().min(1).max(100),
  name: z.string().min(1).max(100),
  kind: z.enum(['openai', 'anthropic', 'ollama', 'codex-cli', 'claude-cli']),
  baseUrl: z.string().max(2000),
  model: z.string().max(200),
  apiKey: z.string().max(4000).optional(),
  hasKey: z.boolean().optional(),
  vision: z.boolean().default(false),
  cliPath: z.string().max(1000).optional(),
});
export type Provider = z.infer<typeof providerSchema>;
export const externalServerSchema = z.object({
  id: z.string().min(1).max(100),
  name: z.string().min(1).max(100),
  command: z.string().min(1).max(1000),
  args: z.array(z.string().max(2000)).max(50),
});
export type ExternalServer = z.infer<typeof externalServerSchema>;
export type ExternalTool = {
  server: string;
  serverName: string;
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
};
export type ApprovalForm = {
  message: string;
  schema: {
    type: 'object';
    properties: Record<
      string,
      {
        type?: string;
        title?: string;
        description?: string;
        enum?: unknown[];
        default?: unknown;
        items?: unknown;
      }
    >;
    required?: string[];
  };
};
export const settingsSchema = z.object({
  locale: z.enum(['en', 'zh-CN', 'ja', 'de', 'es', 'fr']).default('en'),
  providers: z.array(providerSchema).max(30),
  externalServers: z.array(externalServerSchema).max(20).default([]),
  activeProviderId: z.string(),
  workspace: z.string(),
  approvalMode: z.enum(['review', 'workspace', 'session']).default('review'),
  maxSteps: z.number().int().min(1).max(50).default(12),
  desktopEnabled: z.boolean().default(false),
  observeDesktop: z.boolean().default(false),
  displayId: z.string().default(''),
  voice: z.object({
    mode: z.enum(['api', 'local', 'browser']).default('api'),
    baseUrl: z.string().default('http://127.0.0.1:8000/v1'),
    model: z.string().default('whisper-1'),
    apiKey: z.string().optional(),
    hasKey: z.boolean().optional(),
    language: z.string().default('auto'),
    wakeWord: z.string().default(''),
    autoSubmit: z.boolean().default(false),
    speak: z.boolean().default(false),
    localModel: z.string().default('small'),
    vocabulary: z.string().max(2000).default(''),
  }),
});
export type Settings = z.infer<typeof settingsSchema>;
export type Frame = {
  dataUrl: string;
  width: number;
  height: number;
  source: 'browser' | 'desktop';
  capturedAt: number;
  displayId?: string;
  cursor?: { x: number; y: number };
};
export const toolNames = [
  'software_check',
  'external_mcp_action',
  'literature_search',
  'read_document',
  'download_paper',
  'read_file',
  'list_files',
  'write_file',
  'plot_csv',
  'browser_open',
  'browser_read',
  'browser_click',
  'browser_type',
  'browser_key',
  'browser_scroll',
  'desktop_observe',
  'desktop_click',
  'desktop_type',
  'desktop_key',
  'desktop_scroll',
  'annotate',
  'run_recipe',
  'watch_file',
  'image_generate',
] as const;
export const actionSchema = z.object({
  tool: z.enum(toolNames),
  args: z.record(z.string(), z.unknown()).default({}),
  reason: z.string().max(2000).default(''),
});
export type Action = z.infer<typeof actionSchema>;
export const decisionSchema = z.object({
  message: z.string().max(30000),
  action: actionSchema.nullable(),
  done: z.boolean(),
});
export type Decision = z.infer<typeof decisionSchema>;
export type Paper = {
  id: string;
  title: string;
  authors: string[];
  year: number | null;
  doi?: string;
  pdfUrl?: string;
  publicationType?: string;
  venue?: string;
  volume?: string;
  issue?: string;
  pages?: string;
  publisher?: string;
  authorNames?: { given?: string; family?: string; literal?: string }[];
  url: string;
  abstract?: string;
  source: 'Crossref' | 'arXiv';
  savedAt?: number;
};
export type RunEvent = {
  id: string;
  at: number;
  type: 'user' | 'assistant' | 'tool' | 'error' | 'approval' | 'status' | 'artifact' | 'monitor';
  text: string;
  action?: Action;
  data?: unknown;
};
export type RunState = {
  id: string;
  status: 'idle' | 'running' | 'review' | 'stopped' | 'done' | 'error';
  events: RunEvent[];
  pending?: { id: string; action: Action; form?: ApprovalForm };
  startedAt?: number;
  finishedAt?: number;
};
export type SessionSummary = {
  id: string;
  title: string;
  workspace: string;
  updatedAt: number;
  eventCount: number;
};
export type Artifact = { name: string; path: string; size: number; modified: number; preview?: string };
export type Monitor = {
  id: string;
  path: string;
  interval: number;
  active: boolean;
  lastChanged?: number;
  lastText?: string;
  instruction: string;
};
export type Diagnostic = { name: string; status: 'ok' | 'warning' | 'error'; detail: string };
export type Bootstrap = {
  settings: Settings;
  run: RunState;
  papers: Paper[];
  artifacts: Artifact[];
  monitors: Monitor[];
  diagnostics: Diagnostic[];
  version: string;
  platform: string;
};
export type AppEvent =
  | { type: 'frame-cleared' }
  | { type: 'run'; run: RunState }
  | { type: 'frame'; frame: Frame }
  | { type: 'papers'; papers: Paper[] }
  | { type: 'artifacts'; artifacts: Artifact[] }
  | { type: 'monitors'; monitors: Monitor[] }
  | { type: 'settings'; settings: Settings }
  | { type: 'voice-toggle' }
  | { type: 'emergency-stop' };
export interface RAApi {
  bootstrap(): Promise<Bootstrap>;
  saveSettings(value: Settings): Promise<Settings>;
  chooseWorkspace(): Promise<string | null>;
  run(prompt: string): Promise<void>;
  stop(): Promise<void>;
  approve(id: string, allow: boolean, values?: Record<string, unknown>): Promise<void>;
  observe(source: 'browser' | 'desktop'): Promise<Frame>;
  search(query: string, source: 'Crossref' | 'arXiv', filters?: LiteratureFilters): Promise<Paper[]>;
  savePaper(paper: Paper): Promise<Paper[]>;
  removePaper(id: string): Promise<Paper[]>;
  exportPapers(): Promise<string>;
  artifacts(): Promise<Artifact[]>;
  openArtifact(path: string): Promise<void>;
  readArtifact(path: string): Promise<string>;
  listModels(provider: Provider): Promise<string[]>;
  testProvider(provider: Provider): Promise<string>;
  diagnostics(): Promise<Diagnostic[]>;
  softwareDiagnostics(): Promise<Diagnostic[]>;
  voiceCancel(): Promise<void>;
  transcribe(audio: ArrayBuffer, mime: string): Promise<string>;
  watch(path: string, instruction: string, interval: number): Promise<Monitor[]>;
  unwatch(id: string): Promise<Monitor[]>;
  externalConnect(server: ExternalServer): Promise<ExternalTool[]>;
  externalTools(): Promise<ExternalTool[]>;
  externalCall(server: string, tool: string, args: Record<string, unknown>): Promise<unknown>;
  externalDisconnect(id: string): Promise<void>;
  setupRuntime(voice: boolean): Promise<string>;
  mcpConfig(): Promise<{ claude: unknown; codex: string }>;
  exportSession(): Promise<string>;
  newSession(): Promise<RunState>;
  sessions(): Promise<SessionSummary[]>;
  restoreSession(id: string): Promise<RunState>;
  onEvent(listener: (event: AppEvent) => void): () => void;
}
declare global {
  interface Window {
    ra: RAApi;
  }
}
