import {
  AudioLines,
  Check,
  FolderOpen,
  Loader2,
  Monitor,
  Plug,
  Plus,
  Shield,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { presets } from '../../shared/defaults';
import type { Diagnostic, Provider, Settings as SettingsType } from '../../shared/types';
import { translator } from '../lib/i18n';
import { ExternalServers } from './ExternalServers';
export function SettingsPanel({
  value,
  diagnostics,
  platform,
  onSave,
  onError,
}: {
  value: SettingsType;
  diagnostics: Diagnostic[];
  platform: string;
  onSave: (v: SettingsType) => Promise<void>;
  onError: (m: string) => void;
}) {
  const [draft, setDraft] = useState<SettingsType>(structuredClone(value));
  const [index, setIndex] = useState(
    Math.max(
      0,
      value.providers.findIndex((p) => p.id === value.activeProviderId),
    ),
  );
  const [tab, setTab] = useState<'general' | 'model' | 'voice' | 'tools'>('model');
  const [testing, setTesting] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [installResult, setInstallResult] = useState('');
  const [test, setTest] = useState('');
  const [saving, setSaving] = useState(false);
  const [models, setModels] = useState<string[]>([]);
  const [discovering, setDiscovering] = useState(false);
  const [mcp, setMcp] = useState<{ claude: unknown; codex: string }>();
  const t = translator(draft.locale);
  const provider = draft.providers[index];
  const patch = (p: Partial<SettingsType>) => setDraft((v) => ({ ...v, ...p }));
  const patchProvider = (p: Partial<Provider>) =>
    setDraft((v) => ({
      ...v,
      providers: v.providers.map((x, i) => (i === index ? { ...x, ...p } : x)),
    }));
  const voice = (p: Partial<SettingsType['voice']>) => patch({ voice: { ...draft.voice, ...p } });
  return (
    <div className="settings-page">
      <div className="page-title">
        <div>
          <span className="eyebrow">MAKE IT YOURS</span>
          <h1>{t('settings')}</h1>
          <p>Your research environment, your models, your boundaries.</p>
        </div>
        <button
          className="primary"
          disabled={saving}
          onClick={async () => {
            setSaving(true);
            try {
              await onSave(draft);
            } catch (e) {
              onError((e as Error).message);
            } finally {
              setSaving(false);
            }
          }}
        >
          {saving ? <Loader2 className="spin" size={16} /> : <Check size={16} />} {t('save')}
        </button>
      </div>
      <div className="segmented settings-tabs">
        {(['model', 'voice', 'tools', 'general'] as const).map((x) => (
          <button key={x} className={tab === x ? 'selected' : ''} onClick={() => setTab(x)}>
            {x === 'model' ? (
              <Plug size={16} />
            ) : x === 'voice' ? (
              <AudioLines size={16} />
            ) : (
              <Shield size={16} />
            )}{' '}
            {x === 'tools' ? 'Tool servers' : t(x)}
          </button>
        ))}
      </div>
      {tab === 'model' && (
        <div className="settings-grid">
          <section className="panel provider-list">
            <h3>Connections</h3>
            {draft.providers.map((p, i) => (
              <button
                key={p.id}
                className={i === index ? 'provider selected' : 'provider'}
                onClick={() => {
                  setIndex(i);
                  setTest('');
                }}
              >
                <span className="provider-dot">{p.kind.includes('cli') ? '⌘' : '◈'}</span>
                <span>
                  {p.name}
                  <small>{p.kind}</small>
                </span>
                {p.id === draft.activeProviderId && <span className="tiny-dot" />}
              </button>
            ))}
            <label className="field">
              <span>{t('add')}</span>
              <select
                value=""
                onChange={(e) => {
                  const p = presets.find((p) => p.id === e.target.value);
                  if (!p) return;
                  const id = `${p.id}-${Date.now()}`;
                  patch({ providers: [...draft.providers, { ...p, id }], activeProviderId: id });
                  setIndex(draft.providers.length);
                }}
              >
                <option value="">Select a provider…</option>
                {presets.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
          </section>
          <section className="panel settings-form">
            {provider && (
              <>
                <div className="section-top">
                  <h2>{provider.name}</h2>
                  <button
                    className="icon-button"
                    aria-label="Remove provider"
                    disabled={draft.providers.length === 1}
                    onClick={() => {
                      const ps = draft.providers.filter((_, i) => i !== index);
                      patch({ providers: ps, activeProviderId: ps[0].id });
                      setIndex(0);
                    }}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
                <label className="field">
                  <span>Connection name</span>
                  <input
                    value={provider.name}
                    onChange={(e) => patchProvider({ name: e.target.value })}
                  />
                </label>
                <label className="field">
                  <span>Protocol</span>
                  <select
                    value={provider.kind}
                    onChange={(e) => patchProvider({ kind: e.target.value as Provider['kind'] })}
                  >
                    <option value="openai">OpenAI-compatible API</option>
                    <option value="anthropic">Anthropic Messages API</option>
                    <option value="ollama">Ollama /v1</option>
                    <option value="codex-cli">Codex CLI</option>
                    <option value="claude-cli">Claude CLI</option>
                  </select>
                </label>
                {provider.kind.includes('cli') ? (
                  <>
                    <label className="field">
                      <span>CLI executable</span>
                      <input
                        value={provider.cliPath || ''}
                        placeholder={provider.kind === 'codex-cli' ? 'codex' : 'claude'}
                        onChange={(e) => patchProvider({ cliPath: e.target.value })}
                      />
                      <small>
                        Uses your existing CLI login. Install and sign in from a terminal first. No
                        permission-bypass flags are used.
                      </small>
                    </label>
                  </>
                ) : (
                  <>
                    <label className="field">
                      <span>API base URL</span>
                      <input
                        value={provider.baseUrl}
                        onChange={(e) => patchProvider({ baseUrl: e.target.value })}
                        placeholder="http://127.0.0.1:8000/v1"
                      />
                      <small>
                        Include /v1 or the provider’s documented prefix, without /chat/completions.
                      </small>
                    </label>
                    <label className="field">
                      <span>API key</span>
                      <input
                        type="password"
                        autoComplete="off"
                        value={provider.apiKey ?? ''}
                        placeholder={
                          provider.hasKey
                            ? 'Saved securely · leave blank to retain'
                            : 'Optional for local endpoints'
                        }
                        onChange={(e) => patchProvider({ apiKey: e.target.value })}
                      />
                      <small>
                        Never included in your conversation, model prompt, or exports. An empty edited
                        value clears the key.
                      </small>
                    </label>
                  </>
                )}
                <label className="field">
                  <span>Model ID</span>
                  {!provider.kind.includes('cli') && (
                    <button
                      className="text-button"
                      disabled={discovering}
                      onClick={async () => {
                        setDiscovering(true);
                        try {
                          const ids = await window.ra.listModels(provider);
                          setModels(ids);
                          if (!ids.length)
                            onError(
                              'No model IDs were returned. Enter the exact ID from your provider.',
                            );
                        } catch (e) {
                          onError((e as Error).message);
                        } finally {
                          setDiscovering(false);
                        }
                      }}
                    >
                      {discovering ? <Loader2 className="spin" size={13} /> : <Plug size={13} />}{' '}
                      Discover models
                    </button>
                  )}
                  <datalist id="provider-models">
                    {models.map((m) => (
                      <option key={m} value={m} />
                    ))}
                  </datalist>
                  <input
                    list="provider-models"
                    value={provider.model}
                    onChange={(e) => patchProvider({ model: e.target.value })}
                    placeholder={
                      provider.kind.includes('cli')
                        ? 'Use CLI default'
                        : 'Exact model ID from your provider'
                    }
                  />
                </label>
                <label className="toggle-line">
                  <div>
                    <strong>Vision input</strong>
                    <small>
                      Send the latest shared screenshot to this model. Enable only for image-capable
                      models.
                    </small>
                  </div>
                  <input
                    type="checkbox"
                    checked={provider.vision}
                    onChange={(e) => patchProvider({ vision: e.target.checked })}
                  />
                </label>
                <label className="toggle-line">
                  <div>
                    <strong>Use as active connection</strong>
                    <small>Used by the research assistant.</small>
                  </div>
                  <input
                    type="checkbox"
                    checked={draft.activeProviderId === provider.id}
                    onChange={() => patch({ activeProviderId: provider.id })}
                  />
                </label>
                <button
                  className="secondary"
                  disabled={testing}
                  onClick={async () => {
                    setTesting(true);
                    setTest('');
                    try {
                      setTest(await window.ra.testProvider(provider));
                    } catch (e) {
                      setTest((e as Error).message);
                    } finally {
                      setTesting(false);
                    }
                  }}
                >
                  {testing ? <Loader2 size={15} className="spin" /> : <Plug size={15} />} {t('test')}
                </button>
                {test && <pre className="connection-result">{test}</pre>}
              </>
            )}
          </section>
        </div>
      )}
      {tab === 'voice' && (
        <section className="panel settings-form wide">
          <h2>Speak naturally. Stay in control.</h2>
          <div className="notice">
            <AudioLines size={18} />
            <div>
              <strong>Optional local speech runtime</strong>
              <p>
                Install Whisper into the app’s private runtime folder. Requires Python 3.11–3.13. Speech
                models download on first use.
              </p>
              <button
                className="secondary"
                disabled={installing}
                onClick={async () => {
                  setInstalling(true);
                  try {
                    setInstallResult(await window.ra.setupRuntime(true));
                  } catch (e) {
                    setInstallResult((e as Error).message);
                  } finally {
                    setInstalling(false);
                  }
                }}
              >
                {installing ? <Loader2 className="spin" size={14} /> : <Plus size={14} />}{' '}
                {installing ? 'Installing local speech…' : 'Install local speech'}
              </button>
              {installResult && <p role="status">{installResult}</p>}
            </div>
          </div>
          <p className="muted">
            The microphone listens only while its indicator is on. Phrases are transcribed after a short
            pause; this is a speech-to-task pipeline, not full-duplex audio inference.
          </p>
          <label className="field">
            <span>Transcription engine</span>
            <select
              value={draft.voice.mode}
              onChange={(e) => voice({ mode: e.target.value as SettingsType['voice']['mode'] })}
            >
              <option value="api">OpenAI-compatible speech API</option>
              <option value="local">Local Whisper · CPU</option>
              <option value="browser">Browser speech · availability varies</option>
            </select>
          </label>
          {draft.voice.mode === 'api' && (
            <>
              <label className="field">
                <span>Speech API base URL</span>
                <input
                  value={draft.voice.baseUrl}
                  onChange={(e) => voice({ baseUrl: e.target.value })}
                />
              </label>
              <label className="field">
                <span>Speech model</span>
                <input value={draft.voice.model} onChange={(e) => voice({ model: e.target.value })} />
              </label>
              <label className="field">
                <span>Speech API key</span>
                <input
                  type="password"
                  value={draft.voice.apiKey ?? ''}
                  placeholder={
                    draft.voice.hasKey
                      ? 'Saved · leave untouched to retain'
                      : 'Optional for local speech servers'
                  }
                  onChange={(e) => voice({ apiKey: e.target.value })}
                />
              </label>
            </>
          )}
          {draft.voice.mode === 'local' && (
            <label className="field">
              <span>Whisper model or local directory</span>
              <input
                aria-label="Whisper model or local directory"
                list="whisper-models"
                value={draft.voice.localModel}
                onChange={(e) => voice({ localModel: e.target.value })}
                placeholder="small, or a local CTranslate2 model directory"
              />
              <datalist id="whisper-models">
                {['tiny', 'base', 'small', 'medium', 'large-v3'].map((m) => (
                  <option key={m} value={m} />
                ))}
              </datalist>
              <small>
                Use the optional runtime installer above. The first online use downloads model weights. A
                local CTranslate2 directory works offline; multilingual models are recommended for
                Chinese.
              </small>
            </label>
          )}
          <div className="two-col">
            <label className="field">
              <span>Recognition language</span>
              <select value={draft.voice.language} onChange={(e) => voice({ language: e.target.value })}>
                {['auto', 'en', 'zh', 'ja', 'de', 'es', 'fr'].map((l) => (
                  <option key={l}>{l}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Wake phrase · optional</span>
              <input
                value={draft.voice.wakeWord}
                onChange={(e) => voice({ wakeWord: e.target.value })}
                placeholder="e.g. Research assistant"
              />
            </label>
          </div>
          <label className="field">
            <span>Recognition vocabulary · optional</span>
            <textarea
              value={draft.voice.vocabulary}
              onChange={(e) => voice({ vocabulary: e.target.value })}
              maxLength={2000}
              rows={2}
              placeholder="e.g. KiCad, ngspice, MOSFET, 电阻, 电容"
            />
            <small>
              Short hints for software names, components and units. Supported by local Whisper and speech
              APIs with a prompt field. Review the transcript before enabling automatic submission.
            </small>
          </label>
          <label className="toggle-line">
            <div>
              <strong>Submit spoken instructions automatically</strong>
              <small>Otherwise, the transcript appears in the composer for editing.</small>
            </div>
            <input
              type="checkbox"
              checked={draft.voice.autoSubmit}
              onChange={(e) => voice({ autoSubmit: e.target.checked })}
            />
          </label>
          <label className="toggle-line">
            <div>
              <strong>Read assistant messages aloud</strong>
              <small>Uses system speech synthesis. Speaking into the mic interrupts playback.</small>
            </div>
            <input
              type="checkbox"
              checked={draft.voice.speak}
              onChange={(e) => voice({ speak: e.target.checked })}
            />
          </label>
        </section>
      )}
      {tab === 'tools' && (
        <ExternalServers
          platform={platform}
          servers={draft.externalServers}
          onChange={(externalServers) => patch({ externalServers })}
          onError={onError}
        />
      )}
      {tab === 'general' && (
        <section className="panel settings-form wide">
          <h2>Research workspace</h2>
          <label className="field">
            <span>Folder</span>
            <div className="input-action">
              <input value={draft.workspace} readOnly placeholder="Choose a local research folder" />
              <button
                className="secondary"
                onClick={async () => {
                  const path = await window.ra.chooseWorkspace();
                  if (path) patch({ workspace: path });
                }}
              >
                <FolderOpen size={16} />
              </button>
            </div>
            <small>
              Files and generated artifacts stay here. Existing files are versioned instead of
              overwritten.
            </small>
          </label>
          <label className="field">
            <span>{t('language')}</span>
            <select
              aria-label={t('language')}
              value={draft.locale}
              onChange={(e) => patch({ locale: e.target.value as SettingsType['locale'] })}
            >
              <option value="en">English</option>
              <option value="zh-CN">简体中文</option>
              <option value="ja">日本語</option>
              <option value="de">Deutsch</option>
              <option value="es">Español</option>
              <option value="fr">Français</option>
            </select>
            <small>
              English, Chinese, Japanese, German, Spanish and French cover navigation, primary actions
              and research workflows. Technical settings may remain English.
            </small>
          </label>
          <label className="field">
            <span>Action review mode</span>
            <select
              value={draft.approvalMode}
              onChange={(e) => patch({ approvalMode: e.target.value as SettingsType['approvalMode'] })}
            >
              <option value="review">Review actions</option>
              <option value="workspace">Research workspace · routine files and browser actions</option>
              <option value="session">Assisted desktop · this app session only</option>
            </select>
            <small>
              Workspace mode permits versioned file writes and isolated browser input without a prompt
              for each step. Assisted desktop also permits native input and annotations while screen
              sharing and desktop control are enabled. Recipes, external engines, monitors and image API
              calls still require review. Assisted desktop resets when the app restarts or you stop.
            </small>
          </label>
          <label className="field">
            <span>Maximum steps per instruction</span>
            <input
              type="number"
              min={1}
              max={50}
              value={draft.maxSteps}
              onChange={(e) => patch({ maxSteps: Number(e.target.value) })}
            />
          </label>
          <label className="toggle-line">
            <div>
              <strong>{t('screen')}</strong>
              <small>
                Share the primary display with your selected model during a task. Disable to keep desktop
                pixels local.
              </small>
            </div>
            <input
              type="checkbox"
              checked={draft.observeDesktop}
              onChange={(e) => patch({ observeDesktop: e.target.checked })}
            />
          </label>
          <label className="toggle-line">
            <div>
              <strong>{t('control')}</strong>
              <small>
                Allow locally approved desktop clicks, typing and shortcuts. Desktop actions share your
                OS cursor. Linux X11 supported; Wayland uses the independent browser.
              </small>
            </div>
            <input
              type="checkbox"
              checked={draft.desktopEnabled}
              onChange={(e) => patch({ desktopEnabled: e.target.checked })}
            />
          </label>
          <div className="notice">
            <Monitor size={18} />
            <div>
              <strong>
                Emergency stop ·{' '}
                {diagnostics.find((d) => d.name === 'Emergency stop')?.detail || 'Ctrl/⌘+Alt+Shift+S'}
              </strong>
              <p>
                Stops the agent and cancels its active process. Voice toggle: Ctrl / ⌘ + Shift + Space.
              </p>
            </div>
          </div>
          <h3>Connect your coding agent</h3>
          <p className="muted">
            Expose research tools through MCP while the desktop app is open. External agents use the same
            local review and stop controls.
          </p>
          <button
            className="secondary"
            onClick={async () => {
              try {
                setMcp(await window.ra.mcpConfig());
              } catch (e) {
                onError((e as Error).message);
              }
            }}
          >
            Show MCP configuration
          </button>
          {mcp && (
            <>
              <label className="field">
                <span>Claude / compatible MCP client · merge into your existing configuration</span>
                <textarea rows={8} readOnly value={JSON.stringify(mcp.claude, null, 2)} />
              </label>
              <label className="field">
                <span>Codex config.toml · add this server entry</span>
                <textarea rows={4} readOnly value={mcp.codex} />
              </label>
            </>
          )}
          <h3>System readiness</h3>
          <div className="diagnostics">
            {diagnostics.map((d) => (
              <div key={d.name}>
                <i className={`status-dot ${d.status}`} />
                <strong>{d.name}</strong>
                <span>{d.detail}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
