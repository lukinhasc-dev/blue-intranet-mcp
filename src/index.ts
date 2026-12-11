#!/usr/bin/env node

import { createServer } from 'node:http';
import { config } from './config.js';
import { atenderPedido } from './servidor.js';

const httpServer = createServer((req, res) => {
  atenderPedido(req, res).catch((err) => {
    console.error('[blue-intranet-mcp]', err instanceof Error ? err.message : err);
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Erro ao processar o MCP.' }));
    }
  });
});

httpServer.listen(config.port, '0.0.0.0', () => {
  console.log(`[blue-intranet-mcp] HTTP em 0.0.0.0:${config.port}/mcp`);
});
