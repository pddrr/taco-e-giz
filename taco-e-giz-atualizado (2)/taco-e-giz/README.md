# Taco & Giz — sinuca de bar para até 4 jogadores

Jogo de sinuca em HTML5 puro, sem build.

**Jogar agora:** https://pddrr.github.io/taco-e-giz/ — funciona tudo (online e rádio do YouTube). Mande esse link para os amigos.

**Como abrir:** dê dois cliques em **`Jogar.bat`**. Ele liga um servidorzinho local e abre o jogo em `http://localhost:8642/` (feche a janela preta para desligar). Abrir o `index.html` direto também funciona, mas aí o rádio do YouTube não toca — o player oficial do YouTube exige que a página venha de um endereço `http://`.

## Controles
- **Mirar:** clique e arraste na mesa — o taco gira junto com o arrasto (não pula para onde o mouse está). Segure **Shift** para mirar 5× mais devagar. Um clique rápido sem arrastar aponta direto para o ponto clicado. **Roda do mouse** e **← →** fazem o ajuste fino (Shift = mais fino ainda).
- **Sensibilidade:** botão **Mira** na barra (baixa · média · alta). Na média, 100 px de arrasto giram ~9°.
- **Força:** barra de **Força** (arraste, ou ↑ ↓ / PageUp PageDown). O taco recua na mesa de acordo com a força escolhida, então você vê a força antes de bater. **Tacar** (ou Espaço) dá a tacada: o taco toma distância e desce na branca.
- **Efeito:** clique na bolinha branca da barra; o texto ao lado diz o efeito (seguida, puxada, esquerda, direita).

## Jogar
- **Mesmo aparelho:** escolha modo, número de jogadores (1 a 4), tempo por tacada e linhas de mira → **Começar partida**.
- **Online (sala):** aba **Online** → **Criar sala** → mande o código de 5 letras para até 3 amigos. Eles entram com o código, aparecem nos lugares da sala, e o anfitrião escolhe modo, tempo, linhas e pano e clica em **Começar**. A sala tem chat; dá para voltar à sala entre partidas e pedir revanche.
  A conexão é P2P (WebRTC via PeerJS); só o encontro inicial passa pelo servidor público gratuito do PeerJS. Precisa de internet.

## Modos
| Modo | Jogadores | Resumo |
|---|---|---|
| Bola 8 | 2 ou 4 (duplas) | lisas × listradas, mate a 8 no fim |
| Bola 9 | 2–4 | menor bola primeiro; quem mata a 9 vence; 3 faltas seguidas eliminam |
| Bola da vez | 2–4 | menor bola primeiro; cada bola vale seu número; vence quem garantir mais pontos |
| Mata-mata | 3 | cada um tem 5 bolas; derrube as dos outros; último com bolas vence |
| Treino | 1 | mesa livre |

