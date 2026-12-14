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
    'Lista os clientes da equipe ou de um vendedor específico com total, receita, TPV, status, resumo da carteira e filtros disponíveis. Use para "quantos clientes o Marcos tem?", "quais clientes da equipe estão em risco?", "qual vendedor tem mais clientes?".',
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
    'Visão geral de receita da equipe ou de um vendedor específico no mês: receita por dia/semana, clientes que faturaram (clientesDoMes), clientes novos (clientesNovosDoMes com nome e receita), totais do mês. Use para "quantos clientes novos entraram pro vendedor X?" ou "quantos clientes do KAM faturaram esse mês?".',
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
    'Ranking da equipe por dia, semana ou MÊS. Dia/semana: receita, TPV, tickets, clientes ativos. Mês: inclui META INDIVIDUAL e % DE ATINGIMENTO por vendedor (ideal para "quem está mais perto da meta?", "a Giovanna atingiu 180% da meta de 25K, o Marcos fez 80% de 535K — quem performou melhor relativamente?"). Aceita data de referência para dia/semana e mes/ano para o mensal. Use para "quem fez mais receita hoje?", "ranking da semana passada", "quem bateu a meta esse mês?", "ranking do time por % de meta".',
    {
      equipe: equipeParam,
      periodo: z.enum(['dia', 'semana', 'mes']).optional().describe('Período do ranking (padrão: dia). "mes" inclui meta e % de atingimento.'),
      data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe('Data de referência YYYY-MM-DD para dia/semana (padrão: hoje).'),
      mes: z.number().int().min(1).max(12).optional().describe('Mês para periodo=mes (padrão: mês atual).'),
      ano: z.number().int().min(2020).max(2100).optional().describe('Ano para periodo=mes (padrão: ano atual).'),
    },
    async ({ equipe, periodo, data, mes, ano }) => {
      const res = await apiGet('/api/gerente/ranking-periodo', { equipe, periodo, data, mes, ano });
      if (!res.ok) return { content: [{ type: 'text' as const, text: `Erro: ${(res.data as any).message ?? res.status}` }] };
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    },
  );

  server.tool(
    'dashboard_vendedor',
    'Dashboard completo de um vendedor com COMPARATIVOS: receita/meta do mês, dados de hoje, histórico 6 meses (receita, TPV, clientes ativos e novos por mês — comparar mês vs mês), dados ANUAIS (receita, TPV, clientes ativos e novos, top clientes, comparativo ano anterior), YoY. Use para "o Marcos fez mais esse mês ou no passado?", "quantos clientes novos o Marcos teve no ano vs ano passado?", comparações entre períodos de um vendedor.',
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
    'composicao_dia_equipe',
    'Composição de receita da equipe (ou de um vendedor) em um dia específico: receita, TPV, DOC, clientes que transacionaram (clientesAtivos), clientes novos (clientesNovos), lista de clientes com flag ehNovo. Use para "quanto o vendedor X fez no dia Y?", "quantos clientes novos o KAM teve no dia Y?". Só para gerente comercial e desenvolvedor.',
    {
      equipe: equipeParam,
      data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe('Data no formato YYYY-MM-DD.'),
      vendedorId: z.number().int().positive().optional().describe('ID do vendedor (omita para toda a equipe).'),
    },
    async ({ equipe, data, vendedorId }) => {
      const res = await apiGet('/api/gerente/composicao-dia', { equipe, data, vendedorId });
      if (!res.ok) return { content: [{ type: 'text' as const, text: `Erro: ${(res.data as any).message ?? res.status}` }] };
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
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
    'Visão macro completa da EMPRESA no mês E no ano. Resumo do mês: receita, TPV, clientes ativos, vendedores ativos, META TOTAL e % de atingimento. Dados de hoje: receita do dia, atingimento acumulado, meta acumulada, realizado acumulado (vem do Dashboard Company/ritmo). Retenção: clientes novos/recorrentes/perdidos vs mês anterior. Mix de produtos. Evolução dos últimos 6 meses. Top 10 clientes. Ranking comercial com meta e % por vendedor. Dados ANUAIS com comparativo ano anterior e YoY mês a mês. Clientes novos por mês no ano. Use para "quanto a empresa faturou?", "quantos % da meta já batemos?", "quanto falta pra meta?", "quanto de TPV temos esse mês?", "quantos clientes novos a empresa teve?". Só para gerente e desenvolvedor.',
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
    'Ritmo e PROJEÇÃO de meta da empresa e por gerente (IS/KAM). Dados: meta do mês, meta por dia útil, meta acumulada até hoje, realizado acumulado, realizado hoje/ontem, saldo carregado (acima/abaixo do ritmo), "precisa hoje" (quanto falta por dia pra bater), atingimento acumulado %, dias úteis totais/decorridos/restantes. Tudo isso GERAL e POR GERENTE. Use para "vamos bater a meta?", "estamos no ritmo?", "quanto precisa fazer por dia pra bater?", "o IS está melhor que o KAM?", "quanto falta pra meta?". Só para gerente e desenvolvedor.',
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
    'Metas individuais e coletivas do ANO inteiro: valor da meta mensal de cada gerente/vendedor (mês a mês e total anual). Use para "qual a meta do Marcos esse mês?", "qual a meta total da equipe no ano?", "quanto cada vendedor precisa fazer por mês?". Combine com ritmo_meta para saber o realizado vs meta. Só para gerente e desenvolvedor.',
    {
      ano: z.number().int().min(2020).max(2100).optional().describe('Ano. Padrão: ano atual.'),
    },
    async ({ ano }) => {
      const res = await apiGet('/api/dashboard/metas', { ano });
      if (!res.ok) return { content: [{ type: 'text' as const, text: `Erro: ${(res.data as any).message ?? res.status}` }] };
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    },
  );

  server.tool(
    'receitas_extras',
    'Receitas extras da empresa no mês: interchange, multibeneficios (receita + TPV), transferência bluecard (PIX + TED), quebra por fonte e por gerente. Use para "quanto tivemos de interchange?", "quanto de multibeneficios esse mês?", "quanto cada gerente trouxe de receita extra?". Só para gerente e desenvolvedor.',
    {
      mes: mesParam,
      ano: anoParam,
    },
    async ({ mes, ano }) => {
      const res = await apiGet('/api/dashboard/receitas-extras', { mes, ano });
      if (!res.ok) return { content: [{ type: 'text' as const, text: `Erro: ${(res.data as any).message ?? res.status}` }] };
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    },
  );
}
