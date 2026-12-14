"use strict";

const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { criarServidor } = require("../src/app");

let servidor;
let base;
let token;

before(async () => {
  servidor = criarServidor({ dataFile: null });
  await new Promise((resolve) => servidor.listen(0, resolve));
  base = `http://127.0.0.1:${servidor.address().port}`;
});

after(() => servidor.close());

async function requisicao(caminho, opcoes = {}) {
  const resposta = await fetch(`${base}${caminho}`, {
    ...opcoes,
    headers: {
      "Content-Type": "application/json",
      ...(opcoes.token ? { Authorization: `Bearer ${opcoes.token}` } : {}),
    },
  });
  const texto = await resposta.text();
  return { status: resposta.status, dados: texto ? JSON.parse(texto) : null };
}

test("health responde ok", async () => {
  const { status, dados } = await requisicao("/api/health");
  assert.equal(status, 200);
  assert.equal(dados.status, "ok");
});

test("rota protegida sem login retorna 401", async () => {
  const { status } = await requisicao("/api/atendimentos");
  assert.equal(status, 401);
});

test("login com senha errada retorna 401", async () => {
  const { status } = await requisicao("/api/login", {
    method: "POST",
    body: JSON.stringify({ usuario: "admin", senha: "errada" }),
  });
  assert.equal(status, 401);
});

test("login de demonstração retorna token", async () => {
  const { status, dados } = await requisicao("/api/login", {
    method: "POST",
    body: JSON.stringify({ usuario: "admin", senha: "demo123" }),
  });
  assert.equal(status, 200);
  assert.ok(dados.token);
  token = dados.token;
});

test("lista inicial traz os atendimentos de exemplo", async () => {
  const { status, dados } = await requisicao("/api/atendimentos", { token });
  assert.equal(status, 200);
  assert.equal(dados.length, 3);
});

test("cria atendimento e busca por termo", async () => {
  const criado = await requisicao("/api/atendimentos", {
    method: "POST",
    token,
    body: JSON.stringify({
      titulo: "Ligar para confirmar entrega",
      cliente: "Cliente teste",
      descricao: "Confirmar horário",
      status: "aberto",
      prioridade: "alta",
    }),
  });
  assert.equal(criado.status, 201);
  assert.equal(criado.dados.titulo, "Ligar para confirmar entrega");

  const busca = await requisicao(
    "/api/atendimentos?busca=confirmar%20entrega",
    { token }
  );
  assert.equal(busca.dados.length, 1);
  assert.equal(busca.dados[0].id, criado.dados.id);
});

test("filtra por status e prioridade", async () => {
  const { dados } = await requisicao(
    "/api/atendimentos?status=aberto&prioridade=alta",
    { token }
  );
  assert.ok(dados.length >= 1);
  assert.ok(dados.every((i) => i.status === "aberto" && i.prioridade === "alta"));
});

test("filtro inválido retorna 400", async () => {
  const { status } = await requisicao("/api/atendimentos?status=inexistente", {
    token,
  });
  assert.equal(status, 400);
});

test("criação sem título retorna 400", async () => {
  const { status, dados } = await requisicao("/api/atendimentos", {
    method: "POST",
    token,
    body: JSON.stringify({ cliente: "Sem título" }),
  });
  assert.equal(status, 400);
  assert.match(dados.erro, /titulo/);
});

test("status inválido na criação retorna 400", async () => {
  const { status } = await requisicao("/api/atendimentos", {
    method: "POST",
    token,
    body: JSON.stringify({ titulo: "X", cliente: "Y", status: "voando" }),
  });
  assert.equal(status, 400);
});

test("atualiza status com PATCH e detalha com GET", async () => {
  const lista = await requisicao("/api/atendimentos?status=aberto", { token });
  const alvo = lista.dados[0];

  const atualizado = await requisicao(`/api/atendimentos/${alvo.id}`, {
    method: "PATCH",
    token,
    body: JSON.stringify({ status: "concluido" }),
  });
  assert.equal(atualizado.status, 200);
  assert.equal(atualizado.dados.status, "concluido");

  const detalhe = await requisicao(`/api/atendimentos/${alvo.id}`, { token });
  assert.equal(detalhe.dados.status, "concluido");
});

test("exclui atendimento e depois retorna 404", async () => {
  const criado = await requisicao("/api/atendimentos", {
    method: "POST",
    token,
    body: JSON.stringify({ titulo: "Temporário", cliente: "Cliente teste" }),
  });
  const exclusao = await requisicao(`/api/atendimentos/${criado.dados.id}`, {
    method: "DELETE",
    token,
  });
  assert.equal(exclusao.status, 204);

  const detalhe = await requisicao(`/api/atendimentos/${criado.dados.id}`, {
    token,
  });
  assert.equal(detalhe.status, 404);
});

test("id inexistente retorna 404", async () => {
  const { status } = await requisicao("/api/atendimentos/nao-existe", { token });
  assert.equal(status, 404);
});

test("JSON inválido retorna 400", async () => {
  const resposta = await fetch(`${base}/api/atendimentos`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: "{invalido",
  });
  assert.equal(resposta.status, 400);
});

test("página inicial é servida", async () => {
  const resposta = await fetch(`${base}/`);
  assert.equal(resposta.status, 200);
  const html = await resposta.text();
  assert.match(html, /Painel de Atendimentos/);
});

test("logout invalida o token", async () => {
  const saida = await requisicao("/api/logout", { method: "POST", token });
  assert.equal(saida.status, 200);
  const depois = await requisicao("/api/atendimentos", { token });
  assert.equal(depois.status, 401);
});
