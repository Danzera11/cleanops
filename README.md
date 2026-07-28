# Agendamento App

Sistema operacional para empresa de limpeza: clientes, diaristas, ordens de serviço, agenda, aceite seguro e logs de WhatsApp via fila.

## Stack

- Next.js + TypeScript em `apps/web`
- NestJS + TypeScript em `apps/api`
- PostgreSQL + Prisma
- Redis + BullMQ
- Docker Compose para desenvolvimento local e base de deploy em VM Ubuntu

## Rodando localmente

```bash
npm install
docker compose up -d postgres redis
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
npm run db:generate
npm run db:migrate
npm run db:seed
npm run db:demo-seed
npm run dev -w @cleanops/api
npm run dev -w @cleanops/web
```

API: `http://localhost:3001`
Web: `http://localhost:3000`

Usuários seed:

- Admin: `admin@cleanops.local` / `admin123`
- Operador: `operador@cleanops.local` / `operador123`
- Diarista: `maria@cleanops.local` / `diarista123`
- Diaristas demo: `ana@cleanops.local`, `joana@cleanops.local`, `carla@cleanops.local`, `bruna@cleanops.local` / `diarista123`

## Docker completo

```bash
cp .env.example .env
docker compose up -d --build
```

O container da API roda `prisma migrate deploy` automaticamente ao iniciar. Uploads ficam persistidos no volume `uploads_data` e o PostgreSQL no volume `postgres_data`.

Para criar dados de demonstração automaticamente no primeiro ambiente, ajuste no `.env`:

```env
RUN_DEMO_SEED=true
```

Depois de popular a demo, volte para `false` se não quiser rodar seed a cada restart.

## Deploy em VM Linux

Pré-requisitos na VM Ubuntu:

```bash
sudo apt update
sudo apt install -y git ca-certificates curl
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER
```

Clone o repositório e suba:

```bash
git clone <URL_DO_REPOSITORIO> agendamento-app
cd agendamento-app
cp .env.example .env
nano .env
docker compose up -d --build
docker compose logs -f api
```

Variáveis importantes para VM:

```env
POSTGRES_PASSWORD=uma_senha_forte
JWT_SECRET=um_segredo_forte
WEB_URL=http://IP_OU_DOMINIO_DA_VM:3000
API_PUBLIC_URL=http://IP_OU_DOMINIO_DA_VM:3001
```

`API_PUBLIC_URL` é usado no build do Next.js. Se mudar IP/domínio da API, rode:

```bash
docker compose build web
docker compose up -d web
```

Para produção real, coloque Nginx/SSL na frente do `web` e `api`, e aponte `WEB_URL`/`API_PUBLIC_URL` para os domínios HTTPS.

## Git

Se ainda não houver repositório:

```bash
git init
git add .
git commit -m "Initial CleanOps MVP"
git branch -M main
git remote add origin <URL_DO_REPOSITORIO>
git push -u origin main
```

Arquivos sensíveis como `.env`, `.env.local`, uploads, logs e `node_modules` já ficam fora do Git via `.gitignore`.

## Fluxo implementado no MVP

1. Admin/operador cria cliente, endereço, diarista e tipo de serviço.
2. Admin cria uma OS aprovada ou aguardando diarista.
3. Admin publica a OS como disponível.
4. Diarista vê serviços disponíveis sem endereço completo.
5. Diarista aceita a OS.
6. Backend faz aceite em transação e bloqueia duplicidade.
7. Sistema cria aplicação aceita, atualiza OS e enfileira WhatsApp.
8. Diarista faz check-in, registra fotos antes/depois e finaliza.
9. Admin visualiza status, histórico, fotos e logs WhatsApp.

## Evolução para demonstração

