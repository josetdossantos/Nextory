# NEXORA — Diagnóstico DRM somente leitura

## Objetivo
Exibir informações de diagnóstico do framework Android MediaDrm e, quando disponível, do plugin Widevine no próprio aparelho. A primeira implementação é deliberadamente somente de leitura.

## Dados consultados
- Disponibilidade do UUID oficial do Widevine.
- Fabricante do plugin DRM (vendor).
- Versão e descrição informadas pelo plugin.
- Nível de segurança informado pelo plugin (por exemplo, L1 ou L3), quando a propriedade estiver disponível.

A ausência de uma propriedade é registrada como indisponível; não é inferida nem tratada como defeito automaticamente.

## Limites e garantias
- Não abre sessões DRM.
- Não solicita desafios ou provisionamento.
- Não solicita, lê, exporta, restaura ou altera chaves.
- Não solicita licenças de conteúdo.
- Não redefine nem apaga licenças DRM.
- Não altera certificação, bootloader, integridade do sistema ou estado de segurança do dispositivo.
- A consulta é executada sob a política explícita do NEXORA Permission Manager e registrada na auditoria local.

A consulta às propriedades depende do fabricante, da versão do Android e da implementação do plugin. Um campo ausente não prova falha de Widevine nem explica, por si só, problemas de reprodução.

## Teste no aparelho de referência
Alvo inicial: Motorola Moto G04s XT2421-6, Android 14. A compilação CI não substitui a execução física. Registrar fabricante/modelo/API, resultado retornado e versão do WebView/firmware informada pelo usuário, sem coletar identificadores exclusivos ou segredos.

## Como executar
1. Abrir NEXORA.
2. Na seção NEXORA ANDROID, selecionar **Diagnóstico DRM (somente leitura)**.
3. Copiar o relatório exibido para a auditoria do projeto, removendo dados pessoais antes de compartilhar.
4. Não executar redefinição DRM como etapa automática de diagnóstico.
