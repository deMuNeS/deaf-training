// Perguntas do Desafio do dia e as respostas certas de cada uma.
// Toda pergunta tem uma lista fechada: o que está aqui vale, o que não está não vale.
// Por isso o site não precisa de ninguém (nem do Claude) para conferir as respostas.
// Erro pequeno de digitação é aceito pelo banco ("Ringo Star" vale "Ringo Starr").
//
// Cada linha de resposta: nome em inglês / nome em português | fama | outros jeitos de escrever
// - O nome em português é opcional (sem " / ", vale o mesmo nome nas duas línguas).
// - Fama: 5 = quase todo mundo lembra, 1 = só quem é fã ou especialista.
//   Enquanto pouca gente jogou, a fama é o palpite de quantos pontos a resposta vale.
// - Acento, maiúscula, pontuação, "The" no começo e o que está entre parênteses não precisam
//   de outro jeito de escrever: isso já é aceito sozinho. "#" vira "sustenido".
//
// Depois de mudar este arquivo: node supabase/desafio/gerar.mjs
// e rode o supabase/04_desafio_perguntas.sql no SQL Editor do Supabase.

export const PROMPTS = [
  // ---------------------------------------------------------------- treino: teoria
  {
    id: 'notas-do-maior',
    en: 'A note of the C major scale',
    pt: 'Uma nota da escala de Dó maior',
    answers: `
C / Dó | 5
D / Ré | 3
E / Mi | 4
F / Fá | 3
G / Sol | 4
A / Lá | 3
B / Si | 2
`,
  },
  {
    id: 'notas-g7',
    en: 'A note of the G7 chord',
    pt: 'Uma nota do acorde G7 (Sol com sétima)',
    answers: `
G / Sol | 5
B / Si | 3
D / Ré | 4
F / Fá | 2
`,
  },
  {
    id: 'pentatonica-la-menor',
    en: 'A note of the A minor pentatonic scale',
    pt: 'Uma nota da escala pentatônica de Lá menor',
    answers: `
A / Lá | 5
C / Dó | 3
D / Ré | 3
E / Mi | 4
G / Sol | 3
`,
  },
  {
    id: 'cordas-soltas',
    en: 'The note of an open string on a guitar in standard tuning',
    pt: 'A nota de uma corda solta do violão na afinação padrão',
    answers: `
E / Mi | 5 | mi grave | mi agudo
A / Lá | 3
D / Ré | 3
G / Sol | 3
B / Si | 3
`,
  },
  {
    id: 'sustenido-bemol',
    en: 'A note name with a sharp or a flat',
    pt: 'Um nome de nota com sustenido ou bemol',
    answers: `
C# / Dó sustenido | 4 | C sharp | C sustenido
Db / Ré bemol | 3 | D flat | D bemol | Reb
D# / Ré sustenido | 3 | D sharp | D sustenido
Eb / Mi bemol | 3 | E flat | E bemol | Mib
F# / Fá sustenido | 5 | F sharp | F sustenido
Gb / Sol bemol | 2 | G flat | G bemol | Solb
G# / Sol sustenido | 3 | G sharp | G sustenido
Ab / Lá bemol | 2 | A flat | A bemol | Lab
A# / Lá sustenido | 3 | A sharp | A sustenido
Bb / Si bemol | 4 | B flat | B bemol | Sib
E# / Mi sustenido | 1 | E sharp | E sustenido
B# / Si sustenido | 1 | B sharp | B sustenido
Fb / Fá bemol | 1 | F flat | F bemol | Fab
Cb / Dó bemol | 1 | C flat | C bemol | Dob
`,
  },
  {
    id: 'modos-gregos',
    en: 'A Greek mode',
    pt: 'Um modo grego',
    answers: `
Ionian / Jônio | 3 | ionio | jonico | ionico
Dorian / Dórico | 5
Phrygian / Frígio | 3
Lydian / Lídio | 3
Mixolydian / Mixolídio | 3
Aeolian / Eólio | 2 | eolico
Locrian / Lócrio | 2
`,
  },
  {
    id: 'intervalos',
    en: 'A musical interval up to an octave',
    pt: 'Um intervalo musical de até uma oitava',
    answers: `
Unison / Uníssono | 2 | perfect unison | unissono justo
Minor second / Segunda menor | 3 | semitone | semitom
Major second / Segunda maior | 3 | whole tone | tom
Minor third / Terça menor | 4
Major third / Terça maior | 4
Perfect fourth / Quarta justa | 3 | fourth | quarta
Tritone / Trítono | 3 | augmented fourth | quarta aumentada | diminished fifth | quinta diminuta
Perfect fifth / Quinta justa | 5 | fifth | quinta
Minor sixth / Sexta menor | 2
Major sixth / Sexta maior | 2
Minor seventh / Sétima menor | 3
Major seventh / Sétima maior | 3
Octave / Oitava | 4 | perfect octave | oitava justa
`,
  },
  {
    id: 'figuras-ritmicas',
    en: 'A note value (rhythmic figure)',
    pt: 'Uma figura rítmica',
    answers: `
Breve / Breve | 1 | double whole note
Whole note / Semibreve | 4 | semibreve
Half note / Mínima | 4 | minim
Quarter note / Semínima | 5 | crotchet
Eighth note / Colcheia | 4 | quaver
Sixteenth note / Semicolcheia | 3 | semiquaver
Thirty-second note / Fusa | 2 | demisemiquaver
Sixty-fourth note / Semifusa | 1 | hemidemisemiquaver
`,
  },
  {
    id: 'campo-harmonico-do',
    en: 'A chord of the C major key (one of its seven chords)',
    pt: 'Um acorde do campo harmônico de Dó maior',
    answers: `
C / Dó maior | 5 | Do | Dó | C maior | C major | Cmaj7 | C7M
Dm / Ré menor | 3 | Dm7 | D menor | D minor | Rem
Em / Mi menor | 3 | Em7 | E menor | E minor | Mim
F / Fá maior | 4 | Fa | Fá | F maior | F major | Fmaj7 | F7M
G / Sol maior | 5 | Sol | G maior | G major | G7 | Sol com setima
Am / Lá menor | 4 | Am7 | A menor | A minor | Lam
Bdim / Si diminuto | 2 | Bm7b5 | B diminuto | B diminished | Si meio diminuto | B meio diminuto
`,
  },
  {
    id: 'dinamica',
    en: 'A dynamics marking (how loud to play)',
    pt: 'Uma indicação de dinâmica (intensidade do som)',
    answers: `
Piano | 4 | p
Forte | 5 | f
Pianissimo | 3 | pp
Fortissimo | 3 | ff
Mezzo-piano | 2 | mp
Mezzo-forte | 3 | mf
Pianississimo | 1 | ppp
Fortississimo | 1 | fff
Sforzando | 1 | sfz | sf
Fortepiano | 1 | fp
Crescendo | 4 | cresc
Decrescendo | 3 | decresc
Diminuendo | 2 | dim
`,
  },
  {
    id: 'andamento',
    en: 'An Italian tempo marking',
    pt: 'Uma indicação de andamento em italiano',
    answers: `
Grave | 1
Largo | 3
Larghetto | 1
Lento | 3
Adagio / Adágio | 4
Adagietto | 1
Andante | 4
Andantino | 2
Moderato | 3 | moderado
Allegretto | 2
Allegro | 5
Vivace | 2
Vivacissimo | 1
Presto | 3
Prestissimo | 2
`,
  },

  // ---------------------------------------------------------------- cultura: bandas
  {
    id: 'membro-beatles',
    en: 'Someone who was a member of the Beatles',
    pt: 'Alguém que já fez parte dos Beatles',
    answers: `
John Lennon | 5 | lennon | john
Paul McCartney | 5 | mccartney | paul | paul mc cartney
George Harrison | 5 | harrison | george
Ringo Starr | 5 | ringo | starr | richard starkey
Pete Best | 2 | best
Stuart Sutcliffe | 2 | sutcliffe | stu sutcliffe
Jimmie Nicol | 1 | nicol | jimmy nicol
Chas Newby | 1 | newby
Norman Chapman | 1 | chapman
`,
  },
  {
    id: 'membro-queen',
    en: 'A member of Queen',
    pt: 'Um integrante do Queen',
    answers: `
Freddie Mercury | 5 | freddie | mercury | farrokh bulsara | freddy mercury
Brian May | 4 | brian | may
Roger Taylor | 3 | roger | taylor
John Deacon | 3 | deacon | john
`,
  },
  {
    id: 'membro-led-zeppelin',
    en: 'A member of Led Zeppelin',
    pt: 'Um integrante do Led Zeppelin',
    answers: `
Robert Plant | 5 | plant | robert
Jimmy Page | 5 | page | jimmy | jimmi page
John Paul Jones | 3 | jones
John Bonham | 4 | bonham | bonzo
`,
  },
  {
    id: 'membro-pink-floyd',
    en: 'Someone who was a member of Pink Floyd',
    pt: 'Alguém que já fez parte do Pink Floyd',
    answers: `
Roger Waters | 5 | waters | roger
David Gilmour | 5 | gilmour | dave gilmour | david
Syd Barrett | 3 | barrett | syd
Nick Mason | 3 | mason | nick
Richard Wright | 3 | wright | rick wright | richard
Bob Klose | 1 | klose
`,
  },
  {
    id: 'membro-rolling-stones',
    en: 'Someone who was a member of the Rolling Stones',
    pt: 'Alguém que já fez parte dos Rolling Stones',
    answers: `
Mick Jagger | 5 | jagger
Keith Richards | 5 | richards | keith | keith richard
Charlie Watts | 4 | watts | charlie
Ronnie Wood | 4 | wood | ron wood | ronnie
Bill Wyman | 3 | wyman | bill
Brian Jones | 3 | brian
Mick Taylor | 2
Ian Stewart | 1 | stewart | stu
Dick Taylor | 1
`,
  },
  {
    id: 'membro-metallica',
    en: 'Someone who was a member of Metallica',
    pt: 'Alguém que já fez parte do Metallica',
    answers: `
James Hetfield | 5 | hetfield | james
Lars Ulrich | 5 | ulrich | lars
Kirk Hammett | 4 | hammett | kirk
Robert Trujillo | 3 | trujillo | robert
Cliff Burton | 4 | burton | cliff
Jason Newsted | 3 | newsted | jason
Dave Mustaine | 3 | mustaine | dave
Ron McGovney | 1 | mcgovney | ron
Lloyd Grant | 1 | grant | lloyd
`,
  },
  {
    id: 'membro-titas',
    en: 'A member of the first line-up of Titãs',
    pt: 'Um integrante da primeira formação dos Titãs',
    answers: `
Arnaldo Antunes | 4 | arnaldo | antunes
Branco Mello | 3 | branco | mello | branco melo
Charles Gavin | 2 | gavin | charles
Marcelo Fromer | 2 | fromer | marcelo
Nando Reis | 5 | nando | reis
Paulo Miklos | 3 | miklos | paulo
Sérgio Britto | 3 | britto | sergio | sergio brito
Tony Bellotto | 4 | bellotto | tony | toni bellotto | tony belotto
Ciro Pessoa | 1 | ciro | pessoa
`,
  },
  {
    id: 'disco-tropicalia',
    en: 'An artist on the album Tropicália ou Panis et Circencis (1968)',
    pt: 'Um artista do disco Tropicália ou Panis et Circencis (1968)',
    answers: `
Caetano Veloso | 5 | caetano
Gilberto Gil | 5 | gil | gilberto
Gal Costa | 4 | gal
Os Mutantes | 4 | mutantes
Tom Zé | 3
Nara Leão | 2 | nara
Torquato Neto | 2 | torquato
Capinan | 1 | jose carlos capinan
Rogério Duprat | 1 | duprat
`,
  },

  // ---------------------------------------------------------------- cultura: discos
  {
    id: 'album-beatles',
    en: 'A studio album by the Beatles',
    pt: 'Um álbum de estúdio dos Beatles',
    answers: `
Please Please Me | 3
With the Beatles | 2
A Hard Day's Night | 3
Beatles for Sale | 2
Help! | 3
Rubber Soul | 3
Revolver | 4
Sgt. Pepper's Lonely Hearts Club Band | 5 | sgt pepper | sgt peppers | sergeant pepper | sargento pimenta
Magical Mystery Tour | 3
The Beatles (White Album) / The Beatles (Álbum Branco) | 4 | white album | album branco
Yellow Submarine | 3
Abbey Road | 5
Let It Be | 4
`,
  },
  {
    id: 'album-queen',
    en: 'A studio album by Queen',
    pt: 'Um álbum de estúdio do Queen',
    answers: `
Queen | 2
Queen II | 2 | queen 2
Sheer Heart Attack | 2
A Night at the Opera | 5 | night at the opera
A Day at the Races | 3 | day at the races
News of the World | 4
Jazz | 2
The Game | 3
Flash Gordon | 2
Hot Space | 2
The Works | 2
A Kind of Magic | 4 | kind of magic
The Miracle | 2
Innuendo | 3
Made in Heaven | 2
`,
  },
  {
    id: 'album-michael-jackson',
    en: 'A solo studio album by Michael Jackson',
    pt: 'Um álbum de estúdio solo do Michael Jackson',
    answers: `
Got to Be There | 1
Ben | 1
Music & Me | 1
Forever, Michael | 1
Off the Wall | 3
Thriller | 5
Bad | 4
Dangerous | 4
HIStory: Past, Present and Future, Book I | 3 | history
Invincible | 3
Michael | 1
Xscape | 1
`,
  },

  // ---------------------------------------------------------------- cultura: músicas de um disco
  {
    id: 'faixa-thriller',
    en: 'A song from the album Thriller (Michael Jackson)',
    pt: 'Uma música do álbum Thriller (Michael Jackson)',
    answers: `
Wanna Be Startin' Somethin' | 3 | wanna be starting something
Baby Be Mine | 1
The Girl Is Mine | 2
Thriller | 5
Beat It | 5
Billie Jean | 5 | billy jean
Human Nature | 3
P.Y.T. (Pretty Young Thing) | 2 | pyt | pretty young thing
The Lady in My Life | 1
`,
  },
  {
    id: 'faixa-abbey-road',
    en: 'A song from the album Abbey Road (the Beatles)',
    pt: 'Uma música do álbum Abbey Road (Beatles)',
    answers: `
Come Together | 5
Something | 4
Maxwell's Silver Hammer | 2
Oh! Darling | 3
Octopus's Garden | 3 | octopus garden
I Want You (She's So Heavy) | 2 | she's so heavy
Here Comes the Sun | 5
Because | 2
You Never Give Me Your Money | 2
Sun King | 1
Mean Mr. Mustard | 1 | mean mister mustard
Polythene Pam | 1
She Came In Through the Bathroom Window | 1
Golden Slumbers | 2
Carry That Weight | 1
The End | 2
Her Majesty | 1
`,
  },
  {
    id: 'faixa-night-at-the-opera',
    en: 'A song from the album A Night at the Opera (Queen)',
    pt: 'Uma música do álbum A Night at the Opera (Queen)',
    answers: `
Death on Two Legs | 1
Lazing on a Sunday Afternoon | 1
I'm in Love with My Car | 2
You're My Best Friend | 4
'39 | 2 | thirty nine
Sweet Lady | 1
Seaside Rendezvous | 1
The Prophet's Song | 1
Love of My Life | 4
Good Company | 1
Bohemian Rhapsody | 5
God Save the Queen | 2
`,
  },
  {
    id: 'faixa-nevermind',
    en: 'A song from the album Nevermind (Nirvana)',
    pt: 'Uma música do álbum Nevermind (Nirvana)',
    answers: `
Smells Like Teen Spirit | 5 | smells like teens spirit
In Bloom | 3
Come as You Are | 5
Breed | 2
Lithium | 4
Polly | 3
Territorial Pissings | 1
Drain You | 2
Lounge Act | 1
Stay Away | 1
On a Plain | 1
Something in the Way | 3
Endless, Nameless | 1
`,
  },
  {
    id: 'faixa-appetite',
    en: "A song from the album Appetite for Destruction (Guns N' Roses)",
    pt: "Uma música do álbum Appetite for Destruction (Guns N' Roses)",
    answers: `
Welcome to the Jungle | 5
It's So Easy | 2
Nightrain | 2 | night train
Out ta Get Me | 1 | out to get me
Mr. Brownstone | 2 | mister brownstone
Paradise City | 5
My Michelle | 1
Think About You | 1
Sweet Child o' Mine | 5 | sweet child of mine
You're Crazy | 1
Anything Goes | 1
Rocket Queen | 2
`,
  },
  {
    id: 'faixa-back-in-black',
    en: 'A song from the album Back in Black (AC/DC)',
    pt: 'Uma música do álbum Back in Black (AC/DC)',
    answers: `
Hells Bells | 4 | hell's bells
Shoot to Thrill | 4
What Do You Do for Money Honey | 1
Given the Dog a Bone | 1
Let Me Put My Love into You | 1
Back in Black | 5
You Shook Me All Night Long | 5
Have a Drink on Me | 2
Shake a Leg | 1
Rock and Roll Ain't Noise Pollution | 2 | rock n roll aint noise pollution
`,
  },
  {
    id: 'faixa-dois-legiao',
    en: 'A song from the album Dois (Legião Urbana)',
    pt: 'Uma música do álbum Dois (Legião Urbana)',
    answers: `
Daniel na Cova dos Leões | 2
Quase Sem Querer | 4
Acrilic on Canvas | 1 | acrylic on canvas
Eduardo e Mônica | 5
Central do Brasil | 1
Tempo Perdido | 5
Metrópole | 3
Plantas Embaixo do Aquário | 1
Música Urbana 2 | 2
Andrea Doria | 3
Fábrica | 2
Índios | 4
`,
  },
]
