// Perguntas do Desafio do dia e o começo do dicionário de respostas.
// O dicionário não precisa ter tudo: resposta que não está aqui é conferida pelo Claude
// e entra no dicionário sozinha. Aqui ficam as mais comuns, para o site não precisar
// perguntar ao Claude toda hora.
//
// Cada linha de resposta: nome em inglês / nome em português | fama | outros jeitos de escrever
// - O nome em português é opcional (sem " / ", vale o mesmo nome nas duas línguas).
// - Fama: 5 = quase todo mundo lembra, 1 = só quem é fã ou especialista.
//   Enquanto pouca gente jogou, a fama é o palpite de quantos pontos a resposta vale.
// - Acento, maiúscula, "The" no começo e o que está entre parênteses não precisam de
//   outro jeito de escrever: isso já é aceito sozinho.
//
// Depois de mudar este arquivo: node supabase/desafio/gerar.mjs
// e rode o supabase/04_desafio_perguntas.sql no SQL Editor do Supabase.

export const PROMPTS = [
  {
    id: 'instrumento-cordas',
    en: 'A string instrument',
    pt: 'Um instrumento de cordas',
    answers: `
Guitar / Guitarra | 5 | electric guitar | guitarra eletrica
Acoustic guitar / Violão | 5 | classical guitar | violao de nylon | violao de aco
Bass / Baixo | 5 | bass guitar | contrabaixo eletrico | baixo eletrico
Violin / Violino | 5 | rabeca
Cello / Violoncelo | 4 | violoncello
Double bass / Contrabaixo acústico | 3 | upright bass | contrabaixo
Harp / Harpa | 4
Ukulele | 4
Cavaquinho | 3 | cavaco
Viola caipira | 3 | viola de dez cordas
Viola / Viola de arco | 3
Banjo | 4
Mandolin / Bandolim | 3
Sitar / Cítara indiana | 3
Berimbau | 3
Bouzouki | 2
Balalaika | 2
Lute / Alaúde | 2
Charango | 2
Koto | 1
Shamisen | 1
Zither / Cítara | 1
`,
  },
  {
    id: 'musica-com-cor',
    en: 'A song with a color in its title',
    pt: 'Uma música com uma cor no título',
    answers: `
Purple Rain (Prince) | 5
Yellow (Coldplay) | 5
Back in Black (AC/DC) | 5
Yellow Submarine (The Beatles) | 5
Paint It Black (The Rolling Stones) | 4
Blue (Da Ba Dee) (Eiffel 65) | 4 | blue da ba dee
Black or White (Michael Jackson) | 4
Purple Haze (Jimi Hendrix) | 4
Black Hole Sun (Soundgarden) | 4
White Christmas (Bing Crosby) | 4
Azul da Cor do Mar (Tim Maia) | 4
Céu Azul (Charlie Brown Jr.) | 4
Red Red Wine (UB40) | 3
Lady in Red (Chris de Burgh) | 3
Blue Suede Shoes (Elvis Presley) | 3
Nights in White Satin (The Moody Blues) | 3
Blue Monday (New Order) | 3
Black Dog (Led Zeppelin) | 3
Red (Taylor Swift) | 3
Amarelo (Emicida) | 3
Azul (Djavan) | 3
Cor de Rosa Choque (Rita Lee) | 3
Preta Pretinha (Novos Baianos) | 3
A Whiter Shade of Pale (Procol Harum) | 3 | whiter shade of pale
Golden Brown (The Stranglers) | 2
Pretty in Pink (The Psychedelic Furs) | 2
Blue Jeans (Lana Del Rey) | 2
Green Light (Lorde) | 2
`,
  },
  {
    id: 'banda-brasileira-80',
    en: 'A Brazilian band from the 1980s',
    pt: 'Uma banda brasileira dos anos 80',
    answers: `
Legião Urbana | 5 | legiao
Titãs | 5 | titas
Os Paralamas do Sucesso | 5 | paralamas
Barão Vermelho | 4
Ultraje a Rigor | 4 | ultraje
RPM | 4
Engenheiros do Hawaii | 4 | engenheiros do havai | engenheiros
Capital Inicial | 4
Kid Abelha | 4 | kid abelha e os abobora selvagens
Blitz | 4
Plebe Rude | 3
Ira! | 3 | ira
Camisa de Vênus | 3
Biquini Cavadão | 3 | biquini
Sepultura | 3
Nenhum de Nós | 3
Ratos de Porão | 2
Os Replicantes | 2
Inimigos do Rei | 2
Metrô | 2
Uns e Outros | 2
Hojerizah | 1
Golpe de Estado | 1
Garotos Podres | 1
`,
  },
  {
    id: 'genero-musical',
    en: 'A music genre',
    pt: 'Um gênero musical',
    answers: `
Rock | 5 | rock and roll | rock n roll
Pop | 5
Samba | 5
Funk | 5 | funk carioca | baile funk
Sertanejo | 5 | sertanejo universitario
Jazz | 5
Hip hop | 5 | rap | hip-hop
MPB | 4 | musica popular brasileira
Forró | 4
Pagode | 4
Reggae | 4
Blues | 4
Bossa nova | 4
Electronic / Eletrônica | 4 | musica eletronica | edm | electronic music
Heavy metal | 4 | metal
Classical / Música clássica | 4 | classica | musica erudita | erudita
Country | 4
Punk | 4 | punk rock
Axé | 3
Soul | 3
R&B | 3 | rnb | rhythm and blues
Reggaeton | 3
K-pop | 3 | kpop
Gospel | 3
Trap | 3
Indie | 3 | indie rock
Grunge | 3
Disco | 3
Techno | 3
House | 3
Salsa | 3
Tango | 3
Flamenco | 3
Frevo | 2
Choro | 2 | chorinho
Maracatu | 2
Baião | 2
Ska | 2
Lo-fi | 2 | lofi
Emo | 2
Bachata | 2
Fado | 2
Brega | 2
Piseiro | 2 | pisadinha
Arrocha | 2
Drum and bass | 2
Dubstep | 2
Tecnobrega | 1
Shoegaze | 1
Vaporwave | 1
Math rock | 1
Trip hop | 1
Bluegrass | 1
`,
  },
  {
    id: 'cantor-nome-unico',
    en: 'A singer known by a single name',
    pt: 'Um cantor ou cantora conhecido por um nome só',
    answers: `
Madonna | 5
Beyoncé | 5
Rihanna | 5
Adele | 5
Shakira | 5
Anitta | 5
Prince | 4
Cher | 4
Sting | 4
Bono | 4
Drake | 4
Eminem | 4
Sia | 4
Ludmilla | 4
Djavan | 4
Xuxa | 3
Björk | 3
Enya | 3
Seal | 3
Lorde | 3
Usher | 3
Rosalía | 3
Kesha | 3
Lizzo | 3
Halsey | 3
Iza | 3
Pitty | 3
Simone | 3
Dido | 2
Moby | 2
Liniker | 2
Selena | 2
Yanni | 1
`,
  },
  {
    id: 'musica-chuva',
    en: 'A song about rain',
    pt: 'Uma música sobre chuva',
    answers: `
Have You Ever Seen the Rain (Creedence Clearwater Revival) | 5 | have you ever seen the rain
November Rain (Guns N' Roses) | 5
Singin' in the Rain (Gene Kelly) | 4 | singing in the rain | cantando na chuva
Umbrella (Rihanna) | 4
Set Fire to the Rain (Adele) | 4
Rain on Me (Lady Gaga, Ariana Grande) | 4
Chove Chuva (Jorge Ben Jor) | 4
Águas de Março (Tom Jobim) | 4
Here Comes the Rain Again (Eurythmics) | 3
Raindrops Keep Fallin' on My Head (B. J. Thomas) | 3 | raindrops keep falling on my head
Chuva de Prata (Gal Costa) | 3
Rain (The Beatles) | 2
Who'll Stop the Rain (Creedence Clearwater Revival) | 2
Rhythm of the Rain (The Cascades) | 2
Kiss the Rain (Yiruma) | 2
`,
  },
  {
    id: 'guitarrista-famoso',
    en: 'A famous guitarist',
    pt: 'Um guitarrista famoso ou uma guitarrista famosa',
    answers: `
Jimi Hendrix | 5 | hendrix
Slash | 5
Eric Clapton | 5 | clapton
Jimmy Page | 4
Eddie Van Halen | 4 | van halen
B. B. King | 4 | bb king
Kurt Cobain | 4
Brian May | 4
Carlos Santana | 4 | santana
David Gilmour | 4
Keith Richards | 4
Angus Young | 4
Chuck Berry | 4
Stevie Ray Vaughan | 3 | srv
John Mayer | 3
Joe Satriani | 3
Steve Vai | 3
Tom Morello | 3
John Frusciante | 3
Kirk Hammett | 3
Mark Knopfler | 3
Ritchie Blackmore | 3
Tony Iommi | 3
George Harrison | 3
The Edge | 3
Jack White | 3
Kiko Loureiro | 3
Andreas Kisser | 3
Pepeu Gomes | 2
Edgard Scandurra | 2
Yngwie Malmsteen | 2
Zakk Wylde | 2
Dimebag Darrell | 2
Johnny Marr | 2
Mateus Asato | 2
Django Reinhardt | 2
Paco de Lucía | 2
Yamandu Costa | 2
Baden Powell | 2
Sister Rosetta Tharpe | 1 | rosetta tharpe
Wes Montgomery | 1
Tosin Abasi | 1
`,
  },
  {
    id: 'filme-sobre-musica',
    en: 'A movie about music or musicians',
    pt: 'Um filme sobre música ou músicos',
    answers: `
Bohemian Rhapsody | 5
Whiplash | 4 | whiplash em busca da perfeicao
La La Land | 4 | la la land cantando estacoes
A Star Is Born / Nasce uma Estrela | 4
Rocketman | 4
Elvis | 4
School of Rock / Escola de Rock | 4
Coco / Viva: A Vida É uma Festa | 4 | viva
The Sound of Music / A Noviça Rebelde | 4
2 Filhos de Francisco | 4 | dois filhos de francisco
Mamma Mia! | 4
High School Musical | 4
Sing / Sing: Quem Canta Seus Males Espanta | 3
Walk the Line / Johnny & June | 3
Ray | 3
Amadeus | 3
8 Mile / 8 Mile: Rua das Ilusões | 3
Straight Outta Compton | 3
The Pianist / O Pianista | 3
Cazuza: O Tempo Não Para | 3 | cazuza
Pitch Perfect / A Escolha Perfeita | 3
Soul | 3
Once / Apenas uma Vez | 2
Begin Again / Mesmo se Nada Der Certo | 2
Sing Street | 2
Somos Tão Jovens | 2
Tim Maia | 2
Almost Famous / Quase Famosos | 2
Rock of Ages | 2
Yesterday | 2
`,
  },
  {
    id: 'musica-com-numero',
    en: 'A song with a number in its title',
    pt: 'Uma música com um número no título',
    answers: `
Seven Nation Army (The White Stripes) | 5
Summer of '69 (Bryan Adams) | 4 | summer of 69
7 Rings (Ariana Grande) | 4 | seven rings
Mambo No. 5 (Lou Bega) | 4 | mambo number 5 | mambo no 5
One More Time (Daft Punk) | 4
22 (Taylor Swift) | 3 | twenty two
99 Problems (Jay-Z) | 3
1999 (Prince) | 3
One (U2, Metallica) | 3
One Love (Bob Marley) | 3
9 to 5 (Dolly Parton) | 3 | nine to five
Eight Days a Week (The Beatles) | 3
Sete Vidas (Pitty) | 3
Dois Rios (Skank) | 3
50 Ways to Leave Your Lover (Paul Simon) | 2 | fifty ways to leave your lover
Two Princes (Spin Doctors) | 2
4 Minutes (Madonna) | 2 | four minutes
Três Lados (Skank) | 2
`,
  },
  {
    id: 'compositor-classico',
    en: 'A classical music composer',
    pt: 'Um compositor de música clássica',
    answers: `
Ludwig van Beethoven | 5 | beethoven
Wolfgang Amadeus Mozart | 5 | mozart
Johann Sebastian Bach | 5 | bach
Antonio Vivaldi | 4 | vivaldi
Frédéric Chopin | 4 | chopin
Pyotr Ilyich Tchaikovsky | 4 | tchaikovsky | tchaikovski | tchaikowsky
Claude Debussy | 3 | debussy
Richard Wagner | 3 | wagner
Johannes Brahms | 3 | brahms
George Frideric Handel | 3 | handel | haendel
Joseph Haydn | 3 | haydn
Franz Schubert | 3 | schubert
Franz Liszt | 3 | liszt
Johann Strauss II | 3 | strauss | johann strauss
Giuseppe Verdi | 3 | verdi
Giacomo Puccini | 3 | puccini
Heitor Villa-Lobos | 3 | villa lobos
Maurice Ravel | 3 | ravel
Igor Stravinsky | 3 | stravinsky
Sergei Rachmaninoff | 3 | rachmaninoff | rachmaninov
Niccolò Paganini | 3 | paganini
Carlos Gomes | 2
Gustav Mahler | 2 | mahler
Antonín Dvořák | 2 | dvorak
Edvard Grieg | 2 | grieg
Erik Satie | 2 | satie
Felix Mendelssohn | 2 | mendelssohn
Robert Schumann | 2 | schumann
Gioachino Rossini | 2 | rossini
Georges Bizet | 2 | bizet
Camille Saint-Saëns | 2 | saint saens
Sergei Prokofiev | 2 | prokofiev
Dmitri Shostakovich | 2 | shostakovich | chostakovitch
Johann Pachelbel | 2 | pachelbel
Philip Glass | 2
George Gershwin | 2 | gershwin
Chiquinha Gonzaga | 2
Claudio Monteverdi | 1 | monteverdi
Henry Purcell | 1 | purcell
Hildegard von Bingen | 1
Clara Schumann | 1
Ernesto Nazareth | 1
Jean Sibelius | 1 | sibelius
Béla Bartók | 1 | bartok
Gustav Holst | 1 | holst
Edward Elgar | 1 | elgar
`,
  },
  {
    id: 'animal-no-nome',
    en: 'A band or artist with an animal in their name',
    pt: 'Uma banda ou artista com um animal no nome',
    answers: `
Snoop Dogg | 4 | snoop dog
Arctic Monkeys | 4
Gorillaz | 4
Eagles | 4
Scorpions | 4
Cat Stevens | 3
Def Leppard | 3
The Animals | 3
Pato Fu | 3
Cage the Elephant | 3
Cachorro Grande | 2
Ratos de Porão | 2
Glass Animals | 2
Wolfmother | 2
Eagles of Death Metal | 2
Fleet Foxes | 1
Modest Mouse | 1
Grizzly Bear | 1
Panda Bear | 1
`,
  },
  {
    id: 'instrumento-sopro',
    en: 'A wind instrument',
    pt: 'Um instrumento de sopro',
    answers: `
Saxophone / Saxofone | 5 | sax
Flute / Flauta | 5 | flauta transversal | transverse flute
Trumpet / Trompete | 5
Clarinet / Clarinete | 4
Trombone | 4
Harmonica / Gaita | 4 | gaita de boca | harmonica de boca
Recorder / Flauta doce | 4
Tuba | 4
Oboe / Oboé | 3
Bassoon / Fagote | 3
French horn / Trompa | 3 | horn
Bagpipes / Gaita de foles | 3 | bagpipe
Pan flute / Flauta de pã | 3 | flauta de pan | panpipes
Accordion / Acordeão | 3 | sanfona | acordeom
Didgeridoo | 2
Piccolo / Flautim | 2
Ocarina | 2
Melodica / Escaleta | 2
Cornet / Corneta | 2
Fife / Pífano | 2 | pifano | pife
Euphonium / Bombardino | 1
Shakuhachi | 1
Bugle / Clarim | 1
Sousaphone / Sousafone | 1
`,
  },
  {
    id: 'festival-de-musica',
    en: 'A music festival',
    pt: 'Um festival de música',
    answers: `
Rock in Rio | 5
Lollapalooza | 5 | lolla
Woodstock | 5
Coachella | 5
Tomorrowland | 4
Glastonbury | 3
Primavera Sound | 3
The Town | 3
Ultra Music Festival | 3 | ultra
Festival de Parintins | 3 | parintins | festival folclorico de parintins
Burning Man | 3
Download Festival | 2
Wacken Open Air | 2 | wacken
Monsters of Rock | 2
Montreux Jazz Festival | 2 | montreux
Reading and Leeds | 2 | reading festival
João Rock | 2
Planeta Atlântida | 2
Villa Mix | 2
Bonnaroo | 2
Austin City Limits | 2
Hellfest | 2
Knotfest | 2
Sónar | 1
Coala Festival | 1
Fuji Rock | 1
Roskilde | 1
Afropunk | 1
`,
  },
  {
    id: 'album-anos-90',
    en: 'An album released in the 1990s',
    pt: 'Um álbum lançado nos anos 90',
    answers: `
Nevermind (Nirvana) | 5
Metallica (Black Album) (Metallica) | 4 | black album | album preto
Jagged Little Pill (Alanis Morissette) | 4
Dookie (Green Day) | 4
(What's the Story) Morning Glory? (Oasis) | 4 | whats the story morning glory | morning glory
Dangerous (Michael Jackson) | 4
...Baby One More Time (Britney Spears) | 4 | baby one more time
Mamonas Assassinas (Mamonas Assassinas) | 4
Sobrevivendo no Inferno (Racionais MC's) | 4
OK Computer (Radiohead) | 3
The Miseducation of Lauryn Hill (Lauryn Hill) | 3
Ten (Pearl Jam) | 3
Blood Sugar Sex Magik (Red Hot Chili Peppers) | 3
Achtung Baby (U2) | 3
Mellon Collie and the Infinite Sadness (The Smashing Pumpkins) | 3
Spice (Spice Girls) | 3
Rage Against the Machine (Rage Against the Machine) | 3
Ray of Light (Madonna) | 3
The Score (Fugees) | 3
Da Lama ao Caos (Chico Science & Nação Zumbi) | 3
Roots (Sepultura) | 3
Illmatic (Nas) | 2
The Chronic (Dr. Dre) | 2
Ready to Die (The Notorious B.I.G.) | 2
Siamese Dream (The Smashing Pumpkins) | 2
Weezer (Blue Album) (Weezer) | 2 | blue album
Chaos A.D. (Sepultura) | 2 | chaos ad
Calango (Skank) | 2
O Samba Poconé (Skank) | 2 | samba pocone
`,
  },
  {
    id: 'cantora-brasileira',
    en: 'A Brazilian female singer',
    pt: 'Uma cantora brasileira',
    answers: `
Anitta | 5
Ivete Sangalo | 5 | ivete
Marília Mendonça | 5
Marisa Monte | 4
Elis Regina | 4
Gal Costa | 4
Maria Bethânia | 4 | bethania
Rita Lee | 4
Ludmilla | 4
Claudia Leitte | 4
Sandy | 4
Daniela Mercury | 4
Luísa Sonza | 4
Iza | 3
Pitty | 3
Cássia Eller | 3
Elza Soares | 3
Clara Nunes | 3
Paula Fernandes | 3
Simone | 3
Alcione | 3
Beth Carvalho | 3
Joelma | 3
Xuxa | 3
Manu Gavassi | 3
Ana Carolina | 3
Maria Rita | 3
Adriana Calcanhotto | 3
Vanessa da Mata | 3
Carmen Miranda | 3
Marina Sena | 3
Céu | 2
Liniker | 2
Mallu Magalhães | 2
Zélia Duncan | 2
Nara Leão | 2
Astrud Gilberto | 2
Duda Beat | 2
Gaby Amarantos | 2
Baby do Brasil | 2 | baby consuelo
Fafá de Belém | 2
Roberta Miranda | 2
Paula Toller | 2
Wanessa Camargo | 2 | wanessa
Tulipa Ruiz | 1
`,
  },
  {
    id: 'musica-com-nome',
    en: "A song with a person's name in its title",
    pt: 'Uma música com nome de pessoa no título',
    answers: `
Billie Jean (Michael Jackson) | 5
Hey Jude (The Beatles) | 5
Ana Júlia (Los Hermanos) | 5 | anna julia
Eduardo e Mônica (Legião Urbana) | 5
Roxanne (The Police) | 4
Jolene (Dolly Parton) | 4
Johnny B. Goode (Chuck Berry) | 4 | johnny b goode
Sweet Caroline (Neil Diamond) | 4
Layla (Derek and the Dominos) | 3
Michelle (The Beatles) | 3
Mrs. Robinson (Simon & Garfunkel) | 3 | mrs robinson
Lucy in the Sky with Diamonds (The Beatles) | 3
Eleanor Rigby (The Beatles) | 3
Stan (Eminem) | 3
Gloria (Laura Branigan) | 3
Angie (The Rolling Stones) | 3
Proud Mary (Creedence Clearwater Revival) | 3
Maria, Maria (Milton Nascimento) | 3 | maria maria
Carolina (Chico Buarque) | 3
Ai que Saudade da Amélia (Ataulfo Alves, Mário Lago) | 3 | amelia
Sandra Rosa Madalena (Sidney Magal) | 3
Barbara Ann (The Beach Boys) | 2
Peggy Sue (Buddy Holly) | 2
Bette Davis Eyes (Kim Carnes) | 2
Marina (Dorival Caymmi) | 2
Lígia (Tom Jobim) | 2
`,
  },
  {
    id: 'instrumento-percussao',
    en: 'A percussion instrument',
    pt: 'Um instrumento de percussão',
    answers: `
Drums / Bateria | 5 | drum kit | drum set
Pandeiro | 4
Cajón | 4
Xylophone / Xilofone | 4
Triangle / Triângulo | 4
Maracas | 4 | maraca
Tambourine / Pandeirola | 3
Surdo | 3
Tamborim | 3
Cuíca | 3
Atabaque | 3
Conga | 3 | congas
Bongo | 3 | bongos
Timpani / Tímpano | 3 | timpanos
Marimba | 3
Djembe | 3
Snare drum / Caixa | 3 | caixa clara
Gong | 3
Castanets / Castanholas | 3
Zabumba | 3
Reco-reco | 3
Agogô | 2
Cowbell | 2
Vibraphone / Vibrafone | 2
Tabla | 2
Glockenspiel | 2
Handpan | 2 | hang
Steelpan | 2 | steel drum
Caxixi | 2
Ganzá | 2
Repique | 2 | repinique
Timbal | 2
`,
  },
  {
    id: 'numero-no-nome',
    en: 'A band or artist with a number in their name',
    pt: 'Uma banda ou artista com um número no nome',
    answers: `
U2 | 5
Maroon 5 | 4
Blink-182 | 4
50 Cent | 4
30 Seconds to Mars | 4 | thirty seconds to mars
The Jackson 5 | 4 | jackson five
2Pac | 4 | tupac
One Direction | 4
Twenty One Pilots | 4 | 21 pilots
Sum 41 | 3
3 Doors Down | 3 | three doors down
UB40 | 3
5 Seconds of Summer | 3 | 5sos
21 Savage | 3
Three Days Grace | 3
Boyz II Men | 3
Fifth Harmony | 3
10cc | 2
98 Degrees | 2
The B-52's | 2 | b 52s | b52s
Matchbox Twenty | 2 | matchbox 20
Five Finger Death Punch | 2
Level 42 | 1
East 17 | 1
311 | 1
`,
  },
  {
    id: 'estilo-de-danca',
    en: 'A dance style',
    pt: 'Um estilo de dança',
    answers: `
Samba | 5
Ballet / Balé | 5 | bale
Hip hop | 4
Tango | 4
Salsa | 4
Forró | 4
Waltz / Valsa | 4
Breaking / Breakdance | 4 | break
Flamenco | 4
Funk | 3
Frevo | 3
Capoeira | 3
Lambada | 3
Bachata | 3
Tap dance / Sapateado | 3
Square dance / Quadrilha | 3 | quadrilha junina
Belly dance / Dança do ventre | 3
Zouk | 2
Kizomba | 2
Swing | 2 | lindy hop
Twist | 2
Merengue | 2
Vogue | 2 | voguing
Zumba | 2
Cha-cha-cha | 2 | cha cha
Charleston | 2
Can-can | 2 | cancan
Contemporary / Dança contemporânea | 2 | contemporanea
Passinho | 2
Xaxado | 2
Carimbó | 2
Pole dance | 2
Catira | 1
`,
  },
  {
    id: 'membro-beatles',
    en: 'Someone who was ever a member of The Beatles',
    pt: 'Alguém que já fez parte dos Beatles',
    answers: `
John Lennon | 5 | lennon
Paul McCartney | 5 | mccartney
George Harrison | 4 | harrison
Ringo Starr | 4 | ringo
Pete Best | 2
Stuart Sutcliffe | 1 | stu sutcliffe
Jimmie Nicol | 1
Chas Newby | 1
Norman Chapman | 1
`,
  },
  {
    id: 'musica-disney',
    en: 'A song from a Disney or Pixar movie',
    pt: 'Uma música de filme da Disney ou da Pixar',
    answers: `
Let It Go / Livre Estou | 5
Hakuna Matata | 5
A Whole New World / Um Mundo Ideal | 4
Circle of Life / Ciclo Sem Fim | 4
Under the Sea / Aqui no Mar | 4
We Don't Talk About Bruno / Não Falamos do Bruno | 4
You've Got a Friend in Me / Amigo, Estou Aqui | 4
How Far I'll Go / Saber Quem Sou | 3
Be Our Guest / À Vontade | 3
Part of Your World / Parte do Seu Mundo | 3
Colors of the Wind / Cores do Vento | 3
Remember Me / Lembre de Mim | 3
The Bare Necessities / Somente o Necessário | 3
Can You Feel the Love Tonight | 3
Beauty and the Beast / A Bela e a Fera | 3
Bibbidi-Bobbidi-Boo | 2
Supercalifragilisticexpialidocious | 2
`,
  },
  {
    id: 'dupla-sertaneja',
    en: 'A sertanejo singer or duo',
    pt: 'Um cantor, cantora ou dupla de sertanejo',
    answers: `
Chitãozinho & Xororó | 5
Zezé Di Camargo & Luciano | 5
Marília Mendonça | 5
Gusttavo Lima | 5 | gustavo lima
Jorge & Mateus | 5
Luan Santana | 5
Henrique & Juliano | 4
Maiara & Maraisa | 4
Michel Teló | 4
Bruno & Marrone | 4
Leonardo | 4
Daniel | 4
Victor & Leo | 4
Simone & Simaria | 4
Ana Castela | 4
Zé Neto & Cristiano | 4
Milionário & José Rico | 3
Sérgio Reis | 3
Paula Fernandes | 3
Matheus & Kauan | 3
César Menotti & Fabiano | 3
Fernando & Sorocaba | 3
Tonico & Tinoco | 2
Almir Sater | 2
Lauana Prado | 2
Rionegro & Solimões | 2
Edson & Hudson | 2
Hugo & Guilherme | 2
Israel & Rodolffo | 2
Naiara Azevedo | 2
João Bosco & Vinícius | 2
Renato Teixeira | 2
Inezita Barroso | 1
Pena Branca & Xavantinho | 1
`,
  },
  {
    id: 'rapper',
    en: 'A rapper',
    pt: 'Um ou uma rapper',
    answers: `
Eminem | 5
Tupac Shakur | 4 | tupac | 2pac
The Notorious B.I.G. | 4 | biggie | notorious big
Jay-Z | 4
Kanye West | 4 | ye
Drake | 4
Kendrick Lamar | 4
Snoop Dogg | 4
50 Cent | 4
Nicki Minaj | 4
Travis Scott | 4
Dr. Dre | 4
Mano Brown | 4
Emicida | 4
Gabriel o Pensador | 4
Matuê | 4
Post Malone | 3
Lil Wayne | 3
Cardi B | 3
Ice Cube | 3
Missy Elliott | 3
Lauryn Hill | 3
Queen Latifah | 3
Megan Thee Stallion | 3
Tyler, the Creator | 3
J. Cole | 3
A$AP Rocky | 3 | asap rocky
Doja Cat | 3
Lil Nas X | 3
Criolo | 3
Djonga | 3
Sabotage | 3
Projota | 3
Marcelo D2 | 3
MV Bill | 3
L7nnon | 3
Filipe Ret | 3
Baco Exu do Blues | 3
Xamã | 3
Karol Conká | 3
Nas | 2
Rashid | 2
BK' | 2 | bk
Black Alien | 2
Tasha & Tracie | 2
Don L | 2
Thaíde | 2
Rincon Sapiência | 2
`,
  },
  {
    id: 'gravadora',
    en: 'A record label',
    pt: 'Uma gravadora',
    answers: `
Sony Music | 4 | sony
Universal Music | 4 | universal
Warner Music | 4 | warner
EMI | 3
Atlantic Records | 3 | atlantic
Columbia Records | 3 | columbia
Motown | 3
Def Jam | 3
Capitol Records | 3 | capitol
Som Livre | 3
Island Records | 2 | island
Interscope | 2
Sub Pop | 2
Blue Note | 2
Death Row Records | 2 | death row
Roc-A-Fella | 2
Parlophone | 2
Polydor | 2
Epic Records | 2 | epic
RCA | 2
Virgin Records | 2 | virgin
Sun Records | 2
Deckdisc | 1
Trama | 1
Elenco | 1
XL Recordings | 1
Rough Trade | 1
Factory Records | 1
Chess Records | 1
Stax | 1
`,
  },
  {
    id: 'tropicalia',
    en: 'An artist from the Tropicália movement',
    pt: 'Um artista da Tropicália',
    answers: `
Caetano Veloso | 5 | caetano
Gilberto Gil | 5 | gil
Gal Costa | 4
Os Mutantes | 4 | mutantes
Tom Zé | 3
Rita Lee | 3
Torquato Neto | 2
Nara Leão | 2
Arnaldo Baptista | 2
Jorge Ben Jor | 2 | jorge ben
Maria Bethânia | 2
Rogério Duprat | 1
Capinam | 1
Sérgio Dias | 1
Hélio Oiticica | 1
`,
  },
  {
    id: 'musica-do-queen',
    en: 'A Queen song',
    pt: 'Uma música do Queen',
    answers: `
Bohemian Rhapsody | 5
We Will Rock You | 5
We Are the Champions | 5
Don't Stop Me Now | 5
Another One Bites the Dust | 4
Somebody to Love | 4
Under Pressure | 4
I Want to Break Free | 4
Radio Ga Ga | 4
Love of My Life | 4
The Show Must Go On | 4
Killer Queen | 3
Crazy Little Thing Called Love | 3
Who Wants to Live Forever | 3
A Kind of Magic | 3
Bicycle Race | 2
Innuendo | 2
I Want It All | 2
Fat Bottomed Girls | 2
Too Much Love Will Kill You | 2
Tie Your Mother Down | 2
Hammer to Fall | 2
Friends Will Be Friends | 2
You're My Best Friend | 2
Seven Seas of Rhye | 1
Spread Your Wings | 1
'39 | 1 | 39
Brighton Rock | 1
Save Me | 1
Play the Game | 1
Mustapha | 1
Las Palabras de Amor | 1
`,
  },
  {
    id: 'musica-dos-beatles',
    en: 'A Beatles song',
    pt: 'Uma música dos Beatles',
    answers: `
Hey Jude | 5
Let It Be | 5
Yesterday | 5
Here Comes the Sun | 5
Yellow Submarine | 5
Help! | 4
Come Together | 4
All You Need Is Love | 4
Twist and Shout | 4
I Want to Hold Your Hand | 4
Something | 3
Penny Lane | 3
Strawberry Fields Forever | 3
Eleanor Rigby | 3
In My Life | 3
Blackbird | 3
Love Me Do | 3
She Loves You | 3
A Hard Day's Night | 3
Lucy in the Sky with Diamonds | 3
Can't Buy Me Love | 3
Ob-La-Di, Ob-La-Da | 3
Michelle | 3
Get Back | 3
While My Guitar Gently Weeps | 3
Hello, Goodbye | 3
Day Tripper | 2
Revolution | 2
Across the Universe | 2
Norwegian Wood | 2
I Saw Her Standing There | 2
Helter Skelter | 2
Octopus's Garden | 2
Ticket to Ride | 2
Drive My Car | 2
Taxman | 2
Paperback Writer | 2
The Long and Winding Road | 2
A Day in the Life | 2
I Am the Walrus | 2
Tomorrow Never Knows | 1
Martha My Dear | 1
Rocky Raccoon | 1
Julia | 1
Dear Prudence | 1
Happiness Is a Warm Gun | 1
`,
  },
  {
    id: 'musica-legiao',
    en: 'A Legião Urbana song',
    pt: 'Uma música da Legião Urbana',
    answers: `
Tempo Perdido | 5
Pais e Filhos | 5
Eduardo e Mônica | 5
Faroeste Caboclo | 5
Que País É Este | 4
Será | 4
Há Tempos | 4
Monte Castelo | 4
Índios | 3
Geração Coca-Cola | 3
Ainda É Cedo | 3
Quase sem Querer | 3
Perfeição | 3
Vento no Litoral | 3
Meninos e Meninas | 3
Por Enquanto | 3
Teatro dos Vampiros | 3
Andrea Doria | 2
Giz | 2
Sereníssima | 2
Soldados | 2
Daniel na Cova dos Leões | 2
Metal Contra as Nuvens | 2
Angra dos Reis | 2
Mais do Mesmo | 2
Música Urbana 2 | 2
O Reggae | 2
Química | 2
A Via Láctea | 2
Baader-Meinhof Blues | 1
Dezesseis | 1
1965 (Duas Tribos) | 1 | duas tribos
L'Avventura | 1
Riding Song | 1
Natália | 1
`,
  },
  {
    id: 'musica-michael-jackson',
    en: 'A Michael Jackson song',
    pt: 'Uma música do Michael Jackson',
    answers: `
Billie Jean | 5
Thriller | 5
Beat It | 5
Smooth Criminal | 5
Bad | 4
Black or White | 4
Man in the Mirror | 4
They Don't Care About Us | 4
Don't Stop 'Til You Get Enough | 3
Rock with You | 3
Heal the World | 3
Earth Song | 3
You Are Not Alone | 3
Remember the Time | 3
Dirty Diana | 3
The Way You Make Me Feel | 3
Human Nature | 2
Wanna Be Startin' Somethin' | 2
Ben | 2
I Just Can't Stop Loving You | 2
Liberian Girl | 2
Will You Be There | 2
Scream | 2
Off the Wall | 2
Stranger in Moscow | 2
In the Closet | 2
Blood on the Dance Floor | 2
Butterflies | 1
Speechless | 1
Leave Me Alone | 1
Jam | 1
Who Is It | 1
Give In to Me | 1
Childhood | 1
`,
  },
  {
    id: 'musica-tim-maia',
    en: 'A Tim Maia song',
    pt: 'Uma música do Tim Maia',
    answers: `
Azul da Cor do Mar | 5
Gostava Tanto de Você | 5
Não Quero Dinheiro (Só Quero Amar) | 5
Primavera (Vai Chuva) | 4
Ela Partiu | 4
Me Dê Motivo | 4
Do Leme ao Pontal | 4
Descobridor dos Sete Mares | 4
Sossego | 4
Chocolate | 4
Um Dia de Domingo | 4
Você | 3
Réu Confesso | 3
Vale Tudo | 3
Lábios de Mel | 3
Coroné Antônio Bento | 2
Acenda o Farol | 2
Que Beleza | 2
Telefone | 2
Eu Amo Você | 2
`,
  },
]
