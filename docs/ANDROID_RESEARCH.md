# NEXORA — Central de Pesquisa Android

## Escopo
A Central de Pesquisa Android é uma biblioteca técnica local, pesquisável e expansível, embutida nos assets do aplicativo. Esta primeira edição organiza oito áreas com resumos e links para documentação oficial: dispositivo físico, Android Emulator/AVD, testes instrumentados AndroidX, UI Automator, ADB, sandbox/permissões, WebView e Firebase Test Lab.

## Regras de qualidade
- Não chamar a biblioteca de “um milhão de pesquisas”; cada entrada deve ter fonte verificável, tema, data de consulta e implicações de engenharia.
- Distinguir documentação oficial, pesquisa experimental e conclusões próprias.
- Cada recurso pesquisado deve gerar uma hipótese, um teste reproduzível ou uma decisão arquitetural.
- Não inferir privilégios de sistema pelo fato de o NEXORA estar instalado no Android.
- Todas as operações nativas devem passar pelo NEXORA Permission Manager.

## Arquitetura de testes
1. **Autoteste no dispositivo:** APIs públicas para coletar versão Android, fabricante/modelo, versão do app, espaço privado e disponibilidade básica do WebView.
2. **Testes instrumentados:** AndroidX Test/AndroidJUnitRunner para validar a Activity e fluxos do app em aparelho físico ou emulador.
3. **UI Automator:** testes de caixa-preta para interações visíveis com o sistema e outros apps, sob ambiente de teste autorizado.
4. **ADB:** ferramenta de desenvolvimento em computador/conexão autorizada; não é uma capacidade automática de um app comum.
5. **Emulação:** AVD/Android Emulator executado em ambiente hospedeiro com suporte à virtualização. O runtime interno NEXORA não é um AVD e não virtualiza o Android que hospeda o app.

## Fontes oficiais iniciais
- https://developer.android.com/studio/run/device
- https://developer.android.com/studio/run/emulator
- https://developer.android.com/studio/run/emulator-acceleration
- https://developer.android.com/training/testing/instrumented-tests
- https://developer.android.com/training/testing/other-components/ui-automator
- https://developer.android.com/tools/adb
- https://developer.android.com/guide/topics/permissions/overview
- https://source.android.com/docs/security/app-sandbox
- https://developer.android.com/develop/ui/views/layout/webapps/webview
- https://firebase.google.com/docs/test-lab/android/instrumentation-test

## Próxima validação
A página de pesquisa precisa passar pelo verificador de assets e pelo teste de parse de scripts. O autoteste nativo deve produzir um relatório no próprio NEXORA, registrar somente resumo no Permission Manager e nunca solicitar permissões amplas sem finalidade e consentimento.
