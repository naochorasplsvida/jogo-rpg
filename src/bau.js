// O baú na tela: desenho, ponto, área de toque e o menu com os espaços. As regras ficam em regras/bau.js.
import { ARTE, MENU_BAU } from './arte.js';
import { BAU, corDoPonto, criarConteudo, fraseDoMenu, pontoVisivel } from './regras/bau.js';

const PONTO = { altura: 15, subida: 5, entrar: 250, sair: 150, descida: 2, opacidade: 0.8 };
const TOQUE = { largura: 72, altura: 60, folga: 6 }; // mínimo, em px da página, e folga em volta do desenho
const MENU = { altura: 17, borda: 2 }; // da base do baú até a ponta do menu, e o vão até a borda da tela
const CHEIO = 1200; // quanto dura o aviso de inventário cheio

// `aoPegar(item)` devolve false se o item não coube.
export function criarBau(cena, { x, y }, opcoes, aoPegar) {
  const sombra = cena.add.ellipse(x, y - 1, 18, 5, 0x14101c, 0.35).setDepth(0);
  const imagem = cena.add.image(x, y, ARTE, 'bau-fechado').setOrigin(0.5, 1).setDepth(y);
  const alto = y - PONTO.altura;
  const ponto = cena.add.image(x, alto, ARTE, 'ponto-amarelo').setOrigin(0.5, 1).setDepth(9999).setAlpha(0).setVisible(false);
  const espacos = criarConteudo();
  let jaAberto = false;
  let menuAberto = false;
  let visivel = false; // o ponto

  // O menu é desenhado pelo jogo, e não pela página, pelo mesmo motivo do direcional: ele anda com a câmera.
  const { largura, altura, casa, passo, casas, barra, frase: ondeFrase } = MENU_BAU;
  const parte = (quadro, px, py) => cena.add.image(px, py, ARTE, quadro).setOrigin(0);
  const fundo = parte('menu-bau', 0, 0);
  const progresso = parte('pixel', barra.x, barra.y).setTint(0xffd84d);
  const desenhos = espacos.map((_, i) => ({
    casa: parte('casa-fechada', casas.x + passo * i, casas.y),
    item: parte('item-arco', casas.x + passo * i + 2, casas.y + 2),
  }));
  const enchendo = parte('pixel', 0, 0).setTint(0xdba53c).setAlpha(0.6);
  const frase = parte('frase-desvendar', 0, ondeFrase).setOrigin(0.5, 0).setX(largura / 2);
  const menu = cena.add.container(0, 0, [
    fundo, progresso, ...desenhos.flatMap((d) => [d.casa, d.item]), enchendo, frase,
  ]).setDepth(9999.3).setVisible(false);

  let segurando = null; // { espaco, tempo }: o espaço sob o dedo e há quanto tempo
  let paraPegar = null; // o espaço já desvendado em que o toque atual começou
  let cheioAte = 0;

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

  const noMapa = (toque) => {
    const { worldView, zoom } = cena.cameras.main;
    return { x: toque.x / zoom + worldView.x, y: toque.y / zoom + worldView.y };
  };
  const contem = (toque) => {
    const p = noMapa(toque);
    return menuAberto && p.x >= menu.x && p.x < menu.x + largura && p.y >= menu.y && p.y < menu.y + altura;
  };
  // Cada espaço vale também em volta do desenho, para o dedo.
  const espacoEm = (toque) => {
    if (!contem(toque)) return null;
    const p = noMapa(toque);
    const i = Math.floor((p.x - menu.x - casas.x + (passo - casa) / 2) / passo);
    const dy = p.y - menu.y;
    return espacos[i] && dy >= casas.y - 4 && dy < casas.y + casa + 4 ? espacos[i] : null;
  };

  // Um dedo desvenda segurando. Para pegar, é outro toque: assim o item não vai embora antes de ser visto.
  const lerDedo = ({ apertou, ponto: dedo, soltou }) => {
    if (apertou) {
      const espaco = espacoEm(apertou);
      paraPegar = espaco?.visto && espaco.item ? espaco : null;
    }
    const sob = dedo && espacoEm(dedo);
    if (!sob || sob.visto) segurando = null;
    else {
      if (segurando?.espaco !== sob) segurando = { espaco: sob, tempo: 0 };
      segurando.tempo += cena.passo;
      if (segurando.tempo >= BAU.desvendar) {
        sob.visto = true;
        segurando = null;
      }
    }
    if (!soltou) return;
    if (paraPegar && espacoEm(soltou) === paraPegar) {
      if (aoPegar(paraPegar.item)) paraPegar.item = null;
      else cheioAte = cena.agora + CHEIO;
    }
    paraPegar = null;
  };

  const desenharMenu = () => {
    const { worldView: vista } = cena.cameras.main;
    const { borda } = MENU;
    menu.setPosition(
      Math.round(Math.min(Math.max(x - largura / 2, vista.left + borda), vista.right - borda - largura)),
      Math.round(Math.max(y - MENU.altura - altura, vista.top + borda)),
    );
    espacos.forEach(({ item, visto }, i) => {
      desenhos[i].casa.setFrame(!visto ? 'casa-fechada' : item ? 'casa-item' : 'casa-vazia');
      desenhos[i].item.setVisible(Boolean(visto && item));
      if (item) desenhos[i].item.setFrame(`item-${item}`);
    });
    const feito = segurando ? segurando.tempo / BAU.desvendar : 0;
    // O dedo tapa o espaço: a mesma medida aparece na barra de cima.
    progresso.setVisible(feito > 0).setDisplaySize(barra.largura * feito, barra.altura);
    enchendo.setVisible(feito > 0);
    if (segurando) {
      const dentro = casa - 4;
      const cheio = dentro * feito;
      enchendo.setPosition(casas.x + passo * espacos.indexOf(segurando.espaco) + 2, casas.y + 2 + dentro - cheio)
        .setDisplaySize(dentro, cheio);
    }
    frase.setFrame(`frase-${cena.agora < cheioAte ? 'cheio' : fraseDoMenu(espacos)}`).setOrigin(0.5, 0);
  };
  const abrirMenu = (aberto) => {
    menuAberto = aberto;
    segurando = null;
    paraPegar = null;
    menu.setVisible(aberto);
  };

  return {
    aplicarOpcoes,
    contem,
    espacos,
    menu,
    atualizar(pes, dedo) {
      const distancia = distanciaAte(pes);
      if (menuAberto && distancia > BAU.abrir) abrirMenu(false);
      if (menuAberto) {
        lerDedo(dedo);
        desenharMenu();
      }
      const cor = corDoPonto(espacos, jaAberto);
      mostrarPonto(Boolean(cor) && !menuAberto && pontoVisivel(visivel, distancia));
      if (visivel) ponto.setFrame(`ponto-${cor}`);
    },
    // Devolve 'abriu', 'longe' (o ponto aparece, mas falta chegar perto) ou null, se não há o que fazer.
    tentarAbrir(pes) {
      if (menuAberto) return null;
      if (distanciaAte(pes) > BAU.abrir) return visivel ? 'longe' : null;
      jaAberto = true;
      imagem.setFrame('bau-aberto');
      mostrarPonto(false);
      abrirMenu(true);
      desenharMenu();
      return 'abriu';
    },
    // Se um toque nesse ponto da página cai no baú ou no ponto.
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
