// Midori Xernoba — live de amigo: alguém cola o link de uma live (Twitch ou YouTube) e ela vira mais uma tela para a sala toda.
// Cada um puxa direto da Twitch/YouTube: não gasta a internet de quem colocou e vem com a qualidade cheia.
let juntoMeu = '';                    // a live que eu coloquei na sala ("twitch:canal" ou "youtube:ID")
const juntoFechados = new Set();      // lives que eu fechei só para mim
const telasJunto = new Map();         // valor → tela

function lerLinkLive(u) {
  u = String(u || '').trim(); let m;
  if ((m = u.match(/twitch\.tv\/(?:popout\/)?([A-Za-z0-9_]{2,25})/i)) && !/^(videos|directory|p|settings|search|downloads)$/i.test(m[1])) return 'twitch:' + m[1].toLowerCase();
  if ((m = u.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|live\/|embed\/|shorts\/))([A-Za-z0-9_-]{11})/))) return 'youtube:' + m[1];
  if (/^[A-Za-z0-9_]{2,25}$/.test(u)) return 'twitch:' + u.toLowerCase();   // só o nome do canal da Twitch
  return null;
}
function linksJunto(valor) {
  const [tipo, id] = valor.split(':');
  if (tipo === 'twitch') return { player: `https://player.twitch.tv/?channel=${id}&parent=${location.hostname}&autoplay=true&muted=false`, aba: `https://www.twitch.tv/${id}`, nome: id };
  return { player: `https://www.youtube.com/embed/${id}?autoplay=1`, aba: `https://www.youtube.com/watch?v=${id}`, nome: 'YouTube' };
}

function criarTelaJunto(valor, quem) {
  const l = linksJunto(valor);
  const t = document.createElement('div');
  t.className = 'tela junto'; t._prop = 16 / 9; t._junto = valor;
  t.innerHTML = `<iframe allow="autoplay; fullscreen; encrypted-media; picture-in-picture" allowfullscreen></iframe>
    <div class="juntoBarra"><span class="n"></span>
      <button data-a="aba" title="Abrir a live numa nova guia">↗ Nova guia</button>
      <button data-a="fechar" title="Fechar só para você">✕</button></div>`;
  t.querySelector('iframe').src = l.player;
  t.querySelector('[data-a=aba]').onclick = () => window.open(l.aba, '_blank', 'noopener');
  t.querySelector('[data-a=fechar]').onclick = () => { juntoFechados.add(valor); tirarTelaJunto(valor); };
  $('grade').appendChild(t);
  telasJunto.set(valor, t);
  atualizarVazio();
  return t;
}
function tirarTelaJunto(valor) {
  const t = telasJunto.get(valor); if (!t) return;
  telasJunto.delete(valor); telaSaiu(t); t.remove(); atualizarVazio();
}
// a lista da sala mudou: abre as lives novas, tira as que saíram
function atualizarJunto() {
  const ativas = new Map();
  for (const m of membros) if (m.junto) { if (!ativas.has(m.junto)) ativas.set(m.junto, []); ativas.get(m.junto).push(m.nome); }
  for (const v of [...telasJunto.keys()]) if (!ativas.has(v)) tirarTelaJunto(v);
  for (const v of [...juntoFechados]) if (!ativas.has(v)) juntoFechados.delete(v);   // se colocarem de novo, aparece de novo
  for (const [v, nomes] of ativas) {
    if (juntoFechados.has(v)) continue;
    const t = telasJunto.get(v) || criarTelaJunto(v);
    t.querySelector('.n').textContent = `📺 ${linksJunto(v).nome} · colocada por ${nomes.join(', ')}`;
  }
  const b = $('btnJunto');
  b.textContent = juntoMeu ? '📺 Tirar live' : '📺 Live de amigo';
  b.classList.toggle('ativo', !!juntoMeu);
}
$('btnJunto').onclick = () => {
  if (juntoMeu) { juntoMeu = ''; enviarEstado(); atualizarJunto(); return; }
  const u = prompt('Cole o link da live do amigo (Twitch ou YouTube):');
  if (u == null || !u.trim()) return;
  const v = lerLinkLive(u);
  if (!v) { toast('Esse link não parece ser de uma live da Twitch ou do YouTube.', 'erro'); return; }
  juntoMeu = v; juntoFechados.delete(v); enviarEstado();
  toast('📺 Live colocada para a sala. Cada um assiste direto da ' + (v.startsWith('twitch') ? 'Twitch' : 'YouTube') + ', sem gastar a sua internet.');
};
