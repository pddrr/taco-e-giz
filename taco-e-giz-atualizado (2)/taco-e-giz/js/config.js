'use strict';
/*
  Configuração opcional do Taco & Giz.

  youtubeApiKey: chave da API de dados do YouTube (v3) para a pesquisa do rádio.
  Sem chave, a pesquisa usa servidores públicos (Piped/Invidious), que às vezes ficam fora do ar.
  Com chave, a pesquisa usa o YouTube oficial (cota gratuita: ~100 pesquisas por dia).

  Como criar (grátis, ~5 min):
   1. https://console.cloud.google.com/ → crie um projeto.
   2. "APIs e serviços" → "Biblioteca" → ative "YouTube Data API v3".
   3. "Credenciais" → "Criar credenciais" → "Chave de API".
   4. Edite a chave: em "Restrições de aplicativo" escolha "Sites" e adicione
      https://pddrr.github.io/* e http://localhost:8642/* ; em "Restrições de API" marque só a YouTube Data API v3.
   5. Cole a chave abaixo. Com essas restrições ela pode ficar no repositório público.
*/
window.TACO_CONFIG = {
  youtubeApiKey: '',
};
