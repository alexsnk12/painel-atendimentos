"use strict";

const path = require("node:path");
const { criarServidor } = require("./app");

const porta = Number(process.env.PORT) || 3000;
const dataFile = process.env.DATA_FILE
  ? path.resolve(process.env.DATA_FILE)
  : path.join(__dirname, "..", "data", "atendimentos.json");

const servidor = criarServidor({ dataFile });

servidor.listen(porta, () => {
  console.log(`Painel de atendimentos rodando em http://localhost:${porta}`);
  console.log("Login de demonstração: admin / demo123 (apenas desenvolvimento)");
});
