import { createHash } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { chaveValida, criarCliente, ErroMcp, type UsuarioMcp } from './api-client.js';
import { registrarToolsMetricas } from './tools/metricas.js';
import { registrarToolsClientes } from './tools/clientes.js';
import { registrarToolsCarteira } from './tools/carteira.js';
import { registrarToolsDashboardGeral, registrarToolsGerente, registrarToolsHead } from './tools/gerente.js';

/** Métricas pessoais e carteira. A API dessas rotas não atende a Head. */
const VENDEDOR = new Set(['INSIGHT_SALES', 'KAM', 'DESENVOLVEDOR']);
/** Times e pessoas. A Head vê IS, KAM e cada pessoa. */
const GERENTE = new Set(['GERENTE_INSIDE_CX', 'GERENTE_COMERCIAL', 'HEAD_COMERCIAL', 'DESENVOLVEDOR']);
/** Empresa inteira: ranking unificado, histórico e metas. */
const HEAD = new Set(['HEAD_COMERCIAL', 'DESENVOLVEDOR']);
/** Só o dashboard geral da empresa. Sem time e sem ficha de pessoa. */
const DIRETORIA = new Set(['DIRETORIA']);

const LIMITE_POR_CHAVE = 120;
const LIMITE_SEM_CHAVE = 300;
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

function balde(prefixo: string, valor: string): string {
  return prefixo + createHash('sha256').update(valor).digest('hex').slice(0, 16);
}

function estourou(id: string, max: number): boolean {
  const agora = Date.now();
  const item = janela.get(id);
  if (!item || agora >= item.ate) {
    if (janela.size > 5000) {
      for (const [chave, valor] of janela) {
        if (agora >= valor.ate) janela.delete(chave);
      }
    }
    janela.set(id, { n: 1, ate: agora + 60_000 });
    return false;
  }
  item.n += 1;
  return item.n > max;
}

function registrarTools(server: McpServer, usuario: UsuarioMcp, cliente: ReturnType<typeof criarCliente>) {
  if (VENDEDOR.has(usuario.role)) {
    registrarToolsMetricas(server, cliente);
    registrarToolsClientes(server, cliente);
    registrarToolsCarteira(server, cliente);
  }
  if (GERENTE.has(usuario.role)) {
    registrarToolsGerente(server, cliente);
  }
  if (HEAD.has(usuario.role)) {
    registrarToolsHead(server, cliente);
  }
  if (DIRETORIA.has(usuario.role)) {
    registrarToolsDashboardGeral(server, cliente);
  }
}

function statusDoErro(err: unknown): number {
  if (err instanceof ErroMcp && err.status >= 400 && err.status < 600) return err.status;
  return 401;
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
  const bruto = req.headers['x-mcp-key'] || req.headers['x-api-key'];
  const chave = typeof bruto === 'string' ? bruto.trim() : '';
  if (!chaveValida(chave)) {
    if (estourou(balde('ip:', ip), LIMITE_SEM_CHAVE)) {
      enviar(res, 429, { error: 'Muitas requisições. Aguarde um minuto.' });
      return;
    }
    enviar(res, 401, { error: 'Chave MCP ausente ou inválida.' });
    return;
  }

  if (estourou(balde('chave:', chave), LIMITE_POR_CHAVE)) {
    enviar(res, 429, { error: 'Muitas requisições. Aguarde um minuto.' });
    return;
  }

  const cliente = criarCliente(chave);
  let usuario: UsuarioMcp;
  try {
    usuario = await cliente.inicializar();
  } catch (err) {
    console.error(`[blue-intranet-mcp] autenticacao recusada ip=${ip}`);
    const mensagem = err instanceof Error ? err.message : 'Falha ao autenticar.';
    enviar(res, statusDoErro(err), { error: mensagem });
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
