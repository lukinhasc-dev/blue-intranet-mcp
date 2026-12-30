import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { ClienteMcp } from '../api-client.js';

export function registrarToolsClientes(server: McpServer, cliente: ClienteMcp) {
  const { apiGet } = cliente;
  server.tool(
    'meus_clientes',
    'Lista os clientes da carteira do vendedor. resumo.total, resumo.ativos e resumo.risco valem para a carteira inteira. A lista respeita pagina, limite e status e vem da maior receita para a menor, no máximo 100 por página.',
    {
      busca: z.string().optional().describe('Texto para filtrar por nome ou CNPJ.'),
      status: z.enum(['ativo', 'atencao', 'risco']).optional(),
      pagina: z.number().int().positive().optional().describe('Página. Padrão: 1.'),
      limite: z.number().int().min(1).max(100).optional().describe('Itens na página. Padrão: 100.'),
    },
    async ({ busca, status, pagina, limite }) => {
      const res = await apiGet('/api/clientes', { busca, status, page: pagina, limit: limite ?? 100 });
      if (!res.ok) return { content: [{ type: 'text' as const, text: `Erro: ${(res.data as any).message ?? res.status}` }] };
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    },
  );

  server.tool(
    'cliente_detalhe',
    'Ficha detalhada de um cliente: dados cadastrais, receita mensal, TPV, produtos ativos, histórico de transações. Use para "quanto o cliente X faturou esse mês?", "quais produtos o cliente X usa?".',
    { id: z.number().int().positive().describe('ID do cliente.'), mes: z.number().optional(), ano: z.number().optional() },
    async ({ id, mes, ano }) => {
      const res = await apiGet(`/api/clientes/${Math.floor(id)}`, { mes, ano });
      if (!res.ok) return { content: [{ type: 'text' as const, text: `Erro: ${(res.data as any).message ?? res.status}` }] };
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    },
  );

  server.tool(
    'prospeccao_cnpj',
    'Consulta se um CNPJ já é cliente da Bluepay. Retorna: MEU_CLIENTE (é seu, com clienteId), CLIENTE_DE_OUTRO (pertence a outro vendedor, com nome comercial), ou DISPONIVEL (livre para prospecção, com dados da Receita Federal: razão social, CNAE, endereço, segmento). Use para "esse CNPJ já é cliente?", "posso prospectar esse CNPJ?", "de quem é esse CNPJ?".',
    {
      cnpj: z.string().describe('CNPJ com ou sem pontuação (14 dígitos).'),
    },
    async ({ cnpj }) => {
      const res = await apiGet('/api/clientes/prospeccao', { cnpj });
      if (!res.ok) return { content: [{ type: 'text' as const, text: `Erro: ${(res.data as any).message ?? res.status}` }] };
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    },
  );

  server.tool(
    'grupos_economicos',
    'Clientes da carteira agrupados por grupo econômico (raiz do CNPJ). Use para "quais grupos econômicos eu atendo?", "quantos CNPJs tem o grupo X?".',
    {},
    async () => {
      const res = await apiGet('/api/clientes/grupo-economico');
      if (!res.ok) return { content: [{ type: 'text' as const, text: `Erro: ${(res.data as any).message ?? res.status}` }] };
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    },
  );
}
