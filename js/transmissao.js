// Midori Xernoba — transmitir: escolher a fonte, capturar, qualidade e enviar para quem assiste
/* =================== TRANSMITIR =================== */
const selVideo = $('selVideo'), selAudio = $('selAudio');
let fonte = null, qual = ler('qual') || '6000';
let telaLocal = null, extras = [];
let segunda = null, telaLocal2 = null;   // 2ª tela: outra janela/aba do PC, que aparece como mais uma tela na grade
const ligacoes = () => [...assistentes.values()].flatMap(a => [a.call, a.call2]).filter(Boolean);
const pararExtras = () => { extras.forEach(t => t.stop()); extras = []; };

// --- dispositivos (para o modo Console) ---
async function listar() {
  const devs = await navigator.mediaDevices.enumerateDevices();
  const preencher = (sel, tipo, chave, primeiro) => {
    const atual = sel.value || ler(chave);
    sel.innerHTML = '';
    if (primeiro) { const o = document.createElement('option'); o.value = 'nenhum'; o.textContent = primeiro; sel.appendChild(o); }
    devs.filter(d => d.kind === tipo).forEach((d, i) => {
      const o = document.createElement('option'); o.value = d.deviceId; o.textContent = d.label || `Dispositivo ${i + 1}`; sel.appendChild(o);
    });
    if (atual && [...sel.options].some(o => o.value === atual)) sel.value = atual;
    return !!atual && sel.value === atual;
  };
  preencher(selVideo, 'videoinput', 'video');
  const tinhaSom = preencher(selAudio, 'audioinput', 'audio', 'Sem som');
  if (!tinhaSom) sugerirSom();
}
// escolhe o som que parece ser da mesma placa do vídeo (ex.: "USB2 Video" → "USB2 Digital Audio")
function sugerirSom() {
  const nomeV = (selVideo.selectedOptions[0] || {}).textContent || '';
  const idHw = (nomeV.match(/\(([0-9a-f]{4}:[0-9a-f]{4})\)/i) || [])[1];
  const palavra = (nomeV.match(/[A-Za-z0-9]{3,}/) || [])[0];
  const achado = [...selAudio.options].find(o => (idHw && o.textContent.includes(idHw)) || (palavra && o.textContent.includes(palavra)));
  if (achado) selAudio.value = achado.value;
}
selVideo.onchange = () => { sugerirSom(); };

// --- janela de transmitir ---
const modal = $('modal');
const TITULOS = { console: '🎮 Console', janela: '🕹️ Jogo do PC', tela: '🖥️ Tela inteira' };
const DICAS_QUAL = { 3000: '3 Mbps por pessoa assistindo. Para internet fraca ou muita gente vendo.', 6000: '6 Mbps por pessoa. Recomendado para a maioria.',
                     10000: '10 Mbps por pessoa. Precisa de internet boa.', 20000: '20 Mbps por pessoa. Só com internet muito boa e poucos assistindo.' };
const DICAS_PRIO = { fluidez: 'Mantém os quadros por segundo e baixa a nitidez. Melhor para jogos rápidos.',
                     nitidez: 'Mantém a imagem nítida e baixa os quadros. Melhor para texto, menus e jogos parados.' };
