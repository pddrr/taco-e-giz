'use strict';
/*
  Estações de rádio reais (transmissão ao vivo pela internet).
  Lista inicial tirada do diretório público Radio Browser (https://www.radio-browser.info), só com
  links https e sem HLS, para tocar num <audio> comum em qualquer navegador.
  Se uma emissora mudar o endereço, troque aqui — ou use a pesquisa, que consulta o diretório ao vivo.
*/
const STATIONS = [
  ['Mix FM São Paulo', 'Pop', 'SP', 'https://playerservices.streamtheworld.com/api/livestream-redirect/MIXFM_SAOPAULOAAC.aac'],
  ['Jovem Pan FM Belo Horizonte', 'Pop', 'MG', 'https://8062.brasilstream.com.br//stream?origem=jovem_pan_site'],
  ['BH FM 102,1', 'Pop', 'MG', 'https://playerservices.streamtheworld.com/api/livestream-redirect/BHFMAAC.aac'],
  ['89 FM A Rádio Rock', 'Rock', 'SP', 'https://playerservices.streamtheworld.com/api/livestream-redirect/RADIO_89FM_ADP.aac?dist=site-89fm'],
  ['Kiss FM', 'Rock', 'SP', 'https://playerservices.streamtheworld.com/api/livestream-redirect/RADIO_KISSFMAAC.aac'],
  ['Metal Zone', 'Rock', 'SP', 'https://srv8.ipstm.net:32224/stream'],
  ['Sertaneja 106,7', 'Sertanejo', 'SP', 'https://sc4s.cdn.upx.com:8067/stream'],
  ['FM O Dia Macaé', 'Samba e pagode', 'RJ', 'https://wz7.servidoresbrasil.com:8274/stream'],
  ['JB FM 99,9', 'MPB e flashback', 'RJ', 'https://26573.live.streamtheworld.com/JBFMAAC.aac'],
  ['Saudade FM 99,7', 'MPB e flashback', 'SP', 'https://playerservices.streamtheworld.com/api/livestream-redirect/SAUDADE_FMAAC.aac'],
  ['80 Hits Brasil', 'MPB e flashback', 'DF', 'https://stm5.painelcast.com:7662/stream'],
  ['Antena 1 Porto Alegre', 'MPB e flashback', 'RS', 'https://antenaone.crossradio.com.br/stream/1'],
  ['Bossa Jazz Brasil', 'Jazz e bossa', '', 'https://centova5.transmissaodigital.com:20104/live'],
  ['Tropical Smooth Jazz', 'Jazz e bossa', '', 'https://servidor32-3.brlogic.com:8230/live'],
  ['Hunter.FM Lo-Fi', 'Relax', '', 'https://live.hunter.fm/lofi_normal'],
  ['Rádio Reggae Brasil', 'Relax', '', 'https://casthttps.suaradionanet.net/13805/stream'],
  ['CBN São Paulo', 'Notícias e futebol', 'SP', 'https://playerservices.streamtheworld.com/api/livestream-redirect/CBN_SPAAC.aac'],
  ['Rádio Itatiaia', 'Notícias e futebol', 'MG', 'https://8903.brasilstream.com.br/stream'],
  ['Super Rádio Tupi', 'Notícias e futebol', 'RJ', 'https://8923.brasilstream.com.br/stream'],
].map(([title, genre, uf, u]) => ({ title, ch: [genre, uf].filter(Boolean).join(' · '), genre, u }));
