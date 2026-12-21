# Arquitetura lógica e requisitos não funcionais — VISORUM

## Domínios

| Domínio | Responsabilidade | Fronteira de segurança |
|---|---|---|
| Identidade | contas, sessão e recuperação | autenticação central, MFA quando aplicável |
| Organizações | tenants, unidades e papéis | isolamento entre organizações |
| Catálogo | cursos, trilhas e metadados | publicação controlada |
| Autoria | unidades, mídia, versões e revisão | rascunho separado de conteúdo publicado |
| Aprendizagem | matrículas, atividades e progresso | acesso apenas ao próprio progresso e escopo autorizado |
| Avaliação | questões, tentativas e rubricas | autoria e correção segregadas |
| Credenciais | certificados e verificabilidade | emissão por regra explícita e trilha auditável |
| Analytics | indicadores e exportações | minimização e agregação |
| Integrações | APIs, importação e exportação | escopos mínimos, tokens segregados |

## Fluxo de publicação

Rascunho → revisão pedagógica → revisão técnica/privacidade → aprovação do responsável → publicação versionada → monitoramento → revisão ou retirada.

## Requisitos não funcionais

- Segurança por padrão, privilégio mínimo e negação por padrão.
- Criptografia em trânsito e em repouso quando houver infraestrutura compatível.
- Logs sem senhas, tokens ou conteúdo pessoal desnecessário.
- Proteção contra acesso cruzado entre tenants.
- Backups testados e procedimento de recuperação documentado.
- Acessibilidade alinhada a WCAG 2.2 AA como objetivo de conformidade.
- Interface responsiva e desempenho aceitável em dispositivos modestos.
- Exportação dos dados do titular e portabilidade de conteúdo.
- Observabilidade com métricas, logs e rastreamento sem coleta excessiva.
- Dependências inventariadas, atualizadas e verificadas.

## Modelo mínimo de dados

Organization, User, Membership, Role, Course, CourseVersion, Unit, Asset, Enrollment, Activity, Assessment, Attempt, ProgressEvent, Certificate, AuditEvent.

Cada entidade deve ter identificador estável, timestamps, organização proprietária quando aplicável e política de retenção. Eventos de auditoria devem ser append-only na camada de aplicação; a imutabilidade efetiva depende da infraestrutura e controles operacionais.

## Autorização

Toda chamada deve validar usuário, organização, papel, recurso e operação no servidor. Não confiar em controles de interface. Ações de publicação, exportação em massa, emissão de certificado e exclusão exigem autorização específica e registro.

## Acessibilidade e inclusão

Testar teclado, foco visível, leitores de tela, contraste, zoom, legendas, transcrições, linguagem simples e alternativas a atividades exclusivamente visuais ou sonoras. Não presumir que um único formato serve a todos.

## Privacidade

Definir finalidade e base legal antes de coletar dados reais. Coletar o mínimo, estabelecer prazos de retenção, permitir correção e exportação quando aplicável, controlar suboperadores e documentar incidentes. Dados de aprendizagem não devem ser usados para avaliação laboral individual sem finalidade, transparência, base legal e governança específicas.

## Limites da primeira implementação

Sem servidor, banco, autenticação real ou hospedagem nesta etapa. O primeiro protótipo deve usar dados fictícios e armazenamento local apenas para demonstrar fluxos. Não inserir credenciais, dados pessoais ou documentos empresariais.
