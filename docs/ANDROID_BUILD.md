# Build Android — NEXORA 0.5.0

Projeto Android Kotlin/WebView preservando o núcleo Node.js existente no repositório.

## Ambiente fixado
- JDK 17
- Gradle Wrapper 8.9
- Android Gradle Plugin 8.7.3
- Kotlin Android 2.0.21
- Android SDK Platform 35 / Build Tools 35.0.0

## Compilar
O workflow GitHub Actions prepara o Gradle Wrapper e executa:
- `./gradlew clean verifyWebAssets assembleDebug`
- validação do ZIP e da assinatura debug
- geração de SHA-256
- publicação do APK como artefato do workflow

O APK debug serve para testes e não deve ser publicado na Google Play. A assinatura de release será configurada separadamente, com segredos protegidos e sem armazenar chaves no repositório.

## Teste físico
Consulte `docs/TESTE_NO_MOTO_G04S.md`. O build CI não substitui a instalação e validação no aparelho.
