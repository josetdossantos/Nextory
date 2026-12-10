# Ninja Shobu — mapa de reestruturação: protótipo jogável × versão final

## Objetivo de entrega

O próximo APK de depuração deve provar um ciclo de Action RPG, não apenas uma arena com botões. O protótipo será uma fatia vertical pequena, offline e repetível: entrar na área, combater, receber XP e loot, equipar/aprimorar uma arma, usar a habilidade da arma, reparar equipamento, derrotar um chefe de teste, escolher uma recompensa e manter o progresso após fechar o jogo.

O APK inicial não será anunciado como jogo final. Modelos geométricos e animações provisórias continuam identificados como placeholders até a substituição por ativos originais finalizados.

## Diagnóstico do estado encontrado

| Sistema | Estado encontrado antes desta reestruturação | Limitação |
|---|---|---|
| Cena e cenário | Arena 3D gerada proceduralmente, dojo simples | Não existem capítulos/áreas completas nem arte final |
| Personagem | Humanoide montado com cápsulas, esferas e caixas | Sem malha humana detalhada, rig profissional ou animação final |
| Controles | Joystick, câmera por toque, ataque, defesa, esquiva e salto | Falta HUD completo de RPG, slots de skill e testes físicos multitoque |
| Combate | Combo simples, dano direto e inimigo que persegue | Sem hitboxes/hurtboxes completas, estados de combate e integração integral do CombatDirector |
| Progressão | XP, nível e pontos de atributo em memória | Não havia salvamento persistente integrado |
| Inimigos | Um rival básico | Sem catálogo de monstros, IA variada ou respawn |
| Inventário | Ausente | Sem coleta filtrável, slots, comparação e equipagem |
| Armas e habilidades | Katana visual e ataque básico | Habilidade ainda não pertence funcionalmente a uma arma |
| Chefes/recompensas | Ausente | Sem chefe de capítulo, escolha de presente ou evento |
| Durabilidade/ferreiro | Ausente | Sem desgaste nem reparo |
| Desempenho | Perfis e escala 3D adaptativa iniciais; benchmark com proxies | Sem calibração real no Moto G04s com arte final |
| Salvamento | Snapshot em memória | Sem arquivo persistente e recuperação |
| Android | Preset de exportação Godot Android | APK ainda depende de CI concluída e teste físico |

## Implementações adicionadas nesta reestruturação

Os módulos abaixo foram adicionados à branch `feat/ninja-shobu-next-architecture`. A existência do código não significa que já passou pelo runtime Godot: o pipeline deve executar os novos testes antes de considerar a implementação validada.

| Módulo | O que já está codificado | Integração que ainda falta |
|---|---|---|
| `scripts/progression/rpg_rules.gd` | Fórmulas de vida, mana, ataque, defesa, crítico, velocidade, sorte; perfis Assassino/Mago/Ninja; raridades; recompensa escalada; três opções de chefe de capítulo; recompensa exclusiva de evento | Ligar atributos derivados ao personagem/HUD, persistir classe e domínio, ligar drop ao combate |
| `scripts/world/spawn_director.gd` | Respawn normal em 30 s; mini boss e chefe de área em 300 s; chefe de capítulo sem respawn; relógio testável | Substituir o inimigo único por spawners por área, limites de população, zonas e ondas |
| `scripts/inventory/equipment_manager.gd` | Inventário de dados, filtro de auto loot por raridade, coleta, equipagem, durabilidade e reparo total | Criar interface de inventário/ferreiro, slots visuais, comparação e persistência |
| `scripts/progression/weapon_skill_tree.gd` | Evolução da habilidade ATIVA vinculada a cada arma: nível próprio, poder, duração, recarga e custo de mana | Criar catálogo de armas/skills, botão de skill, animação/efeito, HUD e persistência do nível da habilidade por arma |\n| `scripts/progression/character_skill_tree.gd` | Árvore independente do personagem, com ramos de combate, sobrevivência, energia, luz e trevas; classes, pré-requisitos, alinhamento e pontos próprios | Integrar ganhos de pontos, efeitos reais no combate/atributos, interface visual, respec/regras de custo e persistência |
| `scripts/save/save_manager.gd` | JSON versionado, gravação temporária, backup e tentativa de recuperação | Conectar ao GameSession, inventário, classe, missões, opções e testes de encerramento/reabertura |
| `tests/rpg_systems_test.gd` | Contratos de atributos, classes, árvore independente do personagem, evolução da skill ativa por arma, raridades, recompensa, loot, durabilidade, respawn e backup | Executar no CI e corrigir qualquer erro de parser/runtime apontado |
| Arena principal | XP de inimigo ligado ao GameSession; rival do dojo agenda retorno em 30 s | Trocar rival de teste por encontros reais e conceder drops/equipamento no fluxo de combate |

