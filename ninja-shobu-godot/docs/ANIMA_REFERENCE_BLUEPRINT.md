# Ninja Shobu 3D — blueprint de referência funcional (AnimA ARPG)

## Objetivo

Usar AnimA ARPG como referência observável de estrutura e experiência de um Action RPG mobile que o usuário consegue executar no Motorola Moto G04s. O objetivo é traduzir padrões de jogo para sistemas originais do Ninja Shobu 3D, não copiar código, cenas, mapas, personagens, modelos, animações, interface, textos, áudio ou outros ativos de AnimA.

A referência é especialmente útil para o ciclo de jogo mobile: explorar uma área legível, enfrentar grupos de inimigos, receber experiência e itens, fortalecer o personagem, preparar habilidades/equipamentos e voltar a uma área segura.

## O que a pesquisa de referência identificou

- Controles táteis: movimento direcional à esquerda; ataque principal e habilidades à direita; ataque contínuo enquanto o comando permanece pressionado.
- Leitura do espaço: minimapa, mapa ampliado, descoberta gradual e indicação da área atual.
- Ciclo de combate e recompensa: inimigos em grupos, experiência, saque e progressão de dificuldade.
- Evolução: atributos distribuíveis (força, destreza, inteligência e vitalidade na referência), árvores de habilidades, habilidades equipáveis e combinações de especializações.
- Equipamentos: armas, armaduras e acessórios com atributos e raridades; comparação de itens; aprimoramento, infusão e gemas.
- Estrutura de mundo: área segura/hub com NPCs e serviços; áreas de combate/dungeons; portais e pontos de viagem; chefes, segredos, missões e desafios.
- Operação mobile/offline: campanha solo offline e conteúdo organizado em áreas com progressão persistente.

Esses elementos são padrões de referência, não uma obrigação de reproduzir literalmente cada sistema.

## Diretriz de câmera e combate do Ninja Shobu

A câmera dinâmica em terceira pessoa, o combate híbrido (controle manual com assistência opcional) e a identidade de ação ninja continuam sendo as decisões do Ninja Shobu. AnimA serve como referência de legibilidade, ritmo, disposição dos comandos, progressão e loop de recompensa; não implica trocar automaticamente a câmera para isométrica.

A arena atual permanece um laboratório isolado. Não iniciar mundo aberto, streaming de regiões ou dezenas de cenários antes de validar câmera, controles, colisões e combate em uma área pequena e repetível.

## Arquitetura-alvo por sistemas

- **Character:** controlador de personagem, estados, atributos, progressão, aparência e equipamentos modulares.
- **Input/UI:** joystick virtual, zona de câmera/olhar, ataque principal, esquiva/defesa, slots de habilidades, HUD, barras de vida/energia e minimapa.
- **Combat:** estados de ataque, combos, janelas de hitbox/hurtbox, dano, defesa, esquiva com invulnerabilidade configurável, reação/atordoamento e IA de inimigos.
- **Skills:** catálogo de habilidades por dados, custo/recarga, desbloqueio, melhoria, equipagem e validação de combinações.
- **Items/Inventory:** itens orientados a dados, slots, raridade, comparação de atributos, coleta, descarte, venda e armazenamento.
- **Progression:** XP, nível, pontos de atributos, pontos de habilidade, missões, conquistas e curva de dificuldade configurável.
- **World Slice:** primeiro um hub compacto e uma única área de combate/dungeon pequena; portais e transições só depois do loop central aprovado.
- **Save:** salvamento local versionado, inventário, atributos, habilidades, missões e estado de progressão; migrações e cópia de segurança lógica contra corrupção.
- **Performance:** perfil gráfico automático/manual, resolução dinâmica, LOD, limite de inimigos ativos, efeitos escaláveis, carregamento assíncrono e telemetria de FPS/memória/tempo de quadro.

## Plano de execução e critérios de aprovação

### Etapa 0 — estabilizar o laboratório atual
1. Fazer a cena de câmera/combate importar e executar sem erros no Godot.
2. Validar câmera, SpringArm, colisão com paredes, seleção/alternância de dois alvos e retorno da cinematografia.
3. Confirmar joystick, toque de câmera e botões em tela; verificar multitoque e áreas de toque.
4. Validar movimento, ataque, defesa/esquiva, dano, morte e reinício dos inimigos.
5. Gerar APK de depuração, instalar/abrir no emulador e depois testar no Moto G04s.
6. Não considerar aprovado apenas porque o APK foi exportado: exigir testes automatizados, inicialização real e feedback no aparelho.

### Etapa 1 — vertical slice inspirado no loop de AnimA
1. Criar um hub pequeno, sem mundo aberto, com pontos de interação básicos.
2. Criar uma única dungeon/arena compacta com entrada, grupos de inimigos, recompensa e saída.
3. Implementar XP, nível e atributos configuráveis; usar curvas de progressão em dados, não números espalhados nos scripts.
4. Implementar inventário e um conjunto inicial de armas/armaduras/acessórios originais, com raridade e comparação.
5. Implementar poucas habilidades representativas, slots configuráveis, custo/recarga e evolução.
6. Implementar drops, coleta, NPC/loja/armazenamento e salvamento local.
7. Validar o ciclo completo: entrar, lutar, receber XP/itens, equipar, evoluir, sair e continuar do estado salvo.