- Layout web remodelado com sidebar responsiva, header com usuário logado e menu por perfil.
- Dashboard com cards de OS aguardando diarista, agendadas, em andamento, finalizadas, diaristas ativas e próximos serviços.
- Ordens de serviço reorganizadas por abas operacionais: Leads, Orçamentos, Aprovados/Agenda, Diaristas, Execução, Finalizados e Cancelados.
- Tela de detalhe da OS como centro do sistema, com resumo, pipeline comercial, distribuição, financeiro, fotos/anexos e histórico.
- Máquina de estados no backend para impedir mudanças frágeis de status e registrar auditoria nas ações críticas.
- Portal público `/solicitar-orcamento` para criar lead com origem `PORTAL_CLIENTE` e confirmação por WhatsApp.
- Agenda pública por token em `/agendar/:token`, com slots de capacidade controlada.
- Agenda operacional em `/agenda` com visão mensal, semanal e diária, mostrando capacidade por período e OS agendadas.
- Parametrização da agenda em `/configuracoes/agenda`, com períodos, dias da semana, capacidade, cidade/bairro e tipo de serviço.
- Geração de slots por intervalo de datas a partir das configurações. Para o MVP, os slots são materializados por botão “Gerar slots”, deixando a disponibilidade previsível para operação e demonstração.
- Distribuição para diaristas por modo: todas, grupo, diarista específica ou proximidade simples por cidade/bairro.
- Upload real de fotos em `/uploads`, com tipos `LEAD`, `ANTES`, `DURANTE`, `DEPOIS` e `COMPROVANTE`.
- Edição real de lead/orçamento no detalhe da OS: cliente, endereço, serviço, data prévia, metragem, escopo, observações, valores, validade, diaristas e duração estimada.
- Formulário de criação de OS com status inicial e opção de publicar imediatamente para diaristas.
- Portal da diarista com vagas disponíveis sem endereço completo antes do aceite e serviços aceitos com dados completos.
- Tela de WhatsApp Logs com destinatário, tipo, status, data/hora e payload resumido.
- Proteção reforçada: gestão para ADMIN/OPERATOR; diarista restrita ao portal e às próprias OS no detalhe.

## Seed de demonstração

Use o comando abaixo para criar uma base de demo sem duplicar registros:

```bash
npm run db:demo-seed
```

Ele cria/atualiza:

- 1 admin e 1 operador
- 5 diaristas com usuário de login
- 2 grupos de diaristas
- 3 clientes com endereços
- 8 ordens de serviço: lead do portal, orçamento aguardando aprovação, aprovada aguardando agenda, publicada para grupo, atribuída, em andamento, finalizada com repasse pendente e finalizada com repasse pago
- Configurações de agenda: manhã segunda a sexta 08:00-12:00 capacidade 2, tarde segunda a sexta 13:00-18:00 capacidade 3, sábado manhã 08:00-12:00 capacidade 1
- Slots de agenda públicos para teste de `/agenda`, `/configuracoes/agenda` e `/agendar/:token`

## Fluxo operacional real

Status atuais da OS:

`LEAD`, `ORCAMENTO_EM_ANALISE`, `ORCAMENTO_ENVIADO`, `AGUARDANDO_APROVACAO_CLIENTE`, `APROVADO`, `AGUARDANDO_AGENDAMENTO`, `AGENDADO`, `AGUARDANDO_DIARISTA`, `PUBLICADO_PARA_DIARISTAS`, `DIARISTA_CONFIRMADA`, `EM_ANDAMENTO`, `FINALIZADO`, `CANCELADO`, `RECUSADO`.

Transições principais:

1. Lead entra por operador ou portal público.
2. Operação inicia análise, envia orçamento e aguarda aprovação do cliente.
3. Com aprovação, gera link de agenda ou agenda internamente.
4. Operação parametriza a agenda em `/configuracoes/agenda`, gera slots para um intervalo e acompanha ocupação em `/agenda`.
5. O agendamento valida capacidade do slot e bloqueia confirmação duplicada via link público.
6. Após horário confirmado, publica para diaristas por regra de distribuição.
7. Diarista elegível aceita e o backend bloqueia duplicidade via transação.
8. Diarista faz check-in, envia fotos reais e finaliza.
9. Admin acompanha histórico, WhatsApp, pagamentos e repasse.

## Agenda e slots

A agenda usa configurações em `ScheduleConfig` para definir períodos e capacidades. A geração de slots é feita por ação explícita:

