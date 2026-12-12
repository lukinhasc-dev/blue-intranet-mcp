import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { ClienteMcp } from '../api-client.js';

const mesParam = z.number().int().min(1).max(12).optional().describe('Mês (1-12). Padrão: mês atual.');
const anoParam = z.number().int().min(2020).max(2100).optional().describe('Ano. Padrão: ano atual.');

export function registrarToolsMetricas(server: McpServer, cliente: ClienteMcp) {
  const { apiGet } = cliente;
  server.tool(
    'meu_resumo',
    'Resumo de receitas do mês atual: receita líquida, meta, atingimento, comparativo com o mês anterior.',
    { mes: mesParam, ano: anoParam },
    async ({ mes, ano }) => {
      const res = await apiGet('/api/metricas/meu-resumo', { mes, ano });
      if (!res.ok) return { content: [{ type: 'text' as const, text: `Erro: ${(res.data as any).message ?? res.status}` }] };
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    },
  );

  server.tool(
    'visao_geral',
    'Visão geral do vendedor: receita acumulada no mês, ranking na equipe, evolução diária e projeção de fechamento.',
    { mes: mesParam, ano: anoParam },
    async ({ mes, ano }) => {
      const res = await apiGet('/api/metricas/visao-geral', { mes, ano });
      if (!res.ok) return { content: [{ type: 'text' as const, text: `Erro: ${(res.data as any).message ?? res.status}` }] };
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    },
  );

  server.tool(
    'top_clientes',
    'Lista os clientes que mais geraram receita para o vendedor no mês.',
    { mes: mesParam, ano: anoParam },
    async ({ mes, ano }) => {
      const res = await apiGet('/api/metricas/top-clientes', { mes, ano });
      if (!res.ok) return { content: [{ type: 'text' as const, text: `Erro: ${(res.data as any).message ?? res.status}` }] };
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    },
  );

  server.tool(
    'minha_composicao',
    'Composição de receita do vendedor: quanto vem de cada produto (Maquininha, Link, Gateway, etc.).',
    { mes: mesParam, ano: anoParam },
    async ({ mes, ano }) => {
      const res = await apiGet('/api/metricas/minha-composicao', { mes, ano });
      if (!res.ok) return { content: [{ type: 'text' as const, text: `Erro: ${(res.data as any).message ?? res.status}` }] };
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    },
  );

  server.tool(
    'minha_equipe',
    'Métricas da equipe do vendedor (IS ou KAM): receita total, ranking dos membros, meta coletiva.',
    { mes: mesParam, ano: anoParam },
    async ({ mes, ano }) => {
      const res = await apiGet('/api/metricas/equipe', { mes, ano });
      if (!res.ok) return { content: [{ type: 'text' as const, text: `Erro: ${(res.data as any).message ?? res.status}` }] };
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    },
  );

  server.tool(
    'minha_composicao_anual',
    'Composição de receita do vendedor mês a mês no ano: prêmio, white label, multibeneficios, adiantamento e total por mês. Útil para saber em qual mês o vendedor mais lucrou com um produto.',
    { ano: anoParam },
    async ({ ano }) => {
      const anoConsulta = ano ?? new Date().getFullYear();
      const agora = new Date();
      const ateMes = anoConsulta < agora.getFullYear() ? 12
        : anoConsulta === agora.getFullYear() ? agora.getMonth() + 1
        : 0;
      if (ateMes === 0) {
        return { content: [{ type: 'text' as const, text: 'Ano futuro, sem dados.' }] };
      }
      const resultado: any[] = [];
      const LOTE = 3;
      const meses = Array.from({ length: ateMes }, (_, i) => i + 1);
      for (let i = 0; i < meses.length; i += LOTE) {
        const lote = meses.slice(i, i + LOTE);
        const respostas = await Promise.all(
          lote.map(m => apiGet('/api/metricas/minha-composicao', { mes: m, ano: anoConsulta })),
        );
        for (let j = 0; j < lote.length; j++) {
          const r = respostas[j];
          if (r.ok && r.data) {
            resultado.push({ mes: lote[j], ...(r.data as any) });
          } else {
            resultado.push({ mes: lote[j], erro: (r.data as any)?.message ?? 'Sem dados' });
          }
        }
      }
      return { content: [{ type: 'text' as const, text: JSON.stringify({ ano: anoConsulta, meses: resultado }, null, 2) }] };
    },
  );
}
