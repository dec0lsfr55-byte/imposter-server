const { WebSocketServer } = require('ws');
const http = require('http');

const server = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/plain', 'Access-Control-Allow-Origin': '*' });
    res.end('Imposter Game Server Running!');
});

const wss = new WebSocketServer({ server });

const parties = {};

wss.on('connection', (ws) => {
    let myParty = null;
    let myPid = null;

    ws.on('message', (msg) => {
        let data;
        try { data = JSON.parse(msg); } catch(e) { return; }

        switch(data.type) {
            case 'create': {
                const code = data.code;
                myParty = code;
                myPid = data.pid;
                parties[code] = {
                    state: data.state,
                    clients: [{ ws, pid: myPid }]
                };
                ws.send(JSON.stringify({ type: 'created' }));
                break;
            }
            case 'join': {
                const code = data.code;
                if (!parties[code]) {
                    ws.send(JSON.stringify({ type: 'error', msg: 'Party not found!' }));
                    return;
                }
                myParty = code;
                myPid = data.pid;
                parties[code].clients.push({ ws, pid: myPid });
                ws.send(JSON.stringify({ type: 'joined', state: parties[code].state }));
                break;
            }
            case 'update': {
                if (!myParty || !parties[myParty]) return;
                parties[myParty].state = data.state;
                parties[myParty].clients.forEach(c => {
                    if (c.ws.readyState === 1) {
                        c.ws.send(JSON.stringify({ type: 'state', state: data.state }));
                    }
                });
                break;
            }
            case 'action': {
                if (!myParty || !parties[myParty]) return;
                const owner = parties[myParty].clients[0];
                if (owner && owner.ws.readyState === 1) {
                    owner.ws.send(JSON.stringify({ type: 'action', action: data.action, from: myPid }));
                }
                break;
            }
        }
    });

    ws.on('close', () => {
        if (myParty && parties[myParty]) {
            parties[myParty].clients = parties[myParty].clients.filter(c => c.ws !== ws);
            if (parties[myParty].clients.length === 0) {
                delete parties[myParty];
            }
        }
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log('Server running on port ' + PORT);
});
