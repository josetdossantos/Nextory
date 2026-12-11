# Pesquisa e arquitetura de IA interativa — Nexus, NEXORA e Ninja Shobu

**Status:** especificação de pesquisa e arquitetura; não representa implementação funcional nem validação em dispositivo.
**Data:** 2026-12-10

## Objetivo

Converter princípios observados em cinco obras de fantasia/isekai e em pesquisas reais de agentes de IA para uma arquitetura original compartilhável entre Nexus, NEXORA e Ninja Shobu. As obras são referências conceituais: não copiar personagens, nomes, roteiros, mapas, diálogos, arte, música, interfaces ou sistemas proprietários.

A visão é uma IA que possa conversar por voz ou texto, compreender contexto, lembrar informações autorizadas, interpretar o estado de um aplicativo ou mundo virtual e executar ações limitadas por permissões explícitas. A IA não deve ser apresentada como consciente ou infalível.

## 1. Pesquisa das referências ficcionais

### Mushoku Tensei — mundo persistente, formação e exploração

**Elementos observados**
- Mundo de fantasia com regiões, povos, culturas, deslocamentos e consequências ao longo de uma vida.
- Aprendizado gradual de magia e combate, tutoria, prática e domínio.
- Guildas de aventureiros, pedidos/missões, classificação e progressão.
- Exploração que revela locais, campos, baús e informações conforme o avanço.

**Aplicação original**
- Ninja Shobu: regiões com identidade própria, mapas descobertos progressivamente, guildas/quadros de missões, reputação, treinamento e especialização. O companheiro de IA pode explicar escolas de combate e sugerir treino com base no desempenho observado.
- Nexus: catálogo de conhecimento e missões de projeto com pré-requisitos, progresso e histórico.
- NEXORA: trilhas guiadas de aprendizado e diagnóstico, com explicação passo a passo em vez de ações opacas.

**Limite de design:** progressão deve ser compreensível e justa; não transformar toda atividade em grind obrigatório.

### The Rising of the Shield Hero — equipamento que evolui e progressão por descoberta

**Elementos observados**
- Armas lendárias com formas e propriedades distintas.
- Descoberta/desbloqueio de formas e bônus associados a materiais, experiência, domínio e condições.
- Progressão de equipamento ligada a escolhas de build, funções de grupo e defesa.
- O protagonista demonstra que uma especialização defensiva pode ser estratégica, e não inferior.

**Aplicação original**
- Ninja Shobu: árvore de evolução individual por arma; formas, afixos, bônus e técnicas próprias desbloqueados por uso, materiais, desafios e maestria. A habilidade ativa evolui com a arma e acompanha essa arma quando ela é trocada. A árvore geral do personagem permanece independente.
- Builds defensivas, de suporte, controle e contra-ataque devem ser tão viáveis quanto builds de dano.
- Nexus: componentes e ferramentas podem ter níveis de maturidade/capacidade e requisitos de validação.
- NEXORA: perfis de diagnóstico/reparo desbloqueiam ações adicionais somente após validação e permissão.

**Regra:** não copiar o sistema, nomes ou formas específicas da obra. Criar árvores, custos, materiais e transformações originais.

### Shangri-La Frontier — NPCs memoráveis, descoberta e chefes únicos

**Elementos observados**
- Mundo apresentado explicitamente como jogo, com exploração, missões secretas, condições especiais e monstros únicos.
- NPCs com personalidade e papel de guia/companheiro, capazes de criar vínculo narrativo.
- Ações e encontros podem revelar conteúdo raro ou rotas não óbvias.
- Chefes especiais e desafios exigem observação, preparação e domínio mecânico.

**Aplicação original**
- Ninja Shobu: companheiros e NPCs com memória narrativa limitada e autorizada, objetivos, rotina e conhecimento local. Chefes secretos ativados por pistas, condições e ações do jogador; encontros devem ser justos, telegráficos e testáveis.
- IA pode sugerir pistas e registrar descobertas, mas condições de missão e recompensas são validadas pelo motor determinístico do jogo.
- Nexus: tarefas exploratórias e testes de aceitação que descobrem problemas e registram evidências.
- NEXORA: diagnósticos orientados por contexto e histórico, com explicação de achados e próximos passos.

