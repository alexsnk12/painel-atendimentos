"use strict";

const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { randomBytes, timingSafeEqual } = require("node:crypto");

const { criarStore, STATUS_VALIDOS, PRIORIDADES_VALIDAS } = require("./store");
const { validarAtendimento, validarFiltro, ErroValidacao } = require("./validation");

const PASTA_PUBLICA = path.join(__dirname, "..", "public");
const TIPOS_CONTEUDO = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
};

function responderJson(res, status, dados) {
  const corpo = JSON.stringify(dados);
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(corpo);
}

function lerCorpoJson(req) {
  return new Promise((resolve, reject) => {
    let texto = "";
    req.on("data", (parte) => {
      texto += parte;
      if (texto.length > 100_000) {
        reject(new ErroValidacao("Corpo da requisição muito grande."));
        req.destroy();
      }
    });
    req.on("end", () => {
      if (!texto) return resolve({});
      try {
        resolve(JSON.parse(texto));
      } catch {
        reject(new ErroValidacao("JSON inválido no corpo da requisição."));
      }
    });
    req.on("error", reject);
  });
}

function comparacaoSegura(a, b) {
  const bufferA = Buffer.from(String(a));
  const bufferB = Buffer.from(String(b));
  if (bufferA.length !== bufferB.length) return false;
  return timingSafeEqual(bufferA, bufferB);
}

function servirArquivoEstatico(res, caminhoUrl) {
  const nomeArquivo = caminhoUrl === "/" ? "index.html" : caminhoUrl.slice(1);
  const caminhoArquivo = path.join(PASTA_PUBLICA, nomeArquivo);

  // Impede sair da pasta pública (ex.: /../src/app.js).
  if (!caminhoArquivo.startsWith(PASTA_PUBLICA)) {
    return responderJson(res, 404, { erro: "Arquivo não encontrado." });
  }
  fs.readFile(caminhoArquivo, (erro, conteudo) => {
    if (erro) {
      return responderJson(res, 404, { erro: "Arquivo não encontrado." });
    }
    const tipo =
      TIPOS_CONTEUDO[path.extname(caminhoArquivo)] || "application/octet-stream";
    res.writeHead(200, { "Content-Type": tipo });
    res.end(conteudo);
  });
}

/**
 * Cria o servidor HTTP do painel.
 * Opções: dataFile (null = memória), demoUser, demoPassword.
 */
function criarServidor(opcoes = {}) {
  const store = criarStore(opcoes.dataFile ?? null);
  const usuarioDemo = opcoes.demoUser || process.env.DEMO_USER || "admin";
  const senhaDemo = opcoes.demoPassword || process.env.DEMO_PASSWORD || "demo123";
  const sessoes = new Map(); // token -> usuário

  function autenticado(req) {
    const cabecalho = req.headers.authorization || "";
    const [tipo, token] = cabecalho.split(" ");
    return tipo === "Bearer" && token && sessoes.has(token) ? token : null;
  }

  async function tratarApi(req, res, url) {
    if (url.pathname === "/api/health" && req.method === "GET") {
      return responderJson(res, 200, { status: "ok" });
    }

    if (url.pathname === "/api/login" && req.method === "POST") {
      const corpo = await lerCorpoJson(req);
      const usuarioOk = comparacaoSegura(corpo.usuario ?? "", usuarioDemo);
      const senhaOk = comparacaoSegura(corpo.senha ?? "", senhaDemo);
      if (!usuarioOk || !senhaOk) {
        return responderJson(res, 401, { erro: "Usuário ou senha inválidos." });
      }
      const token = randomBytes(24).toString("hex");
      sessoes.set(token, usuarioDemo);
      return responderJson(res, 200, { token, usuario: usuarioDemo });
    }

    const token = autenticado(req);
    if (!token) {
      return responderJson(res, 401, {
        erro: "Não autorizado. Faça login para continuar.",
      });
    }

    if (url.pathname === "/api/logout" && req.method === "POST") {
      sessoes.delete(token);
      return responderJson(res, 200, { mensagem: "Sessão encerrada." });
    }

    if (url.pathname === "/api/atendimentos" && req.method === "GET") {
      const filtros = {
        busca: url.searchParams.get("busca") || "",
        status: validarFiltro(url.searchParams.get("status"), STATUS_VALIDOS, "status"),
        prioridade: validarFiltro(
          url.searchParams.get("prioridade"),
          PRIORIDADES_VALIDAS,
          "prioridade"
        ),
      };
      return responderJson(res, 200, store.listar(filtros));
    }

    if (url.pathname === "/api/atendimentos" && req.method === "POST") {
      const dados = validarAtendimento(await lerCorpoJson(req));
      return responderJson(res, 201, store.criar(dados));
    }

    const correspondencia = url.pathname.match(/^\/api\/atendimentos\/([^/]+)$/);
    if (correspondencia) {
      const id = decodeURIComponent(correspondencia[1]);

      if (req.method === "GET") {
        const item = store.buscarPorId(id);
        if (!item) {
          return responderJson(res, 404, { erro: "Atendimento não encontrado." });
        }
        return responderJson(res, 200, item);
      }

      if (req.method === "PUT" || req.method === "PATCH") {
        const dados = validarAtendimento(await lerCorpoJson(req), {
          parcial: req.method === "PATCH",
        });
        const item = store.atualizar(id, dados);
        if (!item) {
          return responderJson(res, 404, { erro: "Atendimento não encontrado." });
        }
        return responderJson(res, 200, item);
      }

      if (req.method === "DELETE") {
        if (!store.excluir(id)) {
          return responderJson(res, 404, { erro: "Atendimento não encontrado." });
        }
        res.writeHead(204);
        return res.end();
      }

      return responderJson(res, 405, { erro: "Método não permitido." });
    }

    return responderJson(res, 404, { erro: "Rota não encontrada." });
  }

  const servidor = http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://localhost");
    try {
      if (url.pathname.startsWith("/api/")) {
        await tratarApi(req, res, url);
      } else if (req.method === "GET") {
        servirArquivoEstatico(res, url.pathname);
      } else {
        responderJson(res, 405, { erro: "Método não permitido." });
      }
    } catch (erro) {
      if (erro instanceof ErroValidacao) {
        responderJson(res, erro.status, { erro: erro.message });
      } else {
        console.error(erro);
        responderJson(res, 500, { erro: "Erro interno do servidor." });
      }
    }
  });

  return servidor;
}

module.exports = { criarServidor };
