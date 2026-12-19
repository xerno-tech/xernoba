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
  atualizarAbasChat(ativas);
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

/* ---- chat da live: uma aba no chat para alternar entre o chat da sala e o da Twitch/YouTube ---- */
let abaChat = 'sala';
const chatsLive = new Map();   // valor → iframe (fica carregado para não perder o chat ao alternar)
function urlChatLive(valor) {
  const [tipo, id] = valor.split(':');
  return tipo === 'twitch' ? `https://www.twitch.tv/embed/${id}/chat?parent=${location.hostname}&darkpopout`
                           : `https://www.youtube.com/live_chat?v=${id}&embed_domain=${location.hostname}`;
}
function mostrarAbaChat(aba) {
  abaChat = aba;
  document.querySelectorAll('#abasChat .abaChat').forEach(b => b.classList.toggle('sel', b.dataset.chat === aba));
  const fora = aba !== 'sala';
  $('chat').classList.toggle('chatFora', fora);
  $('chatLive').classList.toggle('oculto', !fora);
  if (fora && !chatsLive.has(aba)) {
    const f = document.createElement('iframe'); f.src = urlChatLive(aba); f.title = 'Chat da live';
    chatsLive.set(aba, f); $('chatLive').appendChild(f);
  }
  for (const [v, f] of chatsLive) f.classList.toggle('oculto', v !== aba);
  if (!fora) { const box = $('msgs'); box.scrollTop = box.scrollHeight; }
}
function atualizarAbasChat(ativas) {
  const h = $('abasChat');
  for (const b of [...h.querySelectorAll('.abaChat')]) if (b.dataset.chat !== 'sala' && !ativas.has(b.dataset.chat)) b.remove();
  for (const [v, f] of [...chatsLive]) if (!ativas.has(v)) { f.remove(); chatsLive.delete(v); }
  for (const v of ativas.keys()) if (!h.querySelector(`.abaChat[data-chat="${v}"]`)) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'abaChat'; b.dataset.chat = v;
    b.textContent = v.startsWith('twitch') ? '🟣 ' + linksJunto(v).nome : '▶️ YouTube';
    b.title = 'Chat da live (para escrever, entre na sua conta da Twitch/YouTube por ali)';
    h.appendChild(b);
  }
  if (abaChat !== 'sala' && !ativas.has(abaChat)) mostrarAbaChat('sala');
}
$('abasChat').onclick = e => { const b = e.target.closest('.abaChat'); if (b) mostrarAbaChat(b.dataset.chat); };
