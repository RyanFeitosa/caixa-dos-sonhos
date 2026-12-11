/** Faíscas: começos de cena para destravar a escrita em 10 minutos. */
export const FAISCAS = [
  'Ninguém viu quando a porta da torre se abriu sozinha.',
  'A carta chegou selada com um brasão que não existe mais.',
  'Naquela noite, as estrelas se apagaram uma a uma, de leste para oeste.',
  'O mapa mostrava uma ilha que não estava ali ontem.',
  'Ela reconheceu a própria letra num diário de trezentos anos atrás.',
  'O dragão pediu abrigo, e não ameaçou ninguém.',
  'A coroa pesava menos do que o segredo que vinha com ela.',
  'Todos na vila esqueceram o nome dele, menos a criança.',
  'A espada só brilhava quando alguém mentia por perto.',
  'O sino tocou treze vezes à meia-noite.',
  'Era proibido atravessar a ponte depois do pôr do sol. Ela atravessou.',
  'O inimigo apareceu ferido na porta e pediu ajuda pelo nome dela.',
  'A biblioteca tinha um livro a mais toda manhã.',
  'No casamento real, a noiva não era quem todos esperavam.',
  'A chuva caiu para cima por um minuto inteiro.',
  'O mentor deixou um último bilhete: “Não confie em mim.”',
  'O espelho mostrava o quarto, mas não mostrava ela.',
  'Depois da batalha, só uma bandeira continuava de pé.',
  'O gato tricolor seguiu a viajante por três reinos.',
  'A profecia estava certa, mas sobre a pessoa errada.',
  'No mercado das sombras, vendiam memórias em frascos de vidro.',
  'O rio parou de correr no dia em que a rainha morreu.',
  'Ele jurou nunca voltar. Voltou na primeira neve.',
  'A carta de amor estava escrita numa língua que ninguém mais falava.',
  'O último dragão era menor que um gato e muito mais teimoso.',
  'Ela abriu a caixa, e dentro havia um sonho que não era o dela.',
  'Os soldados marcharam em silêncio porque a floresta escutava.',
  'O farol acendeu, mas não havia ninguém lá dentro.',
  'Quando os dois se tocaram, as velas da sala se acenderam.',
  'A cidade inteira sonhou o mesmo sonho naquela noite.',
]

/** Faísca do dia: muda uma vez por dia, igual para o dia inteiro. */
export function faiscaDoDia(offset = 0) {
  const d = new Date()
  const day = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000)
  const n = FAISCAS.length
  return { index: (((day + offset) % n) + n) % n, text: FAISCAS[(((day + offset) % n) + n) % n] }
}