## Outras opções
- **Tempo por tacada:** sem tempo, 30, 45, 60 ou 90 s. Estourou = falta (bola na mão para o próximo).
- **Linhas de mira:** Profissional (sem linha), Normal (trecho curto, padrão), Iniciante (completa). Tacos com mais Mira (Aprendiz, Agulha) alongam a linha.
- **Contas:** nome + PIN, salvas neste navegador. Guardam pontos de ranking (estilo Elo), patente (Pato → Lenda do Bar), nível/XP, estatísticas e histórico de duelos. **Ranking** mostra as contas do aparelho. Para levar a conta a outro aparelho: Perfil → exportar/importar código. (Contas na nuvem precisariam de um servidor, como Firebase ou Supabase.)
- **Tacos:** 9 tacos, todos com 12 pontos distribuídos em Força, Efeito, Mira e Controle (1 a 5) — nenhum é melhor em tudo. Clássico 3/3/3/3 · Carbono Pro 2/3/2/5 · Martelo 5/1/3/3 · Aprendiz 2/2/5/3 · Ébano Massé 3/5/2/2 · Taco da Casa 4/4/2/2 · Bambu Leve 1/4/3/4 · Agulha 3/2/4/3 · Relíquia Dourada 4/3/3/2.
- **Personagens:** cada jogador aparece em volta da mesa, no placar e na sala com o próprio visual. São 38 peças (10 chapéus, 12 camisas, 8 calças e 8 sapatos), mais 12 acessórios (óculos, brincos, anel, pulseira, relógio…), 33 cabelos, 18 barbas, tom de pele e cor do cabelo. Clique no personagem ao lado do nome, no menu ou na sala, antes da partida. O visual fica salvo no aparelho e vai para os amigos na sala online.
- **Fumar:** o botão **Fumar** acende um cigarro (90 s) ou um charuto (4 min) no seu personagem, com brasa, tragos e fumaça que sobe para longe da mesa. Clique de novo para apagar. É só ambiente, não muda a tacada, e aparece para todos na sala.
- **Beber:** botão **Beber** ou a mesinha de bebidas. São 10 opções, com e sem álcool; o personagem toma goles sozinho; são 4 por copo (a cachaça é 1) e, quando acaba, ele larga. Dá para dar um gole na hora, brindar (quem tem copo levanta junto) e largar. É só ambiente.
- **Celular:** enquanto o adversário joga, dá para puxar o celular e jogar caça-níquel, roleta e vinte e um. As fichas são de mentira (começa com 500, e quem zera pede mais). No mesmo aparelho, o celular é de quem joga a seguir. Fecha sozinho quando muda a vez.
- **Ambientes:** Bar à noite, Bar de manhã, Ao ar livre, Mansão, Praia, Cobertura à noite, Garagem e Saloon. Escolha no menu, na sala (anfitrião) ou em Menu → Trocar ambiente.
- **Estações de rádio:** aba **Estações** do rádio, com 19 emissoras brasileiras ao vivo por estilo e pesquisa no diretório público Radio Browser. **Pular** muda de estação. Se alguém pedir uma música do YouTube, ela toca e depois a estação volta. Endereços em `js/stations.js`.
- **Rádio do bar (YouTube):** botão **Rádio** ou clique no radinho ao lado da mesa.
  - **Pesquise** uma música ou artista (abas Músicas / Playlists) e escolha nos resultados, ou cole um link.
  - Na sala online toca para **todos**, sincronizado, e mostra **quem colocou**. Itens novos entram na **fila** (dá para tocar agora ou tirar da fila).
  - **Pular** avança dentro da playlist; se tiver alguém esperando na fila, a fila toca e a playlist volta depois de onde parou.
  - Mix automático do YouTube (links com `list=RD…`) não carrega inteiro: toca só a música do link.
  - O player pode ser **minimizado** (só o vídeo) e **arrastado** para qualquer lugar. Ele não some de vez porque o YouTube exige o player visível com pelo menos 200×200.
  - A pesquisa usa servidores públicos (Piped/Invidious), que às vezes caem. Para pesquisa estável, coloque uma chave gratuita da API do YouTube em `js/config.js` (instruções no arquivo).
- **Sons:** batidas sintetizadas a partir das ressonâncias de uma bola de resina, borracha da tabela, caçapa e ponteira de couro, com volume, brilho e posição estéreo pela força e pelo lugar da batida.
- **Cenário:** chão de tábuas, mesinhas com cerveja, garrafa e amendoim, giz nas tabelas, radinho e gente em volta que acompanha a branca e comemora.

## Arquivos
`Jogar.bat` + `servidor.ps1` servidor local · `js/physics.js` física · `js/rules.js` regras · `js/looks.js` personagens e roupas · `js/drinks.js` bebidas · `js/scenes.js` ambientes · `js/stations.js` estações de rádio · `js/phone.js` celular e cassino · `js/render.js` desenho e cenário · `js/audio.js` sons · `js/radio.js` rádio do YouTube · `js/config.js` chave opcional da pesquisa · `js/profiles.js` contas/ranking · `js/net.js` salas online · `js/main.js` interface e fluxo.

Para jogar online com amigos em outras casas, o mais simples é hospedar a pasta num site estático gratuito (GitHub Pages, Netlify) e mandar o link.