## Regras de jogo definidas

### Renascimento dos monstros

- Monstro comum: 30 segundos após derrota, na mesma área.
- Mini boss e chefe de campo/área: 5 minutos.
- Chefe de capítulo: encontro único por capítulo; não entra no respawn automático.
- Chefe de evento: controlado pelo ciclo de ondas/evento, com recompensa exclusiva garantida.
- A recompensa é calculada pelo nível do jogador, nível do monstro, grau do chefe e atributos/poder do monstro. O balanceamento final será ajustado com telemetria de combate.

### Classes e evolução

- Assassino: especialização de destreza, velocidade e crítico.
- Mago: especialização de inteligência, mana e poder mágico.
- Ninja: classe coringa capaz de dominar todos os estilos, com exigência de domínio maior para desbloqueio/evolução.
- Atributos-base: força, destreza, inteligência e vitalidade; sorte influencia a distribuição de raridade. Vida, mana, ataque, defesa, crítico e velocidade são derivados.
- A árvore de passivas gerais pertence à progressão do personagem; a árvore específica da habilidade da arma evolui com a própria arma.

### Armas, habilidades e durabilidade

- Cada arma define sua habilidade ativa, custo de mana, duração e recarga.
- A arma também fornece uma passiva que pode subir de nível com pontos de habilidade da arma.
- Exemplo inicial de validação: katana com habilidade Tornado, duração e cooldown configuráveis.
- Durabilidade diminui durante o uso; o ferreiro repara uma peça ou todo o equipamento.
- O protótipo pode usar efeitos simples e indicadores de cooldown; animações e VFX finais ficam para a fase de produção.

### Raridades e coleta

IDs internos: `common`, `green`, `blue`, `yellow`, `red`, `gold`, `divine`, `dark`.

| ID | Nome apresentado | Regra |
|---|---|---|
| common | Branco | Equipamento comum |
| green | Verde | Incomum |
| blue | Azul | Raro |
| yellow | Amarelo | Superior |
| red | Vermelho | Épico |
| gold | Dourado | Lendário/excepcional |
| divine | Branco Divino | Divino |
| dark | Negro das Trevas | Categoria sombria |

A sorte aumenta o peso relativo das categorias raras; o grau do chefe também aumenta a chance de raridade superior. O sistema de auto loot permite habilitar/desabilitar cada categoria. Valores e nomes podem ser refinados no balanceamento, sem alterar os IDs dos dados salvos.

### Chefes e recompensas

- Chefe de capítulo: ao vencer, o jogador escolhe exatamente um de três presentes: arma, armadura ou poder exclusivo daquele capítulo.
- Chefe de área: drop aleatório com raridade influenciada pela sorte e pelo grau do chefe.
- Evento: recompensa exclusiva garantida ao concluir as ondas/chefe do evento; a categoria/raridade cresce conforme o grau.
- Recompensas não devem ser duplicadas indevidamente ao reentrar na mesma luta; a conclusão do chefe de capítulo precisa ser persistida.

## Comparativo: protótipo de teste × versão final

