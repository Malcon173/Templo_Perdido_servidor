# Servidor do Templo Perdido (Render)

Servidor WebSocket em Node.js. Suba estes 4 arquivos (`servidor.js`, `package.json`, `render.yaml`, `README.md`)
em um repositorio do GitHub e crie um **Web Service** na Render apontando para ele
(Build: `npm install`, Start: `npm start`).

No jogo: Jogar > Modo Online > escolha o personagem > digite o endereco da Render
(ex.: `templo-perdido-servidor.onrender.com`) e o codigo da sala.

- O primeiro jogador da sala define quantos jogadores (2, 3 ou 4). A partida comeca quando a sala enche.
- Personagens nao podem repetir na mesma sala. Salas diferentes = codigos diferentes.
- Plano gratuito: o servico dorme apos ~15 min sem uso; o primeiro acesso pode demorar cerca de 1 minuto.
