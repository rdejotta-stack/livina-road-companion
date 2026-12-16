# Evolução Livina · KX3 KRC4150 · Android 13

O GitHub mantém **Actions → Gerar APK Livina → Releases → Livina-Painel.apk**. A assinatura opcional agora é aplicada ao mesmo arquivo usado pelo Android. A chave existente em cache é preservada; não desinstale a versão anterior para atualizar se a assinatura for a mesma.

## O que mudou por item
1. **Voz:** toque no microfone para um comando em português. Ele fecha após o resultado, erro, saída da tela ou no máximo 10 segundos. O texto reconhecido aparece. Exemplos: abrir Spotify, ir para casa, ligar para Jenni, abasteci 30 litros por 180 reais. Um abastecimento falado abre um formulário para revisar e salvar. Não há escuta contínua; chamar “Livina” sem tocar exigiria manter o microfone ativo, contrariando seu pedido.
2. **Saudação:** “Olá, Família Santos. Tudo bem? Podemos começar?”, com a família configurada, na abertura e retorno ao primeiro plano. Há intervalo mínimo de um minuto e opção de silenciar em Perfil. Requer voz em português no Android.
3. **GPS:** permissão, leituras com boa precisão, velocidade e quilômetros acumulados, descarte de leituras atrasadas e velocidade zerada quando o sinal fica antigo. Sem GPS válido, aparece o estado real, não velocidade simulada.
4. **Apps:** cache dos ícones nativos por versão, busca sem acentos e busca por voz, imagens preguiçosas, lotes de 18 apps e cartões sem desfoque pesado. Ícones oficiais são os dos apps instalados no APK; na prévia são símbolos substitutos.
5. **Destinos inteligentes:** Trabalho entre 5h e 11h59, Casa no restante. Um toque abre a rota no app escolhido. Tempo e trânsito são consultados no Waze/Maps; o painel não inventa dados nem mostra um mapa falso.
6. **Telefone:** favoritos com foto armazenada no aparelho. Um toque procura o contato na agenda da central e abre o discador para confirmação. Precisa de agenda sincronizada e permissão; não faz chamadas silenciosas.
7. **Noite:** preservada a regra de pôr do sol por GPS e o ajuste de cores suaves; sem GPS usa 18h–6h. Não modifica o brilho físico da central.
8. **Viagem:** tela de estrada com velocidade grande, distância, duração, média, destinos e aviso após duas horas. “Dividir apps” mantém a interface anterior de aplicativos reais, com inversão e escolha. Android/fabricante controlam a divisão.
9. **Abastecimento:** tanque confirmado de 50 litros, litros e valor, histórico local e cálculo cheio-a-cheio, incluindo abastecimentos parciais. Autonomia só aparece após consumo medido e um tanque cheio; não mede nível real de combustível. Dados antigos preservados.

## Conferência feita aqui
- Testes de regras, voz com ponte simulada (Spotify, Casa, Jenni e busca), GPS com leituras simuladas e leitura de quilômetros salvos, e busca/seleção de apps instalados simulados.
- Navegador: painel 1024×600 e celular, comando de abastecimento até salvar e ler o histórico, GPS até mostrar 36 km/h, Apps, estrada e escolha/inversão na divisão de apps; sem erros de página.
- Arquivo GitHub validado com actionlint. A compilação e publicação real do APK pelo GitHub não foram executadas daqui.

## Conferência necessária na central
Não há aparelho Android físico neste ambiente. Microfone real, áudio da saudação, GPS real, fluidez com a lista completa instalada, rádio e divisão de apps ainda precisam do novo APK na sua KX3. Os testes simulados não confirmam esses recursos físicos. A imagem da referência serve para layout, não dados de navegação nem foto de álbum fictícios.
