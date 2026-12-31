import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { ClienteMcp } from '../api-client.js';
import { metaAnualIndisponivel, montarMetaAnualEmpresa } from '../meta-anual-empresa.js';

const equipeParam = z.enum(['IS', 'KAM', 'COMERCIAL']).describe('IS (Inside Sales), KAM ou COMERCIAL (os dois times juntos).');
const mesParam = z.number().int().min(1).max(12).optional().describe('Mês (1-12).');
const anoParam = z.number().int().min(2020).max(2100).optional().describe('Ano.');

export function registrarToolsGerente(server: McpServer, cliente: ClienteMcp) {
  const { apiGet } = cliente;
  server.tool(
    'membros_equipe',
    'Lista os membros (nome, ID e time). Use COMERCIAL para Inside Sales e KAM juntos, ou IS ou KAM para um time. O ID entra nas tools da pessoa.',
    { equipe: equipeParam },
    async ({ equipe }) => {
      const res = await apiGet('/api/gerente/membros', { equipe });
      if (!res.ok) return { content: [{ type: 'text' as const, text: `Erro: ${(res.data as any).message ?? res.status}` }] };
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    },
  );

  server.tool(
    'clientes_equipe',
    'Lista os clientes da equipe ou de uma pessoa. resumo.total, resumo.ativos e resumo.risco valem para a carteira inteira. A lista respeita pagina, limite e status e vem da maior receita para a menor, no máximo 100 por página. Use COMERCIAL para os dois times.',
    {
      equipe: equipeParam,
      vendedorId: z.number().int().positive().optional().describe('ID da pessoa. Omita para o time inteiro.'),
      busca: z.string().optional().describe('Nome ou CNPJ.'),
      status: z.enum(['ativo', 'atencao', 'risco']).optional().describe('Filtra a lista. O resumo continua sendo da carteira inteira.'),
      pagina: z.number().int().positive().optional().describe('Página. Padrão: 1.'),
      limite: z.number().int().min(1).max(100).optional().describe('Itens na página. Padrão: 100.'),
    },
    async ({ equipe, vendedorId, busca, status, pagina, limite }) => {
      const res = await apiGet('/api/gerente/clientes', {
        equipe,
        vendedorId,
        busca,
        status,
        page: pagina,
        limit: limite ?? 100,
      });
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
    'Ranking do time por dia, semana ou mês. Mês inclui meta e percentual de cada pessoa. COMERCIAL junta Inside Sales e KAM. Para o ano inteiro, use ranking_unificado.',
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
    'Dashboard de uma pessoa do time. aba=mensal é o mês pedido, com o mesmo mês do ano anterior, retenção e o dia de hoje. aba=anual é o ano inteiro. Q1, Q2, Q3 e Q4 são os trimestres. Pegue o vendedorId em membros_equipe.',
    {
      equipe: equipeParam,
      vendedorId: z.number().int().positive().describe('ID da pessoa.'),
      aba: z.enum(['mensal', 'Q1', 'Q2', 'Q3', 'Q4', 'anual']).optional().describe('Recorte. Padrão: mensal. Use anual para o ano.'),
      mes: mesParam,
      ano: anoParam,
    },
    async ({ equipe, vendedorId, aba, mes, ano }) => {
      const res = await apiGet(`/api/gerente/pessoal/${Math.floor(vendedorId)}`, { equipe, aba, mes, ano });
      if (!res.ok) return { content: [{ type: 'text' as const, text: `Erro: ${(res.data as any).message ?? res.status}` }] };
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    },
  );

  server.tool(
    'composicao_vendedor',
    'Composição de receita por produto (prêmio, white label, multibeneficios, adiantamento) de uma pessoa ou do time no mês. COMERCIAL junta Inside Sales e KAM.',
    {
      equipe: equipeParam,
      vendedorId: z.number().int().positive().optional().describe('ID da pessoa. Omita para o time inteiro.'),
      mes: mesParam,
      ano: anoParam,
    },
    async ({ equipe, vendedorId, mes, ano }) => {
      const res = await apiGet('/api/metricas/composicao-equipe', { equipe, mes, ano });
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
    'Composição de receita do time, ou de uma pessoa, mês a mês no ano: prêmio, white label, multibeneficios, adiantamento e total. COMERCIAL junta Inside Sales e KAM.',
    {
      equipe: equipeParam,
      vendedorId: z.number().int().positive().optional().describe('ID da pessoa. Omita para o time inteiro.'),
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
        const params = (m: number): Record<string, any> => ({ mes: m, ano: anoConsulta, equipe });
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
    'Composição de receita do time, ou de uma pessoa, em um dia: receita, TPV, DOC, clientes que transacionaram e clientes novos. COMERCIAL junta os dois times.',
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
    'Visão da empresa no mês e no ano: receita, TPV, clientes, retenção, mix, evolução, top clientes e ranking. Para quanto falta da meta anual da empresa, use só meta_anual_empresa. Esse bloco soma as 8 fontes do painel, inclusive a taxa de transferência (TED/DOC). anual.em_aberto é só o prêmio do banco e não responde essa pergunta.',
    {
      mes: mesParam,
      ano: anoParam,
    },
    async ({ mes, ano }) => {
      const agora = new Date();
      const anoConsulta = ano ?? agora.getFullYear();
      const [res, resumo] = await Promise.all([
        apiGet('/api/metricas/geral', { mes, ano }),
        apiGet('/api/metricas/resumo-anual-dc', { ano: anoConsulta }),
      ]);
      if (!res.ok) return { content: [{ type: 'text' as const, text: `Erro: ${(res.data as any).message ?? res.status}` }] };
      const base: Record<string, unknown> = res.data && typeof res.data === 'object'
        ? { ...(res.data as Record<string, unknown>) }
        : { dados: res.data };
      const calculado = resumo.ok ? montarMetaAnualEmpresa(resumo.data, anoConsulta, agora) : null;
      const daApi = base.meta_anual_empresa;
      const apiUtil = daApi && typeof daApi === 'object' && !('erro' in daApi) ? daApi : null;
      const metaAnual = calculado
        ?? apiUtil
        ?? metaAnualIndisponivel((resumo.data as any)?.message ?? 'A composição anual da empresa não veio.');
      return { content: [{ type: 'text' as const, text: JSON.stringify({ ...base, meta_anual_empresa: metaAnual }, null, 2) }] };
    },
  );

  server.tool(
    'ritmo_meta',
    'Ritmo da meta da empresa e de cada time: meta do mês, meta do dia, realizado, saldo e quanto falta por dia. Compara Inside Sales e KAM.',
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
    'Metas do ano, da empresa e de cada pessoa, mês a mês. Combine com ritmo_meta para o realizado.',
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
    'Receitas extras da empresa no mês: antecipação, multibenefícios, white label, interchange e transferência Bluecard. Não inclui a taxa de transferência (TED/DOC). Essa taxa é receita_doc em meta_anual_empresa, dentro de metricas_gerais ou resumo_anual.',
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

/** Rotas da Head Comercial: os dois times juntos e o histórico da empresa. */
export function registrarToolsHead(server: McpServer, cliente: ClienteMcp) {
  const { apiGet } = cliente;

  server.tool(
    'ranking_unificado',
    'Ranking de Inside Sales e KAM juntos, cada pessoa com o time. periodo=dia, semana, mes ou ano. mes inclui meta e atingimento.',
    {
      periodo: z.enum(['dia', 'semana', 'mes', 'ano']).optional().describe('Padrão: dia.'),
      data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe('Data YYYY-MM-DD para dia ou semana. Padrão: hoje.'),
      mes: mesParam,
      ano: anoParam,
    },
    async ({ periodo, data, mes, ano }) => {
      const res = await apiGet('/api/gerente/ranking-unificado', { periodo, data, mes, ano });
      if (!res.ok) return { content: [{ type: 'text' as const, text: `Erro: ${(res.data as any).message ?? res.status}` }] };
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    },
  );

  server.tool(
    'historico_vendas',
    'Vendas realizadas da empresa, os dois times juntos. periodo=dia devolve as vendas do dia. periodo=mes soma os dias. periodo=ano soma os meses. Cada resposta traz totais e ranking.',
    {
      periodo: z.enum(['dia', 'mes', 'ano']).describe('dia, mes ou ano.'),
      data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe('Data YYYY-MM-DD quando periodo=dia. Padrão: hoje.'),
      mes: mesParam,
      ano: anoParam,
    },
    async ({ periodo, data, mes, ano }) => {
      const caminho = periodo === 'dia'
        ? '/api/gerente/historico/dia'
        : periodo === 'mes'
          ? '/api/gerente/historico/mes'
          : '/api/gerente/historico/ano';
      const res = await apiGet(caminho, { data, mes, ano });
      if (!res.ok) return { content: [{ type: 'text' as const, text: `Erro: ${(res.data as any).message ?? res.status}` }] };
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    },
  );

  server.tool(
    'resumo_anual',
    'Meta anual da empresa no painel. realizado soma as 8 fontes do Dashboard Company, inclusive a taxa de transferência (TED/DOC) em receita_doc. em_aberto é a meta menos esse realizado. É a consulta certa para quanto falta bater a meta do ano.',
    { ano: anoParam },
    async ({ ano }) => {
      const agora = new Date();
      const anoConsulta = ano ?? agora.getFullYear();
      const res = await apiGet('/api/metricas/resumo-anual-dc', { ano: anoConsulta });
      if (!res.ok) return { content: [{ type: 'text' as const, text: `Erro: ${(res.data as any).message ?? res.status}` }] };
      const metaAnual = montarMetaAnualEmpresa(res.data, anoConsulta, agora)
        ?? metaAnualIndisponivel('A composição anual da empresa não veio.');
      return { content: [{ type: 'text' as const, text: JSON.stringify({ meta_anual_empresa: metaAnual, resumo: res.data }, null, 2) }] };
    },
  );

  server.tool(
    'resumo_dashboard',
    'Resumo do Dashboard Company no mês: a visão da empresa que a tela comercial usa.',
    { mes: mesParam, ano: anoParam },
    async ({ mes, ano }) => {
      const res = await apiGet('/api/dashboard/resumo', { mes, ano });
      if (!res.ok) return { content: [{ type: 'text' as const, text: `Erro: ${(res.data as any).message ?? res.status}` }] };
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    },
  );

  server.tool(
    'painel_metas',
    'Painel de metas do mês: meta, realizado e correção de cada pessoa e da empresa.',
    { mes: mesParam, ano: anoParam },
    async ({ mes, ano }) => {
      const agora = new Date();
      const res = await apiGet('/api/metas/painel', {
        mes: mes ?? agora.getMonth() + 1,
        ano: ano ?? agora.getFullYear(),
      });
      if (!res.ok) return { content: [{ type: 'text' as const, text: `Erro: ${(res.data as any).message ?? res.status}` }] };
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    },
  );

  server.tool(
    'metricas_time',
    'Dashboard do time no mês e no ano: receita, meta, atingimento, ranking de cada pessoa, retenção, mix e comparativo com o ano anterior. COMERCIAL junta Inside Sales e KAM. É a tela Insights da Head. Para uma pessoa, use dashboard_vendedor.',
    { equipe: equipeParam, mes: mesParam, ano: anoParam },
    async ({ equipe, mes, ano }) => {
      const res = await apiGet('/api/metricas/equipe', { equipe, mes, ano });
      if (!res.ok) return { content: [{ type: 'text' as const, text: `Erro: ${(res.data as any).message ?? res.status}` }] };
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    },
  );

  server.tool(
    'semanas_comerciais',
    'Semanas do mês do time: receita e TPV de cada semana, e o mesmo mês do ano anterior. COMERCIAL junta Inside Sales e KAM.',
    { equipe: equipeParam, mes: mesParam, ano: anoParam },
    async ({ equipe, mes, ano }) => {
      const agora = new Date();
      const res = await apiGet('/api/metricas/semanas', {
        equipe,
        mes: mes ?? agora.getMonth() + 1,
        ano: ano ?? agora.getFullYear(),
      });
      if (!res.ok) return { content: [{ type: 'text' as const, text: `Erro: ${(res.data as any).message ?? res.status}` }] };
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    },
  );

  server.tool(
    'vendas_hoje',
    'Vendas de hoje da empresa e o pódio do dia.',
    {},
    async () => {
      const res = await apiGet('/api/metricas/vendas-hoje');
      if (!res.ok) return { content: [{ type: 'text' as const, text: `Erro: ${(res.data as any).message ?? res.status}` }] };
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    },
  );

  server.tool(
    'insights_anuais',
    'Recorte anual da empresa: mix, top clientes, ranking dos meses e composição. A tela de Insights usa isto no trimestre e no ano.',
    { ano: anoParam },
    async ({ ano }) => {
      const res = await apiGet('/api/metricas/insights-anuais', { ano });
      if (!res.ok) return { content: [{ type: 'text' as const, text: `Erro: ${(res.data as any).message ?? res.status}` }] };
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    },
  );

  server.tool(
    'composicao_anual_equipe',
    'Composição somada no ano, por pessoa: prêmio, white label, multibeneficios, adiantamento e total. COMERCIAL junta Inside Sales e KAM. Para o mês a mês, use composicao_equipe_mensal.',
    { equipe: equipeParam, ano: anoParam },
    async ({ equipe, ano }) => {
      const res = await apiGet('/api/metricas/composicao-equipe-anual', { equipe, ano });
      if (!res.ok) return { content: [{ type: 'text' as const, text: `Erro: ${(res.data as any).message ?? res.status}` }] };
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    },
  );
}

/** Diretoria: a mesma consulta da aba Geral do Dashboard Comercial, e nada além dela. */
export function registrarToolsDashboardGeral(server: McpServer, cliente: ClienteMcp) {
  const { apiGet } = cliente;

  server.tool(
    'metricas_gerais',
    'Dashboard geral da empresa no mês e no ano: receita, TPV, clientes, retenção, mix, evolução, top clientes e ranking. Não abre time nem ficha de uma pessoa.',
    {
      mes: mesParam,
      ano: anoParam,
    },
    async ({ mes, ano }) => {
      const agora = new Date();
      const anoConsulta = ano ?? agora.getFullYear();
      const [res, resumo] = await Promise.all([
        apiGet('/api/metricas/geral', { mes, ano }),
        apiGet('/api/metricas/resumo-anual-dc', { ano: anoConsulta }),
      ]);
      if (!res.ok) return { content: [{ type: 'text' as const, text: `Erro: ${(res.data as any).message ?? res.status}` }] };
      const base: Record<string, unknown> = res.data && typeof res.data === 'object'
        ? { ...(res.data as Record<string, unknown>) }
        : { dados: res.data };
      const calculado = resumo.ok ? montarMetaAnualEmpresa(resumo.data, anoConsulta, agora) : null;
      const daApi = base.meta_anual_empresa;
      const apiUtil = daApi && typeof daApi === 'object' && !('erro' in daApi) ? daApi : null;
      const metaAnual = calculado
        ?? apiUtil
        ?? metaAnualIndisponivel((resumo.data as any)?.message ?? 'A composição anual da empresa não veio.');
      return { content: [{ type: 'text' as const, text: JSON.stringify({ ...base, meta_anual_empresa: metaAnual }, null, 2) }] };
    },
  );

  server.tool(
    'resumo_dashboard',
    'Resumo do mês no Dashboard Company, o mesmo bloco da aba Geral. Não lista pessoas nem clientes de um time.',
    { mes: mesParam, ano: anoParam },
    async ({ mes, ano }) => {
      const res = await apiGet('/api/dashboard/resumo', { mes, ano });
      if (!res.ok) return { content: [{ type: 'text' as const, text: `Erro: ${(res.data as any).message ?? res.status}` }] };
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    },
  );
}
