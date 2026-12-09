# Build Android — NEXORA 0.8.0

Projeto Android Kotlin/WebView integrado ao núcleo Node.js existente no repositório.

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
- `./gradlew clean assembleDebug`
- validação do arquivo APK e da assinatura debug
- geração do checksum SHA-256
- publicação do APK como artefato do workflow
- testes instrumentados e smoke test no emulador Android API 35

## Permission Manager Android

As operações nativas passam pelo `PermissionManager`. A política local usa negação por padrão: somente pares módulo/ação cadastrados na allowlist podem executar. A auditoria registra bloqueios, início, conclusão e falhas. Rotas de deep link também são validadas centralmente.

A política Android desta versão é uma primeira camada de controle local. Ela **não** substitui grants assinados, aprovações específicas de curta duração, isolamento de processos ou a integração criptográfica planejada para o NEXORA Agent. O bridge JavaScript deve continuar restrito ao conteúdo local confiável do aplicativo; não habilite navegação de conteúdo remoto dentro do WebView sem uma revisão de segurança.

## Links e dados

O esquema `nexora://` é um deep link personalizado, não verificado. Não transporte senhas, tokens ou dados sensíveis nele. App Links HTTPS exigem domínio controlado, certificado SHA-256 da assinatura de release, `assetlinks.json` publicado e associação HTTPS no Manifest.

A seleção de arquivos abre o seletor do Android. Nesta versão, o aplicativo não lê nem retém automaticamente o conteúdo selecionado. No Ninja Shobu, salvar e carregar progresso exige ação explícita do usuário.

## Distribuição e teste físico

O APK debug serve para instalação e feedback; não é uma versão de produção nem deve ser publicado na Google Play. A assinatura de release será configurada separadamente, com segredos protegidos e sem armazenar chaves no repositório.

Consulte `docs/TESTE_NO_MOTO_G04S.md`. O build CI e o emulador não substituem a instalação e validação no aparelho físico.
