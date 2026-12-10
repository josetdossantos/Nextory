# Ninja Shobu 0.2 — plano de produção e critérios de aceite

## Direção

Esta versão usa referências de experiência, não conteúdo copiado:
- **GrandChase Mobile:** menu com hierarquia clara, personagem em destaque, acesso rápido à campanha, personagens, inventário e opções.
- **AnimA ARPG:** combate de ação com leitura de alcance, combos, esquiva com janela de invulnerabilidade, bloqueio, habilidades com recarga, inimigos com padrões e chefes.
- **OnirO:** cenários de fantasia sombria com profundidade, marcos arquitetônicos, iluminação atmosférica, rotas exploráveis, áreas secretas e encontros de elite.

Todos os modelos, mapas, textos, sons, ícones e efeitos finais devem ser originais de Ninja Shobu ou ter licença compatível. Não importar arquivos extraídos dos jogos de referência.

## História original — A Lâmina do Crepúsculo

O Vale de Kagehama era protegido por cinco selos antigos. Quando o Selo do Crepúsculo se rompe, criaturas chamadas Kurotsuki atravessam as fendas e corrompem os santuários. Shobu, aprendiz de uma ordem shinobi extinta, encontra a katana partida de seu mestre e descobre que cada fragmento guarda a memória de um guardião.

### Capítulos planejados
1. **O Santuário Silencioso:** tutorial de movimento, câmera, ataque, combo, bloqueio e esquiva; duelo contra um sentinela corrompido.
2. **Floresta das Lanternas:** trilhas, emboscadas, plataformas, caminhos secretos e primeiro mini-chefe.
3. **Vila sob Cinzas:** exploração de ruínas, resgate de sobreviventes e defesa de um portão.
4. **Fortaleza das Máscaras:** inimigos com estilos distintos, arenas em ondas e chefe com fases.
5. **Abismo do Crepúsculo:** masmorra final, revelação sobre os selos e confronto com o Guardião Vazio.

## Sistemas a concluir

### Menu e interface
- Tela inicial cinematográfica com Shobu em destaque e cenário 3D vivo.
- Ações: Continuar, Nova Jornada, Personagens, Equipamento, Técnicas, Missões e Configurações.
- Cartão de capítulo atual, objetivo e progresso.
- Interface escalável para telas Android; botões grandes e legíveis.

### Personagens
- Substituir o manequim geométrico provisório por modelos humanoides originais, proporções humanas e acabamento de RPG de ação anime realista.
- Rig humanoide, animações de idle, corrida, giro, ataque em cadeia, defesa, esquiva, salto, dano e vitória.
- Variações visuais por armadura, tecido, armas e acessórios; sem aparência blocada ou infantilizada.

### Combate
- Cadeias de três ou mais golpes com janelas de combo e impacto audiovisual.
- Esquiva com janela curta de invulnerabilidade e recuperação equilibrada.
- Bloqueio direcional, quebra de postura e contra-ataque.
- Inimigos com telegráficos legíveis, perseguição, recuo, defesa e ataques especiais.
- Chefes com fases, padrões reconhecíveis e pontos fracos.
- Saque e evolução por jogo: armas, armaduras, runas e habilidades.

### Cenários
- Áreas 3D temáticas com silhuetas fortes, iluminação, neblina, vegetação, arquitetura, relevo e pontos de interesse.
- Colisões e navegação testadas; rotas principais claras e segredos opcionais.
- LOD, sombras e densidade de objetos ajustados para Android de entrada.

## Economia — regra permanente

- Nenhuma compra com dinheiro real.
- Nenhum anúncio, passe pago, loot box paga, moeda premium comprada ou conteúdo bloqueado por pagamento.
- Personagens, equipamentos, capítulos e melhorias são conquistados jogando; preços de lojas internas, se existirem, usam somente moedas obtidas gratuitamente.
- Sem pay-to-win e sem exigir conexão para a campanha principal.

## Compatibilidade e validação

Dispositivo de referência: Motorola Moto G04s XT2421-6, Android 14. Priorizar Godot 4 Compatibility/GL Compatibility, controles multitoque, carregamento enxuto e estabilidade térmica.

Critérios mínimos antes de chamar a versão 0.2 de concluída:
1. Importação e exportação Android concluídas no CI.
2. Testes de scripts e verificação de recursos sem erros.
3. APK debug instalado e jogado no aparelho de referência.
4. Menu, tutorial, pelo menos um capítulo jogável, inimigos, chefe, recompensas e salvamento verificados.
5. Testes de desempenho, memória, orientação, pausa/retorno e ausência de travamentos.
6. Lista explícita de limitações conhecidas; não declarar conteúdo planejado como implementado.

## Estado deste commit

Este commit inicia a evolução visual do vale/santuário com neblina atmosférica, caminho cerimonial, ruínas laterais, plataforma do templo e silhuetas distantes. O personagem ainda usa geometria provisória; modelos rigados, animações completas, menus de campanha, novos capítulos e sistemas avançados de combate continuam como trabalho pendente e não são apresentados como concluídos.
