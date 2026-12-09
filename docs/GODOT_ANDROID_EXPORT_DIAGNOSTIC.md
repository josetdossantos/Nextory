# Diagnóstico de exportação Android — Ninja Shobu Godot

Data: 2026-12-09  
Projeto: Godot 4.5.1, renderer Compatibility  
Workflow: `.github/workflows/android-apk.yml`

## Evidência observada

Na execução GitHub Actions `48413591471`, o job `godot-android` concluiu com falha no passo `Export Ninja Shobu Godot debug APK`.

Etapas que passaram:
- Java 17 e Android SDK instalados.
- Dependências Android instaladas.
- Godot 4.5.1 e export templates baixados.
- Importação do projeto Godot concluída.
- Keystore debug temporário criado.
- A exportação foi iniciada, mas Godot retornou: `Cannot export project with preset "Android" due to configuration errors`.

A verificação, o teste em emulador e o upload do APK Godot foram corretamente bloqueados porque nenhum APK foi gerado.

Na mesma execução, o job NEXORA passou testes, build, verificação de assinatura e smoke test no emulador Android API 35.

## Causa técnica mais provável

O workflow anterior gravava as preferências em:

`~/.config/godot/editor_settings-4.tres`

Mas o log do Godot 4.5.1 mostra que o editor carrega:

`~/.config/godot/editor_settings-4.5.tres`

Godot 4.3+ usa arquivo de preferências com sufixo major.minor. Portanto, a configuração anterior podia não ser carregada e os caminhos de Android SDK e Java permaneciam ausentes para o exportador.

Isso coincide com a validação do exportador Android no código-fonte Godot: ele verifica os caminhos e a presença dos pacotes SDK e do adb antes de permitir exportar. O projeto Godot mantém o preset em `export_presets.cfg`, enquanto preferências do editor são externas ao projeto.

## Correções aplicadas ao pipeline

1. Corrigido o nome do arquivo para `editor_settings-4.5.tres`.
2. Configurados explicitamente os caminhos do Android SDK e Java SDK.
3. Adicionadas verificações prévias para adb, Platform 35, Build Tools 35, NDK 28.1 e CMake 3.10.2.
4. Aceitação explícita das licenças do Android SDK.
5. Verificação de que os templates `android_debug.apk` e `android_release.apk` da versão 4.5.1 estão instalados.
6. Mantida uma keystore temporária de debug; nenhuma chave de produção é usada.
7. O upload do APK Godot agora depende da verificação do arquivo, assinatura e identificador de pacote.
8. A CI passa a executar também em pushes na branch de fundação, permitindo validar a correção sem alterar a branch principal.
9. Habilitado ABI x86_64 além de ARM64 no preset: o APK pode ser instalado no emulador x86_64 da CI e no aparelho ARM64, evitando incompatibilidade de arquitetura durante o smoke test.
10. Alterado o application ID do protótipo 3D para `com.ninjashobu.game3d`, permitindo instalação paralela ao Ninja Shobu legado sem sobrescrevê-lo.

## Plano de validação obrigatório

- Exportação Android termina com código zero.
- APK existe e não está vazio.
- `unzip -t` confirma integridade.
- `apksigner verify` confirma assinatura.
- Package ID de teste é `com.ninjashobu.game3d`, para instalar ao lado do app legado.
- APK contém bibliotecas ARM64 para o Moto G04s e x86_64 para o emulador da CI.
- SHA-256 é gerado.
- Instalação e inicialização em emulador Android API 35 sem crash.
- Depois, teste físico no Moto G04s com Android 14: instalação, abertura, renderização, controles táteis, estabilidade, memória e aquecimento.

## Decisão

Não marcar a migração como concluída, não substituir o aplicativo legado e não anunciar o APK como versão de teste até todos os critérios de CI passarem. A validação no Moto G04s permanece separada e depende do teste físico.

## Referências técnicas

- Godot 4.5 — Exportando para Android: https://docs.godotengine.org/pt-br/4.5/tutorials/export/exporting_for_android.html
- Godot 4.5 — Exportando projetos e linha de comando: https://docs.godotengine.org/pt-br/4.5/tutorials/export/exporting_projects.html
- Código do exportador Android Godot: https://github.com/godotengine/godot/blob/master/platform/android/export/export.cpp
- Validação do Android SDK no Godot: https://github.com/godotengine/godot/blob/master/editor/export/android_sdk_manager.cpp
- Discussão sobre configuração de EditorSettings em servidores de build: https://github.com/godotengine/godot-proposals/issues/10672
- Exemplo de CI de projeto Godot usando Android SDK, keystore temporária e EditorSettings: https://github.com/freeorion/freeorion/blob/master/.github/workflows/_build-android.yml
- Exemplo de exportação Godot automatizada: https://github.com/firebelley/godot-export
