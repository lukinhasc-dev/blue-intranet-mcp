/** As 8 fontes do card de composição da empresa. A ordem é a do painel. */
export const FONTES_EMPRESA = [
  'premio',
  'adiantamento',
  'multibeneficios',
  'white_label',
  'receita_doc',
  'transferencia_bluecard',
  'interchange',
  'totalpass',
] as const;

export type FonteEmpresa = (typeof FONTES_EMPRESA)[number];

const ROTULO: Record<FonteEmpresa, string> = {
  premio: 'Prêmio',
  adiantamento: 'Antecipação',
  multibeneficios: 'Multibenefícios',
  white_label: 'White label',
  receita_doc: 'Taxa de transferência (TED/DOC)',
  transferencia_bluecard: 'Bluecard',
  interchange: 'Interchange',
  totalpass: 'Total Pass',
};

export interface FonteAnual {
  chave: FonteEmpresa;
  nome: string;
  valor: number;
}

export interface MesAnualEmpresa {
  mes: number;
  resultado: number;
  meta: number;
  fontes: FonteAnual[];
}

export interface MetaAnualEmpresa {
  leitura: string;
  ano: number;
  realizado: number;
  meta: number;
  em_aberto: number | null;
  incompleta: boolean;
  fontes: FonteAnual[];
  por_mes: MesAnualEmpresa[];
}

function numero(valor: unknown): number {
  const n = Number(valor);
  return Number.isFinite(n) ? n : 0;
}

function fontesDe(composicao: unknown): FonteAnual[] {
  const linha = composicao && typeof composicao === 'object'
    ? composicao as Record<string, unknown>
    : {};
  return FONTES_EMPRESA.map((chave) => ({
    chave,
    nome: ROTULO[chave],
    valor: numero(linha[chave]),
  }));
}

function mesesContados(ano: number, hoje: Date): number {
  if (ano > hoje.getFullYear()) return 0;
  if (ano < hoje.getFullYear()) return 12;
  return hoje.getMonth() + 1;
}

/**
 * O painel soma as 8 fontes do Dashboard Company e tira da meta do ano.
 * `receita_doc` é a taxa de transferência (TED/DOC). Ela não vem em receitas extras.
 * `anual.em_aberto` de metricas_gerais é só o prêmio do banco e não entra aqui.
 */
export function montarMetaAnualEmpresa(
  resumo: unknown,
  ano: number,
  hoje = new Date(),
): MetaAnualEmpresa | null {
  if (!resumo || typeof resumo !== 'object') return null;
  const dados = resumo as { meta?: unknown; composicao?: unknown; porMes?: unknown };
  if (!dados.composicao || typeof dados.composicao !== 'object') return null;

  const fontes = fontesDe(dados.composicao);
  const realizado = fontes.reduce((soma, fonte) => soma + fonte.valor, 0);
  const meta = numero(dados.meta);
  const porMesBruto = Array.isArray(dados.porMes) ? dados.porMes : [];
  const por_mes = porMesBruto
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .map((item) => ({
      mes: numero(item.mes),
      resultado: numero(item.resultado),
      meta: numero(item.meta),
      fontes: fontesDe(item.composicao),
    }))
    .filter((item) => item.mes >= 1 && item.mes <= 12);

  if (por_mes.length === 0) return null;

  const ateMes = mesesContados(ano, hoje);
  const incompleta = por_mes.length < ateMes;

  return {
    leitura: 'Número do painel para a meta anual da empresa. realizado é a soma das 8 fontes do Dashboard Company, inclusive a taxa de transferência (TED/DOC) em receita_doc. em_aberto é a meta menos esse realizado. Se incompleta for true, faltou mês e o realizado não fecha o painel. Não use anual.em_aberto: esse campo é só o prêmio do banco. receitas_extras não traz a taxa de transferência.',
    ano,
    realizado,
    meta,
    em_aberto: meta > 0 ? Math.max(0, meta - realizado) : null,
    incompleta,
    fontes,
    por_mes,
  };
}

/** Quando o resumo não vem, o modelo não pode cair no prêmio do banco. */
export function metaAnualIndisponivel(motivo: string) {
  return {
    erro: motivo,
    leitura: 'Não calcule a meta anual da empresa com anual.em_aberto. Esse campo é só o prêmio do banco. A taxa de transferência (TED/DOC) entra como receita_doc na composição do Dashboard Company, e receitas_extras não a traz.',
  };
}
