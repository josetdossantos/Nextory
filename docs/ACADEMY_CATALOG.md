# NEXORA Academy — catálogo internacional de IA

A Academy é uma biblioteca educacional incorporada ao aplicativo Android. Ela organiza recursos de instituições externas em trilhas e não é uma instituição de ensino, não hospeda cursos de terceiros e não emite certificados.

## Trilhas
1. Fundamentos: história, conceitos, matemática, ética e alfabetização em IA.
2. Machine Learning: dados, estatística, modelos supervisionados, redes neurais e deep learning.
3. LLMs e modelos: Transformers, tokenização, embeddings, datasets, fine-tuning, inferência e multimodalidade.
4. Agentes: planejamento, ferramentas, memória, orquestração, avaliação e colaboração.
5. Sistemas e robótica: Android, IA embarcada, GPU, visão computacional e robótica.
6. Segurança e ciência: interpretabilidade, avaliação, robustez, privacidade e governança.

## Provedores catalogados
OpenAI Academy; University of Helsinki / MinnaLearn; Google for Developers; Harvard CS50; MIT OpenCourseWare / Open Learning; Hugging Face; DeepLearning.AI; fast.ai; Microsoft Learn; IBM SkillsBuild; Anthropic; NVIDIA; Stanford Online; Johns Hopkins Engineering; Penn State World Campus; Kaggle.

O aplicativo apresenta curso, instituição, descrição, trilha, nível, idioma, pré-requisitos e observação de custo. Materiais gratuitos, programas pagos e condições variáveis são identificados separadamente. Certificados, matrícula, idioma, disponibilidade e preço devem ser confirmados no site oficial antes da inscrição. O catálogo é uma seleção internacional inicial, não uma lista exaustiva de todos os cursos existentes.

## Fontes oficiais
- OpenAI Academy: https://academy.openai.com/pages/courses
- OpenAI AI Foundations: https://academy.openai.com/public/courses/ai-foundations-dnq5w
- Elements of AI: https://www.elementsofai.com/
- Building AI: https://buildingai.elementsofai.com/
- Google ML: https://developers.google.com/machine-learning
- Harvard CS50 Python: https://cs50.harvard.edu/python/
- Harvard CS50 AI: https://cs50.harvard.edu/ai/
- MIT OpenCourseWare: https://ocw.mit.edu/
- MIT Open Learning: https://openlearning.mit.edu/
- Hugging Face LLM Course: https://huggingface.co/learn/llm-course/pt/chapter1/1
- Hugging Face Agents Course: https://huggingface.co/learn/agents-course/unit0/introduction
- DeepLearning.AI: https://www.deeplearning.ai/courses/
- fast.ai: https://course.fast.ai/
- Microsoft Learn: https://learn.microsoft.com/training/ai/
- IBM SkillsBuild: https://skillsbuild.org/
- Anthropic Learning: https://www.anthropic.com/learn
- NVIDIA Training: https://www.nvidia.com/en-us/training/
- Stanford Online: https://online.stanford.edu/
- Johns Hopkins: https://ep.jhu.edu/programs/artificial-intelligence/courses/
- Penn State: https://www.worldcampus.psu.edu/degrees-and-certificates/penn-state-online-foundations-of-ai-graduate-certificate
- Kaggle Learn: https://www.kaggle.com/learn

- Hugging Face Robotics Course: https://huggingface.co/learn/robotics-course/unit0/1
- AI Campus / TU Darmstadt — Robot Learning: https://ki-campus.org/en/learning-opportunities/courses/robot-learning
- NPTEL / IIT Madras — Reinforcement Learning: https://nptel.ac.in/courses/106106143
- OpenCV Bootcamp: https://opencv.org/university/free-opencv-course/
- BlueDot Impact — Technical AI Safety: https://bluedot.org/courses/technical-ai-safety

## Arquitetura e privacidade
- Página HTML empacotada localmente no APK.
- Busca e filtros executados localmente no WebView.
- Progresso gravado no localStorage, sem conta ou servidor.
- Nenhum progresso é transmitido à NEXORA ou aos provedores.
- Limpar os dados do aplicativo pode apagar o progresso.
- Links abrem os sites dos provedores, sujeitos às políticas de privacidade e cookies deles.
- A rota nexora://open/academy é validada pelo NEXORA Permission Manager.

## Validação
- verifyWebAssets verifica a presença da página e dos marcadores principais.
- npm test verifica a rota Academy e o hub local.
- Recompilar os dois APKs, validar ZIP, assinatura e SHA-256, executar testes instrumentados e smoke test no emulador.
- Revisar links, idioma, preços e certificados periodicamente.
