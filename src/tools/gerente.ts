import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { ClienteMcp } from '../api-client.js';

const equipeParam = z.enum(['IS', 'KAM']).describe('Equipe: IS (Inside Sales) ou KAM.');

export function registrarToolsGerente(server: McpServer, cliente: ClienteMcp) {
  const { apiGet } = cliente;
  server.tool(
    'membros_equipe',
    'Lista os membros de uma equipe (nome e ID). Informe IS ou KAM.',
    { equipe: equipeParam },
    async ({ equipe }) => {
      const res = await apiGet('/api/gerente/membros', { equipe });
      if (!res.ok) return { content: [{ type: 'text' as const, text: `Erro: ${(res.data as any).message ?? res.status}` }] };
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    },
  );

  server.tool(
    'clientes_equipe',
    'Clientes de toda a equipe ou de um vendedor específico.',
    {
      equipe: equipeParam,
      vendedorId: z.number().optional().describe('ID do vendedor para filtrar. Omita para ver toda a equipe.'),
    },
    async ({ equipe, vendedorId }) => {
      const res = await apiGet('/api/gerente/clientes', { equipe, vendedorId });
      if (!res.ok) return { content: [{ type: 'text' as const, text: `Erro: ${(res.data as any).message ?? res.status}` }] };
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    },
  );

  server.tool(
    'receitas_equipe',
    'Receita por dia/semana da equipe ou de um vendedor específico.',
    {
      equipe: equipeParam,
      vendedorId: z.number().optional().describe('ID do vendedor (omita para toda a equipe).'),
      mes: z.number().optional().describe('Mês (1-12).'),
      ano: z.number().optional().describe('Ano.'),
    },
    async ({ equipe, vendedorId, mes, ano }) => {
      const res = await apiGet('/api/gerente/receitas', { equipe, vendedorId, mes, ano });
      if (!res.ok) return { content: [{ type: 'text' as const, text: `Erro: ${(res.data as any).message ?? res.status}` }] };
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    },
  );

  server.tool(
    'ranking_equipe',
    'Ranking da equipe por receita no dia ou na semana.',
    {
      equipe: equipeParam,
      periodo: z.enum(['dia', 'semana']).optional().describe('Período do ranking (padrão: dia).'),
    },
    async ({ equipe, periodo }) => {
      const res = await apiGet('/api/gerente/ranking-periodo', { equipe, periodo });
      if (!res.ok) return { content: [{ type: 'text' as const, text: `Erro: ${(res.data as any).message ?? res.status}` }] };
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    },
  );

  server.tool(
    'dashboard_vendedor',
    'Dashboard pessoal de um vendedor da equipe: receita, meta, atingimento, composição.',
    {
      equipe: equipeParam,
      vendedorId: z.number().describe('ID do vendedor.'),
      mes: z.number().optional().describe('Mês (1-12).'),
      ano: z.number().optional().describe('Ano.'),
    },
    async ({ equipe, vendedorId, mes, ano }) => {
      const res = await apiGet(`/api/gerente/pessoal/${vendedorId}`, { equipe, mes, ano });
      if (!res.ok) return { content: [{ type: 'text' as const, text: `Erro: ${(res.data as any).message ?? res.status}` }] };
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    },
  );
}
