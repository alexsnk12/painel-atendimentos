"use strict";

const { STATUS_VALIDOS, PRIORIDADES_VALIDAS } = require("./store");

class ErroValidacao extends Error {
  constructor(mensagem) {
    super(mensagem);
    this.status = 400;
  }
}

function textoObrigatorio(valor, campo, maximo) {
  if (typeof valor !== "string" || !valor.trim()) {
    throw new ErroValidacao(`O campo "${campo}" é obrigatório.`);
  }
  const texto = valor.trim();
  if (texto.length > maximo) {
    throw new ErroValidacao(
      `O campo "${campo}" deve ter no máximo ${maximo} caracteres.`
    );
  }
  return texto;
}

function textoOpcional(valor, campo, maximo) {
  if (valor === undefined || valor === null || valor === "") return "";
  if (typeof valor !== "string") {
    throw new ErroValidacao(`O campo "${campo}" deve ser texto.`);
  }
  const texto = valor.trim();
  if (texto.length > maximo) {
    throw new ErroValidacao(
      `O campo "${campo}" deve ter no máximo ${maximo} caracteres.`
    );
  }
  return texto;
}

function validarAtendimento(corpo, { parcial = false } = {}) {
  if (!corpo || typeof corpo !== "object" || Array.isArray(corpo)) {
    throw new ErroValidacao("O corpo da requisição deve ser um objeto JSON.");
  }

  const dados = {};

  if (!parcial || corpo.titulo !== undefined) {
    dados.titulo = textoObrigatorio(corpo.titulo, "titulo", 120);
  }
  if (!parcial || corpo.cliente !== undefined) {
    dados.cliente = textoObrigatorio(corpo.cliente, "cliente", 80);
  }
  if (!parcial || corpo.descricao !== undefined) {
    dados.descricao = textoOpcional(corpo.descricao, "descricao", 500);
  }
  if (!parcial || corpo.status !== undefined) {
    const status = corpo.status ?? "aberto";
    if (!STATUS_VALIDOS.includes(status)) {
      throw new ErroValidacao(
        `Status inválido. Use um destes: ${STATUS_VALIDOS.join(", ")}.`
      );
    }
    dados.status = status;
  }
  if (!parcial || corpo.prioridade !== undefined) {
    const prioridade = corpo.prioridade ?? "media";
    if (!PRIORIDADES_VALIDAS.includes(prioridade)) {
      throw new ErroValidacao(
        `Prioridade inválida. Use uma destas: ${PRIORIDADES_VALIDAS.join(", ")}.`
      );
    }
    dados.prioridade = prioridade;
  }

  if (parcial && Object.keys(dados).length === 0) {
    throw new ErroValidacao("Informe ao menos um campo para atualizar.");
  }
  return dados;
}

function validarFiltro(valor, validos, nome) {
  if (!valor) return "";
  if (!validos.includes(valor)) {
    throw new ErroValidacao(
      `Filtro "${nome}" inválido. Use um destes: ${validos.join(", ")}.`
    );
  }
  return valor;
}

module.exports = { validarAtendimento, validarFiltro, ErroValidacao };