| Área | Próximo protótipo instalável | Versão final |
|---|---|---|
| Mundo | Uma arena/área compacta com encontro e retorno | Hub, capítulos, dungeons, áreas de campo e eventos |
| Personagem | Modelo provisório melhorado, HUD de atributos e equipamento | Modelos 3D originais detalhados, anatomia humana, rig, roupas e skins |
| Animações | Ciclos essenciais e efeitos simples/provisórios | Locomoção, combos, bloqueio, esquiva, habilidades, hit reactions e cinematics |
| Combate | Ataque, combo, defesa, esquiva, dano, morte, XP e respawn | Hitboxes/hurtboxes refinadas, estados, stagger, resistência, IA e balanceamento |
| Classes | Dados e multiplicadores das três classes; Ninja exige maior domínio | Progressão completa, especializações, trocas, árvore de classe e builds |
| Armas | Uma ou poucas armas de teste, skill ativa e passiva por dados | Arsenal variado, animações exclusivas, árvores, aprimoramento e efeitos próprios |
| Inventário | Auto loot filtrável, equipar, durabilidade e reparar | Inventário completo, comparação, armazenamento, ferreiro e economia |
| Loot | Raridades e sorte, recompensas de chefe de teste | Tabelas por região, afixos, conjuntos, itens únicos, divinos e sombrios balanceados |
| Chefes | Simulação de chefe e escolha entre três recompensas | Boss por capítulo, chefes de campo, ondas, padrões e cinematics |
| Eventos | Estrutura de recompensa exclusiva | Eventos completos, ondas escaláveis, arenas e calendário/conteúdo |
| Salvamento | JSON versionado e backup local | Migrações, backup robusto, configurações, campanha, inventário e missões |
| Cenários | Geometria provisória e colisões básicas | Cenários modulares, iluminação, vegetação, materiais, atmosfera e otimização |
| Áudio | Efeitos provisórios essenciais | Trilha, efeitos, vozes, mixagem e opções individuais |
| Desempenho | Perfis baixo/médio/alto, limite de inimigos, telemetria | LOD, streaming, carregamento otimizado, VFX escaláveis e calibração por aparelho |
| Android | APK debug para feedback inicial | Builds assinadas de lançamento, QA ampla, compatibilidade e distribuição |



## Pesquisa de referências e decisões incorporadas ao Ninja Shobu

A pesquisa não determina cópia de sistemas ou conteúdo. Ela orienta decisões de design próprias para o Action RPG mobile.

| Referência estudada | Princípio observado na referência | Aplicação original no Ninja Shobu |
|---|---|---|
| Genshin Impact | Exploração com identidade regional, segredos, elementos e personagens com estilos distintos | Regiões/capítulos com identidade própria, exploração recompensadora e alinhamento Luz/Trevas afetando habilidades e desafios; sem mundo aberto gigante na primeira versão |
| Diablo Immortal | Builds configuráveis, habilidades desbloqueadas por progressão e equipamento que altera habilidades | Árvore geral independente do personagem + skill ativa que evolui com cada arma; equipamento e raridade devem mudar decisões de build, não apenas números |
| Wuthering Waves | Action RPG 3D com combate em tempo real e foco em execução e mobilidade | Priorizar resposta de controles, esquiva, janelas de contra-ataque, leitura de golpes e chefes com padrões claros |
| Grimvalor | Ação mobile concentrada, combate e exploração em escala controlável | Fazer primeiro uma região compacta e polida, com controles touch consistentes e chefes memoráveis antes de expandir o mapa |
| Eternium | Classes, variedade de habilidades, loot, equipamentos e progressão de longo prazo | Criar builds distintas para Assassino, Mago e Ninja, catálogo progressivo de armas/armaduras e recompensas úteis sem exigir grind excessivo |

### Decisões de produto resultantes