const RES = { 720: [1280, 720], 1080: [1920, 1080], 1440: [2560, 1440], 2160: [3840, 2160] };
let resol = ler('resol') || '1080', fps = ler('fps') || '60', prio = ler('prio') || 'fluidez';
const restricoesVideo = () => { const [w, h] = RES[resol]; return { width: { ideal: w, max: w }, height: { ideal: h, max: h }, frameRate: { ideal: Number(fps), max: Number(fps) } }; };
async function aplicarVideoAoVivo() {
  const vt = stream && stream.getVideoTracks()[0]; if (!vt) return;
  try { await vt.applyConstraints(restricoesVideo()); } catch (e) {}
  for (const c of ligacoes()) aplicarBitrate(c);
  mostrarSaida();
}
function mostrarSaida() {
  const vt = stream && stream.getVideoTracks()[0]; if (!vt) return;
  const st = vt.getSettings();
  if (st.width) toast(`Enviando ${st.width}×${st.height} a ${Math.round(st.frameRate || 0)} fps.`, '', 4000);
}
seg('segRes', 'r', resol, v => { resol = v; salvar('resol', v); if (aoVivo) aplicarVideoAoVivo(); });
seg('segFps', 'f', fps, v => { fps = v; salvar('fps', v); if (aoVivo) aplicarVideoAoVivo(); });
seg('segPrio', 'p', prio, v => { prio = v; salvar('prio', v); $('dicaPrio').textContent = DICAS_PRIO[prio]; if (aoVivo) for (const c of ligacoes()) aplicarBitrate(c); });
$('dicaPrio').textContent = DICAS_PRIO[prio];
function mostrarPasso(id) { for (const p of ['pFonte', 'pConfig']) $(p).classList.toggle('oculto', p !== id); modal.classList.remove('oculto'); }
function fecharModal() { modal.classList.add('oculto'); }
function abrirModal() { mostrarPasso('pFonte'); }
function atualizarQual() {
  document.querySelectorAll('#segQual button').forEach(b => b.classList.toggle('sel', b.dataset.q === qual));
  $('dicaQual').textContent = DICAS_QUAL[qual];
}
document.querySelectorAll('#segQual button').forEach(b => b.onclick = () => {
  qual = b.dataset.q; salvar('qual', qual); atualizarQual();
  if (aoVivo) for (const c of ligacoes()) aplicarBitrate(c);
});
atualizarQual();

document.querySelectorAll('.opcao').forEach(b => b.onclick = async () => {
  fonte = b.dataset.fonte;
  $('tituloConfig').textContent = TITULOS[fonte];
  $('cfgConsole').classList.toggle('oculto', fonte !== 'console');
  $('cfgJanela').classList.toggle('oculto', fonte !== 'janela');
  $('cfgTela').classList.toggle('oculto', fonte !== 'tela');
  $('notaJogo').classList.toggle('oculto', fonte === 'console');
  mostrarPasso('pConfig');
  if (fonte === 'console' && (!selVideo.options.length || /^Dispositivo \d/.test(selVideo.options[0].textContent))) {
    try { const t = await navigator.mediaDevices.getUserMedia({ video: true, audio: true }); t.getTracks().forEach(x => x.stop()); }
    catch (e) { toast('Sem permissão para a câmera/placa. Libere no ícone do cadeado ao lado do endereço.', 'erro'); }
    await listar();
  }
});
$('btnVoltar').onclick = () => mostrarPasso('pFonte');
document.querySelectorAll('[data-fechar]').forEach(b => b.onclick = fecharModal);
modal.onclick = e => { if (e.target === modal) fecharModal(); };
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !modal.classList.contains('oculto')) fecharModal(); });

$('btnComecar').onclick = () => { fecharModal(); iniciarTransmissao(); };

// --- captura ---
const SEM_PROC = { echoCancellation: false, noiseSuppression: false, autoGainControl: false };
async function capturar() {
  if (fonte === 'console') {
    const comSom = selAudio.value && selAudio.value !== 'nenhum';
    const s = await navigator.mediaDevices.getUserMedia({
      video: { deviceId: selVideo.value ? { exact: selVideo.value } : undefined, ...restricoesVideo() },
      audio: comSom ? { deviceId: { exact: selAudio.value }, ...SEM_PROC, channelCount: { ideal: 2 }, sampleRate: { ideal: 48000 } } : false
    });
    salvar('video', selVideo.value); salvar('audio', selAudio.value);
    return { s, faltaSom: false };
  }
  const VIDEO = restricoesVideo();
  if (fonte === 'janela') {
    const s = await navigator.mediaDevices.getDisplayMedia({
      video: VIDEO, audio: { ...SEM_PROC, restrictOwnAudio: true },
      systemAudio: 'exclude', windowAudio: 'window', monitorTypeSurfaces: 'exclude',
      selfBrowserSurface: 'exclude', surfaceSwitching: 'include'
    });
    // garantia: som do PC inteiro nunca vai
    if (s.getVideoTracks()[0].getSettings().displaySurface === 'monitor') s.getAudioTracks().forEach(t => { t.stop(); s.removeTrack(t); });
    return { s, faltaSom: !s.getAudioTracks().length };
  }
  // tela inteira: som do sistema, mas com o Chrome isolando o próprio áudio (as conversas ficam de fora)
  const s = await navigator.mediaDevices.getDisplayMedia({
    video: { ...VIDEO, displaySurface: 'monitor' },
    audio: { ...SEM_PROC, suppressLocalAudioPlayback: false, restrictOwnAudio: true },
    systemAudio: 'include', windowAudio: 'window', monitorTypeSurfaces: 'include',
    selfBrowserSurface: 'exclude', surfaceSwitching: 'include'
  });
  // só fica com o som se o Chrome confirmar que o isolamento está ligado
  let isolado = s.getAudioTracks().length > 0;
  for (const t of s.getAudioTracks()) {
    const ok = () => { try { return t.getSettings().restrictOwnAudio === true; } catch (e) { return false; } };
    if (!ok()) try { await t.applyConstraints({ restrictOwnAudio: { exact: true } }); } catch (e) {}
    if (!ok()) isolado = false;
  }
  if (s.getAudioTracks().length && !isolado) {
    s.getAudioTracks().forEach(t => { t.stop(); s.removeTrack(t); });
    toast('Seu Chrome não conseguiu isolar o som do sistema, então ele ficou de fora. Atualize o Chrome ou use <b>Adicionar som</b>.', 'aviso', 9000);
  }
  return { s, faltaSom: !s.getAudioTracks().length };
}