### Etapa 2 — conteúdo e variedade
Adicionar novas classes/estilos ninja, inimigos, chefes, missões, equipamentos, habilidades e áreas independentes, uma por vez. Cada área nova precisa passar pelo mesmo conjunto de testes de colisão, navegação, desempenho e salvamento.

### Etapa 3 — mundo aberto
Somente após o vertical slice e a base de câmera/controles/combate estarem aprovados, introduzir regiões conectadas, streaming por chunks, missões persistentes e expansão gradual do mundo.

## Perfil inicial de desempenho

Dispositivo-alvo de referência informado: Motorola Moto G04s, Android 14, resolução de tela 720 × 1600, Unisoc T606, GPU Mali-G57 e 4 GB de RAM. Esses dados são parâmetros de teste já registrados, não substituem leitura de hardware em tempo de execução.

- Renderizador Godot Compatibility como perfil inicial.
- Meta inicial de 30 FPS estáveis; medir frame time e quedas, não apenas média de FPS.
- Começar com resolução interna escalável, sombras simples/limitadas e efeitos reduzidos.
- Usar LOD e reduzir densidade/IA de inimigos distantes; evitar manter hordas inteiras simulando física e lógica fora da área ativa.
- Perfis baixo/médio/alto ajustam resolução, sombras, efeitos, distância de visão e densidade; oferecer ajuste manual e teste de compatibilidade.
- Registrar aquecimento, memória, travamentos, tempo de carregamento e estabilidade em sessões prolongadas.
- Não prometer equivalência de desempenho com AnimA antes de medir o Ninja Shobu no aparelho real.

## Matriz mínima de validação

| Área | Evidência exigida |
|---|---|
| Inicialização | APK instala e abre sem crash |
| Controles | movimento, câmera e botões respondem sem conflito |
| Multitoque | mover + olhar + atacar simultaneamente |
| Câmera | segue o jogador, respeita obstáculos e mantém alvos legíveis |
| Combate | acerto, defesa/esquiva, dano, morte e reinício coerentes |
| Progressão | XP, nível e atributos persistem |
| Itens | coletar, comparar, equipar e salvar |
| Habilidades | desbloquear, equipar, usar e respeitar recarga/custo |
| Persistência | fechar/reabrir sem perder estado confirmado |
| Desempenho | sessões repetidas no Moto G04s sem travamento; FPS/frame time e memória registrados |

## Regra de integração

Manter a cena de teste separada da cena principal até aprovação. Integrar sistemas em pequenos commits, com testes e APK identificável por versão/commit. Não substituir o protótipo anterior nem misturar o projeto NEXORA com o jogo independente Ninja Shobu.


## Benchmark integrado de carga — referência de densidade AnimA

### Princípio

O objetivo não é apenas validar mecânicas isoladas nem criar uma arena vazia com dois inimigos. É medir se o Moto G04s sustenta uma cena de Action RPG com densidade visual e de simulação representativa: personagens completos, monstros, animações, materiais/texturas, equipamentos visíveis, efeitos e lógica de combate concorrente.

A comparação com AnimA deve ser feita no mesmo aparelho e em condições semelhantes. O tamanho instalado próximo de 1 GB informado pelo usuário é referência de espaço ocupado no armazenamento, não meta de RAM. Não inflar o APK com arquivos inúteis: medir recursos realmente importados, carregados e utilizados.

### Três dimensões de tamanho que não podem ser confundidas

1. **Tamanho instalado (APK + dados):** espaço ocupado no armazenamento. Registrar tamanho do APK, OBB/arquivos adicionais, tamanho instalado e tamanho dos pacotes de recursos.
2. **Memória em execução:** RAM/PSS do processo, pico de memória, memória gráfica quando disponível, quantidade de recursos carregados e comportamento após troca de área.
3. **Carga de processamento:** FPS e frame time, CPU, GPU, chamadas de desenho, triângulos/vertices, física, número de animações ativas, partículas, aquecimento e consumo de energia.

### Cenário de estresse integrado

Criar uma cena de benchmark separada da cena principal e da arena funcional, para não contaminar nem substituir o protótipo aprovado. A cena deverá conter:

- Um personagem do jogador com modelo humanoide detalhado, esqueleto, animação locomotora, ataque, defesa e esquiva, equipamento visível e materiais/texturas representativos.
- Grupos de inimigos com variação de silhueta, tamanho, armadura, armas e comportamento; incluir inimigos melee, à distância e uma unidade de elite/chefe.
- Todos os personagens relevantes com animação ativa e IA em execução, com distância e visibilidade variadas.
- Cenário de teste com chão, paredes, rochas, estruturas, vegetação, objetos de cenário, materiais diferentes, texturas com mipmaps e iluminação.
- Combate simultâneo: ataques, impactos, efeitos de habilidade, projéteis, partículas, dano, reações, morte e drops.
- HUD, barras de vida, indicadores de alvo, minimapa e botões táteis.
- Câmera dinâmica, seleção de alvo e colisão da câmera com cenário.
- Coleta e troca de equipamento durante a sessão, quando o sistema de inventário estiver disponível.

