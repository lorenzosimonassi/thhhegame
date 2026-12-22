# Análise de carreiras: 22/12/2026

Estado avaliado: commit `1e78321`. É a primeira análise do projeto, então não há números anteriores para comparar.

**Como reproduzir** (Git Bash, cerca de 3 min 15 s nesta máquina):

```
SIMULAR=1 npx vitest run scripts/simulacao/carreiras.test.ts
```

No PowerShell: `$env:SIMULAR=1; npx vitest run scripts/simulacao/carreiras.test.ts; Remove-Item Env:SIMULAR`

A simulação grava `scripts/simulacao/resultado.json` (todas as métricas citadas aqui) e `scripts/simulacao/historias.txt` (as 6 carreiras ano a ano). Rodei duas vezes seguidas e os dois arquivos saíram idênticos. Depois corrigi só o bot `x-provocador` e rodei de novo: nenhum número dos outros bots mudou.

## 1. Veredito

O jogo tem bons textos e boa variedade de propostas, mas hoje a melhor forma de "vencer" é nunca sair do NXT, o que contradiz a fantasia que ele vende. No main roster, a sorte do desenvolvimento pesa muito mais que o estilo de jogo, e a tela não avisa que popularidade quase não vale nada perto de OVR. A segunda metade da carreira se arrasta e, no fim, o jogo não mostra as escolhas que você fez, então falta a história para contar.

## 2. Método e limites

- 8.800 carreiras: 11 bots × 4 arquétipos × seeds 1 a 200. As médias "gerais" usam só os 7 bots pedidos (5.600 carreiras). Os 4 bots `x-` são extras, criados para testar suspeitas.
- **Amostra efetiva: 200 seeds, não 800 por bot.** Os arquétipos usam as mesmas seeds e geram carreiras quase iguais. O erro padrão (±) é calculado por seed.
- A média geral é puxada pelo `sempre-recusa`, que fica 38 anos no NXT. Para o jogador comum, olhe a linha de cada bot.
- "Evento marcante" é definição minha: cinturão ganho ou perdido, troca de show, maleta, cash-in, lesão, luta especial, virada, dupla, traição, facção, vitória em Rumble ou torneio.
- **O que os bots não conseguem ver.** Na luta pelo título a tela mostra "?" no lado de aceitar, e os bots supõem 50%. Com isso, `cauteloso` e `x-so-ovr` recusam todas as lutas especiais. É efeito da suposição, não prova de que recusar seja o certo.
- O custo de uma lesão que vem de "O corpo cobra: lesão" também não aparece na tela. Os bots contam zero, como um jogador novo contaria.
- O `otimizador` soma OVR e POP com peso igual, porque a tela não diz quanto cada um vale.
- Bots não se divertem. Tudo sobre tédio e vontade de continuar é opinião minha até alguém jogar.

## 3. Resultados por bot (fato medido)

| Bot | Títulos (±) | Fora do NXT | Mundiais | Hall da Fama | Sem título | Ápice | Anos no NXT |
|---|---|---|---|---|---|---|---|
| aleatorio | 14,50 ±1,03 | 7,24 | 1,74 | 33,6% | 16,0% | 85,2 | 9,2 |
| sempre-aceita | 9,76 ±0,86 | 9,08 | 2,44 | 29,5% | 26,8% | 85,0 | 4,0 |
| **sempre-recusa** | **39,13 ±1,06** | 0 | 0 | **88,0%** | 0% | 84,8 | 38,0 |
| otimizador | 6,51 ±0,64 | 5,97 | 1,67 | 21,4% | 30,0% | 83,6 | 4,0 |
| cauteloso | 11,95 ±0,89 | 11,44 | 2,65 | 33,3% | 20,6% | 86,3 | 3,9 |
| caotico | 23,09 ±1,19 | 6,71 | 2,04 | 58,9% | 7,0% | 86,1 | 16,0 |
| cacador | 5,96 ±0,63 | 5,49 | 2,50 | 26,1% | 35,9% | 83,8 | 4,0 |
| x-so-ovr (ignora POP) | 17,85 ±1,06 | 14,41 | 4,15 | 46,1% | 8,0% | 87,9 | 7,0 |
| x-provocador (cacador que provoca o campeão) | 5,60 ±0,56 | 4,25 | 2,12 | 29,0% | 37,3% | 82,2 | 4,9 |
| x-duplista (foco em duplas) | 10,20 ±0,84 | 9,10 | 0,86 | 21,0% | 20,3% | 83,0 | 4,3 |
| **x-eterno-nxt** (recusa subir) | **45,69 ±1,13** | 0 | 0 | **91,3%** | 0,5% | 87,3 | 38,0 |

