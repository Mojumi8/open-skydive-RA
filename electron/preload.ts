import { contextBridge, ipcRenderer } from 'electron';
import type { AppEvent, RAApi } from '../shared/types';
const invoke = (name: string, ...args: unknown[]) => ipcRenderer.invoke('ra:' + name, ...args);
const api: RAApi = {
  bootstrap: () => invoke('bootstrap'),
  saveSettings: (v) => invoke('settings', v),
  chooseWorkspace: () => invoke('workspace'),
  run: (p) => invoke('run', p),
  stop: () => invoke('stop'),
  approve: (id, a, values) => invoke('approve', id, a, values),
  observe: (s) => invoke('observe', s),
  search: (q, s, filters) => invoke('search', q, s, filters),
  savePaper: (p) => invoke('paper-save', p),
  removePaper: (id) => invoke('paper-remove', id),
  exportPapers: () => invoke('papers-export'),
  artifacts: () => invoke('artifacts'),
  openArtifact: (p) => invoke('artifact-open', p),
  readArtifact: (p) => invoke('artifact-read', p),
  listModels: (p) => invoke('models', p),
  testProvider: (p) => invoke('provider-test', p),
  diagnostics: () => invoke('diagnostics'),
  softwareDiagnostics: () => invoke('software-diagnostics'),
  voiceCancel: () => invoke('voice-cancel'),
  transcribe: (b, m) => invoke('transcribe', b, m),
  watch: (p, i, t) => invoke('watch', p, i, t),
  unwatch: (id) => invoke('unwatch', id),
  externalConnect: (server) => invoke('external-connect', server),
  externalTools: () => invoke('external-tools'),
  externalCall: (server, tool, args) => invoke('external-call', server, tool, args),
  externalDisconnect: (id) => invoke('external-disconnect', id),
  setupRuntime: (voice) => invoke('runtime-setup', voice),
  mcpConfig: () => invoke('mcp-config'),
  exportSession: () => invoke('session-export'),
  newSession: () => invoke('session-new'),
  sessions: () => invoke('sessions'),
  restoreSession: (id) => invoke('session-restore', id),
  onEvent: (listener) => {
    const handler = (_: Electron.IpcRendererEvent, e: AppEvent) => listener(e);
    ipcRenderer.on('ra:event', handler);
    return () => ipcRenderer.removeListener('ra:event', handler);
  },
};
contextBridge.exposeInMainWorld('ra', api);
