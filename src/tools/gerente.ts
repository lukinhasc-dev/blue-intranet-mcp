import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { ClienteMcp } from '../api-client.js';

const equipeParam = z.enum(['IS', 'KAM']).describe('Equipe: IS (Inside Sales) ou KAM.');
const equipeOuTodasParam = z.enum(['IS', 'KAM', 'TODAS']).describe('Equipe: IS, KAM ou TODAS (empresa inteira).');
const mesParam = z.number().int().min(1).max(12).optional().describe('Mês (1-12).');
const anoParam = z.number().int().min(2020).max(2100).optional().describe('Ano.');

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
      vendedorId: z.number().int().positive().optional().describe('ID do vendedor para filtrar. Omita para ver toda a equipe.'),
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
      vendedorId: z.number().int().positive().optional().describe('ID do vendedor (omita para toda a equipe).'),
      mes: mesParam,
      ano: anoParam,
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
      vendedorId: z.number().int().positive().describe('ID do vendedor.'),
      mes: mesParam,
      ano: anoParam,
    },
    async ({ equipe, vendedorId, mes, ano }) => {
      const res = await apiGet(`/api/gerente/pessoal/${Math.floor(vendedorId)}`, { equipe, mes, ano });
      if (!res.ok) return { content: [{ type: 'text' as const, text: `Erro: ${(res.data as any).message ?? res.status}` }] };
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    },
  );

  server.tool(
    'composicao_vendedor',
    'Composição detalhada de receita por produto (prêmio, white label, multibeneficios, adiantamento) de um vendedor ou de toda a equipe/empresa no mês. Útil para comparar vendedores ou saber quem mais se destacou. Só para gerente comercial e desenvolvedor.',
    {
      equipe: equipeOuTodasParam,
      vendedorId: z.number().int().positive().optional().describe('ID do vendedor para filtrar. Omita para ver toda a equipe.'),
      mes: mesParam,
      ano: anoParam,
    },
    async ({ equipe, vendedorId, mes, ano }) => {
      const params: Record<string, any> = { mes, ano };
      if (equipe !== 'TODAS') params.equipe = equipe;
      const res = await apiGet('/api/metricas/composicao-equipe', params);
      if (!res.ok) return { content: [{ type: 'text' as const, text: `Erro: ${(res.data as any).message ?? res.status}` }] };
      const dados = res.data as any[];
      const resultado = vendedorId ? dados.filter((d: any) => d.vendedorId === vendedorId) : dados;
      if (vendedorId && resultado.length === 0) {
        return { content: [{ type: 'text' as const, text: 'Nenhuma composição encontrada para esse vendedor na equipe informada.' }] };
      }
      return { content: [{ type: 'text' as const, text: JSON.stringify(resultado, null, 2) }] };
    },
  );

  server.tool(
    'composicao_equipe_mensal',
    'Composição de receita da equipe ou empresa inteira (ou de um vendedor) mês a mês no ano: prêmio, white label, multibeneficios, adiantamento e total por mês. Útil para comparar meses, descobrir qual teve mais receita de um produto, ou analisar anos anteriores. Só para gerente comercial e desenvolvedor.',
    {
      equipe: equipeOuTodasParam,
      vendedorId: z.number().int().positive().optional().describe('ID do vendedor para filtrar. Omita para ver toda a equipe.'),
      ano: z.number().int().min(2020).max(2100).optional().describe('Ano. Padrão: ano atual. Aceita anos anteriores (ex.: 2025, 2024).'),
    },
    async ({ equipe, vendedorId, ano }) => {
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
        const params = (m: number): Record<string, any> => {
          const p: Record<string, any> = { mes: m, ano: anoConsulta };
          if (equipe !== 'TODAS') p.equipe = equipe;
          return p;
        };
        const respostas = await Promise.all(
          lote.map(m => apiGet('/api/metricas/composicao-equipe', params(m))),
        );
        for (let j = 0; j < lote.length; j++) {
          const r = respostas[j];
          if (r.ok && Array.isArray(r.data)) {
            const dados = vendedorId ? (r.data as any[]).filter((d: any) => d.vendedorId === vendedorId) : r.data;
            resultado.push({ mes: lote[j], composicoes: dados });
          } else {
            resultado.push({ mes: lote[j], erro: (r.data as any)?.message ?? 'Sem dados' });
          }
        }
      }
      if (vendedorId && resultado.every(m => !m.composicoes?.length)) {
        return { content: [{ type: 'text' as const, text: 'Nenhuma composição encontrada para esse vendedor na equipe informada.' }] };
      }
      return { content: [{ type: 'text' as const, text: JSON.stringify({ ano: anoConsulta, equipe, meses: resultado }, null, 2) }] };
    },
  );

  server.tool(
    'cliente_detalhe_equipe',
    'Ficha detalhada de um cliente da equipe: dados cadastrais, receita, produtos ativos, histórico. O gerente consegue ver qualquer cliente de qualquer vendedor da equipe.',
    {
      equipe: equipeParam,
      clienteId: z.number().int().positive().describe('ID do cliente.'),
      mes: mesParam,
      ano: anoParam,
    },
    async ({ equipe, clienteId, mes, ano }) => {
      const res = await apiGet(`/api/gerente/clientes/${Math.floor(clienteId)}`, { equipe, mes, ano });
      if (!res.ok) return { content: [{ type: 'text' as const, text: `Erro: ${(res.data as any).message ?? res.status}` }] };
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    },
  );

  server.tool(
    'metricas_gerais',
    'Visão macro da empresa no mês: faturamento total, TPV, clientes ativos, retenção, mix de produtos, evolução mensal, ranking comercial e top clientes. Só para gerente e desenvolvedor.',
    {
      mes: mesParam,
      ano: anoParam,
    },
    async ({ mes, ano }) => {
      const res = await apiGet('/api/metricas/geral', { mes, ano });
      if (!res.ok) return { content: [{ type: 'text' as const, text: `Erro: ${(res.data as any).message ?? res.status}` }] };
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    },
  );

  server.tool(
    'ritmo_meta',
    'Ritmo de atingimento de meta da empresa: projeção de fechamento do mês, atingimento acumulado por vendedor. Responde "vamos bater a meta?". Só para gerente e desenvolvedor.',
    {
      mes: mesParam,
      ano: anoParam,
    },
    async ({ mes, ano }) => {
      const res = await apiGet('/api/dashboard/ritmo', { mes, ano });
      if (!res.ok) return { content: [{ type: 'text' as const, text: `Erro: ${(res.data as any).message ?? res.status}` }] };
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    },
  );

  server.tool(
    'metas_equipe',
    'Metas individuais e coletivas do ano: quanto cada vendedor precisa atingir, quanto já realizou, quanto falta. Só para gerente e desenvolvedor.',
    {
      ano: z.number().int().min(2020).max(2100).optional().describe('Ano. Padrão: ano atual.'),
    },
    async ({ ano }) => {
      const res = await apiGet('/api/dashboard/metas', { ano });
      if (!res.ok) return { content: [{ type: 'text' as const, text: `Erro: ${(res.data as any).message ?? res.status}` }] };
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    },
  );
}
