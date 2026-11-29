// Servidor online do jogo Templo Perdido (WebSocket) - feito para hospedar na Render.
// Organiza salas de 2 a 4 jogadores, impede personagens repetidos, sincroniza a troca de cena
// e repassa a posicao de cada jogador para os outros.
const http = require('http');
const { WebSocketServer } = require('ws');

const PORTA = process.env.PORT || 10000;
const PRIMEIRA_CENA = 1;
const ULTIMA_CENA = 19;
const PERSONAGENS = 4;

const salas = new Map();
let proximoId = 1;

// resposta HTTP simples (a Render usa isso para saber que o servidor esta de pe)
const servidor = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Servidor Templo Perdido ativo. Salas: ' + salas.size + '\n');
});

const wss = new WebSocketServer({ server: servidor, maxPayload: 4096 });

function enviar(ws, obj) {
  if (ws.readyState === 1) ws.send(JSON.stringify(obj));
}

function paraSala(sala, obj, exceto) {
  for (const j of sala.jogadores.values()) {
    if (j.ws !== exceto) enviar(j.ws, obj);
  }
}

function enviarLista(sala) {
  const jogadores = [...sala.jogadores.values()].map((j) => ({ id: j.ws.id, p: j.p }));
  paraSala(sala, { t: 'lista', jogadores, tamanho: sala.tamanho });
}

function numero(v) {
  return typeof v === 'number' && Number.isFinite(v);
}

function entrar(ws, m) {
  if (ws.sala) return;
  const p = m.p;
  const n = m.n;
  if (!Number.isInteger(p) || p < 0 || p >= PERSONAGENS) return enviar(ws, { t: 'recusado', msg: 'Personagem inválido.' });
  if (!Number.isInteger(n) || n < 2 || n > 4) return enviar(ws, { t: 'recusado', msg: 'Tamanho de sala inválido.' });
  const nome = String(m.sala || 'sala1').trim().slice(0, 20).toLowerCase() || 'sala1';

  let sala = salas.get(nome);
  if (!sala) {
    sala = { nome, tamanho: n, jogadores: new Map(), iniciada: false, cena: PRIMEIRA_CENA };
    salas.set(nome, sala);
  }
  if (sala.iniciada) return enviar(ws, { t: 'recusado', msg: 'A partida desta sala já começou. Use outro código de sala.' });
  if (sala.jogadores.size >= sala.tamanho) return enviar(ws, { t: 'recusado', msg: 'A sala está cheia.' });
  for (const j of sala.jogadores.values()) {
    if (j.p === p) return enviar(ws, { t: 'recusado', msg: 'Esse personagem já foi escolhido por outro jogador. Volte e escolha outro.' });
  }

  sala.jogadores.set(ws.id, { ws, p });
  ws.sala = sala;
  console.log(`[${sala.nome}] jogador ${ws.id} entrou (${sala.jogadores.size}/${sala.tamanho})`);
  enviarLista(sala);

  if (sala.jogadores.size >= sala.tamanho) {
    sala.iniciada = true;
    console.log(`[${sala.nome}] sala completa: iniciando partida`);
    setTimeout(() => {
      if (sala.iniciada && sala.jogadores.size > 0) {
        sala.cena = PRIMEIRA_CENA;
        paraSala(sala, { t: 'cena', n: PRIMEIRA_CENA });
      }
    }, 1500);
  }
}

function tratar(ws, m) {
  if (!m || typeof m.t !== 'string') return;
  switch (m.t) {
    case 'entrar':
      entrar(ws, m);
      break;
    case 'pos': {
      const sala = ws.sala;
      if (!sala || !sala.iniciada) return;
      if (!numero(m.x) || !numero(m.y) || !Number.isInteger(m.c)) return;
      paraSala(sala, { t: 'pos', id: ws.id, x: m.x, y: m.y, v: !!m.v, a: String(m.a || 'parado').slice(0, 12), c: m.c }, ws);
      break;
    }
    case 'cena': {
      const sala = ws.sala;
      if (!sala || !sala.iniciada) return;
      if (!Number.isInteger(m.n) || m.n < 1 || m.n > ULTIMA_CENA || m.n === sala.cena) return;
      sala.cena = m.n;
      console.log(`[${sala.nome}] cena ${m.n}`);
      paraSala(sala, { t: 'cena', n: m.n });
      break;
    }
    case 'ping':
      enviar(ws, { t: 'pong' });
      break;
  }
}

function sair(ws) {
  const sala = ws.sala;
  if (!sala) return;
  sala.jogadores.delete(ws.id);
  console.log(`[${sala.nome}] jogador ${ws.id} saiu`);
  if (sala.jogadores.size === 0) {
    salas.delete(sala.nome);
    console.log(`[${sala.nome}] sala vazia removida`);
  } else {
    enviarLista(sala);
  }
}

wss.on('connection', (ws) => {
  ws.id = proximoId++;
  ws.sala = null;
  ws.vivo = true;
  ws.on('pong', () => { ws.vivo = true; });
  ws.on('message', (dados) => {
    let m;
    try { m = JSON.parse(dados.toString()); } catch (e) { return; }
    tratar(ws, m);
  });
  ws.on('close', () => sair(ws));
  ws.on('error', () => {});
  enviar(ws, { t: 'id', id: ws.id });
});

// mantem as conexoes vivas e derruba as que sumiram
setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.vivo) { ws.terminate(); continue; }
    ws.vivo = false;
    ws.ping();
  }
}, 30000);

servidor.listen(PORTA, () => console.log('Servidor Templo Perdido ouvindo na porta ' + PORTA));

module.exports = { servidor, wss };
