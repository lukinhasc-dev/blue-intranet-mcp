import assert from 'node:assert/strict';
import test from 'node:test';
import { montarMetaAnualEmpresa } from './meta-anual-empresa.js';

const composicao = {
  premio: 21_042_753.99,
  adiantamento: 292_320.03,
  multibeneficios: 109_633.22,
  white_label: 512_470.76,
  receita_doc: 614_593.13,
  transferencia_bluecard: 99_265.80,
  interchange: 127_286.24,
  totalpass: 2_670,
};

test('a meta anual da empresa soma as 8 fontes, inclusive a taxa de transferência', () => {
  const meta = 23_106_336.33;
  const bloco = montarMetaAnualEmpresa({
    meta,
    resultado: 22_800_993.17,
    composicao,
    porMes: [
      { mes: 12, resultado: 1, meta: 1, composicao: { receita_doc: 614_593.13, premio: 1 } },
    ],
  }, 2026, new Date('2026-12-30T12:00:00Z'));

  assert.ok(bloco);
  assert.equal(bloco.fontes.find((fonte) => fonte.chave === 'receita_doc')?.nome, 'Taxa de transferência (TED/DOC)');
  assert.equal(bloco.fontes.find((fonte) => fonte.chave === 'receita_doc')?.valor, 614_593.13);
  const realizado = Object.values(composicao).reduce((soma, valor) => soma + valor, 0);
  assert.equal(Math.round(bloco.realizado * 100) / 100, Math.round(realizado * 100) / 100);
  assert.equal(Math.round((bloco.em_aberto ?? 0) * 100) / 100, Math.round((meta - realizado) * 100) / 100);
  assert.equal(bloco.por_mes[0]?.fontes.find((fonte) => fonte.chave === 'receita_doc')?.valor, 614_593.13);
  assert.equal(bloco.incompleta, true);
});

test('sem composição ou sem mês o bloco não sai, para a consulta não cair no prêmio do banco', () => {
  assert.equal(montarMetaAnualEmpresa({ meta: 10, resultado: 4 }, 2026), null);
  assert.equal(montarMetaAnualEmpresa(null, 2026), null);
  assert.equal(montarMetaAnualEmpresa({ meta: 10, composicao: { premio: 1 }, porMes: [] }, 2026), null);
});

test('meta zero não inventa em aberto', () => {
  const bloco = montarMetaAnualEmpresa({
    meta: 0,
    composicao,
    porMes: Array.from({ length: 12 }, (_, i) => ({ mes: i + 1, resultado: 1, meta: 0, composicao: {} })),
  }, 2025, new Date('2026-12-30T12:00:00Z'));
  assert.ok(bloco);
  assert.equal(bloco.em_aberto, null);
  assert.equal(bloco.incompleta, false);
});