### Sword Art Online — companheiro de IA e mundo virtual com regras

**Elementos observados**
- Yui representa a ideia de uma IA de suporte que acompanha usuários e oferece ajuda contextual.
- Em Alicization, Cardinal é retratada como programa autônomo que administra regras e ordem de um mundo virtual.
- Underworld explora a ideia ficcional de agentes artificiais com comportamento social e desenvolvimento prolongado.

**Aplicação original**
- Ninja Shobu: um companheiro de IA dentro do mundo, com voz, personalidade configurável, leitura do contexto do jogo, ajuda em combate, diário, codex e orientação. A IA pode recomendar ações, não assumir controle irrestrito do personagem.
- Nexus: orquestrador de agentes especializados com regras compartilhadas, auditoria e estado de projeto.
- NEXORA: assistente pessoal de sistema que explica o que está fazendo e pede autorização antes de operações privilegiadas.

**Limite essencial:** a ficção não demonstra consciência artificial. O produto deve descrever o companheiro como agente de software, sem alegar sentimentos reais, consciência, alma ou vida própria.

### That Time I Got Reincarnated as a Slime — análise, evolução de habilidades e construção coletiva

**Elementos observados**
- Grande Sábio/Raphael representa uma capacidade analítica que organiza informações, explica habilidades e propõe estratégias.
- Habilidades podem evoluir, combinar-se e desenvolver resistências, conforme experiência e condições.
- Nomeação, vínculos e cooperação são elementos de progressão social e narrativa.
- Construção e administração de Tempest ampliam a fantasia para além do combate: povoamento, infraestrutura, relações e crescimento de uma comunidade.

**Aplicação original**
- Ninja Shobu: uma IA analista que avalia atributos, resistências, habilidades, equipamento, inimigos conhecidos e padrões de combate; apresenta explicações e alternativas, nunca muda build ou gasta recursos sem confirmação.
- Evolução de habilidades por prática, domínio, desafios e requisitos; combinações são desbloqueios controlados por regras do jogo.
- Hub evolutivo: ferreiro, biblioteca, dojo, comerciantes, NPCs e serviços que se desenvolvem conforme capítulos e decisões.
- Nexus: agente analista que cruza requisitos, evidências, dependências e resultados de testes.
- NEXORA: assistente que traduz diagnósticos técnicos em explicações acessíveis e planos de ação.

## 2. O que já existe no mundo real

### Agentes que atuam em mundos 3D

O Google DeepMind descreveu SIMA 2 como agente de pesquisa capaz de seguir instruções em linguagem natural, raciocinar sobre objetivos, conversar e agir em mundos 3D. A pesquisa também relata limitações em tarefas longas, memória e precisão de ações. Isso valida a direção geral, mas não significa que exista uma IA universal pronta para controlar qualquer jogo com confiabilidade de produção.

### Personagens autônomos em jogos

A NVIDIA ACE reúne tecnologias para percepção, cognição, memória, fala, animação e ação de personagens digitais. A NVIDIA descreveu NPCs e companheiros capazes de perceber, planejar e agir. É uma referência de arquitetura e integração, não uma dependência obrigatória do projeto.

### IA local em Android

A documentação Android descreve Gemini Nano via AICore e APIs GenAI do ML Kit para tarefas generativas no dispositivo, sem exigir envio de dados à nuvem em casos compatíveis. A disponibilidade e o desempenho dependem de dispositivo, versão, modelo e API. Não presumir suporte no Moto G04s: validar compatibilidade real antes de escolher essa rota.

### Memória de agentes

A documentação de agentes em tempo real da Inworld distingue estado temporário da sessão e memória persistente que precisa ser armazenada e restaurada pelo aplicativo. Portanto, memória durável deve ser um serviço explícito do produto, com escopo, retenção, revisão e exclusão; não confiar que o modelo se lembrará sozinho.

