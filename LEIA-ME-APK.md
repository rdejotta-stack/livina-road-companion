# Livina Painel — baixar o APK pronto

Você não precisa instalar Android Studio, Node ou outros programas para obter o APK. O GitHub monta o aplicativo sozinho a cada atualização recebida na branch principal do repositório.

## 1. Esperar o GitHub gerar o arquivo

1. Abra seu repositório no GitHub e entre na sua conta.
2. Toque em **Actions** (no celular, pode estar no menu de abas **…**).
3. Se aparecer um aviso para ativar os workflows, confirme a ativação.
4. Abra **Gerar APK Livina**.
5. Aguarde a execução mais recente ficar com um **✓ verde**. A primeira pode levar vários minutos.
6. Se não houver uma execução, toque em **Run workflow**, escolha a branch principal e confirme em **Run workflow**.

Se aparecer um **X vermelho**, o APK daquela atualização não foi gerado: abra a execução e o passo vermelho para ver o motivo. Não confunda uma versão anterior com a atualização nova.

## 2. Baixar o .apk, inclusive pelo celular

1. Volte à aba **Code** do seu repositório.
2. Abra **Releases**. No celular, role a página até encontrar essa seção. Outra forma é acrescentar `/releases/latest` ao endereço do seu repositório.
3. Abra a versão mais recente, marcada como **Latest**.
4. Em **Assets**, toque em **Livina-Painel.apk**.
5. Se o navegador avisar sobre o download de APK, confirme somente se você estiver no seu próprio repositório.

Escolha **Livina-Painel.apk**, não **Source code (zip)** nem **Source code (tar.gz)**. O APK de Releases já está pronto, sem precisar descompactar. Em Actions também existe uma cópia em **Artifacts**, mas essa cópia vem dentro de um ZIP.

## 3. Colocar no pendrive e instalar

1. Copie **Livina-Painel.apk** para o pendrive. Pelo celular, é necessário um adaptador USB/OTG compatível; outra opção é copiar o arquivo usando um computador, sem instalar programas de montagem.
2. Conecte o pendrive à central **Android**.
3. Abra o gerenciador de arquivos da central e toque em **Livina-Painel.apk**.
4. Se solicitado, permita instalar aplicativos dessa fonte e toque em **Instalar**.
5. Abra **Livina Painel** uma vez.
6. Quando o Android perguntar pela tela inicial, selecione **Livina Painel** e confirme **Sempre** ou **Definir como padrão**.

Depois de escolhido como tela inicial, o Android abre o painel quando entrar na tela Home, inclusive na inicialização normal da central. Não é necessário abrir como um aplicativo a cada uso.

Se a pergunta não aparecer ou for cancelada: no painel, entre em **Configurações → Usar como tela inicial → Definir**, escolha **Livina Painel** e confirme. Alguns fabricantes exigem também a escolha em **Configurações da central → Aplicativos padrão → Tela inicial** ou na opção própria de inicialização automática. O APK não pode substituir a tela inicial sem sua autorização; centrais que bloqueiam launchers externos podem não permitir essa escolha. Centrais MP5 sem Android não instalam APKs.

## 4. Permissões e próximos downloads

- Permita localização para o velocímetro e clima.
- Em **Configurações → Música no painel**, permita acesso às notificações para mostrar a faixa tocando.
- Escolha o aplicativo de rádio instalado na central.
- A tela dividida continua dependendo de a central e os aplicativos permitirem multi-janela; o APK não consegue liberar uma função bloqueada pelo fabricante.
- Em atualizações futuras, espere o ✓ verde, baixe novamente o APK em Releases e instale por cima. A versão automática recebe um número maior a cada execução. Dados e preferências permanecem quando a assinatura é a mesma.

## Nota sobre assinatura e atualizações

O arquivo gerado automaticamente é um APK assinado para uso pessoal (**debug**), instalável diretamente e sem prazo de 90 dias para funcionar. Não é uma publicação na Play Store.

Por padrão, a chave de assinatura fica no cache privado do GitHub Actions. O GitHub pode eliminar caches, especialmente após períodos sem uso. Se isso acontecer, a assinatura muda e o Android pode exigir desinstalar a versão anterior antes de instalar a nova, apagando as preferências locais. Isso também pode acontecer ao substituir um APK antes gerado no Android Studio.

Para assinatura permanente, o workflow aceita o secret do repositório **ANDROID_DEBUG_KEYSTORE_BASE64**: conteúdo Base64 de um keystore Android debug fixo (alias `androiddebugkey`, senhas `android`). Configure em **Settings → Secrets and variables → Actions → New repository secret**. Não coloque a chave no código, Releases ou arquivos públicos. Esse ajuste é opcional e precisa de alguém que já tenha a chave; o download do APK funciona sem ele.

Se o GitHub bloquear a publicação, o proprietário deve conferir **Settings → Actions → General**, permitindo a execução de Actions e a gravação de conteúdo pelo workflow. Até a publicação funcionar, o APK pode estar disponível no ZIP em Artifacts da execução verde.

## Alternativa: montagem local

Só para quem quiser montar no computador: instale Node 24, Bun e Android Studio com Java 21 / SDK Android 35; execute `bun install` e `bun run android`. Abra a pasta `android` no Android Studio e use **Build → Build Bundle(s) / APK(s) → Build APK(s)**. O arquivo fica em `android/app/build/outputs/apk/debug/`.