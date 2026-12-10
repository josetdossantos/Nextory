# NEXORA Studio — arquitetura de execução e próximos módulos

## Princípios obrigatórios

- O app Android não recebe GitHub PAT, private key, keystore de release nem credencial de longa duração.
- Toda ação nativa privilegiada passa pelo Permission Manager e pelo Operation Gateway.
- Seleção de arquivos ocorre por Storage Access Framework; leitura e gravação são explícitas e limitadas ao URI escolhido.
- Código de projeto não é executado no processo privilegiado do NEXORA.
- Builds e testes de código não confiável ocorrem em runner isolado, efêmero e sem segredos de release.
- Toda solicitação registra ator, projeto, commit, branch, operação, consentimento, resultado e hash do artefato.

## Estado funcional desta entrega

| Módulo | Implementação atual | Limite explícito |
|---|---|---|
| Code Intelligence | Linter estático para GDScript e detecção de TODO em linguagens selecionadas; linhas, regras e severidade | Heurístico; não substitui parser ou compilador |
| Game Generator | Modelos allowlist para controlador 3D, estados de inimigo e componente de combate; exportação SAF | Não gera cenas 3D completas, arte final, animações ou projeto inteiro |
| Asset Studio | Metadados PNG/JPEG/WebP, glTF/GLB, OBJ e MTL | Não faz rigging, retargeting, edição de malha nem conversão |
| AI Agent Manager | Planejador local de seis funções, dependências, escopos e aprovações, com estado persistido | Não executa LLMs nem workers externos; permanece em modo de planejamento local |
| Remote Build Orchestrator | Serviço Node 20 separado com API autenticada, GitHub App, Supabase, idempotência, validação de consentimento/branch/SHA e dispatch por projeto | Código preparado; não implantado, sem credenciais provisionadas e ainda não integrado ao APK |
| Testing Lab | Pipeline CI existente para Node, Godot headless, Gradle, APK, assinatura e emulador | Ainda não há execução arbitrária de testes solicitada pelo app |
| Performance Lab | FPS, tempo de quadro, memória estática, contagem de nós; presets aplicam escala real de render 3D | Ajustes de sombras, texturas, LOD e limite de entidades precisam integração por cena e medição física |
| Artifact Manager | Inspeção local SHA-256/ZIP/CRC/Manifest/Dex e consulta remota de metadados; backend agora transmite ZIP de artefato autenticado após build bem-sucedido | Cliente Android ainda não baixa/abre o ZIP, não compara o checksum remoto e não oferece instalação |

## Estado do backend Remote Build Orchestrator

O primeiro serviço está implementado em `services/build-orchestrator/`:
- API Node 20 com `GET /healthz`, `POST /v1/build-requests` e `GET /v1/build-requests/{id}`; consulta também estados dos jobs e metadados de artefatos.
- JWT HS256 validado com comparação constante, audiência dedicada, expiração e limitação de taxa por sujeito.
- GitHub App com JWT RS256 e token de instalação de curta duração; permissões necessárias: Contents read e Actions write.
- Supabase PostgREST com persistência, RLS habilitado e chave service-role exclusivamente no servidor.
- Lista fechada de projetos, branch, workflow e target; consentimento explícito; SHA precisa coincidir com a cabeça atual da branch.
- Idempotência por sujeito e chave; correlação de execução via UUID na identificação do workflow.
- Dockerfile, SQL de provisionamento, exemplo de ambiente e testes automatizados; CI executa testes do serviço e valida a imagem Docker.
- Workflow Actions aceita dispatch por projeto, valida o SHA imutável e faz checkout daquele SHA.

O endpoint de download autenticado foi implementado em branch de integração e possui testes automatizados adicionados; ainda depende da execução CI para confirmação. O cliente Android e o fluxo de instalação ainda não estão integrados. O serviço permanece **não implantado**. Faltam criar/configurar a GitHub App e instalação, provisionar banco/segredos, implantar HTTPS, emitir tokens de acesso por um provedor de identidade confiável e integrar o cliente Android. Até essas etapas passarem por testes de ponta a ponta, a fila local do app continua sem despacho remoto.

## Contrato proposto para o Remote Build Orchestrator

### Componentes

1. App NEXORA: cliente autenticado, sem segredo GitHub.
2. API gateway: TLS, autenticação do usuário, autorização por projeto e rate limit.
3. Build broker: valida schema, allowlist de workflow/branch/target e idempotência.
4. GitHub App: instalação restrita ao repositório necessário; token de instalação de curta duração emitido apenas no servidor.
5. Runner efêmero: checkout por SHA imutável, sem credenciais de produção, limites de CPU/memória/tempo e descarte após job.
6. Artifact verifier: SHA-256, ZIP, package ID, certificado via apksigner e proveniência.
7. Artifact store: retenção curta, acesso autenticado e URL assinada de curta duração.

### API mínima

- `POST /v1/build-requests`: recebe projectId, repositoryId, branch, commitSha, target, workflowId permitido, idempotencyKey e consentReceipt.
- `GET /v1/build-requests/{id}`: status, jobId, timestamps e resumo de logs sanitizados.
- `GET /v1/build-requests/{id}/artifact`: metadados verificados e URL de download de curta duração.
- `POST /v1/build-requests/{id}/cancel`: cancelamento autenticado quando suportado pelo executor.

O backend deve rejeitar branch fora da allowlist, commit inexistente, workflow não autorizado, target desconhecido, consentimento ausente e repetição de chave idempotente. O cliente nunca escolhe comandos shell nem fornece um nome de workflow arbitrário.

### Segredos e permissões

- GitHub App private key somente no secret manager do servidor.
- Permissões mínimas de Contents read e Actions write/read estritamente necessárias.
- Nenhum segredo de release disponível ao job de PR ou a código de terceiros.
- Keystore de release separado do pipeline de debug, com aprovação humana e assinatura em etapa protegida.
- Logs removem tokens, URLs assinadas e variáveis sensíveis.

## AI Agent Manager — contrato de coordenação

Agentes futuros devem ser workers isolados com papel e ferramentas allowlisted: Code Analyst, Godot Builder, Asset Inspector, Test Engineer, Performance Engineer e Release Manager.

Cada tarefa deve conter:
- projectId e commit base imutável;
- objetivo e critérios de aceite;
- arquivos/áreas permitidos;
- permissões e orçamento;
- dependências e estado;
- artefatos/diffs produzidos;
- evidência de teste e revisão humana exigida.

Agentes não podem aprovar as próprias alterações, ampliar permissões, acessar segredos de release ou aplicar mudanças sem diff e autorização. O coordenador compartilha apenas contexto técnico necessário e mantém isolamento por projeto.

## Critérios de aceite para considerar os módulos concluídos

- Testes automatizados cobrindo entradas válidas, inválidas, limites e cancelamento.
- Evidência CI com commit SHA correspondente.
- Verificação de segurança e auditoria.
- Teste físico em Moto G04s / Android 14 antes de declarar compatibilidade com o aparelho.
- Documentação das limitações e reversão.
- Nenhum status "concluído" baseado apenas em UI ou mocks.
