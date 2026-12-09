# Ninja Shobu — pipeline de personagem, equipamento e cenários

## Estado atual verificado

- A cena `humanoid_character.tscn` instancia `humanoid_character.gd`, que cria um `CharacterBody3D`, cápsula de colisão, `Skeleton3D`, `AnimationPlayer` e `AnimationTree` em runtime.
- O visual atual ainda é um manequim procedural de cápsulas, esferas e caixas. Não é o modelo artístico final nem uma malha skinned.
- A API provisória usada pelo jogo inclui `play_state()`, `play_action()` e `set_faction()`. A movimentação e os sinais dos controles táteis continuam no bootstrap/controlador atual.
- Foi adicionado `scripts/equipment_manager.gd` e ele já é instanciado pelo rig provisório; o personagem expõe `equip_item()`, `unequip_item()` e `is_item_equipped()`. A troca é por slot, sem reconstruir o personagem. O teste automatizado foi criado, mas ainda aguarda execução CI.
- O workflow Godot 4.5.1 já concluiu importação, exportação e assinatura de APK em uma execução recente; o smoke test do emulador estava em andamento na última consulta. Isso não substitui teste físico no Moto G04s.
- Foram criados oito ícones SVG originais (elmo, torso, ombreira, luva, pernas, botas, katana e costas) e uma moldura SVG reutilizável de carta. Ainda não estão ligados a uma tela de inventário.
- A fixture e o teste headless em `tests/test_equipment_manager.gd` verificam equipar/remover nos 12 slots; o workflow foi atualizado para executar o teste após a importação. A execução dessa nova etapa ainda não foi observada.
- A documentação anterior que dizia não haver `Skeleton3D`/animação foi corrigida por este registro.

## Direção de arte e regras

- Personagem humanoide original de ação/anime RPG, anatomia e proporções humanas, detalhamento de materiais e silhueta legível. Não usar visual blocado tipo Roblox, proporções infantis ou acabamento low-poly como arte final.
- O conceito visual aprovado usa traje escuro azul-marinho/preto, detalhes metálicos bronze, faixas vermelhas, cabelo preso e katana. O conceito é referência 2D, não modelo 3D pronto.
- Modelos, texturas, ícones, cartas, armas e cenários devem ser originais ou ter licença explícita para redistribuição. Imagens de jogos comerciais servem apenas como referência de linguagem visual; nunca entram no build.
- Todo conteúdo de jogo permanece gratuito, sem anúncios, compras reais, loot boxes pagas ou passe pago.

## Contrato do personagem GLB

- GLB/glTF original/licenciado, escala de referência aproximada de 1,8 m, origem nos pés e eixo frontal documentado.
- Malha humanoide skinned com topologia deformável, UVs, materiais PBR econômicos e pesos limitados por vértice.
- Armature humanoide com nomes de ossos estáveis compatíveis com o contrato de animação.
- Animações nomeadas e separadas: `idle`, `walk`, `run`, `turn_left`, `turn_right`, `attack_1`, `attack_2`, `attack_3`, `block`, `dodge`, `jump_start`, `fall`, `land`, `hit_react`, `victory`.
- Registrar fonte, licença, versão do Blender/exportador, escala, eixos e hash dos arquivos entregues.

## Equipamentos independentes

Cada peça deve ser uma cena GLB/tscn independente, com pivô e transform local documentados. Slots previstos:

| Slot | Osso de montagem |
|---|---|
| helmet | Head |
| chest | Chest |
| shoulder_l / shoulder_r | Shoulder_L / Shoulder_R |
| glove_l / glove_r | Hand_L / Hand_R |
| leg_l / leg_r | Leg_L / Leg_R |
| boot_l / boot_r | Foot_L / Foot_R |
| weapon | Hand_R |
| back | Chest |

- `scripts/equipment_manager.gd` é a implementação inicial do gerenciador de slots e já está conectado ao personagem provisório.
- A fixture `tests/equipment_probe.tscn` e o teste `tests/test_equipment_manager.gd` exercitam equipar/remover em cada slot; falta confirmar o resultado no runner Godot.
- Equipar/remover deve trocar apenas o filho do `BoneAttachment3D` correspondente. Não recriar `CharacterBody3D`, `Skeleton3D`, controlador, câmera ou estado de combate.
- Peças com lados diferentes usam slots separados. Armas precisam de pontos de montagem e offsets próprios; não presumir que toda arma compartilha a mesma pose.
- Validar sobreposição, clipping, escala e deformação em animações antes de aprovar cada item.

## Inventário: ícones e cartas

- Criar arte original por categoria: máscara/elmo, armadura, ombreiras, luvas, pernas, botas, katana e armas alternativas.
- Ícones devem continuar legíveis em tamanhos pequenos; cartas devem compartilhar moldura, raridade, nome, atributos e estado equipado.
- Armazenar imagens-fonte e exports otimizados separadamente; não rasterizar texto de UI que precise de localização.
- A raridade é apenas progressão gratuita; nenhum item depende de pagamento.

## Cenários modulares para Android

- Separar cada ambiente em módulos: terreno, arquitetura principal, paredes/ruínas, vegetação, iluminação decorativa e props interativos.
- Reutilizar malhas e materiais, usar atlas quando apropriado, colisores simples e LOD/ocultação por distância onde trouxer benefício.
- Limitar luzes com sombra, transparências, partículas, materiais e resolução de textura; preferir iluminação baked ou estática para cenários.
- Manter renderer Compatibility e validar o conjunto completo com personagem, inimigos, HUD e controles ativos.
- Cenários-alvo: Santuário Silencioso, Floresta das Lanternas, Vila sob Cinzas, Fortaleza das Máscaras e Abismo do Crepúsculo.

## Pipeline de produção e validação

1. Corrigir e validar o scaffold de rig/animação existente.
2. Produzir o GLB humanoide original e testar importação, escala, deformação e animações.
3. Integrar o gerenciador de equipamento sem remover a aparência provisória.
4. Produzir e validar cada peça como recurso separado, incluindo equipar/remover em runtime.
5. Criar ícones/cartas originais e conectá-los aos slots do inventário.
6. Converter os cinco ambientes em módulos 3D e otimizar draw calls, texturas, colisão e memória.
7. Exportar APK de teste, instalar e executar no Moto G04s (XT2421-6, Android 14, build ULAS34.89-208-4), registrar FPS, travamentos, memória, temperatura percebida e tempo de carregamento.
8. Só depois de aprovação funcional e visual, trocar o visual provisório por padrão. Preservar a cena/commit anterior para rollback.

## Critérios de aceite

- Importação Godot headless sem erros e export Android reproduzível.
- Locomoção, combos, bloqueio, esquiva, salto, reação e vitória sem pose quebrada.
- Equipar e remover cada slot sem recriar o personagem, perder vida/estado, quebrar controles ou duplicar nós.
- Inventário mostra ícones/cartas correspondentes ao item realmente equipado.
- Cenários carregam sem erros e mantêm desempenho estável no aparelho de referência.
- Teste físico no Moto G04s registrado antes de promover o personagem final.
- A versão funcional anterior e o visual provisório permanecem recuperáveis até o aceite final.

## Limite de validação

Build CI/emulador não comprova desempenho ou compatibilidade no Moto G04s físico. Não declarar o modelo final pronto, nem remover o visual provisório, antes dos testes no aparelho.
