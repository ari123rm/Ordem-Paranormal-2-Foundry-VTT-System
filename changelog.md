# Changelog

Todas as alterações notáveis deste projeto serão documentadas neste arquivo.

## [0.1.2] - 2026-12-26
### Adicionado
- Botão compacto (apenas ícone) para **enviar qualquer informação ao chat** nas tabelas de **Perícias**, **Ferramentas** e **Desafios** dos Pontos de Interesse.
- Suporte nativo a **arrastar e soltar links `@UUID`** do Foundry diretamente no texto de Perícias, Ferramentas e Desafios (clicáveis tanto no POI quanto no chat).
- Botão de **dado** ao lado de cada **DT** nas Perícias do POI para solicitar o teste no chat aos jogadores; ao rolar, o card exibe claramente **`PASSOU · DT X`** ou **`FALHOU · DT X`**.

### Corrigido
- Alinhamento do `<select>` de perícias no modo edição dos POIs e wrapper `<form>` em `PoiJournalSheet`.

## [0.1.1] - 2026-12-26
### Adicionado
- Suporte nativo a **Equipamentos / Ferramentas** nos Pontos de Interesse (`type: "poi"`), com tabela azul fiel ao livro (**FERRAMENTAS**).
- Drag & drop de itens da barra lateral (exibindo ícone e nome clicável) e de Handouts (`JournalEntry` / `JournalEntryPage`) ou Áudios (`PlaylistSound`).
- Ações em 1 clique no modo leitura: **Enviar ao Chat**, **Abrir**, **Mostrar aos Jogadores** e **Tocar/Parar Áudio**.

## [0.1.0] - 2026-12-25
### Adicionado
- Motor de regras do Playtest Gamma v1.0 (rolagens, Pavor, RD, Lesões, Traumas, Falhas Críticas, Condições e 3 fases de combate).
- Fichas redesenhadas com modo Uso/Edição, Ativações (Activities), Alcance/Alvo/Área/Duração e templates no mapa.
- Ficha de Ameaça (`ameaca`) com sidebar de arte completa e token separados (estilo D&D 5e), fases de combate e ações.
- `Presença Aterradora` e `Ação de Algoz (Perseguição)` convertidas em habilidades de compêndio com suporte a DT fixa, NEX imune e tabela automática.
- Compêndios de Equipamentos, Habilidades, Perfis e Tabelas de Rolagem em JSON + compatibilidade com módulos (Dice So Nice, Bar Brawl, ActiveEffects e socket nativo).

## [0.0.8] - 2026-09-05
### Modificado
- Light mode
- Tabela de falha crítica

## [0.0.7] - 2026-09-05
### Corrigido
- Pericia Atributo aptidão não abre modal

## [0.0.7] - 2026-09-05
### Corrigido
- Usar chatmessage para compatibilidade com modulos

## [0.0.5] - 2026-09-05
### Modificado
- Estilização do chat com injeção direta de CSS modular.
- Ocultação inteligente da caixa branca nativa do Foundry.
