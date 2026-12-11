import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { ClienteMcp } from '../api-client.js';

export function registrarToolsCarteira(server: McpServer, cliente: ClienteMcp) {
  const { apiGet } = cliente;
  server.tool(
    'radar_risco',
    'Clientes em risco ou queda de receita na carteira do vendedor. Útil para ações preventivas de retenção.',
    {},
    async () => {
      const res = await apiGet('/api/carteira/risco');
      if (!res.ok) return { content: [{ type: 'text' as const, text: `Erro: ${(res.data as any).message ?? res.status}` }] };
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    },
  );

  server.tool(
    'cross_sell',
    'Oportunidades de cross-sell: clientes que usam poucos produtos e poderiam ativar outros (Maquininha, Link, Gateway, etc.).',
    {},
    async () => {
      const res = await apiGet('/api/carteira/cross-sell');
      if (!res.ok) return { content: [{ type: 'text' as const, text: `Erro: ${(res.data as any).message ?? res.status}` }] };
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    },
  );
}
