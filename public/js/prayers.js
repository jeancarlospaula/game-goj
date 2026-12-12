// Orações e mistérios do Santo Terço

export const ORACOES = {
  sinal: 'Pelo sinal da Santa Cruz, livrai-nos, Deus, nosso Senhor, dos nossos inimigos. Em nome do Pai, e do Filho e do Espírito Santo. Amém.',
  oferecimento: 'Divino Jesus, nós vos oferecemos este terço que vamos rezar, meditando nos mistérios da nossa redenção. Concedei-nos, por intercessão da Virgem Maria, Mãe de Deus e nossa Mãe, as virtudes que nos são necessárias para bem rezá-lo e a graça de ganharmos as indulgências desta santa devoção.',
  creio: 'Creio em Deus Pai todo-poderoso, criador do céu e da terra; e em Jesus Cristo, seu único Filho, nosso Senhor; que foi concebido pelo poder do Espírito Santo; nasceu da Virgem Maria; padeceu sob Pôncio Pilatos, foi crucificado, morto e sepultado; desceu à mansão dos mortos; ressuscitou ao terceiro dia; subiu aos céus, está sentado à direita de Deus Pai todo-poderoso, donde há de vir a julgar os vivos e os mortos. Creio no Espírito Santo, na santa Igreja Católica, na comunhão dos santos, na remissão dos pecados, na ressurreição da carne, na vida eterna. Amém.',
  paiNosso: 'Pai nosso, que estais nos céus, santificado seja o vosso nome; venha a nós o vosso reino; seja feita a vossa vontade, assim na terra como no céu. O pão nosso de cada dia nos dai hoje; perdoai-nos as nossas ofensas, assim como nós perdoamos a quem nos tem ofendido; e não nos deixeis cair em tentação, mas livrai-nos do mal. Amém.',
  aveMaria: 'Ave Maria, cheia de graça, o Senhor é convosco; bendita sois vós entre as mulheres, e bendito é o fruto do vosso ventre, Jesus. Santa Maria, Mãe de Deus, rogai por nós, pecadores, agora e na hora de nossa morte. Amém.',
  gloria: 'Glória ao Pai, e ao Filho e ao Espírito Santo. Como era no princípio, agora e sempre. Amém.',
  fatima: 'Ó meu Jesus, perdoai-nos, livrai-nos do fogo do inferno, levai as almas todas para o céu e socorrei principalmente as que mais precisarem.',
  salveRainha: 'Salve, Rainha, Mãe de misericórdia, vida, doçura e esperança nossa, salve! A vós bradamos, os degredados filhos de Eva; a vós suspiramos, gemendo e chorando neste vale de lágrimas. Eia, pois, advogada nossa, esses vossos olhos misericordiosos a nós volvei; e, depois deste desterro, mostrai-nos Jesus, bendito fruto do vosso ventre, ó clemente, ó piedosa, ó doce sempre Virgem Maria.\n\n℣. Rogai por nós, santa Mãe de Deus.\n℟. Para que sejamos dignos das promessas de Cristo. Amém.',
};

