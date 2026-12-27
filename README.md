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
- **Linhas de mira:** Profissional (sem linha), Normal (trecho curto, padrão), Iniciante (completa). O taco Aprendiz alonga a linha.
- **Contas:** nome + PIN, salvas neste navegador. Guardam pontos de ranking (estilo Elo), patente (Pato → Lenda do Bar), nível/XP, estatísticas e histórico de duelos. **Ranking** mostra as contas do aparelho. Para levar a conta a outro aparelho: Perfil → exportar/importar código. (Contas na nuvem precisariam de um servidor, como Firebase ou Supabase.)
- **Rádio do bar (YouTube):** botão **Rádio** ou clique no radinho ao lado da mesa. Cole o link de uma música ou playlist do YouTube. Na sala online toca para **todos**, sincronizado, e mostra **quem colocou**; links novos entram na fila. Qualquer um pode pausar, pular ou desligar; o volume é de cada um. O player fica num canto da tela (botão ⇄ muda de lado). Alguns vídeos não permitem tocar fora do YouTube — o rádio avisa e pula.
- **Sons:** batidas sintetizadas a partir das ressonâncias de uma bola de resina, borracha da tabela, caçapa e ponteira de couro, com volume, brilho e posição estéreo pela força e pelo lugar da batida.
- **Cenário:** chão de tábuas, mesinhas com cerveja, garrafa e amendoim, giz nas tabelas, radinho e gente em volta que acompanha a branca e comemora.

## Arquivos
`Jogar.bat` + `servidor.ps1` servidor local · `js/physics.js` física · `js/rules.js` regras · `js/render.js` desenho e cenário · `js/audio.js` sons · `js/radio.js` rádio do YouTube · `js/profiles.js` contas/ranking · `js/net.js` salas online · `js/main.js` interface e fluxo.

Para jogar online com amigos em outras casas, o mais simples é hospedar a pasta num site estático gratuito (GitHub Pages, Netlify) e mandar o link.