async function aplicarBitrate(call) {
  const pc = call && call.peerConnection; if (!pc) return;
  for (const snd of pc.getSenders()) {
    if (!snd.track || snd.track.kind !== 'video') continue;
    const p = snd.getParameters();
    if (!p.encodings || !p.encodings.length) p.encodings = [{}];
    // a 2ª tela leva metade da qualidade, para não dobrar o upload
    const ehSegunda = !!(call.metadata && call.metadata.segunda);
    p.encodings[0].maxBitrate = (ehSegunda ? Math.max(1500, Number(qual) / 2) : Number(qual)) * 1000;
    p.degradationPreference = ehSegunda ? 'balanced' : prio === 'nitidez' ? 'maintain-resolution' : 'maintain-framerate';
    try { await snd.setParameters(p); } catch (e) {}
  }
}
function enviarPara(id) {
  const a = assistentes.get(id); if (!a || !stream) return;
  if (a.call) try { a.call.close(); } catch (e) {}
  const call = peer.call(id, stream, { sdpTransform: sdpTransmissao, metadata: { tipo: 'video', codec: codecTransmissao } });
  a.call = call;
  const pc = call.peerConnection;
  if (pc) pc.addEventListener('connectionstatechange', () => {
    if (pc.connectionState === 'connected') { aplicarBitrate(call); setTimeout(() => conferirCodificador(pc), 8000); }
    // ligação que falhou e não voltou: larga, para não ficar ocupando upload nem contando como "assistindo"
    // (quem assiste reabre a tela sozinho, com uma ligação nova)
    else if (pc.connectionState === 'failed') setTimeout(() => {
      if (pc.connectionState !== 'failed' || assistentes.get(id) !== a || a.call !== call) return;
      anotarConexao(`🧹 A ligação com ${nomeDe(id)} (que assistia você) falhou e foi encerrada`);
      largarAssistente(id);
    }, 10000);
  });
}
// avisa uma vez se o vídeo está saindo pelo processador (pesado: um encode por pessoa assistindo)
let avisouCodificador = false;
async function conferirCodificador(pc) {
  if (avisouCodificador || !aoVivo || pc.connectionState !== 'connected') return;
  try {
    const st = await pc.getStats(); let o = null;
    st.forEach(r => { if (!o && r.type === 'outbound-rtp' && r.kind === 'video') o = r; });
    if (!o || !o.encoderImplementation || o.powerEfficientEncoder === true) return;
    if (!/libvpx|openh264|libaom|dav1d/i.test(o.encoderImplementation)) return;
    avisouCodificador = true;
    anotarConexao('🐢 O vídeo está sendo codificado pelo processador, não pela placa de vídeo');
    toast('🐢 Seu vídeo está saindo pelo <b>processador</b>, não pela placa de vídeo, e pode travar com várias pessoas assistindo.<br>No Chrome: Configurações → Sistema → ligue <b>"Usar aceleração gráfica quando disponível"</b> e reinicie o Chrome.', 'aviso', 15000);
  } catch (e) {}
}
function largarAssistente(id) {
  const a = assistentes.get(id); if (!a) return;
  assistentes.delete(id);
  try { a.call && a.call.close(); } catch (e) {}
  try { a.call2 && a.call2.close(); } catch (e) {}
  try { a.conn && a.conn.close(); } catch (e) {}
  if (aoVivo) atualizarAoVivo();
}
// quem saiu da sala (ou voltou com outro código) e deixou a ligação pendurada
setInterval(() => {
  if (!hubConn || !hubConn.open || !membros.length) return;
  for (const id of [...assistentes.keys()]) if (!membros.some(m => m.id === id)) {
    const a = assistentes.get(id);
    a._sumiu = (a._sumiu || 0) + 1;
    if (a._sumiu >= 2) { anotarConexao(`🧹 Encerrada a ligação de quem assistia você e já saiu da sala (${id.slice(0, 8)})`); largarAssistente(id); }
  } else assistentes.get(id)._sumiu = 0;
}, 15000);
function atualizarAoVivo() {
  document.body.classList.toggle('aoVivoAgora', aoVivo);
  $('aoVivoBox').classList.toggle('oculto', !aoVivo);
  $('btnTransmitir').classList.toggle('oculto', aoVivo);
  const n = assistentes.size;
  $('pilula').textContent = `AO VIVO · ${duracao(Date.now() - inicioLive)} · ${n} assistindo`;
  atualizarSom();
  atualizarSegunda();
  atualizarEspectadores();
}
setInterval(() => { if (aoVivo) atualizarAoVivo(); }, 30000);
// quem está assistindo a sua tela: fotos em cima da sua tela e nomes ao passar o mouse na pílula
function atualizarEspectadores() {
  const quem = [...assistentes.keys()].map(id => membros.find(m => m.id === id)).filter(Boolean);
  const nomes = quem.map(m => m.nome).join(', ');
  $('pilula').title = quem.length ? 'Assistindo: ' + nomes : 'Ninguém assistindo ainda';
  if (!telaLocal) return;
  let box = telaLocal.querySelector('.espectadores');
  if (!quem.length) { if (box) box.remove(); return; }
  if (!box) { box = document.createElement('div'); box.className = 'espectadores'; telaLocal.appendChild(box); }
  box.title = 'Assistindo: ' + nomes;
  box.innerHTML = '👀 ' + quem.slice(0, 5).map(m => avatarHTML(m)).join('') + `<span>${quem.length}</span>`;
}
$('pilula').onclick = () => {
  const quem = [...assistentes.keys()].map(id => membros.find(m => m.id === id)).filter(Boolean);
  toast(quem.length ? '👀 Assistindo você: <b>' + quem.map(m => esc(m.nome)).join(', ') + '</b>' : 'Ninguém está assistindo ainda.', '', 5000);
};
// miniatura da sua tela para a lista dos outros (a cada 30 s)
function enviarMiniatura() {
  if (!aoVivo || !telaLocal || !hubConn || !hubConn.open) return;
  const v = telaLocal.querySelector('video'); if (!v.videoWidth) return;
  const cv = document.createElement('canvas'); cv.width = 240; cv.height = 135;
  const g = cv.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 240, 135);
  const k = Math.min(240 / v.videoWidth, 135 / v.videoHeight), w = v.videoWidth * k, h = v.videoHeight * k;
  g.drawImage(v, (240 - w) / 2, (135 - h) / 2, w, h);
  const img = cv.toDataURL('image/jpeg', 0.6);
  if (img.length < 40000) hubConn.send({ tipo: 'thumb', img });
}
setInterval(enviarMiniatura, 30000);

