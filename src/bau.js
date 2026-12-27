// O baú na tela: desenho, ponto amarelo e área de toque. As distâncias ficam em regras/bau.js.
import { ARTE } from './arte.js';
import { BAU, pontoVisivel } from './regras/bau.js';

const PONTO = { altura: 15, subida: 5, entrar: 250, sair: 150, descida: 2, opacidade: 0.8 };
const TOQUE = { largura: 72, altura: 60, folga: 6 }; // mínimo, em px da página, e folga em volta do desenho

export function criarBau(cena, { x, y }, opcoes) {
  const sombra = cena.add.ellipse(x, y - 1, 18, 5, 0x14101c, 0.35).setDepth(0);
  const imagem = cena.add.image(x, y, ARTE, 'bau-fechado').setOrigin(0.5, 1).setDepth(y);
  const alto = y - PONTO.altura;
  const ponto = cena.add.image(x, alto, ARTE, 'ponto-interacao').setOrigin(0.5, 1).setDepth(9999).setAlpha(0).setVisible(false);
  let aberto = false;
  let visivel = false;

  const mostrarPonto = (mostrar) => {
    if (mostrar === visivel) return;
    visivel = mostrar;
    cena.tweens.killTweensOf(ponto);
    if (opcoes.poucaAnimacao || cena.menosMovimento) {
      ponto.setPosition(x, alto).setAlpha(PONTO.opacidade).setVisible(mostrar);
      return;
    }
    if (mostrar && !ponto.visible) ponto.setPosition(x, alto + PONTO.subida).setAlpha(0).setVisible(true);
    cena.tweens.add({
      targets: ponto,
      y: mostrar ? alto : alto + PONTO.descida,
      alpha: mostrar ? PONTO.opacidade : 0,
      duration: mostrar ? PONTO.entrar : PONTO.sair,
      ease: 'Cubic.easeOut',
      onComplete: () => ponto.setVisible(mostrar),
    });
  };
  const distanciaAte = (pes) => Math.hypot(pes.x - x, pes.y - y);
  const aplicarOpcoes = () => sombra.setVisible(!opcoes.graficosSimples);
  aplicarOpcoes();

  return {
    aplicarOpcoes,
    atualizar(pes) { mostrarPonto(!aberto && pontoVisivel(visivel, distanciaAte(pes))); },
    // Devolve 'abriu', 'longe' (o ponto aparece, mas falta chegar perto) ou null, se não há o que fazer.
    tentarAbrir(pes) {
      if (aberto || !visivel) return null;
      if (distanciaAte(pes) > BAU.abrir) return 'longe';
      aberto = true;
      imagem.setFrame('bau-aberto');
      mostrarPonto(false);
      return 'abriu';
    },
    // Se um toque nesse ponto da página cai no baú ou no ponto amarelo.
    tocado(toque) {
      const { worldView, zoom } = cena.cameras.main;
      const alturaTotal = PONTO.altura + ponto.height;
      const dx = Math.abs(toque.x - (x - worldView.x) * zoom);
      const dy = Math.abs(toque.y - (y - alturaTotal / 2 - worldView.y) * zoom);
      return dx <= Math.max(TOQUE.largura, imagem.width * zoom) / 2 + TOQUE.folga
        && dy <= Math.max(TOQUE.altura, alturaTotal * zoom) / 2 + TOQUE.folga;
    },
  };
}
