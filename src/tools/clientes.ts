import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { ClienteMcp } from '../api-client.js';

export function registrarToolsClientes(server: McpServer, cliente: ClienteMcp) {
  const { apiGet } = cliente;
  server.tool(
    'meus_clientes',
    'Lista os clientes da carteira do vendedor. Aceita busca por nome/CNPJ e paginação.',
    {
      busca: z.string().optional().describe('Texto para filtrar por nome ou CNPJ.'),
      pagina: z.number().optional().describe('Número da página (padrão: 1).'),
      ordenar: z.enum(['receita_liquida', 'nome', 'tpv']).optional().describe('Campo de ordenação.'),
    },
    async ({ busca, pagina, ordenar }) => {
      const res = await apiGet('/api/clientes', { busca, pagina, ordenar });
      if (!res.ok) return { content: [{ type: 'text' as const, text: `Erro: ${(res.data as any).message ?? res.status}` }] };
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    },
  );

  server.tool(
    'cliente_detalhe',
    'Ficha detalhada de um cliente: dados cadastrais, receita mensal, produtos ativos, histórico.',
    { id: z.number().int().positive().describe('ID do cliente.'), mes: z.number().optional(), ano: z.number().optional() },
    async ({ id, mes, ano }) => {
      const res = await apiGet(`/api/clientes/${Math.floor(id)}`, { mes, ano });
      if (!res.ok) return { content: [{ type: 'text' as const, text: `Erro: ${(res.data as any).message ?? res.status}` }] };
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    },
  );

  server.tool(
    'grupos_economicos',
    'Clientes da carteira agrupados por grupo econômico (raiz do CNPJ).',
    {},
    async () => {
      const res = await apiGet('/api/clientes/grupo-economico');
      if (!res.ok) return { content: [{ type: 'text' as const, text: `Erro: ${(res.data as any).message ?? res.status}` }] };
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    },
  );
}
