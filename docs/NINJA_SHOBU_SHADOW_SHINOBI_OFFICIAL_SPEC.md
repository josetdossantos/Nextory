# Ninja Shobu — Shadow Shinobi
## Diretriz oficial de evolução e ficha técnica comparativa

**Status:** diretriz aprovada para orientar a produção incremental.  
**Projeto:** Ninja Shobu (jogo independente).  
**Codinome de evolução:** Shadow Shinobi.  
**Motor de referência:** Godot 4.5.1, renderer Compatibility.  
**Plataforma prioritária:** Android; aparelho de validação inicial: Motorola Moto G04s XT2421-6, Android 14.

> Este documento estabelece a direção do produto. Não significa que todos os sistemas descritos já estejam implementados, nem certifica desempenho ou compatibilidade.

## 1. Visão do produto

Evoluir o protótipo atual para um RPG de ação anime 3D com identidade própria, protagonista humanoide detalhado, combate responsivo, progressão de RPG, regiões exploráveis, personagens e monstros variados, interface mobile completa e adaptação gráfica mensurável.

As referências de experiência são GrandChase Mobile, Devil May Cry: Peak of Combat, AnimA ARPG, Dead Cells e MU Online/MuAwaY. Servem para estudar padrões de UX, combate, progressão e organização de mundo. É proibido copiar ou extrair personagens, modelos, texturas, mapas, ícones, sons, animações, textos ou layouts proprietários. Todo recurso final deverá ser original ou ter licença de redistribuição compatível.

## 2. Princípios não negociáveis

1. **Identidade própria:** fantasia shinobi sombria, elegante e legível; não imitar a identidade visual de outro jogo.
2. **Personagens humanos:** anatomia e proporções humanas, silhueta adulta, malha deformável e materiais detalhados. Não usar estética blocada tipo Roblox, infantilizada ou low-poly como arte final.
3. **Mobile-first sem sacrificar a arte:** qualidade escalável, carregamento sob demanda, controle multitoque e limites de memória medidos.
4. **Progressão justa:** campanha principal offline; sem anúncios, compras com dinheiro real, loot boxes pagas, passe pago ou pay-to-win. Itens e melhorias são conquistados jogando.
5. **Menus são parte do jogo:** inventário, equipamentos, loja, mapa, técnicas, missões e configurações devem ser áreas funcionais e visualmente coerentes.
6. **Tutorial respeita o jogador:** contextual, guiado, inteligente, retomável e sempre ignorável.
7. **Mudança reversível:** preservar cenas e builds anteriores até a nova etapa passar pelos critérios de aceite.
8. **Evidência antes de declarar conclusão:** distinguir código escrito, testes executados, build gerado, teste em emulador e teste físico.

## 3. Referências e elementos a estudar/adaptar

| Referência | Padrões a estudar | Adaptação original no Ninja Shobu |
|---|---|---|
| GrandChase Mobile | Lobby, elenco, categorias de inventário, progressão e atalhos | Lobby com protagonista, coleção de personagens, inventário por categorias e acesso rápido |
| Devil May Cry: Peak of Combat | Silhueta, animação, impacto, combos, câmera e opções gráficas | Combate com leitura clara, animações autorais, feedback audiovisual e ajustes gráficos/áudio |
| AnimA ARPG | Equipamentos, atributos, raridade, habilidades e saque | Slots, comparação de atributos, conjuntos, aprimoramentos e progressão gratuita |
| Dead Cells | Resposta dos controles, padrões de inimigos, exploração e rotas | Controles táteis configuráveis, inimigos legíveis, rotas alternativas e áreas secretas |
| MU Online / MuAwaY | Classes, cidades, NPCs, mapas, comércio e deslocamento | Vila central, comerciantes, ferreiro, regiões, mapa e viagens rápidas desbloqueáveis |

## 4. Ficha comparativa: estado atual e alvo