## 3. Arquitetura compartilhada proposta

Criar um núcleo conceitual comum, com adaptadores específicos por produto:

1. **Conversation Gateway:** texto, voz, transcrição, síntese de fala, interrupção e acessibilidade.
2. **Context Builder:** reúne apenas o contexto necessário e autorizado do usuário, projeto, aplicativo ou jogo.
3. **Memory Service:** memória de sessão, memória de projeto/campanha e fatos persistentes aprovados; cada tipo com política de retenção.
4. **Reasoning/Model Router:** escolhe modelo local ou remoto conforme capacidade, privacidade, latência, custo e disponibilidade.
5. **Agent Orchestrator:** delega tarefas a agentes especializados, com limites e objetivos claros.
6. **Tool Registry:** catálogo de ferramentas tipadas, documentadas e versionadas.
7. **Permission Manager:** verifica identidade, escopo, consentimento e nível de risco.
8. **Operation Gateway:** única rota para ações privilegiadas; valida argumentos, pré-condições, limites e autorização.
9. **Audit & Evidence Log:** registra ação solicitada, decisão, autorização, resultado e evidência, sem armazenar segredos desnecessários.
10. **Fallback Controller:** modo sem IA generativa, respostas determinísticas e operação offline quando possível.

### Hierarquia de autorização

- Nível 0 — observar e explicar.
- Nível 1 — recomendar ou preparar uma ação sem executá-la.
- Nível 2 — executar ação reversível e de baixo risco após confirmação apropriada.
- Nível 3 — operação sensível/privilegiada: confirmação explícita, validação reforçada e trilha de auditoria.
- Ações destrutivas, irreversíveis ou fora do escopo devem ser bloqueadas ou encaminhadas a procedimento humano seguro.

O modelo nunca recebe acesso direto a shell, arquivos, rede, configurações do sistema, economia do jogo ou dados de salvamento. Ele solicita ferramentas específicas; o gateway valida e executa apenas ações permitidas.

## 4. Aplicação por projeto

### Nexus — plataforma e orquestração de agentes

**Papel:** núcleo de coordenação de agentes, ferramentas, conhecimento e execução de projetos.

Agentes iniciais:
- Pesquisador: busca fontes, compara e registra evidências.
- Arquiteto: transforma requisitos em módulos e contratos.
- Desenvolvedor: propõe alterações dentro de repositórios e escopos autorizados.
- QA: executa testes, analisa logs e exige evidência.
- Segurança: revisa permissões, superfícies de ataque e riscos.
- Documentador: mantém decisões, versões, dependências e manuais.

Todos compartilham contexto de projeto controlado, mas não têm acesso irrestrito entre projetos ou contas. Agentes não aprovam suas próprias ações privilegiadas. A conclusão de tarefa exige evidência verificável, não apenas uma resposta textual.

### NEXORA — assistente Android e plataforma de diagnóstico

**Papel:** assistente de voz/texto que entende o estado do dispositivo e ajuda a diagnosticar, orientar, reparar e recuperar aplicativos/sistemas dentro das permissões disponíveis.

Aplicações:
- Conversa contextual e comandos em linguagem natural.
- Diagnóstico guiado de armazenamento, conectividade, permissões, bateria, desempenho e falhas de aplicativos, conforme APIs autorizadas.
- Explicação de cada achado e apresentação de plano antes de alterar configurações.
- Execução por adaptadores Android e Operation Gateway.
- Modelo local quando disponível e compatível; serviço remoto somente com transparência, consentimento e proteção de dados.
- Modo offline com verificações determinísticas e base de conhecimento local.

Não prometer acesso root, controle total do Android ou reparo de qualquer aparelho. Recursos privilegiados dependem de APIs, permissões, versão Android, fabricante e confirmação do usuário. No Moto G04s de referência, começar por compatibilidade observável e APIs públicas, sem presumir suporte a aceleradores ou modelos locais.

### Ninja Shobu — companheiro de IA integrado ao mundo do jogo

**Papel:** o ápice da experiência de IA interativa, combinando companheiro conversacional, analista de combate, guia de exploração e NPCs reativos.

