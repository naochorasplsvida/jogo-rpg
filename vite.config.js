import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { defineConfig } from 'vite';

// O dia da última mudança no código. Sem o git por perto, a versão aparece só com o código dela.
function diaDaMudanca() {
  try {
    const env = { ...process.env, TZ: 'America/Sao_Paulo' };
    return execFileSync('git', ['log', '-1', '--format=%cd', '--date=format-local:%d/%m/%Y'], { env, encoding: 'utf8' }).trim();
  } catch {
    return '';
  }
}

// Marca a página com a versão do jogo (src/versao.js). O código sai do conteúdo da página, que já traz o nome
// dos arquivos do jogo: só muda quando o jogo muda.
const marcarVersao = {
  name: 'marcar-versao',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler(html) {
      const versao = createHash('sha256').update(html).digest('hex').slice(0, 6);
      return html.replace('<head>', `<head>\n  <meta name="versao" content="${versao}" data-dia="${diaDaMudanca()}">`);
    },
  },
};

export default defineConfig({
  base: './', // funciona em qualquer pasta, como no GitHub Pages
  plugins: [marcarVersao],
  build: { chunkSizeWarningLimit: 2000 }, // a Phaser sozinha passa do limite padrão
});
