// Junta teclado, mouse e toque em uma só entrada: direção de -1 a 1 em cada eixo e ataque.
const TECLAS = {
  KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
};
const RAIO_ALAVANCA = 48;
const ZONA_MORTA = 0.18;

export function criarEntrada({ zonaMover, botaoAtacar }) {
  const teclas = new Set();
  let toque = { x: 0, y: 0 };
  let dedoMover = null;
  let dedoAtacar = null;
  let origem = null; // onde o dedo encostou, que vira o centro da alavanca
  let pino = { x: 0, y: 0 }; // distância do pino até o centro
  let ataquePendente = false; // guarda toques mais curtos que um quadro
  let ligada = false;
  let mousePressionado = false;
  let mira = null; // ponto da tela clicado; null quando o ataque vem do toque

  const soltarAlavanca = () => {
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
    soltarAlavanca();
    soltarAtaque();
  };

  window.addEventListener('keydown', (evento) => {
    if (!ligada || evento.ctrlKey || evento.metaKey || evento.altKey) return;
    if (!TECLAS[evento.code]) return;
    evento.preventDefault(); // evita rolar a página
    teclas.add(evento.code);
  });
  window.addEventListener('keyup', (evento) => teclas.delete(evento.code));
  window.addEventListener('blur', limpar);
  document.addEventListener('visibilitychange', limpar);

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

  // A alavanca nasce onde o dedo encosta, na metade esquerda da tela. Aqui só se guardam as posições:
  // quem desenha é a CenaDirecional, sem mexer em nada da página.
  zonaMover.addEventListener('pointerdown', (evento) => {
    if (evento.pointerType !== 'touch' || dedoMover !== null) return;
    evento.preventDefault();
    zonaMover.setPointerCapture(evento.pointerId);
    dedoMover = evento.pointerId;
    origem = { x: evento.clientX, y: evento.clientY };
  });
  zonaMover.addEventListener('pointermove', (evento) => {
    if (evento.pointerId !== dedoMover) return;
    const dx = (evento.clientX - origem.x) / RAIO_ALAVANCA;
    const dy = (evento.clientY - origem.y) / RAIO_ALAVANCA;
    const forca = Math.hypot(dx, dy);
    const limite = Math.max(1, forca);
    toque = forca < ZONA_MORTA ? { x: 0, y: 0 } : { x: dx / limite, y: dy / limite };
    pino = { x: Math.round((dx / limite) * RAIO_ALAVANCA), y: Math.round((dy / limite) * RAIO_ALAVANCA) };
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
  for (const fim of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    zonaMover.addEventListener(fim, (e) => { if (e.pointerId === dedoMover) soltarAlavanca(); });
    botaoAtacar.addEventListener(fim, (e) => { if (e.pointerId === dedoAtacar) soltarAtaque(); });
  }

  return {
    ligar() { limpar(); ligada = true; },
    desligar() { limpar(); ligada = false; },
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
    alavanca: () => ({ centro: origem, pino }),
    mira: () => mira,
    ataqueFeito() { ataquePendente = false; },
  };
}
