// Aviso de versão nova. O jogo aberto em segundo plano continua na versão de quando foi aberto; aqui ele
// pergunta ao site qual é a atual e mostra o aviso nos painéis, nunca durante a luta nem atualizando sozinho.
const ENTRE_CONFERENCIAS = 60_000;
const SILENCIO = 6 * 60 * 60_000; // depois de tocar em "Depois", mesmo que saiam outras versões
const LIMITE = 20_000; // para atualizar: passou disso, desiste e devolve a partida

const daPagina = document.querySelector('meta[name="versao"]'); // posta na página por vite.config.js

// A versão que está no site, ou null se não deu para saber. `no-cache` confere com o site em vez de usar
// a cópia guardada, e deixa guardada a página nova, que é a que o navegador abre ao atualizar.
async function buscarVersao(signal) {
  try {
    const resposta = await fetch(window.location.pathname, { cache: 'no-cache', signal });
    if (!resposta.ok) return null;
    return (await resposta.text()).match(/<meta name="versao" content="(\w+)"/)?.[1] ?? null;
  } catch {
    return null; // sem internet, ou demorou demais
  }
}

export function criarAvisoDeVersao() {
  const el = (id) => document.getElementById(id);
  if (!daPagina) return;
  const atual = daPagina.content;
  el('versao').textContent = [`Versão ${atual}`, daPagina.dataset.dia].filter(Boolean).join('\n');

  const aviso = el('versao-nova');
  const texto = el('texto-versao');
  let ultima = -Infinity;
  let calado = -Infinity;
  async function conferir() {
    const agora = Date.now();
    if (document.hidden || !aviso.hidden || agora - ultima < ENTRE_CONFERENCIAS || agora - calado < SILENCIO) return;
    ultima = agora;
    const nova = await buscarVersao();
    if (!nova || nova === atual) return;
    texto.textContent = 'Há uma versão nova do jogo.';
    aviso.hidden = false;
  }
  el('depois').addEventListener('click', () => {
    calado = Date.now();
    aviso.hidden = true;
    el('botao-painel').focus();
  });

  // Enquanto atualiza, o painel fica travado: continuar a partida agora seria perdê-la no meio da luta.
  const travar = (sim) => {
    el('painel').querySelector('.caixa').inert = sim;
    el('atualizar').disabled = el('depois').disabled = sim;
  };
  el('atualizar').addEventListener('click', async () => {
    travar(true);
    texto.textContent = 'Atualizando…';
    const busca = new AbortController();
    let desistiu = false;
    const desistir = () => {
      desistiu = true;
      clearTimeout(prazo);
      busca.abort();
      window.stop(); // se a página nova ainda estava vindo, não interrompe mais a partida
      travar(false);
      texto.textContent = 'Não deu para atualizar. Verifique a internet.';
      el('botao-painel').focus();
    };
    const prazo = setTimeout(desistir, LIMITE);
    // Sem internet, recarregar trocaria o jogo por uma página de erro: confere de novo antes.
    const chegou = await buscarVersao(busca.signal);
    if (desistiu) return;
    if (chegou) window.location.reload();
    else desistir();
  });

  document.addEventListener('visibilitychange', conferir);
  // Quem joga muito tempo sem sair da tela também fica sabendo, ao pausar ou no fim da partida.
  new MutationObserver(() => { if (!el('painel').hidden) conferir(); }).observe(el('painel'), { attributeFilter: ['hidden'] });
  conferir();
}