1. O gênero oficial do projeto é **Action RPG 3D mobile**, single-player/offline como alvo inicial.
2. O diferencial é o combate ninja técnico combinado com progressão de personagem e progressão individual de armas.
3. O jogo terá duas camadas distintas: **árvore geral do personagem** e **habilidade ativa evolutiva de cada arma**.
4. O combate deve recompensar habilidade do jogador, não apenas nível/equipamento: esquiva com tempo correto, leitura de padrões, combos e uso tático de mana/cooldowns.
5. A exploração deve ter objetivos concretos: inimigos, recursos, segredos, mini chefes, eventos e caminhos para o chefe de capítulo.
6. O loot deve gerar escolhas compreensíveis: comparar atributos, raridade, sinergia com classe/alinhamento e estilo de combate.
7. A primeira entrega deve ser uma fatia vertical compacta e concluível; mundo aberto extenso, multiplayer e sistemas live-service não são requisitos do protótipo.
8. A interface mobile deve mostrar claramente HP, mana/energia, XP, nível, pontos disponíveis, arma, skill ativa da arma, cooldown e acesso à árvore do personagem.

### Fontes públicas consultadas

- Genshin Impact — recursos oficiais de exploração, elementos e estilos de personagem: https://genshin.hoyoverse.com/m/en/game
- Diablo Immortal — progressão de personagem, habilidades, builds e árvores Paragon: https://news.blizzard.com/en-us/article/23572633/character-and-skill-progression-in-diablo-immortal
- Diablo Immortal — itemização, equipamento e personalização de builds: https://news.blizzard.com/en-us/article/23574266/itemization-in-diablo-immortal
- Wuthering Waves — página oficial de distribuição e descrição do Action RPG: https://play.google.com/store/apps/details?id=com.kurogame.wutheringwaves.global
- Eternium — página oficial da Play Store, classes, habilidades, loot e progressão: https://play.google.com/store/apps/details?id=com.makingfun.mageandminions

## O que precisa entrar antes do primeiro APK de teste

1. Fazer o Godot importar o projeto e executar os três testes: câmera/combate, arquitetura e sistemas RPG.
2. Corrigir falhas de parser, recursos ausentes, colisões e erros de execução apontados pelo CI.
3. Exibir nível, XP, vida, mana, raridade, equipamento e cooldowns no HUD.
4. Ter pelo menos uma arma equipada com skill ativa funcional e custo/recarga visíveis.
5. Demonstrar coleta filtrada, equipagem, desgaste e reparo.
6. Demonstrar respawn de monstro comum e de mini boss com relógio acelerável em teste.
7. Demonstrar chefe de capítulo de teste com escolha entre três recompensas e impedir repetição da recompensa.
8. Salvar e restaurar personagem, classe, atributos, inventário, equipamento e progresso.
9. Exportar APK debug, verificar assinatura/checksum, instalar e abrir no emulador.
10. Instalar no Moto G04s e medir FPS, frame time, memória, temperatura, controles e estabilidade.

## O que fica para a versão final

- Modelos humanos detalhados e originais, esqueleto, rigging, roupas/skins e animações profissionais.
- Catálogo completo de armas, armaduras, monstros, mini bosses e chefes por capítulo.
- Cenários finais, mapa/minimapa, portais, NPCs, ferreiro, lojas, missões e eventos completos.
- Árvore extensa de habilidades, sinergias, classes, alinhamento luz/trevas e balanceamento.
- VFX e áudio finais, introdução cinematográfica original, vozes e legendas.
- Balanceamento de economia, tabelas de drop, progressão de longo prazo e proteção contra duplicação/exploit.
- Otimização final com ativos reais e testes prolongados em aparelhos físicos.

## Critérios para dizer que o protótipo está pronto

- Todos os testes automatizados passam no commit que gerou o APK.
- O APK instala, abre e permanece estável no emulador.
- O ciclo principal pode ser concluído sem console errors ou bloqueios.
- XP, atributos, equipamento, habilidade, loot, respawn e save têm comportamento observável.
- O APK tem SHA-256, versão e commit de origem registrados.
- O teste físico no Moto G04s é uma etapa de validação posterior; o emulador não substitui esse teste.