export const MISTERIOS = {
  gozosos: {
    nome: 'Mistérios Gozosos',
    lista: [
      { t: 'A Anunciação do Anjo a Maria', ref: 'Lc 1,26-38', fruto: 'a humildade' },
      { t: 'A Visitação de Maria a Isabel', ref: 'Lc 1,39-56', fruto: 'a caridade fraterna' },
      { t: 'O Nascimento de Jesus em Belém', ref: 'Lc 2,1-20', fruto: 'o desapego e a pobreza de espírito' },
      { t: 'A Apresentação de Jesus no Templo', ref: 'Lc 2,22-38', fruto: 'a obediência' },
      { t: 'O Encontro de Jesus no Templo', ref: 'Lc 2,41-52', fruto: 'a alegria de buscar Jesus sempre' },
    ],
  },
  luminosos: {
    nome: 'Mistérios Luminosos',
    lista: [
      { t: 'O Batismo de Jesus no Jordão', ref: 'Mt 3,13-17', fruto: 'a fidelidade ao nosso Batismo' },
      { t: 'A Autorrevelação de Jesus nas Bodas de Caná', ref: 'Jo 2,1-12', fruto: 'a confiança em Maria' },
      { t: 'O Anúncio do Reino de Deus e o convite à conversão', ref: 'Mc 1,14-15', fruto: 'a conversão do coração' },
      { t: 'A Transfiguração de Jesus', ref: 'Lc 9,28-36', fruto: 'o desejo de santidade' },
      { t: 'A Instituição da Eucaristia', ref: 'Mt 26,26-29', fruto: 'o amor à Eucaristia' },
    ],
  },
  dolorosos: {
    nome: 'Mistérios Dolorosos',
    lista: [
      { t: 'A Agonia de Jesus no Horto', ref: 'Lc 22,39-46', fruto: 'o arrependimento dos pecados' },
      { t: 'A Flagelação de Jesus', ref: 'Mc 15,15', fruto: 'a pureza e a mortificação' },
      { t: 'A Coroação de Espinhos', ref: 'Mt 27,27-31', fruto: 'a humildade e a coragem' },
      { t: 'Jesus carrega a Cruz até o Calvário', ref: 'Jo 19,16-17', fruto: 'a paciência nas cruzes do dia a dia' },
      { t: 'A Crucifixão e Morte de Jesus', ref: 'Lc 23,33-46', fruto: 'o amor que se entrega' },
    ],
  },
  gloriosos: {
    nome: 'Mistérios Gloriosos',
    lista: [
      { t: 'A Ressurreição de Jesus', ref: 'Mc 16,1-8', fruto: 'a fé' },
      { t: 'A Ascensão de Jesus ao Céu', ref: 'At 1,6-11', fruto: 'a esperança' },
      { t: 'A Vinda do Espírito Santo', ref: 'At 2,1-13', fruto: 'os dons do Espírito Santo' },
      { t: 'A Assunção de Maria ao Céu', ref: 'Ap 12,1', fruto: 'a graça de uma santa morte' },
      { t: 'A Coroação de Maria como Rainha do Céu e da Terra', ref: 'Ap 12,1-2', fruto: 'a perseverança e a confiança em Maria' },
    ],
  },
};

// 0 = domingo
const POR_DIA = ['gloriosos', 'gozosos', 'dolorosos', 'gloriosos', 'luminosos', 'dolorosos', 'gozosos'];
export function misteriosDoDia(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return MISTERIOS[POR_DIA[wd]];
}

// Monta a sequência do terço, conta por conta.
// bead: índice da conta no desenho (ver ui.js -> rosarySVG)
export function sequenciaDoTerco(mist) {
  const s = [];
  const ord = ['1º', '2º', '3º', '4º', '5º'];
  s.push({ bead: 'cruz', titulo: 'Sinal da Cruz e Oferecimento', texto: ORACOES.sinal + '\n\n' + ORACOES.oferecimento });
  s.push({ bead: 'cruz', titulo: 'Creio', texto: ORACOES.creio });
  s.push({ bead: 'p0', titulo: 'Pai Nosso', texto: ORACOES.paiNosso });
  ['pela fé', 'pela esperança', 'pela caridade'].forEach((int, i) =>
    s.push({ bead: 'p' + (i + 1), titulo: `Ave Maria (${int})`, texto: ORACOES.aveMaria }));
  s.push({ bead: 'p4', titulo: 'Glória', texto: ORACOES.gloria });
  mist.lista.forEach((m, d) => {
    const big = d === 0 ? 'p4' : 'g' + d;
    s.push({
      bead: big, titulo: `${ord[d]} Mistério: ${m.t}`, misterio: true,
      texto: `Contemplamos ${m.t.charAt(0).toLowerCase() + m.t.slice(1)} (${m.ref}).\nPeçamos ${m.fruto}.\n\n` + ORACOES.paiNosso,
    });
    for (let i = 0; i < 10; i++) s.push({ bead: `d${d}-${i}`, titulo: `${ord[d]} Mistério · Ave Maria ${i + 1} de 10`, texto: ORACOES.aveMaria });
    s.push({ bead: d < 4 ? 'g' + (d + 1) : 'medalha', titulo: 'Glória e Ó meu Jesus', texto: ORACOES.gloria + '\n\n' + ORACOES.fatima });
  });
  s.push({ bead: 'medalha', titulo: 'Salve Rainha', texto: ORACOES.salveRainha });
  s.push({ bead: 'cruz', titulo: 'Sinal da Cruz', texto: 'Em nome do Pai, e do Filho e do Espírito Santo. Amém.' });
  return s;
}