Os modelos e efeitos devem ser ativos originais do Ninja Shobu. Antes de existirem modelos finais, os proxies geométricos só validam CPU/física/IA e não podem ser apresentados como prova de qualidade visual equivalente.

### Escada de carga

Usar perfis graduais e registrar o número real de entidades visíveis e simuladas em cada execução:

| Perfil | Jogador | Inimigos simultâneos | Objetivo |
|---|---:|---:|---|
| A — base | 1 | 4 | validar sistemas e estabilidade |
| B — grupo | 1 | 8 | combate com grupo e efeitos |
| C — denso | 1 | 16 | cena de RPG com muitos personagens |
| D — estresse | 1 | 24 | localizar gargalos de CPU/GPU/memória |
| E — limite exploratório | 1 | 32 | descobrir limite, não necessariamente meta de lançamento |

A escada é um plano de experimento, não uma promessa de que 24 ou 32 inimigos serão sustentados a 30 FPS. Se o perfil falhar, registrar em qual métrica e em qual ponto; depois otimizar e repetir. Não reduzir a carga sem registrar a falha.

### Procedimento de comparação com AnimA no aparelho

1. Registrar modelo do aparelho, versão Android, espaço livre, nível de bateria e perfil gráfico do jogo.
2. Reiniciar o aparelho e deixar a temperatura estabilizar; fechar aplicativos em segundo plano.
3. Executar AnimA por um percurso repetível e uma sessão de combate de duração definida, registrando tamanho instalado, RAM/PSS, FPS/frame time quando mensurável, aquecimento e travamentos.
4. Repetir procedimento equivalente no Ninja Shobu, com brilho, condições térmicas e duração semelhantes.
5. Repetir cada sessão pelo menos três vezes; comparar mediana e pior resultado, não apenas o melhor.
6. Registrar também a experiência subjetiva: atraso de controles, engasgos, carregamento, qualidade visual, quedas de quadros e aquecimento percebido.

A comparação não deve assumir que AnimA usa a mesma engine ou os mesmos caminhos de renderização. Ela estabelece uma referência empírica do que o aparelho tolera, enquanto as métricas internas ajudam a localizar as diferenças.

### Instrumentação obrigatória

- Godot: FPS, frame time, memória estática, objetos/nós ativos, recursos carregados e métricas de renderização disponíveis.
- Android: PSS/RSS do processo, pico de memória quando disponível, CPU, informações térmicas e logs de falha.
- Renderização: tempo de quadro, draw calls, triângulos, texturas carregadas, resolução interna e efeitos ativos.
- Jogo: quantidade de personagens visíveis/ativos, agentes de IA, animações, partículas e colisões.
- Sessão: duração, tempo de carregamento, travamentos, crashes e estabilidade após aquecimento.

### Critérios iniciais de leitura

- Meta inicial: sustentar 30 FPS na carga de jogo-alvo definida após medições reais; observar também quedas e frame time, não só a média.
- Registrar a carga em que aparecem stutter, pressão de memória, aquecimento excessivo ou falhas.
- Distinguir falha de GPU (renderização/efeitos), CPU (IA/física/animação), memória (texturas/recursos) e armazenamento/carregamento.
- Criar perfis baixo/médio/alto e testar cada um na mesma cena; ajustes automáticos devem reduzir primeiro resolução, sombras, distância e efeitos caros, preservando resposta dos controles e leitura do combate.
- Não declarar equivalência a AnimA sem resultados medidos no Moto G04s. O benchmark de emulador/CI serve para detectar regressões, mas não substitui o teste físico.

### Entregáveis do benchmark

1. Cena de estresse integrada separada, com perfis A–E selecionáveis.
2. Painel de telemetria com FPS/frame time, contagem de personagens/IA/partículas e memória disponível.
3. Relatório por execução, identificando perfil, configuração gráfica, duração, picos e falhas.
4. APK de benchmark identificado pelo commit, com checksum e resultados de CI.
5. Planilha/relatório de comparação AnimA × Ninja Shobu preenchido somente com medições reais do Moto G04s.

### Ordem de implementação

1. Primeiro corrigir e executar a cena atual de câmera/combate.
2. Implementar instrumentação e teste de carga com proxies para localizar gargalos de lógica, física e câmera.
3. Substituir progressivamente os proxies por um conjunto representativo de modelos originais detalhados, esqueleto, texturas e animações.
4. Ativar combate, habilidades, IA, partículas, HUD e cenário simultaneamente.
5. Exportar APK e medir no emulador; depois repetir no Moto G04s.
6. Ajustar qualidade e limites com base nos dados; só então decidir a densidade visual e de personagens que será a referência do jogo.
