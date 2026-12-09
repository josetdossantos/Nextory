# Build Android — NEXORA 0.8.0 e Ninja Shobu 1.0.0

Este repositório gera dois aplicativos Android independentes:

| Aplicativo | ID Android | Saída debug |
|---|---|---|
| NEXORA Super App | `com.nexora.superapp` | `app/build/outputs/apk/debug/app-debug.apk` |
| Ninja Shobu | `com.nexora.ninjashobu` | `ninjashobu/build/outputs/apk/debug/ninjashobu-debug.apk` |

## Ambiente fixado
- JDK 17
- Gradle Wrapper 8.9
- Android Gradle Plugin 8.7.3
- Kotlin Android 2.0.21
- Android SDK Platform 35 / Build Tools 35.0.0

## Compilar e validar
O workflow GitHub Actions:
- prepara o Gradle Wrapper;
- verifica os assets web da NEXORA e o pacote independente do Ninja Shobu;
- executa testes do núcleo Node.js (`npm test` e `npm run check`);
- compila os dois APKs com `./gradlew clean assembleDebug`;
- verifica integridade ZIP, assinatura debug v2 e SHA-256 de cada APK;
- publica dois artefatos independentes no workflow;
- executa testes instrumentados e smoke test dos dois aplicativos no emulador Android API 35.

Comandos locais:
```bash
./gradlew clean assembleDebug
./gradlew connectedDebugAndroidTest
```

## NEXORA Permission Manager
As operações nativas da NEXORA passam pelo `PermissionManager`. A política local usa negação por padrão: somente pares módulo/ação cadastrados na allowlist podem executar. A auditoria registra bloqueios, início, conclusão e falhas. Rotas de deep link também são validadas centralmente.

Esta é uma primeira camada de controle local. Ela não substitui grants assinados, aprovações específicas de curta duração, isolamento de processos ou integração criptográfica planejada para o NEXORA Agent.

## Ninja Shobu independente
O módulo `:ninjashobu` empacota o jogo HTML5 completo em um aplicativo Android próprio, com identificador separado, WebView local, armazenamento local do progresso e controles touch. O jogo também permanece integrado ao NEXORA Super App. Os dois APKs podem ser instalados lado a lado.

O aplicativo de jogo não solicita acesso geral a arquivos nem envia o progresso para servidores. O progresso é mantido no armazenamento local do WebView.

## Links e distribuição
O esquema `nexora://` é um deep link personalizado, não verificado; não transporte segredos ou tokens nele. App Links HTTPS ainda exigem domínio controlado, certificado SHA-256 da assinatura de release, `assetlinks.json` publicado e associação HTTPS no Manifest.

Os APKs debug são para instalação e feedback; não são versões de produção nem publicações na Google Play. A assinatura de release será configurada separadamente, com chave privada protegida e nunca armazenada no repositório.

## Teste físico
Consulte `docs/TESTE_NO_MOTO_G04S.md`. O build CI e o emulador não substituem a instalação e validação no Motorola Moto G04s com Android 14.
