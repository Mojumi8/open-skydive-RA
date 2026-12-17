import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { actionSchema, toolNames } from '../../shared/types';
import { requiresReviewFor, toolArgs, toolInstructions } from '../core/tools';
import { callDesktopBridge } from './desktop-bridge';
export async function startMcpServer(dir: string, onClose: () => void) {
  const server = new McpServer({ name: 'open-skydive-RA', version: '0.1.0' });
  const text = (result: unknown) => ({
    content: [{ type: 'text' as const, text: JSON.stringify(result) }],
  });
  server.registerTool(
    'ra_tools',
    {
      description:
        'Discover every research action argument schema and its local review policy before calling ra_action. This exposes tool metadata only.',
      inputSchema: z.object({}),
      annotations: { readOnlyHint: true },
    },
    async () =>
      text({
        instructions: toolInstructions,
        tools: Object.entries(toolArgs).map(([name, schema]) => ({
          name,
          inputSchema: z.toJSONSchema(schema),
          requiresReview: {
            review: requiresReviewFor({ tool: name }, 'review'),
            workspace: requiresReviewFor({ tool: name }, 'workspace'),
            session: requiresReviewFor({ tool: name }, 'session'),
          },
        })),
      }),
  );
  server.registerTool(
    'ra_status',
    {
      description:
        'Read the active research workspace, task state, and desktop sharing flags. The desktop app must already be open.',
      inputSchema: z.object({}),
      annotations: { readOnlyHint: true },
    },
    async (_args, extra) => text(await callDesktopBridge(dir, 'status', {}, extra.signal)),
  );
  server.registerTool(
    'ra_observe',
    {
      description:
        'Observe the built-in independent research browser or the explicitly shared primary desktop. This returns an image with pixel dimensions; observation does not grant control.',
      inputSchema: z.object({ source: z.enum(['browser', 'desktop']) }),
      annotations: { readOnlyHint: true },
    },
    async (args, extra) => {
      const frame = (await callDesktopBridge(dir, 'observe', args, extra.signal)) as any;
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              source: frame.source,
              width: frame.width,
              height: frame.height,
              capturedAt: frame.capturedAt,
            }),
          },
          { type: 'image', mimeType: 'image/png', data: frame.dataUrl.split(',')[1] },
        ],
      };
    },
  );
  server.registerTool(
    'ra_action',
    {
      description:
        'Request one bounded research action. Call ra_tools first for exact arguments. The selected local review mode applies; recipes, delegated engines, monitoring and images always require local approval. The caller cannot approve itself. Tool names: ' +
        toolNames.join(', ') +
        '.',
      inputSchema: actionSchema,
      annotations: { readOnlyHint: false, destructiveHint: true },
    },
    async (args, extra) => text(await callDesktopBridge(dir, 'action', args, extra.signal)),
  );
  server.registerTool(
    'ra_stop',
    {
      description: 'Stop the active action and all research monitors. Pending approvals are cancelled.',
      inputSchema: z.object({}),
      annotations: { readOnlyHint: false },
    },
    async (_args, extra) => text(await callDesktopBridge(dir, 'stop', {}, extra.signal)),
  );
  const transport = new StdioServerTransport();
  transport.onclose = onClose;
  await server.connect(transport);
  process.stdin.on('end', onClose);
}
