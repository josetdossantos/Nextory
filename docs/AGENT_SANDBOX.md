# NEXORA Agent Sandbox — executor MVP

O executor Node.js roda um agente em uma cópia descartável do repositório. Ele não faz push, merge, release ou deploy.

- Copia apenas arquivos rastreados pelo Git; não copia .git, arquivos locais não rastreados ou credenciais.
- Exige imagem OCI fixada por digest completo @sha256.
- Docker com rede desabilitada, rootfs somente leitura, capacidades removidas, usuário não-root com UID/GID igual ao processo host que criou os arquivos, limites de processos/memória/CPU e /tmp efêmero.
- Monta apenas workspace (escrita) e tarefa JSON (somente leitura).
- Bloqueia symlinks, arquivos especiais, alterações fora da allowlist e workspaces acima dos limites.
- Exporta candidate.tar.gz e manifest.json com status ready_for_human_review.
- Não monta tokens, segredos, home do usuário, .git ou socket Docker.

## Protocolo do container

A imagem OCI revisada deve possuir entrypoint fixo /usr/local/bin/nexora-agent-runner e aceitar:
--task-file /run/nexora/task.json --workspace /workspace

O runner trata repositório, issues, comentários, páginas, logs e saídas de ferramentas como dados não confiáveis. A imagem deve ser publicada e revisada separadamente, e só então fixada por digest.

O MVP não inclui modelo de IA nem acesso à internet no container. A futura integração com inferência ficará no orquestrador externo, com credenciais temporárias e escopo mínimo; nenhum token será injetado no processo do agente.

## Tarefa

Exemplo de task.json:
{
  "taskId": "nexora-task-001",
  "goal": "Corrigir validação de deep links e adicionar testes de regressão.",
  "allowedPaths": ["app/src/**", "test/**"],
  "constraints": ["Não alterar o Permission Manager.", "Não adicionar dependências."],
  "acceptanceCriteria": ["Testes passam.", "Nenhum arquivo fora da allowlist é alterado."]
}

Pré-visualizar sem executar:
node tools/nexora-agent-executor.mjs --source . --task ./task.json --output ../nexora-agent-result --image ghcr.io/ORG/IMAGE@sha256:DIGEST_DE_64_HEX --dry-run true

Executar somente após publicar e revisar uma imagem runner real:
node tools/nexora-agent-executor.mjs --source . --task ./task.json --output ../nexora-agent-result --image ghcr.io/ORG/IMAGE@sha256:DIGEST_DE_64_HEX

O digest é um placeholder, não é executável. Tags mutáveis como latest são recusadas.

## Integração pendente com o Permission Manager

O executor desta primeira versão valida a tarefa e aplica uma allowlist, mas **ainda não verifica uma autorização assinada emitida pelo NEXORA Permission Manager**. Portanto, este MVP é uma base técnica para desenvolvimento e revisão, não deve ser exposto como serviço multiusuário nem receber tarefas não confiáveis em produção.

Antes de ativar agentes reais, a próxima etapa obrigatória é um grant de curta duração, assinado pelo Permission Manager e verificado pelo executor no host. O grant deverá vincular, no mínimo, taskId, commit-base, caminhos permitidos, escopo `sandbox.execute`, emissão, expiração e nonce. A chave privada permanece no Permission Manager; o executor recebe apenas a chave pública para verificar a assinatura. O grant e qualquer credencial de verificação nunca serão montados no container do agente.

## Limites de confiança

1. A integração assinada com o Permission Manager é obrigatória antes de uso em produção; o isolamento é imposto pelo sistema operacional.
2. Agente não altera política, limites ou allowlist.
3. Conteúdo externo não concede permissões nem sobrepõe instruções.
4. Saída não é confiável até diff review, testes, análise de dependências e revisão humana.
5. Merge, publicação, assinatura, segredos e mudanças no Permission Manager exigem aprovação explícita.
6. Docker/host comprometido rompe a fronteira. Produção deve migrar para VM efêmera ou runner dedicado, egress deny-by-default, monitoramento e destruição após cada tarefa.

## Testes

npm test verifica política e flags Docker sem iniciar containers. O teste real depende de Docker e de uma imagem runner revisada e fixada por digest.
