import { Link, Loader2, Play, Plug, Plus, Trash2, Unplug } from 'lucide-react';
import { useState } from 'react';
import type { ExternalServer, ExternalTool } from '../../shared/types';
export function ExternalServers({
  servers,
  platform,
  onChange,
  onError,
}: {
  servers: ExternalServer[];
  platform: string;
  onChange: (s: ExternalServer[]) => void;
  onError: (m: string) => void;
}) {
  const [tools, setTools] = useState<ExternalTool[]>([]);
  const [busy, setBusy] = useState('');
  const [selected, setSelected] = useState('');
  const [args, setArgs] = useState('{}');
  const [result, setResult] = useState('');
  const patch = (id: string, p: Partial<ExternalServer>) =>
    onChange(servers.map((s) => (s.id === id ? { ...s, ...p } : s)));
  const add = (mode: 'custom' | 'service' | 'private' = 'custom') =>
    onChange([
      ...servers,
      {
        id: crypto.randomUUID(),
        name:
          mode === 'private'
            ? 'Private-desktop service bridge'
            : mode === 'service'
              ? 'Official-service bridge'
              : 'Research tool server',
        command: mode !== 'custom' ? 'opendyv' : '',
        args:
          mode === 'private'
            ? ['mcp', '--ghost', '--ghost-size', '1280x720']
            : mode === 'service'
              ? ['mcp']
              : [],
      },
    ]);
  return (
    <div className="external-servers">
      <section className="notice">
        <Plug size={20} />
        <div>
          <strong>Bring your research tools into the same workspace</strong>
          <p>
            Connect installed stdio MCP servers for literature libraries, lab software, local tools or an
            experimental official-service client. A delegated engine uses its own account, screen sharing
            and execution controls. Calls are shown for review here; form confirmations are answered only
            by you.
          </p>
          <p>
            For the official-service preset, install and sign in to the client named in the reference
            list first. No account token is read by this app. Live service access is account-dependent
            and has not been verified on this machine.
          </p>
        </div>
      </section>
      <div className="inline-row" style={{ flexWrap: 'wrap' }}>
        <button className="secondary" onClick={() => add()}>
          <Plus size={15} /> Add tool server
        </button>
        <button className="secondary" onClick={() => add('service')}>
          <Link size={15} /> Add official-service bridge
        </button>
        {platform === 'linux' && (
          <button className="secondary" onClick={() => add('private')}>
            <Link size={15} /> Add private-desktop bridge (Linux)
          </button>
        )}
      </div>
      {platform === 'linux' && (
        <p className="muted">
          The private-desktop preset uses the installed client's separate desktop. Its applications still
          have your normal file access. Add supported launch applications in Arguments; setup and
          verification limits are in the bundled bridge guide.
        </p>
      )}
      {servers.map((server) => (
        <section key={server.id} className="panel settings-form external-server">
          <div className="section-top">
            <h2>{server.name}</h2>
            <button
              className="icon-button"
              aria-label="Remove tool server"
              onClick={() => {
                void window.ra.externalDisconnect(server.id);
                onChange(servers.filter((s) => s.id !== server.id));
                setTools((ts) => ts.filter((t) => t.server !== server.id));
              }}
            >
              <Trash2 size={16} />
            </button>
          </div>
          <label className="field">
            <span>Name</span>
            <input value={server.name} onChange={(e) => patch(server.id, { name: e.target.value })} />
          </label>
          <label className="field">
            <span>Installed executable</span>
            <input
              value={server.command}
              onChange={(e) => patch(server.id, { command: e.target.value })}
              placeholder="Absolute executable path or command on PATH"
            />
            <small>
              Runs a program you choose. On Windows select a native .exe, or node.exe plus a script path;
              shell command strings and .cmd wrappers are not interpreted.
            </small>
          </label>
          <label className="field">
            <span>Arguments · JSON array</span>
            <input
              defaultValue={JSON.stringify(server.args)}
              key={server.id}
              onBlur={(e) => {
                try {
                  const list = JSON.parse(e.target.value);
                  if (!Array.isArray(list) || list.some((x) => typeof x !== 'string'))
                    throw new Error('Use an array of strings.');
                  patch(server.id, { args: list });
                } catch (err) {
                  onError((err as Error).message);
                  e.target.value = JSON.stringify(server.args);
                }
              }}
            />
          </label>
          <div className="inline-row">
            <button
              className="primary"
              disabled={!!busy || !server.command}
              onClick={async () => {
                setBusy(server.id);
                try {
                  const discovered = await window.ra.externalConnect(server);
                  setTools((ts) => [...ts.filter((t) => t.server !== server.id), ...discovered]);
                  setResult(`Connected ${server.name}: ${discovered.length} tools available.`);
                } catch (e) {
                  onError((e as Error).message);
                } finally {
                  setBusy('');
                }
              }}
            >
              {busy === server.id ? <Loader2 className="spin" size={15} /> : <Plug size={15} />} Connect
            </button>
            <button
              className="secondary"
              onClick={async () => {
                await window.ra.externalDisconnect(server.id);
                setTools((ts) => ts.filter((t) => t.server !== server.id));
              }}
            >
              <Unplug size={15} /> Disconnect
            </button>
            <span className="subtle">{tools.filter((t) => t.server === server.id).length} tools</span>
          </div>
        </section>
      ))}
      {tools.length > 0 && (
        <section className="panel settings-form external-server">
          <h2>Try a connected tool</h2>
          <p className="muted">
            You can use an external engine directly without a separate chat model. The assistant can also
            select these tools during a task.
          </p>
          <label className="field">
            <span>Tool</span>
            <select
              value={selected}
              onChange={(e) => {
                setSelected(e.target.value);
                setArgs('{}');
              }}
            >
              <option value="">Choose a tool…</option>
              {tools.map((t) => (
                <option key={t.server + ':' + t.name} value={t.server + ':' + t.name}>
                  {t.serverName} / {t.name}
                </option>
              ))}
            </select>
          </label>
          {selected && (
            <>
              <p className="muted">
                {tools.find((t) => t.server + ':' + t.name === selected)?.description}
              </p>
              <details>
                <summary>Input schema</summary>
                <pre>
                  {JSON.stringify(
                    tools.find((t) => t.server + ':' + t.name === selected)?.inputSchema,
                    null,
                    2,
                  )}
                </pre>
              </details>
              <label className="field">
                <span>Arguments · JSON object</span>
                <textarea rows={5} value={args} onChange={(e) => setArgs(e.target.value)} />
              </label>
              <button
                className="primary"
                disabled={!!busy}
                onClick={async () => {
                  const tool = tools.find((t) => t.server + ':' + t.name === selected)!;
                  setBusy('call');
                  try {
                    setResult(
                      JSON.stringify(
                        await window.ra.externalCall(tool.server, tool.name, JSON.parse(args)),
                        null,
                        2,
                      ),
                    );
                  } catch (e) {
                    onError((e as Error).message);
                  } finally {
                    setBusy('');
                  }
                }}
              >
                {busy === 'call' ? <Loader2 size={15} className="spin" /> : <Play size={15} />} Review &
                run tool
              </button>
            </>
          )}
        </section>
      )}
      {result && <pre className="connection-result">{result}</pre>}
    </div>
  );
}