**De onde vem a diferença entre carreiras** (parte da variância):

| Métrica | Estratégia | Seed | Resto |
|---|---|---|---|
| Títulos, 7 bots | 41,3% | 31,3% | 27,4% |
| Títulos fora do NXT, sem o sempre-recusa | 3,8% | 60,5% | 35,7% |
| Mundiais, sem o sempre-recusa | 0,8% | 57,9% | 41,4% |
| Ápice de OVR, 7 bots | 2,2% | 71,7% | 26,1% |

**Curva por idade** (7 bots; as duas últimas colunas são só do `otimizador`):

| Idade | OVR | POP | Títulos/ano | Anos com evento | Títulos/ano (otim.) | Eventos (otim.) |
|---|---|---|---|---|---|---|
| 23-27 | 71,6 | 37,6 | 0,214 | 44,5% | 0,136 | 43,4% |
| 28-33 | 82,0 | 69,5 | 0,634 | 55,8% | 0,288 | 39,4% |
| 34-39 | 81,5 | 84,1 | 0,696 | 59,9% | 0,362 | 44,0% |
| 40-45 | 77,1 | 85,7 | 0,499 | 50,3% | 0,191 | 33,3% |
| 46-52 | 72,8 | 84,6 | 0,301 | 40,3% | 0,074 | 25,4% |
| 53-60 | 69,1 | 82,6 | 0,212 | 35,0% | 0,033 | 24,0% |

**Distribuições gerais.** Títulos: 10% das carreiras têm 0, a mediana é 10, 10% têm 44 ou mais, o máximo é 71. Ápice: p10 77, mediana 85, p90 93, máximo 99. Hall da Fama: 41,5%. Maior seca média: 19,7 anos sem título nem cinturão na mão, 26,1 anos no mesmo show e 7,6 anos sem evento marcante (máximo 35).

## 4. O que já funciona

1. **Variedade de propostas.** Quem sobe ao main roster vê cerca de 27 tipos diferentes em 38 anos (`otimizador` 27,2; `sempre-aceita` 27,2). Fora o NXT, nenhum tipo domina: no `otimizador`, o mais comum tem 5,1%.
2. **O foco da temporada cumpre o que promete.** `cacador` contra `otimizador`, na mesma seed: +0,82 ±0,15 mundiais, sem ganho no total de títulos (−0,55 ±0,31). É uma troca de verdade. (O `cacador` também aceita sempre luta por título, maleta, Rumble e torneio, então o ganho não é só do foco.) O foco em duplas também funciona: 7,00 títulos de duplas contra 0,94.
3. **Provocar o campeão gera espetáculo sem virar trapaça.** As lutas especiais sobem de 1,32 para 4,08 por carreira em relação ao `cacador`. Os mundiais não aumentam (−0,38 ±0,31), e o preço é real: perder a proposta do ano custa 1,53 ±0,39 de ápice. A provocação dá certo em 48,4% das vezes.
4. **A promessa do Royal Rumble é cumprida.** Em 93,5% das 185 vitórias a proposta seguinte foi uma luta por título. Nos outros 6,5% o jogador já tinha ganhado o Mundial na mesma temporada.
5. **As carreiras são diferentes entre si.** Há ápice de 65 e de 99, e chegar a 95+ é raro (7,4%).
6. **Opinião:** os textos têm voz própria. "Ele cospe na sua mão estendida" e "Perde para o famoso e vira meme" são ótimos.

