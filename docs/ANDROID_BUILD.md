# Build Android — NEXORA 0.5.1 e Ninja Shobu 0.1.0

O repositório contém dois aplicativos Android independentes, construídos com Kotlin e WebView:
- **NEXORA** — `com.nexora.superapp`, módulo `:app`.
- **Ninja Shobu** — `com.ninjashobu.game`, módulo `:ninja-shobu`.

Os dois podem ser instalados lado a lado. O módulo Ninja Shobu empacota uma cópia independente dos assets atuais do jogo; a evolução de seus gráficos e sistemas de jogo continua sendo trabalho de desenvolvimento, não uma funcionalidade concluída.

## Ambiente fixado
- JDK 17
- Gradle Wrapper 8.9
- Android Gradle Plugin 8.7.3
- Kotlin Android 2.0.21
- Android SDK Platform 35 / Build Tools 35.0.0

## Compilar e validar
O workflow GitHub Actions prepara o Gradle Wrapper e executa:
- `./gradlew verifyWebAssets`
- testes do núcleo Node.js (`npm test` e `npm run check`)
- `./gradlew clean assembleDebug :ninja-shobu:assembleDebug`
- validação dos dois arquivos APK, estrutura ZIP e assinatura de depuração
- geração de SHA-256 para ambos
- teste de inicialização dos dois apps em emulador Android
- upload dos APKs e checksums como artefatos do workflow, mesmo se o teste de emulador falhar depois da validação dos APKs

O workflow habilita e verifica KVM antes de iniciar o emulador. Um teste de emulador com falha continua sendo reportado como falha; preservar os APKs não significa aprovar o teste.

## Recursos e limitações
A NEXORA 0.5.1 registra início, conclusão e falha das consultas nativas. A seleção de arquivos não lê o conteúdo nem mantém permissão persistente nesta versão.

O Ninja Shobu independente 0.1.0 empacota o protótipo de jogo atual. Movimento, ataque, esquiva e salvamento/carregamento local permanecem no protótipo; salvar e carregar exige toque explícito nos botões correspondentes. O visual atual ainda é 2D e não representa a futura versão 3D de RPG de ação anime.

## Assinatura
Os APKs debug servem para testes e feedback; não são versões de produção nem devem ser publicados na Google Play. A assinatura de release será configurada separadamente, com segredos protegidos e sem armazenar chaves privadas no repositório.

## Teste físico
Consulte `docs/TESTE_NO_MOTO_G04S.md`. O build CI não substitui a instalação e validação no Motorola Moto G04s com Android 14.


## Godot Android

O workflow .github/workflows/ninja-shobu-godot.yml fixa Godot 4.5.1, Java 17 e dependências do Android SDK/NDK. A exportação é debug e usa o identificador com.ninjashobu.game. Não usar credenciais de assinatura de produção em CI.

O APK Godot 3D substitui o APK legado do Ninja Shobu somente depois de:
1. exportação e verificação bem-sucedidas;
2. instalação e abertura em emulador;
3. teste físico no Motorola Moto G04s / Android 14;
4. validação dos controles táteis e desempenho.

A build existente do módulo ninja-shobu legado não deve ser anunciada como o jogo Godot 3D.
