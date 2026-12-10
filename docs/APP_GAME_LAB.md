# NEXORA App & Game Lab 0.6.0

## Objetivo
Executar o Ninja Shobu dentro da interface Android da NEXORA e recolher sinais técnicos durante o teste.

## Implementado nesta versão
- O Studio exibe o Ninja Shobu em um iframe local (file:///android_asset/game/index.html), dentro do WebView principal.
- O jogo comunica inicialização, saúde básica, eventos e erros JavaScript por postMessage.
- A interface valida a origem da mensagem pelo contentWindow esperado e aceita apenas o canal NEXORA_GAME_LAB.
- O relatório apresenta eventos e erros; o Android Bridge envia registros resumidos ao Permission Manager/Audit local.
- A verificação checa carregamento do frame, inicialização, canvas, contexto 2D, botão inicial e controles de toque.
- Testes Node verificam os contratos do Lab e fazem parse de todos os scripts inline com vm.Script.
- A tarefa Gradle verifyWebAssets valida recursos e marcadores da versão.

## Limites e segurança
- A coleta de eventos não envia conteúdo à internet.
- A bridge nativa recebe apenas tipo, mensagem curta e origem normalizados.
- O Permission Manager registra eventos, mas não concede ao jogo acesso geral ao sistema ou a outros aplicativos.
- Esta versão detecta e registra falhas comunicadas pelo jogo. Ela ainda não gera nem aplica patches automaticamente. Correções devem passar por análise, diff, aprovação explícita, testes e rollback.
- O teste em emulador/CI não substitui o teste físico no Moto G04s / Android 14.

## Validação
Executar npm test, npm run check, ./gradlew verifyWebAssets e ./gradlew clean assembleDebug.

O workflow Android instala e abre o APK em emulador, verifica a assinatura e guarda o APK como artefato. Um resultado verde precisa ser observado antes de declarar o build aprovado.


## Emulador interno 0.6.1
O arquivo app/src/main/assets/emulator/index.html fornece um runtime de teste dentro da NEXORA. Ele simula a inicialização do ambiente de execução, mede viewport/DPR/toque/armazenamento/rede disponíveis no WebView real, carrega Ninja Shobu em um frame local e coleta sinais de inicialização, saúde e erros. É um harness de execução, não um emulador completo do Android; não virtualiza modem, SIM, chamadas ou rede móvel e não substitui testes de hardware.


## Autoteste nativo e Central de Pesquisa 0.7.0
A Central de Pesquisa Android está empacotada em `app/src/main/assets/research/index.html`, com busca offline e links para documentação oficial. O autoteste nativo é exposto pela ponte `NativeApp.runPlatformSelfTest()` e verifica versão/API Android, fabricante/modelo, versão do pacote, gravação no armazenamento privado do próprio NEXORA e disponibilidade do WebView. O resultado é exibido no app e um resumo passa pelo Permission Manager. Isso não equivale a diagnóstico irrestrito de outros apps nem concede acesso root/ADB.