Funções propostas:
- Companheiro com voz e texto, personalidade e opções de acessibilidade.
- Contexto de personagem: classe, atributos, árvore, armas, armaduras, alinhamento, Oni/Espiritual, dificuldade e NG+.
- Contexto do mundo: região, capítulo, missão, NPCs conhecidos, pistas, inimigos, chefes e eventos.
- Analista de build: compara equipamentos, identifica resistências, explica sinergias e recomenda melhorias.
- Treinador: analisa dados de combate agregados e sugere prática de esquiva, combo, defesa e uso de habilidades.
- Diário e codex: resume descobertas, personagens, locais, materiais e objetivos.
- NPCs com perfis, rotinas e memórias limitadas por campanha; diálogos gerados são ancorados em lore aprovada.
- Missões dinâmicas: a IA propõe variações dentro de modelos validados; o motor confirma objetivos, recompensas e condições.
- Chefes adaptativos: podem variar estratégias dentro de conjuntos de padrões balanceados, sem trapaça, leitura de dados privados ou ataques impossíveis.
- Hub evolutivo: NPCs e serviços mudam conforme progresso e decisões do jogador.

**Separação crítica entre IA e motor do jogo**
- O motor Godot é autoridade sobre HP, mana, dano, hitboxes, cooldowns, inventário, drops, XP, missões, chefes e salvamento.
- A IA recebe uma visão de estado estruturada e limitada.
- A IA pode recomendar ou solicitar ações de uma lista permitida.
- O motor valida regras, distância, cooldown, custo, estado e autorização antes de executar.
- A IA não pode inventar recompensas, conceder itens, alterar atributos ou gravar diretamente no save.
- Se o modelo falhar ou ficar offline, combate, progressão e salvamento continuam funcionando sem IA.

## 5. Memória e identidade do companheiro

Separar quatro escopos:
- **Sessão:** conversa e objetivo atual; expira conforme política.
- **Campanha:** eventos, decisões, missões e relações daquela campanha.
- **Personagem:** preferências e progresso persistentes explicitamente definidos pelo jogo.
- **Mundo/lore:** conhecimento oficial e versionado, igual para todos os jogadores.

Preferências de voz, nome do companheiro, tom, acessibilidade e uso de memória devem ser configuráveis. O usuário deve poder consultar, corrigir, exportar e apagar memórias persistentes. Não inferir ou armazenar dados sensíveis sem necessidade e consentimento.

## 6. Plano de implementação incremental

### Fase 0 — contratos e protótipo sem LLM
- Definir esquemas de contexto, eventos, ferramentas e permissões.
- Criar companheiro determinístico com árvore de diálogo, codex e dicas.
- Criar testes para permissões, memória, salvamento e falhas.
- Medir CPU, RAM, latência, bateria e temperatura no Android alvo.

### Fase 1 — IA conversacional assistiva
- Adicionar entrada de texto e, depois, voz.
- Conectar um modelo por interface substituível.
- Responder usando lore e dados estruturados do jogo.
- Nenhuma ação de jogo executada sem validação determinística.

### Fase 2 — memória e NPCs reativos
- Memória por sessão/campanha, com consentimento e limites.
- NPCs com objetivos, estados e rotinas determinísticas; IA gera diálogo contextual dentro de lore.
- Testes contra contradição, repetição, alucinação e abuso de prompt.

### Fase 3 — agentes de jogo e assistência técnica
- Analista de build, treinador, explorador e assistente de missões.
- Ferramentas somente leitura primeiro; ações controladas depois.
- Nexus passa a orquestrar pesquisa, desenvolvimento, QA e documentação.
- NEXORA integra diagnósticos por APIs Android permitidas.

### Fase 4 — adaptação avançada
- NPCs com planejamento limitado e objetivos verificáveis.
- Missões e encontros com variações geradas, aprovadas pelo motor.
- Avaliação offline/online, custos, latência, privacidade e qualidade.
- Não introduzir multiplayer ou geração livre de conteúdo antes de estabilidade e moderação.

