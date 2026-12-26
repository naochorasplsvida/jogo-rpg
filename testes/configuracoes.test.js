import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PADRAO, criarConfiguracoes } from '../src/configuracoes.js';

function guardaFalsa(inicial) {
  let texto = inicial ?? null;
  return { getItem: () => texto, setItem: (_chave, novo) => { texto = novo; } };
}

test('guarda as escolhas e avisa quem depende delas', () => {
  const guarda = guardaFalsa();
  const configuracoes = criarConfiguracoes(() => guarda);
  const avisos = [];
  configuracoes.aoMudar((nome, valor) => avisos.push([nome, valor]));
  configuracoes.mudar('mostrarFps', false);
  assert.deepEqual(avisos, [['mostrarFps', false]]);
  assert.deepEqual(criarConfiguracoes(() => guarda).valores, { ...PADRAO, mostrarFps: false });
});

test('abre no padrão se o navegador bloquear ou os dados estiverem estragados', () => {
  const bloqueado = criarConfiguracoes(() => { throw new Error('bloqueado'); });
  assert.deepEqual(bloqueado.valores, PADRAO);
  bloqueado.mudar('graficosSimples', true); // vale nesta visita, sem quebrar
  assert.equal(bloqueado.valores.graficosSimples, true);
  for (const ruim of ['{', 'null', '[]', '{"mostrarFps":"sim","outra":true}', '{"tamanhoAtacar":900,"tamanhoDirecional":"120"}',
    '{"chanceEscudo":101,"tempoGoblins":0,"chanceFaca":null}']) {
    assert.deepEqual(criarConfiguracoes(() => guardaFalsa(ruim)).valores, PADRAO);
  }
});