/* ---- Som: um botão só, em qualquer modo ---- */
let semSomOk = false;   // a pessoa escolheu ficar sem som
const temSom = () => !!stream && stream.getAudioTracks().some(t => t.readyState === 'live');
function atualizarSom() {
  const ok = temSom();
  const b = $('btnSom');
  b.textContent = ok ? (fonte === 'tela' ? '🔊 Som do PC' : '🔊 Som do jogo') : '🔇 Adicionar som';
  b.classList.toggle('semSom', !ok);
  $('faixaSom').classList.toggle('oculto', !aoVivo || ok || semSomOk);
}
async function adicionarSom() {
  if (!stream) return;
  try {
    const so = await navigator.mediaDevices.getDisplayMedia({
      video: true, audio: { ...SEM_PROC, restrictOwnAudio: true },
      systemAudio: 'exclude', windowAudio: 'window', monitorTypeSurfaces: 'exclude', selfBrowserSurface: 'exclude'
    });
    const at = so.getAudioTracks()[0];
    if (at) pararExtras();   // larga a janela de som anterior, se houver
    // a imagem desta janela não é usada; fica desligada (parar poderia encerrar o som)
    so.getVideoTracks().forEach(t => { t.enabled = false; if (at) extras.push(t); });
    if (!at) { so.getVideoTracks().forEach(t => t.stop()); toast('Não veio som: a opção <b>"Partilhar também o áudio da app"</b> ficou desligada. Clique em <b>Adicionar som</b> de novo.', 'aviso', 8000); return; }
    at.contentHint = 'music';
    at.onended = atualizarSom;   // se parar de compartilhar a janela, a faixa volta
    stream.getAudioTracks().forEach(t => { t.stop(); stream.removeTrack(t); });
    stream.addTrack(at);
    semSomOk = false;
    for (const id of assistentes.keys()) enviarPara(id);
    atualizarSom();
    toast('🔊 Som adicionado: vai só o som do jogo.');
  } catch (e) {
    if (e.name !== 'NotAllowedError') toast('Não deu para pegar o som: ' + esc(e.message), 'erro');
  }
}
$('btnSom').onclick = () => {
  if (fonte === 'console') document.querySelector('.opcao[data-fonte=console]').click();   // trocar o som da placa
  else adicionarSom();
};
$('btnFaixaSom').onclick = adicionarSom;
$('btnFaixaFechar').onclick = () => { semSomOk = true; atualizarSom(); };

