import { BadRequestException } from "@nestjs/common";
import { ServiceOrderStatus, UserRole } from "@prisma/client";
import { CurrentUser } from "../auth/current-user.decorator";

const transitions: Record<ServiceOrderStatus, ServiceOrderStatus[]> = {
  LEAD: [ServiceOrderStatus.ORCAMENTO_EM_ANALISE, ServiceOrderStatus.CANCELADO],
  ORCAMENTO_EM_ANALISE: [ServiceOrderStatus.ORCAMENTO_ENVIADO, ServiceOrderStatus.CANCELADO],
  ORCAMENTO_ENVIADO: [ServiceOrderStatus.AGUARDANDO_APROVACAO_CLIENTE, ServiceOrderStatus.CANCELADO],
  AGUARDANDO_APROVACAO_CLIENTE: [ServiceOrderStatus.APROVADO, ServiceOrderStatus.RECUSADO, ServiceOrderStatus.CANCELADO],
  APROVADO: [ServiceOrderStatus.AGUARDANDO_AGENDAMENTO, ServiceOrderStatus.AGENDADO, ServiceOrderStatus.CANCELADO],
  AGUARDANDO_AGENDAMENTO: [ServiceOrderStatus.AGENDADO, ServiceOrderStatus.CANCELADO],
  AGENDADO: [ServiceOrderStatus.AGUARDANDO_DIARISTA, ServiceOrderStatus.CANCELADO],
  AGUARDANDO_DIARISTA: [ServiceOrderStatus.PUBLICADO_PARA_DIARISTAS, ServiceOrderStatus.CANCELADO],
  PUBLICADO_PARA_DIARISTAS: [ServiceOrderStatus.DIARISTA_CONFIRMADA, ServiceOrderStatus.CANCELADO],
  DIARISTA_CONFIRMADA: [ServiceOrderStatus.EM_ANDAMENTO, ServiceOrderStatus.CANCELADO],
  EM_ANDAMENTO: [ServiceOrderStatus.FINALIZADO, ServiceOrderStatus.CANCELADO],
  FINALIZADO: [],
  CANCELADO: [],
  RECUSADO: []
};

export function assertTransitionAllowed(from: ServiceOrderStatus, to: ServiceOrderStatus, user: CurrentUser, explicitReopen = false) {
  if (from === to) return;
  if (from === ServiceOrderStatus.FINALIZADO) {
    throw new BadRequestException("OS finalizada não pode voltar para status anterior");
  }
  if (from === ServiceOrderStatus.RECUSADO && explicitReopen && user.role === UserRole.ADMIN) return;
  if (from === ServiceOrderStatus.RECUSADO) {
    throw new BadRequestException("OS recusada só pode ser reaberta por admin com ação explícita");
  }
  if (to === ServiceOrderStatus.CANCELADO) return;
  if (!transitions[from]?.includes(to)) {
    throw new BadRequestException(`Transição inválida: ${from} -> ${to}`);
  }
}

export function nextActions(status: ServiceOrderStatus) {
  return transitions[status] ?? [];
}
