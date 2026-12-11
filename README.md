# Livina Road Companion

## Baixar o aplicativo pronto

O GitHub gera o **Livina-Painel.apk** automaticamente após atualizações na branch principal. Abra **Actions → Gerar APK Livina**, espere o ✓ verde e baixe **Releases → Latest → Assets → Livina-Painel.apk**. Também é possível iniciar em **Run workflow**.

Não precisa de Android Studio para baixar ou instalar. Veja o passo a passo em [LEIA-ME-APK.md](LEIA-ME-APK.md), incluindo instalação por pendrive e a escolha única do painel como tela inicial padrão.

Quero um app para o meu multimídia, uma launcher, mais ou menos igual esse do rotal.com.br, com a versão do meu carro, para poder colocar o Nissan Livina na frente do painelzinho do multimídia, com algumas opções igual a dele. Se no caso você fizer esse app em APK, fazer o código e eu usar o Android Studio pra transformar em APK e funcionar, mas tem que fazer ele direitinho, sem erros e bem funcional, porque eu uso GPS, uso rádio, gosto do Spotify, YouTube, tudo completinho. Também tem que ter a opção de dividir a tela, deixar o Waze na mesma tela, o Spotify, por exemplo, o Waze, YouTube, alguma coisa assim, pra mim poder ver.

## Locked
- Plataforma: app web empacotado com Capacitor para Android, para o usuário sincronizar no GitHub, abrir no Android Studio e gerar o APK. Ele pediu o caminho do APK ("Só quero APK mesmo").
- Funciona como launcher de verdade: a MainActivity declara intent-filter com categorias HOME e DEFAULT, para aparecer como "tela inicial padrão" e abrir quando a multimídia liga. Tela cheia, sem barras do sistema, orientação paisagem.
- Tela: multimídia de 7 polegadas, 1024x600 (resposta do usuário).
- Visual: a tela "Painel claro minimalista" anexada (direção "Minimal premium"), escolhida pelo usuário ("Pode ser a segunda opção ou a opção que você achar mais bonita"): fundo azul-marinho profundo com degradê radial suave, tipografia fina (Outfit), detalhes em branco e prata, cards grandes bem arredondados. Layout: coluna esquerda com hora grande, data e clima; centro dominante com o Nissan Livina de perfil e "Livina" em letras finas e espaçadas; coluna direita com card de velocidade e card de música; dock inferior com 5 atalhos grandes arredondados (Navegação, Música, YouTube, Telefone, Apps). Botões grandes para tocar dirigindo.
- Funções: velocímetro e dados de viagem pelo GPS; atalhos que abrem Waze, Google Maps, Spotify, YouTube, telefone e o app de rádio da própria central, por nome de pacote; gaveta com todos os apps instalados.
- Tela dividida: o usuário quer ver o painel e o Waze, Spotify ou YouTube ao mesmo tempo. Abrir o app escolhido ao lado usando o modo multi-janela do Android (FLAG_ACTIVITY_LAUNCH_ADJACENT), com um botão claro para isso.

## Open
- Plugins nativos do Capacitor necessários (abrir apps por pacote, listar apps instalados, multi-janela, GPS, manter tela ligada) e o código Android deles.
- Rádio: abrir o app de rádio da central como atalho; sintonizar dentro do painel varia por fabricante.
- Card de música com a faixa tocando (capa, nome, play/pause) via MediaSession/NotificationListener: fazer se der com segurança, senão deixar o card abrindo o Spotify e dizer o que falta.
- Comportamento quando a central não suporta multi-janela (fallback e aviso).
- Clima (com cache offline), funcionamento offline do painel.
- Cor do Livina: o usuário ainda não disse; usar prata e deixar fácil trocar a imagem/cor nas configurações.
- Tela de configurações: escolher quais apps ficam no dock e qual é o app de rádio.
- Um README em português, passo a passo, de como gerar o APK no Android Studio e definir como launcher padrão.

Build a real working app, not a clickable prototype; the screen files show layout, content and look and are never code to copy. The screens are the moments the user designed, not the whole product. Before building, walk through each flow as its user would and design what the pictures leave out, as a product designer would for this product: the steps a flow needs to finish and how the app responds to what the user does, including the moments its users will actually run into, like waiting on something or finding nothing yet. Add nothing a user of this product would never meet, and keep an app the user wants simple, simple. Never leave a step the product's core flows need as "coming soon", unless the brief says the user chose to. Where such a step needs an outside service, build every part up to it and say in your reply what's left to connect. Fill product gaps only, never a look the design set: an added step reuses the design's tokens and the nearest designed screen's layout, with no new visual direction. Look at every screen's picture before writing code. Use each finished screen's copy exactly. The screens' photos are placeholders for the mockups only: generate a new image of a silver Nissan Livina for the car slot. Build and check the screen at 1024x600. After building, screenshot the app at that size, compare with the picture, and fix every visual difference you didn't choose. End your reply with "Changed from the mockups": each deliberate change and why, and "Added beyond the mockups": each step, state or interaction you built that no screen shows.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://livina-road-companion.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/1910fe5e-8857-42f0-a7b7-650dfcbc2616).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