1. Acesse `Configurações > Agenda`.
2. Crie ou edite períodos, como `MANHA` 08:00-12:00 capacidade 2.
3. Defina dias da semana, tipo de serviço opcional, cidade e bairro opcional.
4. Informe o intervalo de datas e clique em “Gerar slots”.
5. Acesse `/agenda` para visualizar mês, semana ou dia.

O agendamento de uma OS ocupa capacidade no `ScheduleSlot`. Se o slot estiver lotado, a API recusa a operação. O link público `/agendar/:token` também recusa nova confirmação quando a OS já está agendada.

## Validação ponta a ponta

Checklist recomendado para validar o MVP antes de uma demonstração:

1. Fazer login como admin: `admin@cleanops.local` / `admin123`.
2. Criar um cliente em `Clientes`.
3. Criar um endereço no cadastro do cliente.
4. Criar uma OS em `Ordens de Serviço > Nova OS`.
5. Publicar a OS para diaristas.
6. Conferir se um job/log de WhatsApp foi gerado em `WhatsApp Logs`.
7. Sair e fazer login como diarista: `maria@cleanops.local` / `diarista123`.
8. Visualizar o serviço disponível no `Portal da Diarista`.
9. Aceitar a OS.
10. Confirmar que a OS saiu da lista de disponíveis, bloqueando duplicidade.
11. Conferir que o endereço completo aparece nos serviços aceitos.
12. Fazer check-in.
13. Registrar foto real pelo upload do portal da diarista.
14. Finalizar a OS.
15. Fazer login como admin e visualizar a OS, histórico, fotos e status final.
16. Marcar cliente como pago.
17. Marcar repasse como pago.

Checklist da evolução:

1. Acessar `/solicitar-orcamento` sem login e enviar uma solicitação.
2. Conferir a OS criada como `LEAD` no admin.
3. No detalhe da OS, usar o pipeline: iniciar análise, enviar orçamento, aguardar aprovação e aprovar.
4. Editar valores, escopo, metragem, duração e repasse no bloco “Editar orçamento/lead”.
5. Enviar orçamento e conferir log WhatsApp.
6. Configurar agenda, gerar slots e visualizar o calendário mensal/semanal/diário.
7. Agendar a OS pelo bloco “Agendamento” ou gerar link público e confirmar em `/agendar/:token`.
8. Publicar uma OS `AGENDADO`/`AGUARDANDO_DIARISTA` para diaristas.
9. Logar como `maria@cleanops.local` / `diarista123`, aceitar a OS, fazer check-in, enviar foto e finalizar.
10. Conferir histórico/auditoria, logs WhatsApp e financeiro no detalhe da OS.

## WhatsApp e Evolution API

O WhatsApp roda por fila BullMQ. O provider é escolhido por variável de ambiente:

```env
WHATSAPP_PROVIDER=mock
EVOLUTION_API_URL=http://localhost:8080
EVOLUTION_API_INSTANCE=cleanops
EVOLUTION_API_KEY=changeme
EVOLUTION_DEFAULT_COUNTRY_CODE=55
```

Valores aceitos:

- `WHATSAPP_PROVIDER=mock`: não chama API externa e marca logs como `MOCKED`.
- `WHATSAPP_PROVIDER=evolution`: tenta enviar pela Evolution API e marca logs como `SENT` ou `FAILED`.

Se a Evolution API estiver offline, o sistema registra `FAILED` com erro resumido no log e não quebra o fluxo principal da OS.

Endpoint de teste, protegido para admin:

```http
POST /whatsapp/test
{
  "phone": "5534999999999",
  "message": "Teste de integração CleanOps"
}
```

Para usar uma Evolution API existente, aponte `EVOLUTION_API_URL`, `EVOLUTION_API_INSTANCE` e `EVOLUTION_API_KEY` para sua instalação. Para rodar localmente, use a documentação oficial da Evolution API ou um compose equivalente da sua versão instalada, expondo a API em `http://localhost:8080` e criando a instância `cleanops`.