## 5. Problemas, do mais grave ao menor

### P1. Ficar no NXT para sempre é a estratégia dominante
- **Dado:** `x-eterno-nxt` faz 45,69 títulos e entra no Hall da Fama em 91,3% das carreiras sem nunca ganhar um Mundial. O `otimizador`, que sobe, faz 6,51 e 21,4%. Recusar tudo dá mais títulos que os outros seis bots em 77% das seeds. O NXT rende 0,83 título por ano, contra 0,28 no SmackDown e 0,21 no Raw. Das carreiras no Hall, 78,6% têm 20 ou mais reinados (número inflado pelo `sempre-recusa`).
- **Exemplo:** seed 169 (caotico, powerhouse): ápice 96, 50 títulos, 34 anos no NXT, um único Mundial, aos 58.
- **Por que prejudica:** o território de base vira o melhor lugar do jogo. Ninguém sonha em ser o eterno campeão da base.
- **Onde:** a convocação pode ser recusada sem limite (`src/game/proposals.ts:437-451` e `1007-1019`). O Hall conta todo reinado igual (`src/game/engine.ts:884-896`). O elenco do NXT é fixo e fraco: o melhor tem OVR 78, contra 96 no Raw.

### P2. Popularidade é uma armadilha que a tela não explica
- **Dado:** `x-so-ovr`, que praticamente ignora POP, faz +2,48 ±0,40 mundiais e +8,44 ±0,81 títulos fora do NXT sobre o `otimizador`, que dá o mesmo peso aos dois. O `otimizador` faz menos títulos que o cara ou coroa (6,51 contra 14,50); boa parte disso é o tempo de NXT, mas fora dele também não ganha (−1,27 ±0,69). A partir dos 30 anos, 33,6% das temporadas terminam com POP 95 ou mais.
- **Exemplo:** seed 173 (cacador, brawler): aos 50 anos, POP 100, OVR 52, último do SmackDown (#30), zero título na carreira.
- **Por que prejudica:** os chips "+5 OVR" e "+5 POP" têm o mesmo tamanho na tela, mas na disputa por cinturões 1 OVR vale 12,5 POP. E o ídolo do público no fundo do card é o contrário do wrestling, onde a torcida empurra gente para o topo.
- **Onde:** `src/game/world.ts:71-73` (peso 0,08); `src/game/engine.ts:702` (a volta ao meio é fraca); `src/components/career/proposal-tile.tsx:25-46`.

### P3. No main roster, o estilo de jogo muda pouco e o arquétipo quase nada
- **Dado:** tirando o `sempre-recusa`, a estratégia explica 3,8% da variância de títulos fora do NXT e 0,8% dos mundiais. Entre arquétipos, os títulos vão de 15,79 a 15,90 e o Hall de 41,4% a 41,7%. Na criação, pôr os 30 pontos em carisma ou zero em carisma muda o Hall do `otimizador` de 20% para 23,5% a 24%.
- **Ressalva:** a escolha pode pesar, como o P2 mostra. O problema é que só pesa para quem descobre uma regra que a tela não conta. O arquétipo muda a luta especial (vitória de 38,6% do powerhouse a 43,8% do brawler), mas ela é rara demais para afetar a carreira.
- **Por que prejudica:** a primeira decisão do jogo é quase só estética.
- **Onde:** `src/game/engine.ts:654-666` (fora da luta especial, os atributos de ringue entram só na taxa de vitórias) e `671` (a disputa usa só OVR e POP). As vitórias só alimentam contadores, então o bônus de amigos "+% de vitórias" (`src/game/relations.ts:137`) não muda nenhum título.

### P4. A segunda metade da carreira se arrasta
- **Dado:** no `otimizador`, 83,1% das carreiras não ganham nada depois dos 45, e quem já foi campeão passa em média 20,6 anos jogando depois do último título. Dos 53 aos 60 há evento marcante em só 24% dos anos.
- **Exemplo:** seed 151 (otimizador, powerhouse): último título aos 43, depois 17 cliques até os 60. Seed 35 (cauteloso, powerhouse): 35 anos seguidos sem evento marcante.
- **Por que prejudica:** o jogador assiste a uma queda sem objetivo novo e não pode encerrar no auge.
- **Onde:** `src/game/data.ts:212` (aposentadoria fixa aos 60) e `src/game/development.ts:25-39`.

### P5. A história some
- **Dado (código):** cada ano guarda a decisão e os momentos de cinturão (`src/game/engine.ts:736-747`), mas nenhuma tela lê `entry.decision` nem os `titleEvents` do histórico. O botão "VER A LINHA DO TEMPO", no legado, leva a uma lista com show, OVR, vitórias e cinturões, sem nenhuma decisão. A carreira média tem 1,5 notícia em 38 anos.
- **Por que prejudica (opinião):** o prêmio de um simulador de carreira é contar a história para alguém. Aqui ela é gerada e descartada.
- **Onde:** `src/components/career/timeline-tile.tsx` e `src/components/career/legacy-dialog.tsx`.

### P6. Cinturão troca de mão como ioiô
- **Dado:** a mediana de um reinado é 115 dias, e só 4,0% dos reinados mundiais chegam a um ano (5,8% entre quem tem ápice de 95+). Em 46,1% dos anos com conquista, o jogador termina o ano sem cinturão. Quando vence a luta especial, isso sobe para 65,7%.
- **Exemplo:** seed 84 (sempre-aceita, powerhouse): 70 títulos e 33 mundiais, #1 do show dos 28 aos 50 anos. Aos 57 ganhou três vezes e perdeu duas o mesmo Mundial. O recorde reconhecido pela WWE é 17 mundiais (conhecimento externo, não medido aqui).
- **Por que prejudica:** a luta de 30 segundos é o melhor momento do jogo, e o prêmio costuma evaporar na mesma tela. Reinado longo, estilo Roman Reigns, praticamente não existe.
- **Onde:** `src/game/engine.ts:507-510` (teto de 80% por etapa, seis etapas por ano).

### P7. Os momentos mais wrestling quase não aparecem
- **Dado:** o Money in the Bank é oferecido em 43,4% das carreiras do `otimizador` e só 14,1% ganham a maleta (17,3% aceitando tudo). O Rumble aparece em 44,4%. Quem aceita tudo joga 1,32 luta especial por carreira. No `otimizador`, o motim na facção aparece em 1,5% das carreiras e "vaias" em 3,8%.
- **Por que prejudica:** cash-in, entrada e narração são o conteúdo mais caro do jogo, e a maioria mal vai ver.
- **Onde:** `src/game/proposals.ts:1004`, `1050`, `1054`, `1059`, `1076` (pesos) e `465-482` (chance da maleta). No Raw, o 15º do ranking já tem OVR 84, quase a mediana de ápice (85).

### P8. Mais da metade das propostas tem resposta óbvia
- **Dado:** em 57,8% das escolhas, um lado é igual ou melhor em OVR e em POP esperados. Em 52,7%, esse lado é aceitar. Promo, treino, move set, música, rivalidade e draft são sempre assim.
- **Ressalva:** é valor esperado. Alguém pode preferir o lado de menor risco, e o texto também influencia. Só um jogador confirma se clica sem ler.
- **Onde:** os números de cada proposta em `src/game/proposals.ts:107-919`.

### P9. Mundo congelado
- **Dado:** nas carreiras com 20 ou mais trocas de cinturão, 5 adversários concentram 68,6% delas. O elenco não envelhece nem se aposenta.
- **Exemplo:** seed 84: aos 60 anos, em 2063, você ainda disputa cinturão com Cody Rhodes e Randy Orton.
- **Observação:** o congelamento é decisão de design, com teste próprio. A minha crítica é ao efeito: ninguém passa a tocha para ninguém.
- **Onde:** `src/game/world.ts:1-30`.

### P10. Detalhes que quebram a confiança
- **Lesão sem preço na tela:** 36% das lesões vêm de desfechos que não mostram número e custam em média −3,1 OVR (`src/game/proposals.ts:360`, `368`, `762`, `818`).
- **Fisioterapia:** promete menos risco de lesão por 3 anos, mas só reduz a frequência das propostas de lesão e cirurgia (`src/game/proposals.ts:1021`, `1049`, `1067`). A chance de 30% da agenda cheia continua igual.
- **"Seu primeiro filho" duas vezes:** acontece em 2,3% das carreiras, e em 5,4% ele nasce depois dos 50. Somando pai doente e casamento, 6,3% repetem um desses momentos únicos (`src/game/proposals.ts:237-273`).
- **Heel e face quase sem efeito:** muda a reação na luta, o texto da proposta de virada e 10 pontos na chance de trair (`src/game/proposals.ts:1167`).

## 6. As seis carreiras, lidas como jogador (opinião)

| Carreira | Seed e bot | Resumo | Onde prende | Onde eu clicaria sem ler |
|---|---|---|---|---|
| Melhor | 84, sempre-aceita, powerhouse | 70 títulos, 33 mundiais, ápice 99 aos 31 | A subida dos 23 aos 27: suco, estreia forte, primeiro Mundial | Dos 30 em diante. #1, POP 100, ganha e perde o mesmo cinturão todo ano |
| Pior | 173, cacador, brawler | 0 título, ápice 65 aos 23 | A tragédia inicial tem graça: dieta errada, treino exagerado, silêncio na estreia | Dos 28 aos 60: último do show, sem nenhuma saída |
| Mediana | 49, sempre-recusa, high-flyer | 16 títulos, todos no NXT | A rivalidade acidental com Zilla Fatu pelo NXT Championship | Convocação recusada de 5 em 5 anos, sete tipos de proposta em rodízio |
| Mais monótona | 35, cauteloso, powerhouse | 0 título, 35 anos sem evento | Quase nada | Quase tudo. Primeiro filho aos 49 |
| Mais caótica | 169, caotico, powerhouse | 50 títulos, evento todo ano | Subir ao SmackDown aos 56 e ser campeão mundial aos 58 é a melhor história das seis | Dos 23 aos 55, provocar alguém do NXT ano sim, ano não |
| Aleatória | 151, otimizador, powerhouse | 9 títulos, 0 Mundial, ápice 87 | Sete vezes campeão Intercontinental, perde para Roman Reigns aos 47 | Dos 48 aos 60 |

A história da seed 169 é ótima, mas o jogo não a conta: o legado mostraria "50 reinados", não "subiu ao main roster aos 56 e virou campeão mundial dois anos depois".

## 7. O que falta: ideias novas

1. **Última temporada.** A partir dos 40, você pode anunciar a aposentadoria e escolher o último adversário. Perder para um jovem rende legado, como manda a tradição do "sair de costas".
2. **Rivalidade em capítulos.** Provocação, ataque, estipulação (gaiola, escada, "I Quit") e revanche em 2 ou 3 anos seguidos, com placar entre vocês.
3. **Calendário fixo de grandes eventos.** Rumble, WrestleMania e Money in the Bank existem todo ano. A pergunta deixa de ser se aparecem e vira em que posição você chega.
4. **Movimento da torcida.** Com POP muito alta e OVR médio, o público exige a sua chance, como no "Yes Movement". Resolve o ídolo no fundo do card.
5. **Nova geração.** Seu pupilo sobe, vira campeão e um dia te desafia. Dá função ao veterano sem envelhecer o elenco inteiro.

## 8. Top 5 melhorias

As metas são propostas minhas, para conferir rodando a mesma simulação.

| # | Melhoria | Esforço | Métrica que deve mudar |
|---|---|---|---|
| 1 | Limitar o NXT: a segunda recusa vira subida obrigatória, e título do NXT não conta (ou conta pouco) para os 20 reinados do Hall | P | Hall do `x-eterno-nxt`: de 91,3% para menos de 15%. Seeds vencidas pelo `sempre-recusa`: de 77% para menos de 20% |
| 2 | Fazer POP valer: popularidade alta abre luta por título, e ela cai mais rápido sem novidade. Explicar o peso na tela | M | Vantagem do `x-so-ovr` fora do NXT: de +8,44 para menos de +3. Temporadas com POP 95+: de 33,6% para menos de 10% |
| 3 | Contar a história: decisão do ano na linha do tempo e "5 momentos da carreira" no legado | M | A simulação não mede. Teste com jogadores: conseguem contar a carreira em 3 frases? |
| 4 | Reinados mais longos e menos numerosos, com proteção depois da luta especial, e marcas do Hall reajustadas | M | Mundiais de um ano ou mais: de 4,0% para 15% a 20%. Vitória na luta especial que termina o ano sem cinturão: de 65,7% para menos de 30% |
| 5 | Final de carreira com escolha: aposentadoria a partir dos 40 e última rivalidade | M | Anos jogados após o último título (`otimizador`): de 20,6 para menos de 8. Eventos dos 53 aos 60: de 24% para mais de 45% |

**Consertos rápidos fora do top 5 (P cada):** mostrar o custo provável da lesão, marcar os momentos de família como únicos e aumentar o peso de Money in the Bank e Rumble.

## 9. O que só um jogador real confirma

- Se a resposta óbvia do P8 é percebida como óbvia, ou se o texto faz escolher diferente.
- Se 38 decisões cansam, e em que idade.
- Se o "?" na luta especial gera suspense ou frustração.
- Se ficar no NXT seria descoberto sozinho. A convocação oferece bastante POP, e isso pode bastar para quase todos aceitarem.

## 10. Depois das melhorias (mesmo dia, mesmas 200 seeds)

As seções 1 a 9 descrevem o jogo antes das mudanças; os números delas estão em `scripts/simulacao/resultado-antes.json`. O `resultado.json` agora traz os números de depois.

| Métrica | Antes | Meta | Depois |
|---|---|---|---|
| Seeds vencidas pelo `sempre-recusa` | 77% | < 20% | 5,6% |
| Hall do `sempre-recusa` | 88,0% | – | 13,1% |
| Hall do `x-eterno-nxt` | 91,3% | < 15% | 41% (a meta perdeu o sentido: ele agora sobe aos 6 anos de NXT e faz carreira no main roster, 36,5% no `otimizador`) |
| Vantagem do `x-so-ovr` sobre o `otimizador`, fora do NXT | +8,44 | < +3 | +5,01 ±0,74 (**não atingida**) |
| A mesma vantagem sobre o `x-informado`, que usa a troca mostrada na tela (3 POP = 1 OVR) | – | – | +0,26 ±0,69 |
| Temporadas com POP 95+ (30 anos em diante) | 33,6% | < 10% | 4,5% |
| Reinados mundiais de um ano ou mais | 4,0% | 15% a 20% | 21,4% |
| Vence a luta especial e termina o ano sem cinturão | 65,7% | < 30% | 0% |
| Anos após o último título, `otimizador` até os 60 | 20,6 | < 8 | 10,1 |
| Os mesmos anos, com aposentadoria antecipada (`x-aposenta`) | – | < 8 | 4,0 |
| Anos com evento, dos 53 aos 60 (`otimizador`) | 24% | > 45% | 45,6% (a última luta e o clamor passaram a contar como evento) |

Continua em aberto: a sorte ainda decide muito (a estratégia explica 3,6% da variância de títulos fora do NXT, contra 3,8% antes), e 53,5% das propostas ainda têm resposta óbvia.
