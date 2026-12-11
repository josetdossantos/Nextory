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

## Diagnóstico atualizado da causa

A hipótese inicial era que o arquivo de preferências tinha sufixo incorreto. A execução posterior mostrou que o Godot 4.5.1 carregou `editor_settings-4.5.tres` com sucesso, e as verificações dos caminhos e pacotes também passaram. Portanto, **essa hipótese não explica a falha restante**.

A comparação do commit exato que falhou (`2dbbb5aeae7165e6e49b68e5e4b38feb7d69a639`) com a branch atual identificou a configuração ausente: o `project.godot` do commit com falha **não continha** `textures/vram_compression/import_etc2_astc=true`. O runner Linux x86_64 estava tentando exportar para Android com a importação ETC2/ASTC desativada. O log de Godot 4.5.1 mostra a mensagem genérica sem detalhe adicional.

Essa configuração foi adicionada ao `project.godot` na branch `feat/ninja-shobu-next-architecture`. O preset atual também habilita ARM64 e x86_64, necessários para os alvos físicos e o emulador, respectivamente. A combinação é coerente com o diagnóstico conhecido do Godot: a validação Android pode falhar com mensagem vazia quando ETC2/ASTC não está habilitado em builds headless no Linux x86_64.

**Status da correção: aplicada no código, ainda não validada por uma exportação bem-sucedida.** A execução atual da branch está aguardando runner; portanto, não existe APK novo aprovado.

Próximas verificações:
- garantir por uma etapa explícita de CI que ETC2/ASTC permaneça habilitado;
- executar a exportação com Godot 4.5.1 e confirmar código de saída zero;
- validar integridade, assinatura, package ID, ABIs e inicialização em emulador;
- só então iniciar o teste físico no Moto G04s.

## Correções aplicadas ao pipeline

1. Corrigido o nome do arquivo de preferências para `editor_settings-4.5.tres`; o log posterior confirmou que ele é carregado.
2. Configurados explicitamente os caminhos do Android SDK e Java SDK.
3. Adicionadas verificações prévias para adb, Platform 35, Build Tools 35, NDK 28.1 e CMake 3.10.2.
4. Aceitação explícita das licenças do Android SDK.
5. Verificação de que os templates `android_debug.apk` e `android_release.apk` da versão 4.5.1 estão instalados.
6. Mantida uma keystore temporária de debug; nenhuma chave de produção é usada.
7. O upload do APK Godot agora depende da verificação do arquivo, assinatura e identificador de pacote.
8. A CI passa a executar também em pushes na branch de fundação, permitindo validar a correção sem alterar a branch principal.
9. Habilitado ABI x86_64 além de ARM64 no preset para o emulador e o aparelho.
10. Alterado o application ID do protótipo 3D para `com.ninjashobu.game3d`, permitindo instalação paralela ao Ninja Shobu legado.
11. A causa da falha de exportação ainda está aberta; a configuração de preferências corrigida não eliminou o erro genérico.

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
