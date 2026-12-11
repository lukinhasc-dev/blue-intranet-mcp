import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { ClienteMcp } from '../api-client.js';

export function registrarToolsMetricas(server: McpServer, cliente: ClienteMcp) {
  const { apiGet } = cliente;
  server.tool(
    'meu_resumo',
    'Resumo de receitas do mês atual: receita líquida, meta, atingimento, comparativo com o mês anterior.',
    { mes: z.number().optional().describe('Mês (1-12). Padrão: mês atual.'), ano: z.number().optional().describe('Ano. Padrão: ano atual.') },
    async ({ mes, ano }) => {
      const res = await apiGet('/api/metricas/meu-resumo', { mes, ano });
      if (!res.ok) return { content: [{ type: 'text' as const, text: `Erro: ${(res.data as any).message ?? res.status}` }] };
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    },
  );

  server.tool(
    'visao_geral',
    'Visão geral do vendedor: receita acumulada no mês, ranking na equipe, evolução diária e projeção de fechamento.',
    { mes: z.number().optional().describe('Mês (1-12).'), ano: z.number().optional().describe('Ano.') },
    async ({ mes, ano }) => {
      const res = await apiGet('/api/metricas/visao-geral', { mes, ano });
      if (!res.ok) return { content: [{ type: 'text' as const, text: `Erro: ${(res.data as any).message ?? res.status}` }] };
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    },
  );

  server.tool(
    'top_clientes',
    'Lista os clientes que mais geraram receita para o vendedor no mês.',
    { mes: z.number().optional().describe('Mês (1-12).'), ano: z.number().optional().describe('Ano.') },
    async ({ mes, ano }) => {
      const res = await apiGet('/api/metricas/top-clientes', { mes, ano });
      if (!res.ok) return { content: [{ type: 'text' as const, text: `Erro: ${(res.data as any).message ?? res.status}` }] };
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    },
  );

  server.tool(
    'minha_composicao',
    'Composição de receita do vendedor: quanto vem de cada produto (Maquininha, Link, Gateway, etc.).',
    { mes: z.number().optional().describe('Mês (1-12).'), ano: z.number().optional().describe('Ano.') },
    async ({ mes, ano }) => {
      const res = await apiGet('/api/metricas/minha-composicao', { mes, ano });
      if (!res.ok) return { content: [{ type: 'text' as const, text: `Erro: ${(res.data as any).message ?? res.status}` }] };
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    },
  );

  server.tool(
    'minha_equipe',
    'Métricas da equipe do vendedor (IS ou KAM): receita total, ranking dos membros, meta coletiva.',
    { mes: z.number().optional().describe('Mês (1-12).'), ano: z.number().optional().describe('Ano.') },
    async ({ mes, ano }) => {
      const res = await apiGet('/api/metricas/equipe', { mes, ano });
      if (!res.ok) return { content: [{ type: 'text' as const, text: `Erro: ${(res.data as any).message ?? res.status}` }] };
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    },
  );
}
