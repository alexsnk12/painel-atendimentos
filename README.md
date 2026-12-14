# Painel de Atendimentos

Aplicação full-stack em JavaScript para organizar atendimentos e tarefas de uma rotina de atendimento ao cliente: o que está aberto, o que está em andamento e o que já foi concluído, com prioridade e busca.

O projeto junta um back-end Node.js com API REST e um front-end em HTML, CSS e JavaScript puro, servidos pelo mesmo processo. Não há dependências externas: roda com o Node.js instalado, sem `npm install`.

## Funcionalidades

- Login de demonstração com token de sessão
- CRUD completo de atendimentos (criar, listar, detalhar, editar e excluir)
- Status: `aberto`, `em_andamento` e `concluido`
- Prioridade: `baixa`, `media` e `alta`, com destaque visual na lista
- Busca por título, cliente ou descrição, com filtros de status e prioridade
- Resumo com a contagem de atendimentos por status
- Validações no servidor com mensagens de erro claras
- Tela responsiva, com estados de carregamento, erro e lista vazia
- Persistência em arquivo JSON, com dados de exemplo na primeira execução

## Stack

- **Back-end:** Node.js (módulo `http` nativo), sem framework
- **Front-end:** HTML, CSS e JavaScript puro (sem framework)
- **Persistência:** arquivo JSON local (`data/atendimentos.json`)
- **Testes:** `node:test` e `node:assert`, nativos do Node.js

## Como rodar

Pré-requisito: Node.js 20 ou mais recente.

```bash
cd painel-atendimentos
npm start
```

Abra <http://localhost:3000> no navegador.

### Credenciais de demonstração

- Usuário: `admin`
- Senha: `demo123`

São credenciais apenas de desenvolvimento, exibidas na tela de login para facilitar a demonstração. Podem ser trocadas pelas variáveis de ambiente `DEMO_USER` e `DEMO_PASSWORD`.

### Configuração opcional

| Variável | Padrão | Descrição |
| --- | --- | --- |
| `PORT` | `3000` | Porta do servidor |
| `DATA_FILE` | `data/atendimentos.json` | Arquivo de persistência |
| `DEMO_USER` | `admin` | Usuário de demonstração |
| `DEMO_PASSWORD` | `demo123` | Senha de demonstração |

## API

Todas as rotas de atendimentos exigem o cabeçalho `Authorization: Bearer <token>`, obtido no login.

| Método | Rota | Descrição |
| --- | --- | --- |
| `GET` | `/api/health` | Verifica se o servidor está no ar |
| `POST` | `/api/login` | Autentica e retorna o token |
| `POST` | `/api/logout` | Encerra a sessão |
| `GET` | `/api/atendimentos` | Lista, com `?busca=`, `?status=` e `?prioridade=` |
| `POST` | `/api/atendimentos` | Cria um atendimento |
| `GET` | `/api/atendimentos/:id` | Detalha um atendimento |
| `PUT` | `/api/atendimentos/:id` | Substitui um atendimento |
| `PATCH` | `/api/atendimentos/:id` | Atualiza campos específicos |
| `DELETE` | `/api/atendimentos/:id` | Exclui um atendimento |

Exemplo:

```bash
TOKEN=$(curl -s -X POST http://localhost:3000/api/login \
  -H 'Content-Type: application/json' \
  -d '{"usuario":"admin","senha":"demo123"}' | grep -o '"token":"[^"]*"' | cut -d'"' -f4)

curl -X POST http://localhost:3000/api/atendimentos \
  -H 'Content-Type: application/json' \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"titulo":"Retornar contato","cliente":"Cliente exemplo","prioridade":"alta"}'

curl "http://localhost:3000/api/atendimentos?status=aberto" \
  -H "Authorization: Bearer $TOKEN"
```

Erros seguem o formato `{ "erro": "mensagem" }`, com status HTTP adequado: `400` validação, `401` não autorizado, `404` não encontrado e `405` método não permitido.

## Testes

```bash
npm test
```

Os testes sobem o servidor em uma porta temporária, com dados em memória, e cobrem login, autenticação, CRUD, busca, filtros, validações, erros e logout.

## Estrutura

```text
painel-atendimentos/
├── public/          # Front-end (index.html, styles.css, app.js)
├── src/
│   ├── app.js       # Servidor HTTP, rotas da API e arquivos estáticos
│   ├── server.js    # Ponto de entrada (porta e arquivo de dados)
│   ├── store.js     # Persistência em JSON e consultas
│   └── validation.js# Validação dos dados de entrada
├── tests/           # Testes automatizados da API
└── data/            # Arquivo JSON gerado em tempo de execução
```

## Decisões técnicas

- **API própria em Node.js, em vez de consumir a API do Projeto 1:** o painel fica autossuficiente para rodar e demonstrar sozinho, e prova JavaScript também no back-end. A integração entre os dois projetos pode ser um passo futuro.
- **Sem dependências externas:** usar apenas módulos nativos do Node.js elimina a etapa de instalação e deixa o código mais fácil de estudar e defender. O custo é escrever na mão o roteamento que um framework como o Express faria.
- **Front-end sem framework:** HTML, CSS e JavaScript puro mostram domínio da base (DOM, `fetch`, eventos) antes de partir para React ou Vue.
- **Persistência em JSON:** suficiente para o escopo de estudo e fácil de inspecionar. Não é adequada para uso concorrente em produção.
- **Sessões em memória:** o token deixa de valer quando o servidor reinicia, o que é aceitável para demonstração.

## Próximos passos

- Migrar a persistência para SQLite ou PostgreSQL
- Cadastro de usuários com senha criptografada (hash) e JWT
- Paginação e ordenação configurável na listagem
- Deploy com HTTPS e variáveis de ambiente reais
- Reescrever o front-end em React para comparar as abordagens
