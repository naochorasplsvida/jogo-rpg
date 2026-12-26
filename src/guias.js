// Guias (abas) das telas em HTML: só uma aparece por vez, e no teclado as setas trocam de guia.
export function ligarGuias(raiz) {
  const guias = [...raiz.querySelectorAll('[role="tab"]')];
  const escolher = (escolhida) => {
    for (const guia of guias) {
      const ativa = guia === escolhida;
      guia.setAttribute('aria-selected', ativa);
      guia.tabIndex = ativa ? 0 : -1;
      document.getElementById(guia.getAttribute('aria-controls')).hidden = !ativa;
    }
    escolhida.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };
  guias.forEach((guia, i) => {
    guia.addEventListener('click', () => escolher(guia));
    guia.addEventListener('keydown', ({ key }) => {
      const passo = { ArrowRight: 1, ArrowLeft: -1 }[key];
      if (!passo) return;
      const outra = guias[(i + passo + guias.length) % guias.length];
      escolher(outra);
      outra.focus();
    });
  });
}
