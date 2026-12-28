// Junta teclado, mouse e toque em uma só entrada: direção de -1 a 1 em cada eixo e ataque.
const TECLAS = {
  KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
};
const TECLA_INTERAGIR = 'KeyE';
const TECLA_TROCAR = 'KeyQ';
const TOQUE_CURTO = { prazo: 400, distancia: 12 }; // mais que isso é arraste, e não um toque em algo do mapa
const RAIO_ALAVANCA = 48; // até onde o pino vai, no tamanho normal
const ZONA_MORTA = 0.18;
// O celular às vezes corta o toque no meio do movimento. Se o dedo volta logo e perto, a alavanca
// continua de onde estava, em vez de nascer de novo embaixo dele.
const RETOMADA = { prazo: 250, distancia: 60 };

export function criarEntrada({ zonaMover, botaoAtacar, botaoTrocar, opcoes }) {
  const teclas = new Set();
  let toque = { x: 0, y: 0 };
  let dedoMover = null;
  let dedoAtacar = null;
  let origem = null; // onde o dedo encostou, que vira o centro da alavanca
  let pino = { x: 0, y: 0 }; // distância do pino até o centro
  let ultimo = null; // última posição do dedo
  let solta = null; // a alavanca que acabou de ser solta
  let ataquePendente = false; // guarda toques mais curtos que um quadro
  let ligada = false;
  let interagir = { tecla: false, toque: null }; // pedidos de abrir algo desde a última imagem
  let trocar = false; // pedido de trocar de arma desde a última imagem
  let painel = null; // diz se um ponto da tela é de um menu desenhado pelo jogo
  const noPainel = new Set(); // dedos (ou o mouse) que encostaram nele: não andam nem atacam até soltar
  let dedoDoPainel = null;
  let toquePainel = { apertou: null, ponto: null, soltou: null };
  const dedos = new Map(); // onde e quando cada dedo encostou no mapa
  let mousePressionado = false;
  let mira = null; // ponto da tela clicado; null quando o ataque vem do toque

  const soltarAlavanca = () => {
    if (origem) solta = { centro: origem, dedo: ultimo, quando: performance.now() };
    dedoMover = null;
    toque = { x: 0, y: 0 };
    origem = null;
    pino = { x: 0, y: 0 };
  };
  const soltarAtaque = () => {
    dedoAtacar = null;
    botaoAtacar.classList.remove('ativo');
  };
  const limpar = () => {
    teclas.clear();
    mousePressionado = false;
    mira = null;
    ataquePendente = false;
    interagir = { tecla: false, toque: null };
    trocar = false;
    noPainel.clear();
    dedoDoPainel = null;
    toquePainel = { apertou: null, ponto: null, soltou: null };
    dedos.clear();
    soltarAlavanca();
    soltarAtaque();
  };

  window.addEventListener('keydown', (evento) => {
    if (!ligada || evento.ctrlKey || evento.metaKey || evento.altKey) return;
    if (evento.code === TECLA_INTERAGIR && !evento.repeat) interagir.tecla = true;
    if (evento.code === TECLA_TROCAR && !evento.repeat) trocar = true;
    if (!TECLAS[evento.code]) return;
    evento.preventDefault(); // evita rolar a página
    teclas.add(evento.code);
  });
  window.addEventListener('keyup', (evento) => teclas.delete(evento.code));
  window.addEventListener('blur', limpar);
  document.addEventListener('visibilitychange', limpar);

  // Na captura, antes de todos os outros ouvintes: o que é do painel não chega à alavanca nem ao ataque.
  window.addEventListener('pointerdown', (evento) => {
    const { pointerId, button, target, clientX: x, clientY: y } = evento;
    const noMapa = target === zonaMover || target instanceof HTMLCanvasElement;
    if (!ligada || button !== 0 || !noMapa || !painel?.({ x, y })) return;
    evento.stopPropagation();
    noPainel.add(pointerId);
    if (dedoDoPainel !== null) return; // um dedo por vez
    dedoDoPainel = pointerId;
    toquePainel.apertou = toquePainel.ponto = { x, y };
  }, true);
  for (const tipo of ['pointermove', 'pointerup', 'pointercancel']) {
    window.addEventListener(tipo, (evento) => {
      const { pointerId, clientX: x, clientY: y } = evento;
      if (!noPainel.has(pointerId)) return;
      evento.stopPropagation();
      if (tipo !== 'pointermove') noPainel.delete(pointerId);
      if (pointerId !== dedoDoPainel) return;
      toquePainel.ponto = tipo === 'pointermove' ? { x, y } : null;
      if (tipo === 'pointermove') return;
      dedoDoPainel = null;
      if (tipo === 'pointerup') toquePainel.soltou = { x, y };
    }, true);
  }

  // Lê os botões em todos os eventos: apertar o esquerdo com o direito já apertado
  // chega como pointermove, não como pointerdown.
  const lerMouse = (evento) => {
    if (evento.pointerType === 'touch') return;
    const pressionado = ligada && (evento.buttons & 1) === 1;
    if (pressionado && !mousePressionado) ataquePendente = true;
    if (pressionado) mira = { x: evento.clientX, y: evento.clientY };
    mousePressionado = pressionado;
  };
  for (const tipo of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) {
    window.addEventListener(tipo, lerMouse);
  }

  // Um toque curto no mapa, sem arrastar, pode ser em um objeto. Quem sabe onde ele está é a cena.
  // Vale também na área da alavanca: parado, o dedo ali não move o herói.
  window.addEventListener('pointerdown', ({ pointerType, pointerId, target, clientX: x, clientY: y }) => {
    const noMapa = target === zonaMover || target instanceof HTMLCanvasElement;
    if (ligada && pointerType === 'touch' && noMapa) dedos.set(pointerId, { x, y, quando: performance.now() });
  });
  window.addEventListener('pointerup', ({ pointerId, clientX: x, clientY: y }) => {
    const dedo = dedos.get(pointerId);
    dedos.delete(pointerId);
    if (!dedo || performance.now() - dedo.quando > TOQUE_CURTO.prazo) return;
    if (Math.hypot(x - dedo.x, y - dedo.y) <= TOQUE_CURTO.distancia) interagir.toque = { x, y };
  });
  window.addEventListener('pointercancel', ({ pointerId }) => dedos.delete(pointerId));

  // A alavanca nasce onde o dedo encosta, na metade esquerda da tela. Aqui só se guardam as posições:
  // quem desenha é a CenaDirecional, sem mexer em nada da página.
  const escala = () => opcoes.tamanhoDirecional / 100;
  const recemSolta = () => (solta && performance.now() - solta.quando < RETOMADA.prazo ? solta : null);
  const moverAlavanca = ({ clientX, clientY }) => {
    ultimo = { x: clientX, y: clientY };
    const raio = RAIO_ALAVANCA * escala();
    const dx = (clientX - origem.x) / raio;
    const dy = (clientY - origem.y) / raio;
    const forca = Math.hypot(dx, dy);
    const limite = Math.max(1, forca);
    toque = forca < ZONA_MORTA ? { x: 0, y: 0 } : { x: dx / limite, y: dy / limite };
    pino = { x: Math.round((dx / limite) * raio), y: Math.round((dy / limite) * raio) };
  };
  const assumirAlavanca = (evento) => {
    const { pointerId, clientX: x, clientY: y } = evento;
    dedoMover = pointerId;
    const anterior = recemSolta();
    const perto = anterior && Math.hypot(x - anterior.dedo.x, y - anterior.dedo.y) < RETOMADA.distancia * escala();
    origem = perto ? anterior.centro : { x, y };
    solta = null;
    moverAlavanca(evento);
    zonaMover.setPointerCapture(pointerId);
  };
  zonaMover.addEventListener('pointerdown', (evento) => {
    if (evento.pointerType !== 'touch') return;
    evento.preventDefault();
    // Um toque parado, como a palma da mão, não prende a alavanca: o próximo dedo assume.
    if (dedoMover === null || !(toque.x || toque.y)) assumirAlavanca(evento);
  });
  zonaMover.addEventListener('pointermove', (evento) => {
    if (evento.pointerId === dedoMover) moverAlavanca(evento);
    // Um dedo que já estava na tela quando a alavanca foi solta volta a comandar.
    else if (dedoMover === null && ligada && evento.pointerType === 'touch') assumirAlavanca(evento);
  });
  botaoAtacar.addEventListener('pointerdown', (evento) => {
    evento.preventDefault();
    if (evento.pointerType !== 'touch' || !ligada || dedoAtacar !== null) return;
    botaoAtacar.setPointerCapture(evento.pointerId);
    dedoAtacar = evento.pointerId;
    ataquePendente = true;
    mira = null;
    botaoAtacar.classList.add('ativo');
  });
  botaoTrocar.addEventListener('pointerdown', (evento) => {
    evento.preventDefault();
    if (ligada) trocar = true;
  });
  for (const fim of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    zonaMover.addEventListener(fim, (e) => { if (e.pointerId === dedoMover) soltarAlavanca(); });
    botaoAtacar.addEventListener(fim, (e) => { if (e.pointerId === dedoAtacar) soltarAtaque(); });
  }

  return {
    ligar() { limpar(); solta = null; ligada = true; },
    desligar() { limpar(); solta = null; ligada = false; },
    direcao() {
      if (!ligada) return { x: 0, y: 0 };
      let { x, y } = toque;
      for (const tecla of teclas) {
        x += TECLAS[tecla]?.[0] ?? 0;
        y += TECLAS[tecla]?.[1] ?? 0;
      }
      const tamanho = Math.max(1, Math.hypot(x, y)); // diagonal não é mais rápida
      return { x: x / tamanho, y: y / tamanho };
    },
    querAtacar() {
      return ligada && (ataquePendente || dedoAtacar !== null || mousePressionado);
    },
    segurando: () => ligada && (dedoAtacar !== null || mousePressionado),
    toqueNovo: () => ataquePendente, // falso quando o botão só continua segurado
    alavanca: () => ({ centro: origem ?? recemSolta()?.centro, pino }),
    mira: () => mira,
    // Devolve os pedidos e os esquece: cada um vale uma vez.
    interacao() {
      const pedidos = interagir;
      interagir = { tecla: false, toque: null };
      return pedidos;
    },
    definirPainel(contem) { painel = contem; },
    // Onde o dedo está no painel, e onde encostou e soltou desde a última leitura.
    dedoNoPainel() {
      const lido = toquePainel;
      toquePainel = { apertou: null, ponto: lido.ponto, soltou: null };
      return lido;
    },
    querTrocar() {
      const pedido = trocar;
      trocar = false;
      return pedido;
    },
    ataqueFeito() { ataquePendente = false; },
  };
}