| Sistema | Estado atual documentado | Alvo de evolução |
|---|---|---|
| Motor e renderização | Godot 4.5.1, Compatibility | Manter compatibilidade Android e validar recursos por aparelho |
| Cenário | Arena 3D inicial de santuário/dojo | Biomas modulares, vila, templos, floresta, fortaleza e masmorras |
| Personagem | Manequim procedural; Skeleton3D/AnimationTree provisórios | Humanoide original rigado, skinned, animado e equipado |
| Combate | Protótipo de ataque, defesa, esquiva e inimigo | Combos, contra-ataque, postura, habilidades, elites e chefes com fases |
| Equipamento | Gerenciador inicial de 12 slots e ícones SVG | Itens visuais reais, inventário, comparação, conjuntos e atributos |
| Interface | Menu/HUD protótipos e menu de gráficos | Tela inicial, lobby, painéis minimizáveis, navegação e acessibilidade |
| Loja/NPCs | Não há sistema completo | Comprar/vender com moedas gratuitas, reparar e aprimorar |
| Mundo/mapa | Arena delimitada e capítulos planejados | Regiões conectadas, mapa, missões, pontos de interesse e viagem rápida |
| Personagens | Protagonista e inimigo de teste | Elenco original com estilos de combate distintos |
| Tutoriais | Não há fluxo contextual completo | Etapas guiadas, adaptativas, retomáveis e ignoráveis |
| Gráficos | Perfis Low/Medium/High/Ultra e escala 3D heurística | Ajuste automático/manual com telemetria local de FPS, memória, temperatura e estabilidade |
| Áudio | Controles ainda incompletos | Volumes separados de música, efeitos, voz e interface |

## 5. Arquitetura de experiência

### 5.1 Inicialização e tela pré-trailer
Antes do trailer, oferecer Configurações, Acessibilidade, Compatibilidade/diagnóstico, Tutorial, Idioma e Informações. O trailer pode ser pulado ou revisto. Configurações devem poder ser alteradas antes de iniciar a campanha.

### 5.2 Lobby principal
Personagem em destaque em um cenário 3D vivo, com navegação para Continuar, Nova Jornada, Personagens, Inventário, Equipamentos, Técnicas, Missões, Mapa, Loja e Configurações. Mostrar capítulo atual, objetivo e progresso sem poluir a tela.

### 5.3 Painéis minimizáveis
Painéis devem abrir/fechar sem perder contexto ou seleção. Em áreas seguras, o mundo pode permanecer visível em segundo plano; durante combate, a abertura de menus deve pausar ou bloquear ações de maneira previsível. Alvos de toque e textos devem ser legíveis em telas pequenas.

### 5.4 Mapa e viagens
Mapa por regiões, com áreas desconhecidas ocultas, destinos descobertos, missões, masmorras, NPCs e pontos de viagem rápida. Viagem rápida só para pontos desbloqueados e sem pular etapas obrigatórias da narrativa.

### 5.5 Tutorial contextual
Ensinar movimento/câmera, ataque/combos, defesa/esquiva, equipamento, loja/NPC, técnicas e mapa quando cada sistema surgir. Permitir Pular, Repetir e Consultar depois. Não bloquear permanentemente o jogador com tutoriais obrigatórios repetitivos.

## 6. Direção de arte — Shadow Shinobi

### 6.1 Protagonista
- Guerreiro shinobi de fantasia sombria, adulto, ágil e de presença marcante.
- Proporções humanas naturais; anatomia plausível e mãos/pés corretamente formados.
- Traje-base azul-marinho/preto em camadas de tecido e couro, placas metálicas bronze envelhecido, faixas vermelhas discretas e katana original.
- Cabelo escuro preso para combate; rosto expressivo e legível, sem máscara obrigatória permanente.
- Silhueta reconhecível à distância; detalhes finos reservados para planos próximos.
- Materiais PBR econômicos: tecido fosco, couro, metal escovado e lâmina com reflexos controlados.
- Paleta: carvão, azul-noite, bronze antigo e vermelho profundo; efeitos sobrenaturais em acentos frios e moderados.
- Não usar excesso de partículas, brilho ou emissivos que prejudiquem leitura e desempenho.

### 6.2 Contrato de personagem 3D
- Formato de entrega: GLB/glTF; origem nos pés, escala documentada próxima de 1,8 m e eixo frontal registrado.
- Malha humanoide skinned com UVs e materiais PBR; pesos de skinning controlados.
- Armature humanoide com nomes de ossos estáveis e mapeamento documentado.
- Animações separadas e nomeadas: idle, walk, run, turn_left, turn_right, attack_1, attack_2, attack_3, block, dodge, jump_start, fall, land, hit_react, victory.
- Animações adicionais podem ser adicionadas por versão, sem quebrar o contrato.
- Equipamentos como recursos independentes, presos a sockets/BoneAttachment3D por slot.
- Registrar autor/fonte, licença, versão do Blender/exportador, escala, eixos, triângulos, materiais, textura máxima, tamanho comprimido e SHA-256.
- Nunca substituir o manequim funcional até o modelo passar por importação, deformação, animações, equipar/remover e teste Android.

