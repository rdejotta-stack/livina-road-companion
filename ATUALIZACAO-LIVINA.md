# Atualização para KX3 KRC4150 · Android 13

O APK continua sendo gerado pelo GitHub em **Actions → Gerar APK Livina**. Quando a execução estiver verde, abra **Releases → versão mais recente → Livina-Painel.apk**. Instale sobre a versão anterior para manter os ajustes, desde que a assinatura seja a mesma.

## O que testar
1. O carro original usa agora uma imagem com transparência real, sem o fundo preto. Se tiver escolhido uma foto própria, abra **Configurações → Carro → Restaurar** para testar a imagem nova.
2. **Casa, Trabalho e Escola:** cadastre endereços em **Configurações → Minha Livina → Ajustar → Destinos**. Cada botão abre a rota no app de navegação favorito.
3. Na abertura há uma animação de 3 segundos e a saudação. Nome/família e voz grave/natural ficam em **Perfil**.
4. Ative **Ok Livina** em Perfil e autorize o microfone. Com o painel aberto, diga “Ok Livina, toca Spotify”, “Ok Livina, leva pra casa” ou “Ok Livina, liga pra Maria”. A central precisa ter reconhecimento de voz PT-BR; pode precisar de internet. Não é um assistente sempre ativo por cima de outros apps. Contatos precisam estar na central; ligações abrem o discador para confirmação. Se houver vários números, use um nome único.
5. Em **Tela e alertas**, escolha ciano, vermelho, roxo ou dourado; ative modo noite e configure o limite de velocidade. Zero desativa o alerta. O bip depende do volume de notificações da central. Não substitui os limites da via.
6. O carro recebe reflexos/scanner; controles aumentam a partir de 5 km/h. Os ajustes são para uso com o carro parado.
7. O botão de diário no topo mostra distância, tempo, média, máxima e totais de semana/mês. Viagens começam em movimento e terminam após 3 minutos parado. O tempo é acumulado apenas com leituras próximas de GPS; não inclui horas com a central desligada. Dados ficam neste aparelho.
8. Em **Lembretes**, informe o odômetro e datas/quilometragens para óleo, pneus e IPVA. O aviso aparece até 7 dias ou 300 km antes. Atualize o odômetro manualmente; não há OBD2.
9. A previsão de chuva exige coordenadas do destino e internet. São amostras regionais até o destino, na próxima hora: não acompanha o caminho real do Waze/Maps e não garante “chuva em 20 minutos”.

## Limitações de verificação
Os testes do painel são executados no projeto e no workflow. A geração final do APK no GitHub e microfone, voz, bip, GPS e divisão de apps na central precisam ser confirmados no aparelho. O Android continua controlando a divisão de aplicativos reais no MODO VIAGEM.