## 7. Testes de aceitação obrigatórios

- A IA não executa ferramenta não autorizada.
- Prompt malicioso em diálogo, item, arquivo ou nome de NPC não altera políticas.
- O motor rejeita custo de mana inválido, cooldown ativo, item inexistente e recompensa duplicada.
- Save permanece íntegro com IA desligada, offline ou indisponível.
- Memória de uma campanha não vaza para outra.
- Jogador consegue revisar e apagar memórias persistentes.
- NPC não afirma como fato informação ausente do lore.
- Missões geradas não bloqueiam progressão principal nem criam recompensas fora da tabela.
- Latência e consumo respeitam perfis gráficos e dispositivos suportados.
- Todas as ações privilegiadas da NEXORA passam pelo Permission Manager e Operation Gateway.

## 8. Decisões recomendadas

1. Construir um núcleo de agentes compartilhado no Nexus, mas manter adaptadores e limites separados por produto.
2. Fazer da NEXORA a interface pessoal de assistência e diagnóstico Android, sem prometer privilégios que o sistema não concede.
3. Fazer do Ninja Shobu o laboratório principal da IA encarnada em mundo 3D: companheiro, NPCs, análise e missões contextuais.
4. Começar com IA determinística e ferramentas somente leitura; adicionar geração e ações progressivamente.
5. Manter jogo e funções essenciais independentes da nuvem.
6. Usar modelos e provedores substituíveis, evitando dependência permanente de um único fornecedor.
7. Tratar privacidade, consentimento, segurança, auditoria e recuperação como requisitos de arquitetura, não como complementos.

## 9. Fontes consultadas

### Obras e materiais oficiais
- Mushoku Tensei — site oficial do anime: https://mushokutensei.jp/introduction/
- Mushoku Tensei: Quest of Memories — site oficial, guildas, exploração, mapa e sistemas: https://mushokutensei-qom.bushiroad.com/en/
- The Rising of the Shield Hero — site oficial do anime: https://shieldhero-anime.jp/en/1st/
- Shangri-La Frontier — site oficial do anime: https://anime.shangrilafrontier.com/1st2nd/en/
- Sword Art Online — portal oficial: https://www.swordart-online.net/
- Sword Art Online Alicization — Cardinal e Underworld: https://sao-alicization.com/1st/character/
- That Time I Got Reincarnated as a Slime — Kodansha: https://licensing.kodansha.com/title/that-time-i-got-reincarnated-as-a-slime/
- Tensura: ISEKAI Memories — site oficial do jogo, construção de nação: https://ten-sura-m.bn-ent.net/en/

### Pesquisa tecnológica
- Google DeepMind — SIMA 2, agente que joga, raciocina e aprende em mundos 3D: https://deepmind.google/blog/sima-2-an-agent-that-plays-reasons-and-learns-with-you-in-virtual-3d-worlds/
- Google DeepMind — pesquisa sobre agentes que entendem e interagem com jogos: https://deepmind.google/blog/from-atari-to-eve-online-building-on-15-years-of-ai-research-in-games/
- NVIDIA ACE — personagens autônomos em jogos: https://www.nvidia.com/en-us/geforce/news/nvidia-ace-autonomous-ai-companions-pubg-naraka-bladepoint/
- NVIDIA — SDK de inferência em jogos: https://developer.nvidia.com/blog/bring-nvidia-ace-ai-characters-to-games-with-the-new-in-game-inference-sdk
- Android Developers — Gemini Nano e IA local: https://developer.android.com/ai/gemini-nano
- Android Developers — visão geral das opções de IA para Android: https://developer.android.com/ai/overview
- Inworld — memória de longo prazo para agentes em tempo real: https://docs.inworld.ai/realtime/usage/long-term-memory

---
**Nota de implementação:** este documento registra decisões propostas e fontes de pesquisa. Nenhum agente conversacional, NPC generativo, voz, memória persistente ou integração de modelo é declarado implementado por esta documentação. A implementação deve ocorrer em etapas, com commits, testes, CI e evidências verificáveis.
