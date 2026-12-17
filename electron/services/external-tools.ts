import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { ElicitRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import type { ApprovalForm, ExternalServer, ExternalTool } from '../../shared/types';
export class ExternalTools {
  private connections = new Map<
    string,
    { client: Client; transport: StdioClientTransport; tools: ExternalTool[] }
  >();
  constructor(
    private review: (
      server: string,
      form: ApprovalForm,
      signal: AbortSignal,
    ) => Promise<{ allow: boolean; values?: Record<string, unknown> }>,
  ) {}
  async connect(server: ExternalServer) {
    await this.disconnect(server.id);
    const client = new Client(
      { name: 'open-skydive-RA', version: '0.1.0' },
      { capabilities: { elicitation: { form: {} } } },
    );
    const transport = new StdioClientTransport({
      command: server.command,
      args: server.args,
      stderr: 'pipe',
    });
    let stderr = '';
    transport.stderr?.on('data', (b) => {
      stderr = (stderr + b.toString()).slice(-1000);
    });
    client.setRequestHandler(ElicitRequestSchema, async (request, extra) => {
      if (request.params.mode === 'url') return { action: 'decline' };
      const response = await this.review(
        server.id,
        {
          message: request.params.message,
          schema: request.params.requestedSchema as unknown as ApprovalForm['schema'],
        },
        extra.signal,
      );
      return response.allow
        ? {
            action: 'accept',
            content: response.values as Record<string, string | number | boolean | string[]>,
          }
        : { action: 'decline' };
    });
    try {
      await client.connect(transport, { timeout: 30000 });
      const list = await client.listTools(undefined, { timeout: 30000 });
      if (list.tools.length > 200) throw new Error('External server advertises more than 200 tools.');
      const tools = list.tools.map((t) => ({
        server: server.id,
        serverName: server.name,
        name: t.name,
        description: (t.description || '').slice(0, 2000),
        inputSchema: t.inputSchema,
      }));
      this.connections.set(server.id, { client, transport, tools });
      return tools;
    } catch (e) {
      await transport.close();
      throw new Error(`Could not connect ${server.name}: ${(e as Error).message}. ${stderr}`);
    }
  }
  tools() {
    return [...this.connections.values()].flatMap((c) => c.tools);
  }
  context() {
    return this.tools()
      .slice(0, 60)
      .map((t) => ({ ...t, description: t.description.slice(0, 500) }));
  }
  async call(server: string, tool: string, args: Record<string, unknown>, signal: AbortSignal) {
    const connection = this.connections.get(server);
    if (!connection) throw new Error('Connect this external tool server in Settings first.');
    if (!connection.tools.some((t) => t.name === tool))
      throw new Error('The external tool is not advertised by this server.');
    if (JSON.stringify(args).length > 200000) throw new Error('External tool arguments exceed 200 KB.');
    return connection.client.callTool({ name: tool, arguments: args }, undefined, {
      signal,
      timeout: 600000,
    });
  }
  async disconnect(id: string) {
    const connection = this.connections.get(id);
    this.connections.delete(id);
    if (connection) {
      await connection.client.close().catch(() => {});
      await connection.transport.close().catch(() => {});
    }
  }
  async close() {
    await Promise.allSettled([...this.connections.keys()].map((id) => this.disconnect(id)));
  }
}
