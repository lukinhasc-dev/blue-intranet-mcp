import type { IncomingMessage, ServerResponse } from 'node:http';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { chaveValida, criarCliente, type UsuarioMcp } from './api-client.js';
import { registrarToolsMetricas } from './tools/metricas.js';
import { registrarToolsClientes } from './tools/clientes.js';
import { registrarToolsCarteira } from './tools/carteira.js';
import { registrarToolsGerente } from './tools/gerente.js';

const VENDEDOR = new Set(['INSIGHT_SALES', 'KAM', 'DESENVOLVEDOR']);
const GERENTE = new Set(['GERENTE_INSIDE_CX', 'GERENTE_COMERCIAL', 'DESENVOLVEDOR']);

const LIMITE_POR_MINUTO = 120;
const janela = new Map<string, { n: number; ate: number }>();

function enviar(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

function ipDoPedido(req: IncomingMessage): string {
  const real = req.headers['x-real-ip'];
  if (typeof real === 'string' && real.trim()) return real.trim();
  return req.socket.remoteAddress || 'desconhecido';
}

function limitado(ip: string): boolean {
  const agora = Date.now();
  const item = janela.get(ip);
  if (!item || agora >= item.ate) {
    if (janela.size > 5000) {
      for (const [chave, valor] of janela) {
        if (agora >= valor.ate) janela.delete(chave);
      }
    }
    janela.set(ip, { n: 1, ate: agora + 60_000 });
    return false;
  }
  item.n += 1;
  return item.n > LIMITE_POR_MINUTO;
}

function registrarTools(server: McpServer, usuario: UsuarioMcp, cliente: ReturnType<typeof criarCliente>) {
  registrarToolsMetricas(server, cliente);
  if (VENDEDOR.has(usuario.role)) {
    registrarToolsClientes(server, cliente);
    registrarToolsCarteira(server, cliente);
  }
  if (GERENTE.has(usuario.role)) {
    registrarToolsGerente(server, cliente);
  }
}

export async function atenderPedido(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const url = new URL(req.url || '/', 'http://localhost');

  if (req.method === 'GET' && url.pathname === '/health') {
    enviar(res, 200, { status: 'ok' });
    return;
  }

  if (url.pathname !== '/mcp') {
    enviar(res, 404, { error: 'Not found' });
    return;
  }

  const ip = ipDoPedido(req);
  if (limitado(ip)) {
    enviar(res, 429, { error: 'Muitas requisições. Aguarde um minuto.' });
    return;
  }

  const bruto = req.headers['x-mcp-key'];
  const chave = typeof bruto === 'string' ? bruto.trim() : '';
  if (!chaveValida(chave)) {
    enviar(res, 401, { error: 'Chave MCP ausente ou inválida.' });
    return;
  }

  const cliente = criarCliente(chave);
  let usuario: UsuarioMcp;
  try {
    usuario = await cliente.inicializar();
  } catch (err) {
    console.error(`[blue-intranet-mcp] autenticacao recusada ip=${ip}`);
    const mensagem = err instanceof Error ? err.message : 'Falha ao autenticar.';
    enviar(res, 401, { error: mensagem });
    return;
  }

  const server = new McpServer({ name: 'blue-intranet', version: '0.1.0' });
  registrarTools(server, usuario, cliente);

  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
  });

  try {
    await server.connect(transport);
    await transport.handleRequest(req, res);
  } catch (err) {
    console.error('[blue-intranet-mcp] erro ao atender /mcp', err instanceof Error ? err.message : err);
    if (!res.headersSent) enviar(res, 500, { error: 'Erro ao processar o MCP.' });
  } finally {
    res.on('close', () => {
      void transport.close();
    });
  }
}
