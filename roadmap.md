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
- Superseded by the December 16 request: voice now starts only on explicit tap.


## Voz sob demanda (substitui detector permanente)
- Microfone apenas por toque; um comando e prazo total de 10 segundos, sem retorno ao detector de palavra de ativação.
- Removido download do modelo de palavra de ativação do workflow; a escuta permanente foi explicitamente rejeitada.
- Verificação de voz real requer a central física.

## Evolução solicitada em 16 de dezembro
- [x] Voz sob demanda, encerramento automático e saudação com intervalo e silêncio.
- [x] GPS com permissão, recuperação e viagem acumulada.
- [x] Gaveta leve, ícones em cache e busca por voz.
- [x] Painel da referência, destinos sugeridos e telefone favorito.
- [x] Estrada com métricas e descanso após 2 horas, mantendo divisão de apps.
- [x] Histórico de abastecimento, consumo e autonomia estimada no aparelho.
- [x] Testes, verificação visual e conferência do workflow APK.

- [x] Tanque confirmado pelo usuário: 50 litros, com testes concretos.
- [ ] Confirmar áudio e reconhecimento reais, GPS e fluidez da grade na central — requer o APK e o aparelho físico.
