# NEXORA Link Manager — arquitetura e opções

## Objetivo
Permitir criar, receber, validar, compartilhar e futuramente medir links que direcionam pessoas para telas e conteúdos do NEXORA.

## Tipos de links e decisão técnica

| Tecnologia | Benefício | Limite | Decisão |
|---|---|---|---|
| Android App Links (HTTPS verificado) | Abre o app sem seletor após verificação de domínio | Exige domínio controlado, assetlinks.json e SHA-256 do certificado de assinatura | Destino de produção |
| Deep Links Android (Intent) | Abre rotas específicas via ACTION_VIEW | Pode mostrar seletor; requer validação rigorosa | Implementado para rotas internas |
| Esquema personalizado nexora:// | Simples para navegação direta entre app e mensagens | Pode ser registrado/interceptado por outro app; não usar para segredos | Implementado como deep link interno |
| URLs HTTPS comuns | Funcionam na web e como fallback | Não abrem o app sem App Links verificados | Suportado como endereço configurável, ainda não verificado |
| Universal Links Apple | Associação segura de domínio e app no iOS | Exige aplicativo iOS e arquivo apple-app-site-association | Pesquisa futura multiplataforma |
| QR Codes | Abrem URL ao apontar a câmera | Precisam codificar URL pública e confiável | Próxima etapa; não gerar QR de esquema privado como se fosse universal |
| Links curtos/redirect | Endereço compacto e estatísticas | Exige serviço/servidor, domínio, operação e proteção contra abuso | Requer backend e decisão de hospedagem |
| Deferred deep linking | Preserva contexto através da instalação | Não é garantido por App Links puro; precisa backend/provedor e fluxo de primeira abertura | Não implementado |
| Compartilhamento Android | Envia endereço por apps instalados | Depende dos apps disponíveis e da ação do usuário | Implementado com chooser nativo |
| Clipboard | Copia link para uso em qualquer app | Depende de ação explícita do usuário | Implementado |

## O que foi implementado em 0.8.0
- Painel Link Manager na tela principal.
- Criação de links nexora://open/{home|game|emulator|research|links}.
- Recepção de links na MainActivity por ACTION_VIEW e encaminhamento para rotas internas em allowlist.
- Validação do esquema, host e rota. Parâmetros arbitrários não são executados.
- Compartilhamento pelo Android Sharesheet e cópia via ClipboardManager.
- Campo opcional para domínio HTTPS próprio, com aviso explícito de que a associação ainda não foi verificada.
- Auditoria de abertura, cópia e compartilhamento pelo Permission Manager.

## Segurança
- Nunca colocar senhas, tokens, dados pessoais ou chaves em URLs.
- Aceitar somente esquemas e rotas allowlisted.
- Não navegar para destinos arbitrários recebidos em deep links.
- App Links de produção devem usar HTTPS e android:autoVerify="true", com associação Digital Asset Links no endereço https://DOMINIO/.well-known/assetlinks.json.
- assetlinks.json deve declarar com.nexora.superapp e o SHA-256 do certificado que assina a versão distribuída. Debug e release podem ter fingerprints diferentes.
- Não publicar um assetlinks.json de produção até existir domínio controlado e certificado de release definido.
- Link HTTPS configurado pelo usuário no painel é apenas um endereço web. A tela avisa que não abrirá o app automaticamente até o domínio ser verificado e incluído no Manifest.
- O app não deve solicitar permissões amplas para criar, copiar ou compartilhar links.

## Próxima fase para App Links HTTPS
1. Definir e comprovar propriedade do domínio oficial NEXORA.
2. Definir assinatura de release e obter fingerprint SHA-256 sem expor a chave privada.
3. Configurar intent-filter HTTPS com host real.
4. Publicar Digital Asset Links em /.well-known/assetlinks.json.
5. Criar páginas fallback para instalação, privacidade e conteúdo web.
6. Testar adb shell pm verify-app-links, adb shell pm get-app-links e abrir links reais em Android 14/15 e aparelhos sem Google services.
7. Para iOS, publicar apple-app-site-association e implementar Universal Links no app iOS.

## Fontes oficiais e de referência
- Android App Links: https://developer.android.com/training/app-links
- Criar deep links: https://developer.android.com/training/app-links/create-deeplinks
- Associar domínio e assetlinks.json: https://developer.android.com/training/app-links/configure-assetlinks
- Firebase migration guide: https://firebase.google.com/support/guides/app-links-universal-links
- Firebase Dynamic Links shutdown: https://firebase.google.com/support/dynamic-links-faq
- Apple Universal Links: https://developer.apple.com/documentation/xcode/allowing-apps-and-websites-to-link-to-your-content
- Android Sharesheet: https://developer.android.com/training/sharing/send
