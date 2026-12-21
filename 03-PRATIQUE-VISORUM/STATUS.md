# Status — PRATIQUE / VISORUM

**Atualizado:** 2026-12-20  
**Branch:** `release/visorum-0.1-independent`  
**Pull request:** https://github.com/josetdossantos/Nextory/pull/38 (draft, aberta).  
**Base:** `main`; branch criada de forma independente, sem depender da PR #37.

## Estado verificado

| Entrega | Estado |
|---|---|
| Proposta preliminar PRATIQUE | Existe como PDF de 5 páginas na Library |
| Projeto PRATIQUE consolidado | Documento disponível na base documental; alterações de release isoladas nesta branch |
| Visão de produto VISORUM | Disponível na base documental; alterações de release isoladas nesta branch |
| Arquitetura lógica e roadmap do MVP | Criados nesta branch |
| Critérios de aceitação e benchmark Articulate 360 | Matriz inicial criada; sem contratação ou dependência |
| Auditoria inicial | 12 achados documentados |
| Protótipo navegável offline | Catálogo, três unidades, quiz, progresso, rascunho e exportação JSON |
| Trilha pedagógica demonstrativa | Objetivos, conteúdo, exercício, avaliação, rubrica e indicadores documentados |
| Revisão inicial de acessibilidade | Melhorias no código e checklist de pendências documentados; sem declaração de conformidade |
| Testes unitários do protótipo | 4/4 aprovados na execução da branch independente (commit de PR `1b1a014`) |
| Curso específico validado para uma organização | Não definido; conteúdo atual é fictício e genérico |
| Piloto PRATIKA | Não autorizado nem iniciado |
| Backend, autenticação e banco | Não implementados |
| Validação com participantes e tecnologia assistiva | Pendente |

## Resultado de CI observado

- Workflow `NEXORA Core CI`, execução 303, commit de PR `1b1a014fc36e5bd89e57ef69d59d9bc4acdcd795`.
- `npm run check`: aprovado.
- Os quatro testes do protótipo VISORUM: aprovados.
- `npm test` global: falhou (15 aprovados, 1 falhou de 16). A falha é um import ausente em `services/build-orchestrator/test/node-worker.test.js`, que tenta carregar `services/build-orchestrator/src/node-worker.js`. A falha não está nos testes VISORUM, mas impede declarar a suíte global aprovada.
- Testes manuais, acessibilidade assistiva e execução em aparelho: pendentes.

## Segurança e escopo

- Alterações de release isoladas em `release/visorum-0.1-independent`.
- `main` preservada; nenhuma mesclagem realizada.
- Nenhum gasto, contratação, credencial ou dado real de participante.
- Nenhum uso autorizado de marca ou material interno da PRATIKA.
- Protótipo funciona localmente, sem backend, telemetria ou envio de dados.

## Bloqueios para um piloto real

1. Definir necessidade, público e atividade prioritária com a organização.
2. Identificar responsáveis técnico e pedagógico.
3. Obter conteúdo-fonte e autorização de uso por escrito.
4. Validar tecnicamente as instruções e pedagogicamente os objetivos/avaliação.
5. Aprovar custos reais, privacidade, retenção e condições de participação.
6. Fazer teste assistivo e com participantes antes de qualquer uso operacional.

## Próxima etapa técnica

Executar CI nesta branch independente; revisar o fluxo de autoria e a experiência em celular; executar testes manuais de teclado/leitor de tela. Nenhuma mesclagem será automática.
