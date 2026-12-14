import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { ClienteMcp } from '../api-client.js';

const mesParam = z.number().int().min(1).max(12).optional().describe('Mês (1-12). Padrão: mês atual.');
const anoParam = z.number().int().min(2020).max(2100).optional().describe('Ano. Padrão: ano atual.');

export function registrarToolsMetricas(server: McpServer, cliente: ClienteMcp) {
  const { apiGet } = cliente;
  server.tool(
    'meu_resumo',
    'Dashboard completo do vendedor com COMPARATIVOS embutidos: receita/meta do mês, dados de hoje (receita, clientes ativos, clientes novos), histórico dos últimos 6 meses (receita, TPV, clientes ativos e novos por mês — comparar mês vs mês), dados ANUAIS (receita, TPV, clientes ativos e novos, top clientes, comparativo ano anterior), YoY mês a mês, e RETENÇÃO de clientes (novos/recorrentes/perdidos vs mês anterior, taxa de retenção %). Use para "fiz mais esse mês ou no passado?", "quantos clientes perdi esse mês?", "qual minha taxa de retenção?", "como estou comparado ao ano passado?".',
    { mes: mesParam, ano: anoParam },
    async ({ mes, ano }) => {
      const res = await apiGet('/api/metricas/meu-resumo', { mes, ano });
      if (!res.ok) return { content: [{ type: 'text' as const, text: `Erro: ${(res.data as any).message ?? res.status}` }] };
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    },
  );

  server.tool(
    'visao_geral',
    'Visão geral do vendedor no mês com quebra DIÁRIA e SEMANAL: receita acumulada, evolução por dia (dias[]) e por semana (semanas[]) com receita/TPV/clientesAtivos/clientesNovos em cada período, clientes que faturaram (clientesDoMes), clientes novos (clientesNovosDoMes). Use para "quantos clientes novos tive esse mês?", "qual semana do mês fui melhor?", "qual dia fiz mais receita?".',
    { mes: mesParam, ano: anoParam },
    async ({ mes, ano }) => {
      const res = await apiGet('/api/metricas/visao-geral', { mes, ano });
      if (!res.ok) return { content: [{ type: 'text' as const, text: `Erro: ${(res.data as any).message ?? res.status}` }] };
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    },
  );

  server.tool(
    'top_clientes',
    'Top clientes do vendedor no mês por receita: nome, receita, TPV, taxa média, ticket médio, qtd tickets. Use para "quem é meu melhor cliente?", "quais clientes devo focar?", "meus 5 maiores clientes esse mês".',
    { mes: mesParam, ano: anoParam },
    async ({ mes, ano }) => {
      const res = await apiGet('/api/metricas/top-clientes', { mes, ano });
      if (!res.ok) return { content: [{ type: 'text' as const, text: `Erro: ${(res.data as any).message ?? res.status}` }] };
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    },
  );

  server.tool(
    'minha_composicao',
    'Composição de receita do vendedor por PRODUTO no mês: Maquininha, Link de Pagamento, Gateway, Boleto, PIX, etc. Mostra qtd tickets, receita e % de cada produto. Use para "qual produto me traz mais receita?", "quanto vem de PIX?", "qual meu mix de produtos?".',
    { mes: mesParam, ano: anoParam },
    async ({ mes, ano }) => {
      const res = await apiGet('/api/metricas/minha-composicao', { mes, ano });
      if (!res.ok) return { content: [{ type: 'text' as const, text: `Erro: ${(res.data as any).message ?? res.status}` }] };
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    },
  );

  server.tool(
    'minha_equipe',
    'Dashboard completo da equipe do vendedor (IS ou KAM): receita total, TPV, meta da equipe e % de atingimento, ranking dos membros (receita, meta, pct_meta, clientes ativos/novos), receita de hoje, dados do mês anterior, retenção de clientes (novos/recorrentes/perdidos), mix de produtos, histórico mensal com crescimento %, top clientes, dados ANUAIS com comparativo ano anterior e YoY. Use para "como está minha equipe?", "quem lidera o ranking?", "a equipe vai bater a meta?".',
    { mes: mesParam, ano: anoParam },
    async ({ mes, ano }) => {
      const res = await apiGet('/api/metricas/equipe', { mes, ano });
      if (!res.ok) return { content: [{ type: 'text' as const, text: `Erro: ${(res.data as any).message ?? res.status}` }] };
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    },
  );

  server.tool(
    'minha_composicao_dia',
    'Composição de receita do vendedor em um dia específico: receita, TPV, DOC, clientes que transacionaram (clientesAtivos), clientes novos (clientesNovos), lista de clientes com flag ehNovo, e taxa média. Use para "quanto eu fiz no dia X?", "quantos clientes novos tive no dia X?", "quais clientes transacionaram no dia X?".',
    {
      data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe('Data no formato YYYY-MM-DD.'),
    },
    async ({ data }) => {
      const res = await apiGet('/api/metricas/composicao-dia', { data });
      if (!res.ok) return { content: [{ type: 'text' as const, text: `Erro: ${(res.data as any).message ?? res.status}` }] };
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    },
  );

  server.tool(
    'minha_composicao_anual',
    'Composição de receita do vendedor MÊS A MÊS no ano: prêmio, white label, multibeneficios, adiantamento e total por mês. Use para "em qual mês eu mais lucrei com white label?", "como minha composição evoluiu no ano?", "quanto de multibeneficios fiz em cada mês?".',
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
