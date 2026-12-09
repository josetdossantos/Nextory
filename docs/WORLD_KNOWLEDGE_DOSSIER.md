# NEXORA — Dossiê Mundial do Conhecimento e do Bem-Estar 0.1.0

## Objetivo
Criar um centro de conhecimento em abas no aplicativo NEXORA, conectando história das línguas, história da ciência e tecnologia, geografia e indicadores sociais, segurança alimentar e proposta de inteligência artificial pública, aberta, auditável e sem finalidade lucrativa.

## Entrega inicial
- Página Android/WebView local: `app/src/main/assets/dossier/index.html`.
- Dez abas: Línguas; Eletricidade e energia; Telefonia e comunicação; Computadores e internet; Satélites e espaço; Brasil; Países; Fome e segurança alimentar; IA para o bem público; Fontes e método.
- Interface responsiva, navegação por teclado e toque, links para fontes institucionais.
- Sem conta, coleta de dados ou envio de dados pessoais; conteúdo estático embarcado no APK.
- A página é um dossiê de referência 0.1.0, não uma base de dados mundial completa.

## Escopo científico
### Línguas
A linguagem humana é anterior à escrita e não há inventário verificável de todas as línguas pré-históricas. O dossiê distingue línguas faladas, línguas de sinais, línguas vivas, extintas documentadas, adormecidas, famílias, isolados, variedades, escritas e protolínguas reconstruídas. UNESCO e Glottolog têm universos e metodologias diferentes; seus totais não devem ser somados.

### História tecnológica
As páginas apresentam uma cronologia coletiva, evitando atribuir invenções complexas a uma pessoa isolada. Devem ser ampliadas com patentes, arquivos, artigos, biografias e fontes primárias. Tópicos: eletricidade, baterias, eletromagnetismo, fios e cabos, geração e transmissão, corrente alternada e contínua, transformadores, motores, turbinas e hidrelétricas; telégrafo, telefone, rádio, redes; computadores, semicondutores, software, IA, internet e Web; foguetes e satélites.

### Brasil
O módulo registra fontes para área, população, densidade e PIB per capita, com ano de referência explícito. A tabela resumida usa recortes do Censo 2022 e não substitui a base completa de 27 UFs e 5.570 municípios. Próxima expansão: ingestão oficial de tabelas do IBGE e séries do SIDRA, com controle de versão.

### Países
O atlas deve definir seu universo (193 Estados-membros da ONU, Estados observadores e territórios/economias adicionais quando aplicável) e importar dados comparáveis do Banco Mundial, ONU, FAO, PNUD e fontes nacionais. Cada valor precisa de ano, unidade, cobertura, fonte, data de extração e nota metodológica. PIB per capita não é medida de distribuição de renda ou bem-estar.

### Fome
O diagnóstico cobre disponibilidade, acesso econômico e físico, utilização nutricional e estabilidade. Causas incluem pobreza, desigualdade, conflito, deslocamento, clima, inflação, desemprego, logística, perdas, água/saneamento, discriminação e fragilidade institucional. A proposta combina proteção social, agricultura familiar, abastecimento, compras públicas, bancos de alimentos, logística, nutrição, água e saneamento.

### IA para o bem público
Proposta de sistema de apoio a decisões e coordenação de serviços públicos, não de governo automático. Deve incluir dados abertos/interoperáveis, diagnóstico, planejamento, avaliação de políticas, atendimento e auditoria. Salvaguardas: LGPD, finalidade legal, minimização, transparência, contestação, supervisão humana, auditoria externa, proibição de vigilância em massa, pontuação social e negativa automática de direitos. Permission Manager obrigatório.

## Referências iniciais
- UNESCO World Atlas of Languages: https://www.unesco.org/en/multilingualism-linguistic-diversity
- Glottolog: https://glottolog.org/
- EIA electricity timeline: https://www.eia.gov/kids/history-of-energy/timelines/electricity.php
- U.S. DOE hydropower history: https://www.energy.gov/cmei/water/history-hydropower
- International Hydropower Association: https://www.hydropower.org/iha/discover-history-of-hydropower
- Library of Congress telecom history: https://guides.loc.gov/telecommunications-industry/history
- Computer History Museum: https://www.computerhistory.org/
- NASA communications satellites: https://www.nasa.gov/history/communications-satellites/
- OpenAI structure: https://openai.com/our-structure/
- World Bank Data: https://data.worldbank.org/
- UN World Population Prospects: https://population.un.org/wpp/
- FAO hunger: https://www.fao.org/hunger/en
- IBGE Cidades e Estados: https://www.ibge.gov.br/cidades-e-estados
- OECD Governing with AI: https://www.oecd.org/en/publications/governing-with-artificial-intelligence_795de142-en.html

## Próximas etapas de pesquisa e implementação
1. Expandir inventário de línguas com metadados e links para catálogos, respeitando consentimento e direitos comunitários.
2. Produzir biografias documentadas e cronologias por tecnologia, distinguindo invenção, patente, demonstração, industrialização e adoção.
3. Importar base IBGE completa de UFs e municípios, incluindo população, área, densidade, PIB e indicadores sociais.
4. Criar catálogo de países com dados World Bank/UN/FAO/PNUD e histórico de séries.
5. Criar painel de segurança alimentar com indicadores territoriais, previsão e logística, usando dados públicos/agregados no protótipo.
6. Fazer avaliação de impacto, segurança, privacidade e equidade antes de qualquer piloto com órgãos públicos.
7. Adicionar testes de integridade dos dados, links, acessibilidade e regressão Android.

## Limitações conhecidas
A versão 0.1.0 contém conteúdo introdutório e tabelas resumidas. Não afirma conter todas as línguas, todas as pessoas envolvidas, todos os países com todos os indicadores ou dados municipais completos. Os dados e as fontes devem ser atualizados e auditados antes de orientar políticas públicas. O conteúdo não constitui aconselhamento governamental oficial.
