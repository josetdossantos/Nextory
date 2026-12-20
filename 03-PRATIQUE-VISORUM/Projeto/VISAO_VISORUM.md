# VISORUM — Visão do produto educacional

## 1. Propósito

VISORUM é a plataforma independente de tecnologia educacional para planejar, criar, distribuir, acompanhar e avaliar experiências de aprendizagem. Deve servir a diferentes contextos e organizações sem aprisionar conteúdos ou dados a um fornecedor específico.

## 2. Usuários e necessidades

- Aprendiz: encontrar trilhas, aprender em etapas, praticar e acompanhar seu progresso.
- Autor/instrutor: estruturar cursos, criar avaliações e revisar conteúdo.
- Especialista de assunto: validar precisão, segurança e atualidade.
- Gestor: organizar turmas, calendários, permissões e indicadores.
- Administrador: controlar identidade, segurança, retenção e integrações.
- Auditor/avaliador: verificar evidências e histórico sem alterar registros.

## 3. Capacidades previstas

1. **Biblioteca:** cursos, trilhas, materiais e busca.
2. **Estúdio de cursos:** editor estruturado, modelos, revisão e publicação.
3. **Laboratório interativo:** exercícios, simulações e práticas seguras.
4. **Avaliações:** diagnóstico, questionários, rubricas e feedback.
5. **Progresso:** acompanhamento por pessoa, turma e trilha, com acesso limitado por papel.
6. **Certificados:** comprovantes verificáveis de conclusão, com emissor, escopo e critérios explícitos.
7. **Gestão acadêmica:** turmas, matrículas, instrutores e calendário.
8. **Analytics:** indicadores agregados, exportação e trilha de auditoria.
9. **Acessibilidade:** navegação por teclado, contraste, legendas, transcrições, linguagem clara e responsividade.
10. **Interoperabilidade:** exportação de conteúdo e registros em formatos documentados.

## 4. Princípios de produto

- Mobile-first, responsivo e tolerante a conexões instáveis.
- Acessibilidade como requisito de projeto, não acabamento.
- Conteúdo portátil e versionado.
- Separação entre autoria, revisão, publicação e avaliação.
- Dados pessoais minimizados e segregados por organização.
- IA, se introduzida, deve ser assistiva, rastreável e sujeita a revisão humana; não pode aprovar competência nem emitir credenciais por conta própria.
- Nenhuma dependência obrigatória da Articulate ou de outro fornecedor.

## 5. Escopo do MVP

**Incluído:** catálogo simples; criação de curso por unidades; conteúdo textual e anexos autorizados; questionário básico; matrícula demonstrativa; progresso; perfil e papéis locais de demonstração; exportação de dados de teste; documentação e testes.

**Fora do MVP:** pagamentos, marketplace, videoconferência própria, proctoring, reconhecimento facial, decisões automatizadas de alto impacto, certificação oficial, integração com sistemas corporativos reais e processamento de dados pessoais reais.

## 6. Arquitetura conceitual

- Interface web responsiva.
- API de aplicação com contratos versionados.
- Serviço de identidade e autorização.
- Serviço de catálogo e gestão de conteúdo.
- Motor de aprendizagem e avaliação.
- Serviço de progresso e eventos.
- Relatórios e exportação.
- Adaptadores opcionais para padrões e sistemas externos.
- Armazenamento com política de retenção, backup e auditoria.

A arquitetura inicial deve ser modular e simples. Evitar microserviços prematuros; começar com aplicação modular e limites claros entre domínios.

## 7. Padrões e portabilidade

Avaliar compatibilidade com SCORM 1.2/2004, xAPI e cmi5 conforme necessidade real e custo de implementação. Priorizar exportação documentada e APIs abertas. A adoção de um padrão deve incluir testes de conformidade, não apenas menção comercial.

## 8. Estados de maturidade

- Conceito: visão e requisitos.
- Protótipo: navegação e fluxo demonstrativos, sem dados reais.
- MVP: fluxos essenciais testados.
- Piloto: aplicação limitada e autorizada.
- Produção: segurança, operação, suporte, continuidade e governança aprovados.

Não apresentar protótipo como plataforma pronta ou piloto como implantação de produção.