/* ---- 2ª tela: mais uma janela ou aba (um app, a live de um amigo…) como outra tela na grade ---- */
function atualizarSegunda() {
  const b = $('btnSegunda'); if (!b) return;
  b.textContent = segunda ? '✖ Tirar 2ª tela' : '➕ 2ª tela';
  b.title = segunda ? 'Parar de transmitir a 2ª tela' : 'Transmitir também outra janela ou aba (um app, a live de um amigo…) como mais uma tela';
}
function enviarSegunda(id) {
  const a = assistentes.get(id); if (!a || !segunda) return;
  if (a.call2) try { a.call2.close(); } catch (e) {}
  const call = peer.call(id, segunda, { sdpTransform: sdpTransmissao, metadata: { tipo: 'video', segunda: true, codec: codecTransmissao } });
  a.call2 = call;
  const pc = call.peerConnection;
  if (pc) pc.addEventListener('connectionstatechange', () => { if (pc.connectionState === 'connected') aplicarBitrate(call); });
}
async function adicionarSegunda() {
  if (!stream) return;
  try {
    const so = await navigator.mediaDevices.getDisplayMedia({
      video: { width: { max: 1920 }, height: { max: 1080 }, frameRate: { ideal: 30, max: 30 } },
      audio: { ...SEM_PROC, restrictOwnAudio: true },
      systemAudio: 'exclude', windowAudio: 'window', selfBrowserSurface: 'exclude', surfaceSwitching: 'include'
    });
    const vt = so.getVideoTracks()[0]; if (!vt) return;
    // tela inteira aqui levaria o som do PC todo (e as conversas): fica sem som
    if (vt.getSettings().displaySurface === 'monitor') so.getAudioTracks().forEach(t => { t.stop(); so.removeTrack(t); });
    so.getAudioTracks().forEach(t => t.contentHint = 'music');
    if (segunda) tirarSegunda(true);
    if (!aoVivo) { so.getTracks().forEach(t => t.stop()); return; }
    segunda = so;
    vt.onended = () => { if (segunda === so) tirarSegunda(); };
    if (!telaLocal2) { telaLocal2 = criarTela('eu2', nome + ' · 2ª tela', true); telaLocal2.querySelectorAll('[data-a=lapis]').forEach(b => b.remove()); if (telaLocal && telaLocal.parentNode === telaLocal2.parentNode) telaLocal.after(telaLocal2); arrumarFlex(); }
    telaLocal2.querySelector('video').srcObject = so;
    telaLocal2.querySelector('.aviso').classList.add('oculto');
    for (const id of assistentes.keys()) enviarSegunda(id);
    atualizarSegunda();
    toast('➕ 2ª tela no ar' + (so.getAudioTracks().length ? ', com o som dela.' : ', sem som.') + ' Ela aparece para a galera como mais uma tela sua.');
  } catch (e) {
    if (e.name !== 'NotAllowedError') toast('Não deu para pegar a 2ª tela: ' + esc(e.message), 'erro');
  }
}
function tirarSegunda(trocando) {
  const so = segunda; if (!so) return;
  segunda = null;
  so.getTracks().forEach(t => { t.onended = null; t.stop(); });
  for (const a of assistentes.values()) {
    if (a.call2) { try { a.call2.close(); } catch (e) {} a.call2 = null; }
    if (!trocando) try { a.conn && a.conn.open && a.conn.send({ tipo: 'semSegunda' }); } catch (e) {}
  }
  if (trocando) return;
  if (telaLocal2) {
    telaSaiu(telaLocal2);
    if (telaLocal2._painel) { clearInterval(telaLocal2._painel.tm); telaLocal2._painel = null; }
    telaLocal2.remove(); telaLocal2 = null; atualizarVazio();
  }
  atualizarSegunda();
}
$('btnSegunda').onclick = () => segunda ? tirarSegunda() : adicionarSegunda();

