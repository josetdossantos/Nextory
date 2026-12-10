# Shadow Shinobi — brief de produção do protagonista 3D

**Fase:** 1 — identidade visual e personagem  
**Estado:** brief técnico criado; modelo final ainda não produzido.  
**Diretriz-mãe:** `docs/NINJA_SHOBU_SHADOW_SHINOBI_OFFICIAL_SPEC.md`

## 1. Objetivo da entrega

Produzir o protagonista original de Ninja Shobu — Shadow Shinobi como personagem humanoide 3D de RPG de ação anime, com anatomia adulta, silhueta reconhecível, malha deformável, rig consistente, animações de combate e peças de equipamento substituíveis. O modelo deve ser visualmente convincente em close e permanecer legível na câmera de jogo em Android.

Não aceitar como resultado final um conjunto de cápsulas, esferas, caixas ou manequim geométrico. O rig procedural atual é apenas fallback de desenvolvimento.

## 2. Identidade visual aprovada para produção

### Silhueta
- Corpo atlético e ágil, proporções humanas naturais, sem exageros caricatos.
- Ombros e tronco definidos, cintura funcional para mobilidade, mãos e pés proporcionais.
- Camadas de roupa e armadura devem formar uma silhueta clara sem excesso de peças pontiagudas.
- Katana com bainha e empunhadura próprias; posição e orientação documentadas.

### Cabeça e rosto
- Aparência adulta e expressiva; cabelo escuro preso para não interferir na leitura de combate.
- Olhos, sobrancelhas e expressão com personalidade; não depender de máscara para identificar o personagem.
- Máscara, capuz ou proteção facial podem existir como equipamento cosmético independente.

### Vestuário e materiais
- Base em tecido azul-noite/preto, com sobreposições de tecido e couro.
- Placas metálicas em bronze envelhecido, sem reflexos excessivamente espelhados.
- Faixas vermelho profundo como acento visual, não como grandes áreas saturadas.
- Costuras, fivelas, bordas e desgaste devem ser visíveis em close, mas não exigir texturas enormes.
- Shader/material deve funcionar no renderer Compatibility; evitar depender de recursos exclusivos de renderização avançada.

### Paleta e leitura
- Carvão/preto: base.
- Azul-noite: tecido principal.
- Bronze antigo: proteção e detalhes.
- Vermelho profundo: faixas e pequenos acentos.
- Energia sobrenatural fria: efeitos pontuais, com baixa cobertura de tela.

## 3. Requisitos de modelagem

- Entrega em GLB/glTF, com arquivo-fonte editável do software 3D e versão/exportador registrados.
- Malha humanoide skinned; separar corpo, roupas rígidas, acessórios e arma quando necessário para troca de equipamento.
- Topologia adequada para deformar ombros, cotovelos, quadris, joelhos, punhos e dedos.
- UVs sem sobreposição involuntária; materiais nomeados e compartilháveis.
- Nomes estáveis para armature e bones, com tabela de mapeamento para o Godot.
- Escala de referência aproximada de 1,8 m, origem nos pés, eixo frontal declarado.
- Registrar triângulos por peça, quantidade de materiais, resolução/formato de texturas, tamanho GLB comprimido e tamanho total das dependências.
- Preferir texturas compartilhadas/atlas e compressão compatível com a plataforma; não elevar resolução sem ganho visível comprovado.

## 4. Contrato mínimo de rig e animação

Animações obrigatórias:
- `idle`, `walk`, `run`
- `turn_left`, `turn_right`
- `attack_1`, `attack_2`, `attack_3`
- `block`, `dodge`
- `jump_start`, `fall`, `land`
- `hit_react`, `victory`

Regras:
- Root motion deve ser declarado por animação; o controlador do jogo permanece autoridade da locomoção até decisão explícita de arquitetura.
- Ataques devem ter janelas de antecipação, impacto e recuperação; não usar somente uma pose estática.
- Pés não devem deslizar excessivamente durante idle e locomoção.
- Mãos devem manter contato plausível com o cabo da katana nas poses de combate.
- Verificar clipping entre corpo, bainha, katana e peças de armadura.
- Importação no Godot deve preservar nomes e duração dos clips.

## 5. Equipamento modular

Slots de referência existentes no gerenciador:
`helmet`, `chest`, `shoulder_l`, `shoulder_r`, `glove_l`, `glove_r`, `leg_l`, `leg_r`, `boot_l`, `boot_r`, `weapon`, `back`.

A equipe de arte deve entregar sockets/pivôs e offsets por peça. Cada recurso de equipamento precisa declarar slot, bone/socket, transform local, material e dependências. Equipar/remover troca somente o recurso ligado ao slot, sem recriar Skeleton3D, CharacterBody3D, câmera, controlador ou estado de combate.

O contrato de bones do gerenciador atual é provisório: antes de integrar o modelo final, criar e revisar uma tabela explícita de correspondência entre bones exportados e slots. Não assumir que todos os nomes provisórios já existem no novo armature.

## 6. Integração no Godot

1. Importar o GLB em uma cena isolada de validação, sem substituir o personagem atual.
2. Verificar escala, orientação, origem, materiais, skeleton e clips.
3. Criar adaptador de bones/sockets para o EquipmentManager.
4. Ligar AnimationPlayer/AnimationTree aos estados do controlador.
5. Testar todas as animações e transições em loop.
6. Testar equipar/remover e clipping com movimento.
7. Comparar custo de renderização com HUD, cenário e inimigo ativos.
8. Só promover à cena principal depois de CI e teste físico.

## 7. Critérios de aceite

- [ ] Modelo original com licença/fonte documentada.
- [ ] Anatomia e proporções humanas aprovadas; não blocado/infantilizado.
- [ ] GLB abre no Godot sem erros.
- [ ] Rig/skinning sem deformações graves.
- [ ] Todos os clips obrigatórios importados e reproduzidos.
- [ ] Katana e bainha mantêm alinhamento durante combate.
- [ ] Equipamentos independentes funcionam nos slots mapeados.
- [ ] Memória e custo de renderização medidos, não estimados.
- [ ] Cena de fallback preservada.
- [ ] APK de teste executado no Moto G04s XT2421-6, Android 14, antes da promoção.

## 8. Estado e próximos artefatos

Este brief é uma especificação de produção, não um modelo 3D. Ainda são necessários: arte-conceito aprovada, arquivo-fonte 3D, GLB, texturas otimizadas, rig, clips, cena de prova e relatório de integração. Nenhum desses artefatos deve ser marcado como concluído sem arquivo verificável e teste correspondente.
