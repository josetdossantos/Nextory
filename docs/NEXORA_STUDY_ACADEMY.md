# NEXORA Academia — plano de estudos e aplicação nos projetos

**Status:** primeira versão do catálogo e da área local de estudos.  
**Branch:** `feat/nexora-study-academy`

## Objetivo
Criar uma área de formação contínua dentro da NEXORA. O conteúdo deve ensinar fundamentos, desenvolver autonomia técnica e converter conhecimento em melhorias verificáveis nos projetos NEXORA, Ninja Shobu e Nexus Shobu.

## Princípios pedagógicos
1. Começar por diagnóstico de conhecimentos e pré-requisitos, sem presumir domínio.
2. Ensinar em português claro e apresentar o vocabulário técnico em inglês.
3. Combinar explicação, exemplos resolvidos, exercícios, revisão espaçada e projetos.
4. Exigir evidências práticas: código, testes, protótipos, documentação ou cálculos.
5. Separar fatos confirmados, hipóteses, recomendações e itens ainda não validados.
6. Registrar fonte, autor/instituição, URL, data de consulta, idioma, nível e licença.
7. Respeitar direitos autorais: produzir resumos e exercícios originais; não copiar cursos, provas ou apostilas de terceiros.
8. Não atribuir certificados de terceiros nem declarar proficiência sem avaliação.

## Trilhas curriculares
| Trilha | Competências | Projeto de aplicação |
|---|---|---|
| Matemática e lógica | Aritmética, frações, porcentagem, álgebra, geometria, estatística, lógica | Cálculos, física, algoritmos e métricas |
| Português | Interpretação, gramática, redação, clareza e revisão | Interfaces, manuais, relatórios e documentação |
| Inglês | Vocabulário, leitura técnica, gramática, escrita e escuta | Leitura de documentação, issues e APIs |
| Informática e sistemas | Hardware, SO, arquivos, redes, terminal, segurança e Git | Diagnóstico e inventário técnico da NEXORA |
| Programação | Algoritmos, Python, JavaScript, Kotlin, C#, C++, Swift, GDScript, testes e dados | Ferramentas, apps, serviços e automação |
| Web | HTML, CSS, JS, acessibilidade, URLs, DNS, hospedagem, APIs e segurança | Site e painel web |
| Apps | Android, iOS, Windows, Linux, macOS e multiplataforma | Protótipos instaláveis e multiplataforma |
| Jogos e consoles | Game design, 2D/3D, física, animação, IA, áudio, otimização e QA | Ninja Shobu e templates Nexus Shobu |
| Sistema financeiro | Orçamento, juros, inflação, crédito, pagamentos, fluxo de caixa, contabilidade e prevenção a fraudes | Simulador educativo com dados fictícios |
| IA e agentes | Modelos, prompts, APIs, RAG, agentes, avaliação, segurança e governança | Agentes com ferramentas restritas e avaliação |

## Referências iniciais
- OpenAI Academy: https://academy.openai.com/pages/courses
- OpenAI — Criar com IA: https://openai.com/pt-BR/academy/building-with-ai/
- Microsoft Learn: https://learn.microsoft.com/pt-br/training/
- Microsoft Learn — Python parte 1: https://learn.microsoft.com/pt-br/training/paths/get-started-with-python-fundamentals/
- Apple Developer Learn: https://developer.apple.com/learn/
- Apple Develop in Swift: https://developer.apple.com/tutorials/develop-in-swift/
- Godot — passo a passo: https://docs.godotengine.org/en/latest/getting_started/step_by_step/
- Unity Learn: https://learn.unity.com/
- Khan Academy: https://pt.khanacademy.org/
- British Council LearnEnglish: https://learnenglish.britishcouncil.org/
- Fundação Bradesco Escola Virtual: https://www.ev.org.br/
- Fundação Bradesco — Educação Financeira: https://www.ev.org.br/cursos/educacao-financeira
- freeCodeCamp: https://www.freecodecamp.org/learn/

## Roteiro de implementação
### Fase 1 — Catálogo local
- [x] Criar página Estudos e Academia no WebView.
- [x] Incluir dez trilhas iniciais e referências externas.
- [x] Adicionar filtros por área e marcação local de progresso.
- [x] Explicar que cursos externos são mantidos pelos respectivos provedores.
- [ ] Executar testes de acessibilidade, navegação e armazenamento no WebView Android.
- [ ] Gerar APK e validar no emulador e no aparelho real.

### Fase 2 — Conteúdo didático original
- Produzir módulos curtos, glossários bilíngues, exercícios com gabarito explicado e avaliações.
- Criar critérios de domínio e revisão periódica das fontes.
- Disponibilizar materiais offline em formato leve, respeitando licenças.

### Fase 3 — Aprendizagem adaptativa
- Diagnóstico inicial opcional e ajustável pelo aluno.
- Recomendar pré-requisitos com base em erros e progresso.
- Repetição espaçada, metas, histórico e exportação dos dados do aluno.
- Privacidade por padrão; sincronização somente com consentimento explícito.

### Fase 4 — Laboratórios práticos
- Laboratório de matemática, lógica e programação.
- Editor/visualizador de HTML e exemplos seguros.
- Exercícios de banco de dados e APIs em ambiente isolado.
- Laboratório de jogos Godot 2D/3D.
- Simulador financeiro com dados fictícios e sem conexão bancária.

## Aplicação nos projetos
### NEXORA
Priorizar arquitetura Android, WebView, acessibilidade, segurança, Permission Manager, Operation Gateway, auditoria, diagnóstico, testes e automação de build. Nenhuma aula ou agente recebe permissão para executar operações privilegiadas sem passar pelos controles existentes.

### Ninja Shobu
Aplicar game design, GDScript, matemática vetorial, física, animação, modelagem 3D, áudio, otimização e QA. Preservar mecânicas e identidade; manter arte de RPG de ação anime com proporções humanas e acabamento detalhado, sem estética blocada.

### Nexus Shobu
Transformar os estudos em templates 2D/3D, componentes reutilizáveis, pipeline de build Android, validação automatizada, relatórios e documentação. Pacotes de conteúdo permanecem declarativos; não permitir scripts ou binários executáveis arbitrários como mods.

## Limitações e transparência
- A página atual é um catálogo educacional inicial, não uma plataforma LMS completa.
- O progresso é local ao navegador/WebView e pode não persistir se o armazenamento estiver desativado ou for limpo.
- Links externos dependem de internet e disponibilidade dos provedores.
- A página ainda precisa de testes de integração no WebView, acessibilidade e aparelho real.
- Conteúdos e links devem ser reavaliados periodicamente; cursos, ferramentas e políticas mudam.
- Desenvolvimento para consoles depende dos programas oficiais, aprovação de desenvolvedor e SDKs autorizados de cada fabricante.
