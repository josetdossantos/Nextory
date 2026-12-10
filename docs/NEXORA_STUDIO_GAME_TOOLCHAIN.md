# NEXORA Studio — toolchain para Ninja Shobu

## Entrega desta etapa

O aplicativo Android passa a incluir três ferramentas locais reais:

1. **Project Analyzer (somente leitura):** abre o seletor SAF do Android por ação explícita; aceita até 100 arquivos, limita cada arquivo a 256 KiB e cada análise a 5 MiB; identifica arquivos Godot (project.godot, .tscn, .gd), extensões, calcula fingerprint SHA-256 e apresenta recomendações. Não executa scripts nem altera arquivos.
2. **Project Registry:** salva no armazenamento privado do app apenas metadados do projeto, data, contagem de arquivos e fingerprint. Não retém URIs ou conteúdo-fonte.
3. **APK Integrity Inspector:** o usuário seleciona um APK; o app calcula SHA-256, percorre a estrutura ZIP com verificação de CRC e confirma a presença de AndroidManifest.xml e classes.dex. Não declara a assinatura como válida; isso continua sendo responsabilidade do apksigner na CI.\n4. **Build Request Queue:** persiste até 20 solicitações locais com ID, alvo, executor esperado e estado awaiting_remote_executor / not_dispatched. Compartilhar a solicitação não inicia uma compilação.

A interface NEXORA Studio expõe essas ferramentas e consulta a fila e o registro locais.

## Fluxo de desenvolvimento desejado

Project Registry → Read-only Analyzer → Dependency / Static Analysis → Patch Proposal + Diff Review → Permission Manager + Operation Gateway → Remote Build Orchestrator → Godot / Android Build Worker → Automated Tests → APK Integrity + Signature Verification → Artifact Store → User-approved installation

## Limites ainda abertos

- O Android Studio ainda não envia jobs a um executor remoto.
- A fila atual é local e não é uma fila distribuída.
- O analisador atual faz inventário estrutural; não é um parser GDScript completo, não resolve dependências e não executa testes.
- Não há proposta automática de patch ou aplicação de correção no app.
- Não há recebimento autenticado de APKs, leitura do certificado de assinatura no dispositivo ou instalação assistida.
- A CI GitHub existente compila e testa em runners, mas o app ainda não tem integração de autenticação/dispatch/readback.
- Não colocar PAT, token de longa duração ou keystore de produção no APK. A integração remota exige um backend confiável com GitHub App, permissões mínimas, credenciais de curta duração, allowlist de workflows/branches e auditoria.

## Segurança e limites operacionais

- O usuário escolhe explicitamente os arquivos pelo seletor do Android.
- Leitura limitada a formatos textuais conhecidos e limites rígidos de tamanho.
- Conteúdo dos arquivos não é persistido nem enviado à rede.
- Nenhum código do projeto é executado no processo privilegiado da NEXORA.
- Registro local guarda metadados e hash, não fonte.
- Build requests são claramente marcadas como não despachadas até existir executor real.
- Compilação Godot deve ocorrer em runner isolado, não no Moto G04s.

## Critérios de aceite desta etapa

- O Gradle valida a presença dos novos módulos.
- Testes Node verificam contratos de limite, estado local e UI.
- CI deve compilar o app Android e executar testes existentes.
- A validação real de leitura SAF e UX ainda precisa de teste físico em Android 14.