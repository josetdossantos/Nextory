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
