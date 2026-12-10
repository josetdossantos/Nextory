# NEXORA + Ninja Shobu — contrato de reconstrução de produto

Data: 2026-12-10

Este documento substitui a prática de considerar um APK instalável como entrega de produto. A meta é entregar **dois produtos distintos, utilizáveis e verificáveis**: a plataforma NEXORA e o jogo Ninja Shobu.

## Diagnóstico confirmado

### NEXORA
- O cliente Android atual é Kotlin + WebView.
- A tela Studio ainda declara que o executor remoto não está conectado; a ação principal prepara/compartilha uma solicitação, não inicia uma compilação.
- Code Intelligence, Testing Lab e APK Manager aparecem como planejados, não como funcionalidades completas.
- O Build Orchestrator tem código e testes no branch de desenvolvimento, mas seu README confirma que não foi implantado, não tem PostgreSQL/identidade/credenciais reais e o Studio permanece desconectado.
- O PR de infraestrutura PostgreSQL adiciona schema e contrato de workers; não instala API, banco ou workers operacionais.

### Ninja Shobu
- O projeto Godot 4 é separado do app NEXORA.
- A arena, câmera, controles táteis, HUD, um oponente de protótipo e ajustes gráficos existem.
- O personagem visível ainda é uma malha procedural de cápsulas/esferas, declaradamente provisória.
- Não há ainda uma campanha completa com mapas, missões, salvamento, progressão, chefes e apresentação cinematográfica final.

## Princípios que não podem ser negociados

1. Funcionalidade real: cada botão deve executar uma operação real ou estar claramente indisponível; nunca simular sucesso.
2. Evidência: distinguir código escrito, commit, workflow executado, teste aprovado, APK gerado e validação física.
3. Segurança: Permission Manager + Operation Gateway para toda operação privilegiada; negar por padrão; menor privilégio; auditoria; isolamento.
4. Privacidade: não ler arquivos, apps, contas ou dados pessoais do telefone sem pedido e consentimento explícitos.
5. GitHub: trabalhar em branches de funcionalidade e PRs; não contornar autenticação, não falsificar identidade, não expor tokens.
6. Entrega reversível: preservar a versão funcional anterior; não fazer merge, publicar release ou substituir APK instalado sem aprovação específica.
7. Economia do jogo: sem anúncios, compras com dinheiro real, microtransações, assinaturas, loot boxes pagas ou conteúdo pago.
8. Compatibilidade: começar pelo Motorola Moto G04s, Android 14; medir desempenho real e oferecer qualidade gráfica automática e manual.
9. Identidade visual do jogo: RPG de ação anime detalhado, anatomia e proporções humanas, sem aparência Roblox, blocada ou infantilizada.
10. Conteúdo original: personagens, mapas, narrativa, áudio, vozes, música e efeitos próprios/licenciados; referências servem apenas para direção de experiência.

## NEXORA — definição de produto

A NEXORA não pode permanecer apenas como painel de Build Center. A experiência deve organizar o trabalho em módulos navegáveis, com estado e histórico reais:

- **Visão geral:** projetos, tarefas, estado dos agentes/serviços, alertas e últimas evidências.
- **Code Intelligence:** importar/selecionar um projeto com consentimento, inventariar arquivos permitidos, explicar arquitetura, localizar falhas e propor patches revisáveis.
- **App Builder:** criar projetos Android a partir de modelos próprios, editar metadados/recursos e iniciar builds isolados.
- **System Doctor:** diagnósticos somente de dados acessíveis e autorizados; mostrar evidência, impacto e limites antes de sugerir reparo.
- **Repair & Recovery:** plano antes/depois, backup quando aplicável, aprovação explícita, execução reversível e verificação pós-reparo.
- **Testing Lab:** testes unitários/integrados, análise de APK, instalação em emulador, logs e relatórios.
- **Build Center / APK Manager:** fila real, progresso, cancelamento seguro, artefatos, SHA-256, assinatura, origem do commit e histórico.
- **Agentes especializados:** tarefas com escopo, capacidade, heartbeat, tentativas e resultados auditáveis. Nenhum agente é considerado ativo por existir apenas em documentação.
- **Configurações:** idioma, acessibilidade, privacidade, permissões e provedores de IA substituíveis.

### Marco NEXORA 1 — primeira fatia utilizável
1. Substituir cartões de funcionalidades planejadas por navegação e telas de estado real.
2. Implementar registro local de projetos e tarefas, persistente após reinício.
3. Fazer análise read-only de um projeto selecionado pelo usuário e gerar relatório com arquivos/fatos encontrados.
4. Conectar o fluxo de build ao serviço somente depois de autenticação, grants, aprovação independente, persistência e integração ponta a ponta reais.
5. Exibir estados reais de execução e artefatos; erros devem ser apresentados com causa e log.
6. Testar no Android 14 do aparelho de referência, sem presumir permissões ou dados que o usuário não concedeu.

## Ninja Shobu — definição de produto

O jogo precisa deixar de ser uma arena de demonstração e tornar-se um RPG de ação com um ciclo completo:

- Tela inicial cinematográfica e introdução original com cenas, narração/vozes, legendas e controles independentes de áudio.
- Personagem Shobu com modelo humanoide anime detalhado, rig e animações de combate; inimigos visualmente distintos.
- Tutorial jogável que ensina movimento, câmera, combo, bloqueio, esquiva e habilidades.
- Combate com alcance e telegráficos claros, janelas de combo, invulnerabilidade curta na esquiva, postura, contra-ataque e IA com estados.
- Primeiro capítulo com começo, objetivo, exploração, encontro, recompensa e conclusão.
- Inventário/equipamentos/técnicas com efeitos observáveis no personagem e nos atributos.
- Salvamento persistente e recuperação após fechar/reabrir.
- HUD e controles táteis adaptáveis; configurações gráficas automáticas e manuais.
- Idiomas: pt-BR padrão, inglês, espanhol, chinês simplificado e japonês, com fallback explícito.
- Áudio separado para voz/narração, música, efeitos e legendas.

### Marco Ninja Shobu 1 — fatia vertical jogável
1. Criar pipeline de personagem e animação com ativos originais/licenciados; não declarar o manequim procedural como arte final.
2. Produzir um capítulo curto completo, não apenas uma arena: menu → introdução → tutorial → combate → recompensa → salvamento → retorno ao menu.
3. Validar combate e interface em resolução/tamanho de tela móvel.
4. Medir FPS, estabilidade, memória e aquecimento no Moto G04s; ajustar qualidade sem exigir 4K/Full HD.
5. Exportar APK debug, verificar pacote/assinatura/hash, instalar e executar em emulador; depois solicitar validação física do usuário.

## Portões de entrega

Uma versão só pode ser chamada de **entrega funcional** quando:
- os fluxos principais são executáveis, não apenas telas;
- os dados persistem quando a função promete persistência;
- testes automatizados cobrem regras e falhas;
- CI termina com sucesso no commit exato;
- APK e manifesto identificam projeto, versão, commit e SHA-256;
- o APK abre e completa o fluxo principal em emulador;
- a validação física é registrada separadamente.

## Ordem de execução

1. Corrigir a direção de produto e preservar os projetos/versões existentes.
2. Construir uma fatia vertical funcional de cada produto em branches isoladas.
3. Testar, revisar logs e corrigir causas comprovadas.
4. Gerar APKs independentes e disponibilizar builds identificados.
5. Validar no aparelho físico antes de substituir versões anteriores.
6. Só então ampliar campanha, módulos e automações.

Este contrato não declara funcionalidades implementadas. Cada item só muda para concluído quando houver código, teste e evidência correspondentes.
