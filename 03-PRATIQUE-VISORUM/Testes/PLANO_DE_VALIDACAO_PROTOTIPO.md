# Plano de validação do VISORUM — protótipo

**Escopo:** protótipo estático offline da PR #36.  
**Objetivo:** separar o que já foi verificado automaticamente do que ainda depende de inspeção manual.

## 1. Validação automatizada

| Verificação | Comando/ambiente | Critério | Estado |
|---|---|---|---|
| Sintaxe JavaScript | `node --check 03-PRATIQUE-VISORUM/prototype/app.js` | Código sem erro de sintaxe | Aprovado em CI anterior; repetir no HEAD atual |
| Regras de quiz/progresso/rascunho/exportação | `node --test 03-PRATIQUE-VISORUM/prototype/test/app.test.js` | Todos os testes passam | 4 testes aprovados em CI anterior; repetir no HEAD atual |
| Suíte global | `npm test` na raiz | Todos os testes do repositório passam | Depende da correção da PR #37 e de execução com base `main` |
| Inspeção de acessibilidade automatizada | axe/Lighthouse quando houver ambiente | Sem violações críticas/serious não justificadas | Pendente |

## 2. Testes manuais funcionais

| ID | Cenário | Resultado esperado |
|---|---|---|
| F-01 | Abrir `index.html` diretamente no navegador | Catálogo aparece sem servidor e sem chamadas externas |
| F-02 | Selecionar “Começar demonstração” | Área de aprendizagem abre na primeira unidade |
| F-03 | Avançar e voltar entre unidades | Conteúdo, número da unidade e foco acompanham a seleção |
| F-04 | Marcar unidade concluída | Progresso aumenta uma única vez por unidade |
| F-05 | Responder corretamente às duas questões | Feedback informa acerto total |
| F-06 | Responder incorretamente | Feedback informa resultado e permite nova tentativa |
| F-07 | Criar rascunho válido | Rascunho aparece localmente e continua não publicado |
| F-08 | Tentar criar rascunho vazio | Validação nativa impede envio |
| F-09 | Exportar dados | Navegador oferece arquivo JSON classificado como fictício |
| F-10 | Atualizar a página | Estado de sessão reinicia; nenhum dado persiste |
| F-11 | Desconectar a rede e recarregar | Protótipo continua funcional |
| F-12 | Abrir no celular em retrato e paisagem | Conteúdo se reorganiza sem rolagem horizontal indevida |

## 3. Testes de acessibilidade manual

| ID | Cenário | Resultado esperado |
|---|---|---|
| A-01 | Usar apenas teclado | Todos os controles alcançáveis em ordem lógica |
| A-02 | Usar link “Pular para o conteúdo” | Foco vai ao conteúdo principal |
| A-03 | Alternar abas | Título da área recebe foco e estado atual é anunciado |
| A-04 | Trocar unidade | Título da unidade recebe foco; unidade atual é identificável |
| A-05 | Responder questionário com leitor de tela | Perguntas, opções, obrigatoriedade e feedback são compreensíveis |
| A-06 | Ampliar texto para 200%/400% | Conteúdo continua utilizável sem perda de função |
| A-07 | Inspecionar contraste e foco | Texto/controles/foco permanecem perceptíveis |
| A-08 | Reduzir movimento no sistema | Transições não essenciais são removidas |

## 4. Registro de evidências

Para cada execução, registrar:
- data e versão/commit testado;
- navegador, sistema, dispositivo e tecnologia assistiva;
- ID do teste;
- resultado (passou/falhou/não aplicável);
- evidência mínima sem dados pessoais;
- defeito encontrado, severidade, responsável e correção.

## 5. Critério de aceite do protótipo

O protótipo pode ser chamado de **demonstrável tecnicamente** somente após:
1. workflow CI aprovado no HEAD atual;
2. testes funcionais F-01 a F-12 executados;
3. testes de acessibilidade A-01 a A-08 executados;
4. nenhum defeito bloqueador aberto;
5. limitações e evidências registradas.

Mesmo após esses critérios, não equivale a produto de produção, conformidade WCAG certificada, curso validado ou autorização para piloto.