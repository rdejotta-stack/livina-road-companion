# Livina Painel — como gerar o APK

1. No GitHub, baixe/clone este projeto no seu computador.
2. Instale o Node.js (nodejs.org) e o Android Studio.
3. Na pasta do projeto, abra o terminal e rode:
   npm install
   npm run android
4. Abra a pasta `android` no Android Studio e espere o Gradle terminar.
5. Menu Build > Build Bundle(s) / APK(s) > Build APK(s). O APK fica em android/app/build/outputs/apk/debug/.
6. Copie o APK para a central (pendrive) e instale.
7. Na central, aperte o botão Home e escolha "Livina Painel" > "Sempre" (ou use Configurações > Usar como tela inicial).
8. No painel: permita a localização (velocímetro e clima) e, em Configurações > Música no painel, ative o acesso a notificações para ver a música tocando.
9. Em Configurações, escolha o app de rádio da sua central.

Tela dividida: ligue o botão "Tela dividida" e toque num atalho. Só funciona se a central permitir multi-janela; se não, o app abre em tela cheia e o painel avisa.
