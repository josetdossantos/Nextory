# Build Android — NEXORA 0.8.0, Ninja Shobu 1.0.0 e NEXORA Academy

Este repositório gera dois aplicativos Android independentes:

| Aplicativo | ID Android | Saída debug |
|---|---|---|
| NEXORA Super App | com.nexora.superapp | app/build/outputs/apk/debug/app-debug.apk |
| Ninja Shobu | com.nexora.ninjashobu | ninjashobu/build/outputs/apk/debug/ninjashobu-debug.apk |

## Ambiente fixado
- JDK 17; Gradle Wrapper 8.9; Android Gradle Plugin 8.7.3; Kotlin 2.0.21; Android SDK 35.

## Compilar e validar
O workflow verifica assets, executa npm test e npm run check, compila os dois APKs, valida ZIP/assinatura debug/SHA-256, publica artefatos separados e executa testes instrumentados e smoke test no emulador API 35.

## NEXORA Academy
Biblioteca offline-first de cursos internacionais de IA, organizada por trilhas, níveis, idioma e pré-requisitos. A página é empacotada em app/src/main/assets/academy/index.html. Busca e filtros são locais; o progresso usa localStorage do WebView e não é enviado a servidores. Cursos abrem nos sites oficiais. Preços, certificados, idiomas e disponibilidade podem mudar. Consulte docs/ACADEMY_CATALOG.md.

## Permission Manager
As operações nativas passam pelo PermissionManager. A política usa negação por padrão e allowlist explícita. A rota academy foi incluída na validação central de deep links. Esta primeira camada não substitui grants assinados, isolamento de processos ou integração criptográfica planejada para o NEXORA Agent.

## Ninja Shobu independente
O módulo :ninjashobu empacota o jogo HTML5 em app separado, com armazenamento local e controles touch. O jogo também permanece integrado ao NEXORA. Os dois APKs podem ser instalados lado a lado.

## Links e distribuição
nexora:// é um deep link personalizado, não verificado; não transporte segredos ou tokens. App Links HTTPS exigem domínio controlado, certificado SHA-256 de release, assetlinks.json publicado e associação no Manifest. APKs debug são para teste, não produção. A chave de release deve permanecer protegida e fora do GitHub.

## Teste físico
Consulte docs/TESTE_NO_MOTO_G04S.md. CI e emulador não substituem a instalação e validação no Motorola Moto G04s Android 14.