## Restrições técnicas

- Ninja Shobu continua projeto independente da NEXORA.
- Não importar nem copiar código, modelos, mapas, sons, interface ou outros ativos de jogos usados como referência.
- Não transformar placeholders em alegação de arte final.
- Não aumentar a carga gráfica para forçar um visual que o aparelho não sustente.
- Não declarar build, teste ou APK aprovado sem resultado de CI e artefato verificáveis.


## Integração de IA interativa e companheiro do mundo

A especificação detalhada está em `INTERACTIVE_AI_COMPANION_ARCHITECTURE.md`. Ela traduz referências de Mushoku Tensei, The Rising of the Shield Hero, Shangri-La Frontier, Sword Art Online e That Time I Got Reincarnated as a Slime em sistemas originais para o Ninja Shobu.

### Capacidades planejadas
- Companheiro configurável por texto e, posteriormente, voz, com contexto de campanha.
- Codex e orientação regional, diário, registro de descobertas e recapitulação da história.
- Analista de build que lê atributos, classe, alinhamento, árvore do personagem, armas, habilidades ativas por arma, armaduras e conjuntos.
- Treinador de combate que utiliza eventos agregados para recomendar prática de esquiva, combos e leitura de chefes.
- NPCs com perfis, rotinas, estados e memória limitada aos eventos validados pelo jogo.
- Missões dinâmicas somente como variações de modelos autorizados e validados pelo motor.
- Chefes podem selecionar padrões entre conjuntos previamente balanceados; IA não cria ataques impossíveis nem altera regras de combate.

### Fronteira de autoridade
O Godot permanece autoridade exclusiva sobre combate, HP, mana, cooldowns, atributos, árvore de habilidades, evolução de armas, inventário, drops, economia, missões, chefes, NG+, ascensões e salvamento. A IA recebe snapshots somente de leitura e pode retornar recomendações ou intenções tipadas allowlist. O motor valida cada intenção; o modelo nunca escreve diretamente no save nem concede itens/recursos.

### Contexto compartilhado com progressão
O companheiro poderá consultar classe, alinhamento, atributos, árvore do personagem, evolução e habilidade ativa da arma, equipamento, raridade, dificuldade (Iniciante, Amador, Intermediário, Difícil ou Nível Hashirama), forma (Oni Superior ou Modo Espiritual), capítulo e eventos conhecidos. A árvore do personagem continua independente da progressão de cada arma.

### Fases
1. Companheiro determinístico com codex, diálogos autorais e resumo da campanha.
2. IA por texto, com lore aprovada e snapshot tipado, sem ferramentas que alterem o jogo.
3. Memória de campanha derivada de eventos validados e isolada por slot de salvamento.
4. Voz opcional com permissão explícita, legendas e interrupção.
5. Diálogos reativos de NPC com fallback autoral.
6. Analista de build e treinador de combate.
7. Variações limitadas de missões e padrões de chefes, sempre validados pelo motor.

### Requisitos de aceitação
- Jogo continua funcionando integralmente offline ou quando o provedor de IA falhar.
- IA não consegue alterar HP, mana, dano, atributos, níveis, itens, raridade, moeda, missões ou save.
- Memória não atravessa slots/campanhas.
- Injeção de prompt em nomes, diálogos, itens e lore não altera permissões.
- NPCs e missões não afirmam como fato conteúdo fora da lore autorizada.
- Respostas têm timeout, cancelamento e limites de tamanho; combate nunca aguarda resposta de IA.
- Desempenho, memória, bateria e temperatura são medidos em dispositivos físicos, incluindo o Moto G04s de referência.
- O jogador pode desativar memória e voz; diálogo determinístico permanece disponível.

**Estado:** especificação incorporada ao roadmap. Nenhum companheiro generativo, voz, memória persistente de NPC ou agente autônomo é declarado implementado ou testado.
