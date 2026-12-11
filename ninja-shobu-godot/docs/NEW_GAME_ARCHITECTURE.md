# Ninja Shobu — nova arquitetura de jogo

## Objetivo

Evoluir o protótipo Godot para um Action RPG 3D original, com câmera em terceira pessoa, combate ninja, personagens humanoides detalhados, progressão, equipamentos, áreas compactas e desempenho adaptável para Android. AnimA é referência de estrutura de loop e densidade de jogo, não de ativos ou implementação.

## Regras de arquitetura

- Manter o projeto Godot independente do aplicativo NEXORA/Nextory e do protótipo Android legado.
- Não substituir a cena principal ou a arena de câmera/combate durante a criação dos módulos.
- Separar lógica de jogo, apresentação, dados e instrumentação.
- Usar dados configuráveis para atributos, habilidades, inimigos e itens; evitar números duplicados em scripts de cena.
- Usar proxies apenas para testes de carga. Não aprová-los como arte final.
- Validar cada módulo com smoke tests e exportação identificada por commit.

## Estrutura-alvo

```text
ninja-shobu-godot/
  assets/
    characters/       # modelos, rigs, materiais e animações originais
    environments/     # módulos de cenário e materiais
    audio/            # música, vozes e efeitos originais
    ui/               # fontes, ícones e elementos
  data/
    enemies/           # configurações de inimigos e chefes
    items/             # armas, armaduras, acessórios e raridades
    skills/            # catálogo de habilidades e custos
    progression/       # curvas de XP e atributos
  scenes/
    main.tscn          # entrada atual preservada durante a migração
    hub/               # hub seguro e NPCs
    dungeon/           # primeira área compacta
    characters/        # cenas reutilizáveis de personagens
    benchmark/         # laboratório isolado de carga
  scripts/
    core/              # estado de sessão, eventos e serviços comuns
    character/         # controlador, estados, atributos e equipamentos
    combat/            # dano, hitboxes, combos, defesa e esquiva
    enemies/           # IA, percepção, navegação e chefes
    inventory/         # itens, slots, loot e comparação
    progression/       # XP, níveis, missões e recompensas
    performance/       # perfil gráfico e telemetria
    save/              # save versionado, validação e migrações
    ui/                # HUD, menus e controles táteis
    benchmark/         # cena e coleta de métricas
  tests/               # testes de contratos, cenas e regressões
  docs/                # decisões e critérios de aceitação
```

## Primeira fundação implementada nesta branch

- `GameSession`: XP, níveis, pontos de atributo e snapshots versionados em memória. Ainda não grava no armazenamento.
- `PerformanceManager`: perfis baixo/médio/alto, limites de densidade e ajuste adaptativo baseado em FPS. A calibração final depende do dispositivo físico.
- `NinjaCombatDirector`: registro de combatentes, equipes, aplicação de dano e derrota, desacoplados de animações.
- `BenchmarkArena`: cena separada com escada de 4/8/16/24/32 entidades e telemetria de FPS, frame time e memória estática. Os personagens são proxies técnicos.
- `architecture_smoke_test.gd`: verifica progressão, snapshot e escalabilidade da cena.

## Próximas fatias verticais

1. **Personagem jogável:** trocar o manequim por modelo humanoide original rigged; implementar locomotion blend, ataque, defesa, esquiva, hitboxes e animações.
2. **Combate real:** ligar o CombatDirector às hitboxes e aos estados do jogador e inimigos; testar dano, equipes, invulnerabilidade e morte.
3. **Primeira área jogável:** hub pequeno + dungeon compacta, encontros roteirizados, saída e recompensa.
4. **Progressão e itens:** dados de XP, atributos, loot, inventário, equipamentos e habilidades.
5. **Save:** armazenamento local atômico, checksum, backup lógico e migrações testadas.
6. **Android:** controles multitoque, escalas de HUD, perfis gráficos e testes de instalação/uso no Moto G04s.

## Critérios de aceite

- A cena principal e o laboratório de câmera continuam disponíveis.
- Testes de arquitetura e câmera passam no Godot headless.
- Nenhum teste de proxy é descrito como prova de qualidade visual final.
- A cena de benchmark mede cada perfil e registra falhas sem esconder redução de carga.
- A meta inicial de 30 FPS é avaliada com frame time e sessões repetidas no dispositivo real.