### 6.3 Direção de inimigos
Criaturas com silhuetas, materiais e comportamento distintos. Classes de encontro: comum, elite, guardião, chefe e raro. Cada inimigo precisa de telegráficos visuais/sonoros, estados de combate documentados e padrões testáveis. Evitar variação meramente cosmética sem diferença de gameplay.

## 7. Inventário e progressão alvo

Categorias iniciais: armas, armaduras, acessórios, consumíveis, materiais, itens de missão e cosméticos conquistáveis. Cada item deverá ter identificador estável, slot, raridade, atributos, requisitos, origem, ícone, modelo opcional e descrição localizada. Comparação de equipamento deve mostrar diferenças de atributos antes de confirmar. Equipar/remover não pode recriar o personagem ou reiniciar estado de combate.

A progressão inclui experiência, atributos, técnicas desbloqueáveis, missões, recompensas e aprimoramentos. Toda economia é obtida jogando; sem monetização real.

## 8. Gráficos, memória e orçamento de desempenho

Manter renderer Compatibility como baseline até que testes comprovem outra opção. Escala 3D inicial configurável: 0,60 / 0,75 / 0,90 / 1,00. Perfis Baixo/Médio/Alto/Ultra são pontos de partida, não certificações.

Orçamentos preliminares de memória residente (300–450 MB total e 128–192 MB para texturas) são hipóteses de engenharia a validar, não metas garantidas. Medir memória do processo, picos durante troca de região, tempo de carregamento, FPS/frametime, travamentos, temperatura percebida e pressão de memória no aparelho físico. APK size não equivale a RAM consumida.

O modo automático deverá considerar métricas realmente disponíveis e observadas: renderer/GPU quando identificável, RAM disponível, resolução, FPS, frametime, falhas de alocação e sinais térmicos fornecidos pelo sistema. Não inferir GPU/RAM por contagem de núcleos. O modo manual nunca deve ser sobrescrito sem consentimento.

Carregar recursos por região e sob demanda; usar texturas comprimidas adequadas ao dispositivo, atlas quando úteis, LOD, occlusion/culling, malhas e materiais compartilhados, colisores simples, áudio comprimido e descarte de recursos fora de uso. Definir limites por asset bundle e verificar picos.

## 9. Fases oficiais de produção

1. **Identidade visual e personagem:** arte-conceito original, contrato GLB, rig, animações-base, pipeline e prova de importação.
2. **Lobby e menus:** tela pré-trailer, lobby, navegação, painéis minimizáveis e opções de áudio/gráficos/acessibilidade.
3. **Inventário e equipamentos:** dados de itens, interface, comparação, equipar/remover e persistência.
4. **Mundo e mapas:** regiões modulares, NPCs, monstros, mapa, missões e viagens rápidas.
5. **Progressão e tutoriais:** atributos, técnicas, recompensas, tutorial contextual e sistema de ajuda.
6. **Otimização e validação física:** testes de memória/FPS/frametime/temperatura, instalação e sessões de jogo no aparelho de referência.

Cada fase deve permanecer em commits pequenos, com critérios de aceite, testes automatizados e possibilidade de rollback. Não declarar uma fase concluída apenas porque a documentação ou os recursos visuais foram criados.

## 10. Critérios de aceite da primeira fase

- Arte-conceito original aprovada como direção, sem copiar personagens comerciais.
- Modelo 3D humanoide real, não manequim de primitivas, entregue em GLB/glTF.
- Rig e animações-base importados no Godot sem erros.
- Deformação verificada em idle, corrida, ataques, defesa, esquiva e salto.
- Pelo menos um conjunto inicial de equipamento testado em sockets.
- Materiais/texturas dentro de limites de memória e tamanho definidos por medição.
- Cena anterior preservada para rollback.
- Build Android de teste e teste físico no Moto G04s antes de promover o personagem a padrão.
- Relatório distingue validação de editor, CI, emulador e aparelho físico.

## 11. Relação com Nexus Shobu e NEXORA

Ninja Shobu permanece jogo independente. Nexus Shobu é a diretriz para novos módulos/ferramentas/modelos da plataforma de desenvolvimento; não renomear o jogo. Depois de validados, componentes genéricos de UI, navegação, diagnóstico de compatibilidade e tutorial podem ser estudados para reutilização em Nexus/NEXORA. Conteúdo de RPG, personagens, mapas, combate e progressão permanece no jogo.

## 12. Registro de implementação

Esta diretriz é a referência oficial desta linha de evolução. A criação deste documento não implica que arte final, modelo GLB, lobby, inventário, mundo ou otimizações já estejam prontos. Registrar abaixo cada entrega real com commit, teste e evidência.
