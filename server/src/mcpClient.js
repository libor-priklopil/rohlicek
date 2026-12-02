import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const MCP_REMOTE_BIN = join(__dirname, '..', 'node_modules', 'mcp-remote', 'dist', 'proxy.js');
const ROHLIK_MCP_URL = 'https://mcp.rohlik.cz/mcp';

let clientPromise = null;

function createClient() {
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: ['--use-system-ca', MCP_REMOTE_BIN, ROHLIK_MCP_URL],
    stderr: 'inherit',
  });

  const client = new Client(
    { name: 'rohlik-automation', version: '1.0.0' },
    { capabilities: {} },
  );

  // Generous timeout: first connect may require a human to click through
  // Rohlik's OAuth consent in a browser before mcp-remote can respond.
  return client.connect(transport, { timeout: 5 * 60 * 1000 }).then(() => client);
}

export function getClient() {
  if (!clientPromise) {
    clientPromise = createClient().catch((err) => {
      clientPromise = null;
      throw err;
    });
  }
  return clientPromise;
}

export async function callTool(name, args = {}) {
  const client = await getClient();
  const result = await client.callTool({ name, arguments: args }, undefined, { timeout: 2 * 60 * 1000 });
  if (result.isError) {
    const message = result.content?.find((c) => c.type === 'text')?.text ?? 'MCP tool call failed';
    throw new Error(`${name}: ${message}`);
  }
  const text = result.content?.find((c) => c.type === 'text')?.text;
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}
