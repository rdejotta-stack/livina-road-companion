# APK pelo GitHub
- [x] 1. Remover fundo opaco da imagem do carro e verificar transparência real.
- [x] 2–3. Destinos rápidos configuráveis e animação de partida de 3 segundos.
- [x] 4. Comandos de voz no Android, com permissão e limitações explícitas.
- [x] 5–8. Noite por pôr do sol, alerta de velocidade, reflexos e quatro cores.
- [x] 9–10. Diário persistente e lembretes de manutenção.
- [x] 11. Previsão regional estimada para destinos com coordenadas, sem prometer acesso à rota dos apps.
- [x] 12–13. Controles ampliados em movimento e ajustes simples.
- [x] Verificar fluxos web, testes e preservar configuração de geração offline do APK.
- [ ] Confirmar voz, bip, GPS nativo e recorte na KX3 KRC4150 — depende do novo APK instalado no aparelho.
- [x] Adicionar MODO VIAGEM separado, seleção/inversão de apps e player real.
- [x] Integrar abertura nativa com diagnóstico honesto de multi-janela.
- [x] Remover faixa atrás do carro sem mudar o painel e validar testes/fluxo.
- [x] Configurar geração automática e download direto do APK.
- [x] Solicitar uma única vez a escolha do painel como tela inicial no Android.
- [x] Documentar instalação e download em português.
- [ ] Confirmar a primeira geração real do APK e abertura na central — depende da execução no GitHub e do aparelho do usuário.
- [x] Melhorar Ok Livina: idioma pt-BR explícito, estados ouvindo/entendendo/aguardando, confirmação do comando e intervalo maior entre tentativas sem fala.
- [x] Deixar a gaveta de aplicativos mais leve: busca, carregamento progressivo em blocos, ícones menores e rolagem otimizada.
- [ ] Validar reconhecimento e fluidez na central física — depende do APK instalado e do microfone da unidade.


## Voice output reliability (2026-12-11)
- Startup and command speech now wait for Android TextToSpeech completion instead of reporting success immediately.
- Brazilian Portuguese is required explicitly; missing language data produces a visible error rather than silently switching to an unrelated default voice.
- Spoken confirmations are neutral and do not assume which family member is driving.
- True hands-free `Ok Livina` detection remains pending a custom wake-word model and Picovoice AccessKey; do not represent the existing Android SpeechRecognizer retry loop as a wake-word engine.


## Offline wake-word (2026-12-11)
- Replaced idle Android SpeechRecognizer retries with a Vosk Portuguese offline wake-word listener for "Ok Livina".
- The Android SpeechRecognizer is started only after the wake phrase and spoken prompt, then returns to the local wake-word listener after one command.
- The Portuguese small model is downloaded and SHA-256 verified during the APK workflow; it is bundled into the APK for first-run offline extraction.
- Physical microphone routing, wake phrase accuracy, thermal/memory use, and command handoff still require testing on the user's Knup head unit.