# Blue Intranet MCP

Servidor MCP para consultar métricas e clientes da Intranet Bluepay via assistentes de IA.

## Pré-requisitos

- Conta com o MCP ativado em Usuários
- Chave gerada na intranet (Configurações > MCP)
- Claude Code, Claude Desktop, Cursor ou Grok

O servidor sobe num container na mesma VM da intranet. Quem usa não clona o repositório e não instala o Node.

## Uso no Claude Code

```bash
claude mcp remove bluepay-intranet -s user 2>/dev/null
claude mcp add --transport http --scope user bluepay-intranet https://bluepay-intranet.com.br/mcp --header "X-MCP-Key: $CHAVE"
unset CHAVE
```

`$CHAVE` é a chave copiada em Configurações. Ela vale 7 dias.

## Variáveis de ambiente do container

| Variável | Obrigatória | Descrição |
|---|---|---|
| `PORT` | Não | Porta interna. No compose: `3001` |
| `BLUEPAY_API_URL` | Não | API da intranet. No compose: `http://backend:5000`. Fora dele, o padrão é `https://bluepay-intranet.com.br` |

## Tools disponíveis

### Métricas pessoais
- `meu_resumo` — Receita do mês, meta, atingimento
- `visao_geral` — Receita acumulada, ranking, evolução diária, projeção
- `top_clientes` — Clientes que mais geraram receita no mês
- `minha_composicao` — Receita por produto (Maquininha, Link, Gateway, etc.)
- `minha_equipe` — Métricas da equipe (IS ou KAM)

### Clientes
- `meus_clientes` — Lista de clientes da carteira (com busca e paginação)
- `cliente_detalhe` — Ficha completa de um cliente
- `grupos_economicos` — Clientes agrupados por grupo econômico

### Inteligência de carteira
- `radar_risco` — Clientes em risco ou queda de receita
- `cross_sell` — Oportunidades de cross-sell

### Gerência (apenas gerentes)
- `membros_equipe` — Membros da equipe
- `clientes_equipe` — Clientes de toda a equipe
- `receitas_equipe` — Receita por dia/semana da equipe
- `ranking_equipe` — Ranking do dia ou da semana
- `dashboard_vendedor` — Dashboard pessoal de um vendedor da equipe

## Segurança

- O servidor roda na VM da intranet, no container `mcp`
- A chave vai no header `X-MCP-Key` e fica só na configuração do Claude
- A chave é pessoal e intransferível
- O access token é renovado pelo container (a cada 5h)
- Se o MCP for desativado ou o usuário bloqueado, a chave para de funcionar na próxima chamada
