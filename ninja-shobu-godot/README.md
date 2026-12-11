# Ninja Shobu — Godot 4

Projeto independente para evoluir o Ninja Shobu de protótipo 2D para RPG de ação 3D.

## Estado desta fundação

- Projeto Godot 4 separado do módulo Android legado.
- Renderizador Compatibility para priorizar compatibilidade móvel.
- Arena 3D inicial, iluminação, câmera de terceira pessoa e controlador de personagem.
- Modelo humanoide provisório construído com cápsulas e esfera; não representa o modelo artístico final.
- Movimento WASD, salto e rotação de câmera pelo botão direito do mouse.

## Abrir

1. Instale Godot 4.5.1 Standard.
2. Importe o arquivo project.godot.
3. Execute o projeto com F6/F5.

## Próximas etapas

1. Substituir o manequim provisório por personagem humanoide original, rigged e animado.
2. Criar combate corpo a corpo, esquiva, bloqueio, inimigos e câmera móvel.
3. Adicionar controles táteis, HUD adaptável e testes em Android.
4. Criar pipeline de exportação Android com templates Godot e SDK/NDK versionados.
5. Avaliar PCK para conteúdo adicional assinado e validado; nunca tratar PCK como APK.

## Segurança

O jogo não deve executar código baixado arbitrariamente. Conteúdo adicional deve ser composto por recursos e dados declarativos, com manifesto, hash e assinatura verificados antes do carregamento.


## RPG prototype roadmap

The current implementation map, prototype/final comparison, acceptance criteria and deferred production work are documented in [NINJA_SHOBU_PROTOTYPE_FINAL_ROADMAP.md](docs/NINJA_SHOBU_PROTOTYPE_FINAL_ROADMAP.md).

The branch now includes initial data-driven rules for classes, derived attributes, loot rarity, boss rewards, weapon-owned skills, equipment durability, automatic loot filters, timed respawn and versioned local saves. These systems are under automated validation; they are not considered runtime-approved until the Godot CI tests pass.