async function iniciarTransmissao() {
  try {
    const { s, faltaSom } = await capturar();
    const vt = s.getVideoTracks()[0];
    if (vt) { vt.contentHint = 'motion'; vt.onended = () => pararTransmissao(); }
    s.getAudioTracks().forEach(t => { t.contentHint = 'music'; t.onended = atualizarSom; });
    if (stream) { stream.getVideoTracks().forEach(t => t.onended = null); stream.getTracks().forEach(t => { t.onended = null; t.stop(); }); }
    pararExtras();
    const comecando = !aoVivo;
    if (!aoVivo) inicioLive = Date.now();
    stream = s; aoVivo = true;
    semSomOk = fonte === 'console' && selAudio.value === 'nenhum';
    if (!telaLocal) telaLocal = criarTela('eu', nome, true);
    telaLocal.querySelector('video').srcObject = stream;
    telaLocal.querySelector('.aviso').classList.add('oculto');
    for (const id of assistentes.keys()) enviarPara(id);
    atualizarAoVivo();
    enviarEstado();
    if (comecando) setTimeout(() => avisoAoVivo(true), 600);
    if (!faltaSom) toast('Você está <b>ao vivo</b>. Seus amigos já podem clicar em Assistir.');
    setTimeout(enviarMiniatura, 2500);
    setTimeout(mostrarSaida, 1200);
  } catch (e) {
    if (e.name === 'NotAllowedError') return;   // cancelou a escolha
    toast('Não deu para começar: ' + esc(e.message) + (fonte === 'console' ? '<br>Feche OBS, VLC ou outra guia que esteja usando a placa.' : ''), 'erro', 9000);
  }
}
function pararTransmissao() {
  tirarSegunda();
  if (stream) { stream.getVideoTracks().forEach(t => t.onended = null); stream.getTracks().forEach(t => { t.onended = null; t.stop(); }); }
  pararExtras();
  stream = null; aoVivo = false; esconderAvisoJogo();
  for (const a of assistentes.values()) if (a.call) try { a.call.close(); } catch (e) {}
  if (telaLocal) {
    telaSaiu(telaLocal);
    if (telaLocal._painel) { clearInterval(telaLocal._painel.tm); telaLocal._painel = null; }
    telaLocal.remove(); telaLocal = null; atualizarVazio();
  }
  atualizarAoVivo();
  enviarEstado();
}

$('btnTransmitir').onclick = abrirModal;
$('btnTrocar').onclick = abrirModal;
$('btnParar').onclick = pararTransmissao;
navigator.mediaDevices.addEventListener('devicechange', listar);
$('btnLink').onclick = async () => {
  const url = location.origin + location.pathname + '?sala=' + sala;
  try { await navigator.clipboard.writeText(url); toast('Link da sala copiado. É só mandar para a galera.'); }
  catch (e) { prompt('Link da sala:', url); }
};
listar();
