import assert from 'node:assert/strict';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import test from 'node:test';
import { atenderPedido } from './servidor.js';

const CHAVE_GERENTE = 'bp_11111111-1111-4111-8111-111111111111';
const CHAVE_DEV = 'bp_22222222-2222-4222-8222-222222222222';
const ACCESS_GERENTE = 'bp_aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
const ACCESS_DEV = 'bp_bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2';

function lerBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const partes: Buffer[] = [];
    req.on('data', (p) => partes.push(p as Buffer));
    req.on('end', () => resolve(Buffer.concat(partes).toString('utf8')));
    req.on('error', reject);
  });
}

async function subir(
  atender: (req: IncomingMessage, res: ServerResponse) => Promise<void> | void,
): Promise<{ url: string; fechar: () => Promise<void> }> {
  const server = createServer((req, res) => {
    Promise.resolve(atender(req, res)).catch(() => {
      if (!res.headersSent) {
        res.writeHead(500);
        res.end();
      }
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const endereco = server.address();
  const porta = typeof endereco === 'object' && endereco ? endereco.port : 0;
  return {
    url: `http://127.0.0.1:${porta}`,
    fechar: () => new Promise((resolve) => server.close(() => resolve())),
  };
}

test('HTTP do MCP exige a chave e lista as tools do cargo', async () => {
  let refresh = 0;
  const api = await subir(async (req, res) => {
    const body = await lerBody(req);
    const json = body ? JSON.parse(body) as { refreshToken?: string; token?: string } : {};
    res.setHeader('Content-Type', 'application/json');
    if (req.url === '/api/mcp/refresh') {
      refresh += 1;
      const accessToken = json.refreshToken === CHAVE_DEV ? ACCESS_DEV : ACCESS_GERENTE;
      res.end(JSON.stringify({
        accessToken,
        expiraEm: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      }));
      return;
    }
    if (req.url === '/api/mcp/validar') {
      const dev = json.token === ACCESS_DEV;
      res.end(JSON.stringify({
        usuarioId: dev ? 2 : 1,
        nome: dev ? 'Dev' : 'Gerente',
        email: dev ? 'dev@bluepay.com.br' : 'gerente@bluepay.com.br',
        role: dev ? 'DESENVOLVEDOR' : 'HEAD_COMERCIAL',
      }));
      return;
    }
    res.writeHead(404);
    res.end(JSON.stringify({ message: 'nao encontrado' }));
  });

  process.env.BLUEPAY_API_URL = api.url;
  const mcp = await subir(atenderPedido);

  try {
    const saude = await fetch(`${mcp.url}/health`);
    assert.equal(saude.status, 200);

    const semChave = await fetch(`${mcp.url}/mcp`, { method: 'POST' });
    assert.equal(semChave.status, 401);
    assert.equal(refresh, 0);

    const chaveRuim = await fetch(`${mcp.url}/mcp`, {
      method: 'POST',
      headers: { 'X-MCP-Key': 'segredo-qualquer' },
    });
    assert.equal(chaveRuim.status, 401);
    const textoRuim = await chaveRuim.text();
    assert.equal(textoRuim.includes('segredo-qualquer'), false);

    const lista = await fetch(`${mcp.url}/mcp`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
        'X-MCP-Key': CHAVE_GERENTE,
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
    });
    assert.equal(lista.status, 200);
    const corpoGerente = await lista.text();
    assert.equal(corpoGerente.includes('membros_equipe'), true);
    assert.equal(corpoGerente.includes('ranking_unificado'), true);
    assert.equal(corpoGerente.includes('historico_vendas'), true);
    assert.equal(corpoGerente.includes('dashboard_vendedor'), true);
    assert.equal(corpoGerente.includes('metricas_time'), true);
    assert.equal(corpoGerente.includes('semanas_comerciais'), true);
    assert.equal(corpoGerente.includes('vendas_hoje'), true);
    assert.equal(corpoGerente.includes('insights_anuais'), true);
    assert.equal(corpoGerente.includes('meu_resumo'), false);
    assert.equal(corpoGerente.includes('meus_clientes'), false);
    assert.equal(corpoGerente.includes(CHAVE_GERENTE), false);

    const listaDev = await fetch(`${mcp.url}/mcp`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
        'X-MCP-Key': CHAVE_DEV,
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list' }),
    });
    const corpoDev = await listaDev.text();
    assert.equal(corpoDev.includes('meus_clientes'), true);
    assert.equal(corpoDev.includes('meu_resumo'), true);
    assert.equal(corpoDev.includes('membros_equipe'), true);

    const deNovo = await fetch(`${mcp.url}/mcp`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
        'X-MCP-Key': CHAVE_GERENTE,
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: 3, method: 'tools/list' }),
    });
    assert.equal(deNovo.status, 200);
    assert.equal(refresh, 2);
  } finally {
    await mcp.fechar();
    await api.fechar();
  }
});

