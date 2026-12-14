"use strict";

// Front-end em JavaScript puro, consumindo a API REST do próprio servidor.

const ROTULOS_STATUS = {
  aberto: "Aberto",
  em_andamento: "Em andamento",
  concluido: "Concluído",
};
const ROTULOS_PRIORIDADE = { baixa: "Baixa", media: "Média", alta: "Alta" };

const telaLogin = document.getElementById("tela-login");
const telaPainel = document.getElementById("tela-painel");
const lista = document.getElementById("lista");

let token = sessionStorage.getItem("token") || "";

async function chamarApi(caminho, opcoes = {}) {
  const resposta = await fetch(caminho, {
    ...opcoes,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(opcoes.headers || {}),
    },
  });
  if (resposta.status === 204) return null;
  const dados = await resposta.json().catch(() => ({}));
  if (!resposta.ok) {
    throw new Error(dados.erro || `Erro ${resposta.status} ao falar com o servidor.`);
  }
  return dados;
}

function mostrarTela(logado) {
  telaLogin.hidden = logado;
  telaPainel.hidden = !logado;
}

function formatarData(iso) {
  return new Date(iso).toLocaleString("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  });
}

function atualizarResumo(itens) {
  document.getElementById("total-aberto").textContent =
    itens.filter((i) => i.status === "aberto").length;
  document.getElementById("total-andamento").textContent =
    itens.filter((i) => i.status === "em_andamento").length;
  document.getElementById("total-concluido").textContent =
    itens.filter((i) => i.status === "concluido").length;
}

function criarItemLista(item) {
  const elemento = document.createElement("li");
  elemento.className = `item prioridade-${item.prioridade}`;

  const titulo = document.createElement("h3");
  titulo.textContent = item.titulo;

  const cliente = document.createElement("p");
  cliente.textContent = `Cliente: ${item.cliente}`;

  const descricao = document.createElement("p");
  descricao.textContent = item.descricao;

  const meta = document.createElement("p");
  meta.className = "meta";
  const etiquetaStatus = document.createElement("span");
  etiquetaStatus.className = "etiqueta";
  etiquetaStatus.textContent = ROTULOS_STATUS[item.status];
  const etiquetaPrioridade = document.createElement("span");
  etiquetaPrioridade.className = "etiqueta";
  etiquetaPrioridade.textContent = `Prioridade ${ROTULOS_PRIORIDADE[item.prioridade]}`;
  meta.append(
    etiquetaStatus,
    " ",
    etiquetaPrioridade,
    ` · Atualizado em ${formatarData(item.atualizadoEm)}`
  );

  const acoes = document.createElement("div");
  acoes.className = "acoes";
  const botaoEditar = document.createElement("button");
  botaoEditar.className = "botao";
  botaoEditar.textContent = "Editar";
  botaoEditar.addEventListener("click", () => preencherFormulario(item));
  const botaoExcluir = document.createElement("button");
  botaoExcluir.className = "botao perigo";
  botaoExcluir.textContent = "Excluir";
  botaoExcluir.addEventListener("click", () => excluir(item));
  acoes.append(botaoEditar, botaoExcluir);

  elemento.append(titulo, cliente);
  if (item.descricao) elemento.append(descricao);
  elemento.append(meta, acoes);
  return elemento;
}

async function carregar() {
  const carregando = document.getElementById("estado-carregando");
  const erro = document.getElementById("estado-erro");
  const vazio = document.getElementById("estado-vazio");
  carregando.hidden = false;
  erro.hidden = true;
  vazio.hidden = true;

  const parametros = new URLSearchParams({
    busca: document.getElementById("filtro-busca").value,
    status: document.getElementById("filtro-status").value,
    prioridade: document.getElementById("filtro-prioridade").value,
  });

  try {
    const [itens, todos] = await Promise.all([
      chamarApi(`/api/atendimentos?${parametros}`),
      chamarApi("/api/atendimentos"),
    ]);
    atualizarResumo(todos);
    lista.replaceChildren(...itens.map(criarItemLista));
    vazio.hidden = itens.length > 0;
  } catch (e) {
    if (e.message.includes("Não autorizado")) {
      sair(false);
      return;
    }
    erro.textContent = e.message;
    erro.hidden = false;
  } finally {
    carregando.hidden = true;
  }
}

function preencherFormulario(item) {
  document.getElementById("campo-id").value = item.id;
  document.getElementById("campo-titulo").value = item.titulo;
  document.getElementById("campo-cliente").value = item.cliente;
  document.getElementById("campo-descricao").value = item.descricao;
  document.getElementById("campo-status").value = item.status;
  document.getElementById("campo-prioridade").value = item.prioridade;
  document.getElementById("titulo-formulario").textContent = "Editar atendimento";
  document.getElementById("botao-salvar").textContent = "Salvar alterações";
  document.getElementById("botao-cancelar").hidden = false;
  document.getElementById("campo-titulo").focus();
}

function limparFormulario() {
  document.getElementById("form-atendimento").reset();
  document.getElementById("campo-id").value = "";
  document.getElementById("titulo-formulario").textContent = "Novo atendimento";
  document.getElementById("botao-salvar").textContent = "Adicionar";
  document.getElementById("botao-cancelar").hidden = true;
  document.getElementById("erro-formulario").hidden = true;
}

async function excluir(item) {
  if (!confirm(`Excluir o atendimento "${item.titulo}"?`)) return;
  try {
    await chamarApi(`/api/atendimentos/${item.id}`, { method: "DELETE" });
    await carregar();
  } catch (e) {
    const erro = document.getElementById("estado-erro");
    erro.textContent = e.message;
    erro.hidden = false;
  }
}

async function sair(chamarServidor = true) {
  if (chamarServidor && token) {
    await chamarApi("/api/logout", { method: "POST" }).catch(() => {});
  }
  token = "";
  sessionStorage.removeItem("token");
  mostrarTela(false);
}

document.getElementById("form-login").addEventListener("submit", async (evento) => {
  evento.preventDefault();
  const erro = document.getElementById("erro-login");
  erro.hidden = true;
  try {
    const dados = await chamarApi("/api/login", {
      method: "POST",
      body: JSON.stringify({
        usuario: document.getElementById("login-usuario").value,
        senha: document.getElementById("login-senha").value,
      }),
    });
    token = dados.token;
    sessionStorage.setItem("token", token);
    mostrarTela(true);
    await carregar();
  } catch (e) {
    erro.textContent = e.message;
    erro.hidden = false;
  }
});

document.getElementById("form-atendimento").addEventListener("submit", async (evento) => {
  evento.preventDefault();
  const erro = document.getElementById("erro-formulario");
  erro.hidden = true;
  const id = document.getElementById("campo-id").value;
  const corpo = {
    titulo: document.getElementById("campo-titulo").value,
    cliente: document.getElementById("campo-cliente").value,
    descricao: document.getElementById("campo-descricao").value,
    status: document.getElementById("campo-status").value,
    prioridade: document.getElementById("campo-prioridade").value,
  };
  try {
    await chamarApi(id ? `/api/atendimentos/${id}` : "/api/atendimentos", {
      method: id ? "PUT" : "POST",
      body: JSON.stringify(corpo),
    });
    limparFormulario();
    await carregar();
  } catch (e) {
    erro.textContent = e.message;
    erro.hidden = false;
  }
});

document.getElementById("botao-cancelar").addEventListener("click", limparFormulario);
document.getElementById("botao-sair").addEventListener("click", () => sair());

let temporizadorBusca;
document.getElementById("filtro-busca").addEventListener("input", () => {
  clearTimeout(temporizadorBusca);
  temporizadorBusca = setTimeout(carregar, 300);
});
document.getElementById("filtro-status").addEventListener("change", carregar);
document.getElementById("filtro-prioridade").addEventListener("change", carregar);

if (token) {
  mostrarTela(true);
  carregar();
} else {
  mostrarTela(false);
}
