"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { randomUUID } = require("node:crypto");

const STATUS_VALIDOS = ["aberto", "em_andamento", "concluido"];
const PRIORIDADES_VALIDAS = ["baixa", "media", "alta"];

// Dados de exemplo genéricos, criados apenas na primeira execução,
// para o painel não abrir vazio na demonstração.
function dadosIniciais() {
  const agora = new Date().toISOString();
  return [
    {
      id: randomUUID(),
      titulo: "Retornar contato sobre orçamento",
      cliente: "Cliente exemplo A",
      descricao: "Enviar proposta revisada e confirmar prazo.",
      status: "aberto",
      prioridade: "alta",
      criadoEm: agora,
      atualizadoEm: agora,
    },
    {
      id: randomUUID(),
      titulo: "Atualizar cadastro no sistema",
      cliente: "Cliente exemplo B",
      descricao: "Conferir dados de contato e endereço de entrega.",
      status: "em_andamento",
      prioridade: "media",
      criadoEm: agora,
      atualizadoEm: agora,
    },
    {
      id: randomUUID(),
      titulo: "Confirmar recebimento de documento",
      cliente: "Cliente exemplo C",
      descricao: "Documento recebido e arquivado.",
      status: "concluido",
      prioridade: "baixa",
      criadoEm: agora,
      atualizadoEm: agora,
    },
  ];
}

/**
 * Persistência simples em arquivo JSON.
 * Se `dataFile` for null, os dados ficam só em memória (usado nos testes).
 */
function criarStore(dataFile) {
  let atendimentos;

  if (dataFile && fs.existsSync(dataFile)) {
    atendimentos = JSON.parse(fs.readFileSync(dataFile, "utf8"));
  } else {
    atendimentos = dadosIniciais();
    salvar();
  }

  function salvar() {
    if (!dataFile) return;
    fs.mkdirSync(path.dirname(dataFile), { recursive: true });
    fs.writeFileSync(dataFile, JSON.stringify(atendimentos, null, 2));
  }

  return {
    listar({ busca = "", status = "", prioridade = "" } = {}) {
      const termo = busca.trim().toLowerCase();
      return atendimentos
        .filter((item) => !status || item.status === status)
        .filter((item) => !prioridade || item.prioridade === prioridade)
        .filter(
          (item) =>
            !termo ||
            item.titulo.toLowerCase().includes(termo) ||
            item.cliente.toLowerCase().includes(termo) ||
            item.descricao.toLowerCase().includes(termo)
        )
        .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
    },

    buscarPorId(id) {
      return atendimentos.find((item) => item.id === id) || null;
    },

    criar(dados) {
      const agora = new Date().toISOString();
      const novo = {
        id: randomUUID(),
        ...dados,
        criadoEm: agora,
        atualizadoEm: agora,
      };
      atendimentos.push(novo);
      salvar();
      return novo;
    },

    atualizar(id, dados) {
      const item = this.buscarPorId(id);
      if (!item) return null;
      Object.assign(item, dados, { atualizadoEm: new Date().toISOString() });
      salvar();
      return item;
    },

    excluir(id) {
      const indice = atendimentos.findIndex((item) => item.id === id);
      if (indice === -1) return false;
      atendimentos.splice(indice, 1);
      salvar();
      return true;
    },
  };
}

module.exports = { criarStore, STATUS_VALIDOS, PRIORIDADES_VALIDAS };