test('403 e 429 do validar não disparam outro refresh', async () => {
  const chave = 'bp_33333333-3333-4333-8333-333333333333';
  let refresh = 0;
  let validar = 0;
  const api = await subir(async (req, res) => {
    await lerBody(req);
    if (req.url === '/api/mcp/refresh') {
      refresh += 1;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({
        accessToken: 'bp_cccccccc-cccc-4ccc-8ccc-ccccccccccc3',
        expiraEm: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      }));
      return;
    }
    if (req.url === '/api/mcp/validar') {
      validar += 1;
      const status = validar === 1 ? 403 : 429;
      const message = status === 403
        ? 'Cargo sem permissão para usar o MCP.'
        : 'Muitas requisições ao MCP. Aguarde um minuto.';
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ message }));
      return;
    }
    res.writeHead(404);
    res.end();
  });
  process.env.BLUEPAY_API_URL = api.url;
  const mcp = await subir(atenderPedido);
  const headers = {
    'Content-Type': 'application/json',
    Accept: 'application/json, text/event-stream',
    'X-MCP-Key': chave,
  };
  try {
    const negado = await fetch(`${mcp.url}/mcp`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
    });
    assert.equal(negado.status, 403);
    assert.equal((await negado.text()).includes('Cargo sem permissão'), true);
    assert.equal(refresh, 1);

    const limitado = await fetch(`${mcp.url}/mcp`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list' }),
    });
    assert.equal(limitado.status, 429);
    assert.equal(refresh, 1);
  } finally {
    await mcp.fechar();
    await api.fechar();
  }
});

test('gerente comercial vê o time e diretoria só vê o dashboard geral', async () => {
  const chaveAgatha = 'bp_44444444-4444-4444-8444-444444444444';
  const chaveDiretoria = 'bp_55555555-5555-4555-8555-555555555555';
  const accessAgatha = 'bp_dddddddd-dddd-4ddd-8ddd-ddddddddddd4';
  const accessDiretoria = 'bp_eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee5';
  const api = await subir(async (req, res) => {
    const body = await lerBody(req);
    const json = body ? JSON.parse(body) as { refreshToken?: string; token?: string } : {};
    res.setHeader('Content-Type', 'application/json');
    if (req.url === '/api/mcp/refresh') {
      const accessToken = json.refreshToken === chaveDiretoria ? accessDiretoria : accessAgatha;
      res.end(JSON.stringify({
        accessToken,
        expiraEm: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      }));
      return;
    }
    if (req.url === '/api/mcp/validar') {
      const diretoria = json.token === accessDiretoria;
      res.end(JSON.stringify({
        usuarioId: diretoria ? 4 : 3,
        nome: diretoria ? 'Diretoria' : 'Agatha',
        email: diretoria ? 'diretoria@bluepay.com.br' : 'agatha@bluepay.com.br',
        role: diretoria ? 'DIRETORIA' : 'GERENTE_COMERCIAL',
      }));
      return;
    }
    res.writeHead(404);
    res.end();
  });
  process.env.BLUEPAY_API_URL = api.url;
  const mcp = await subir(atenderPedido);
  const listar = (chave: string) => fetch(`${mcp.url}/mcp`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
      'X-MCP-Key': chave,
    },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
  });
  try {
    const agatha = await (await listar(chaveAgatha)).text();
    assert.equal(agatha.includes('membros_equipe'), true);
    assert.equal(agatha.includes('metricas_gerais'), true);
    assert.equal(agatha.includes('historico_vendas'), false);
    assert.equal(agatha.includes('painel_metas'), false);

    const diretoria = await (await listar(chaveDiretoria)).text();
    assert.equal(diretoria.includes('metricas_gerais'), true);
    assert.equal(diretoria.includes('resumo_dashboard'), true);
    assert.equal(diretoria.includes('membros_equipe'), false);
    assert.equal(diretoria.includes('ranking_unificado'), false);
    assert.equal(diretoria.includes('meu_resumo'), false);
  } finally {
    await mcp.fechar();
    await api.fechar();
  }
});
