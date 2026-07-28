import { IsArray, IsBoolean, IsDateString, IsEnum, IsInt, IsNumber, IsOptional, IsString, Min } from "class-validator";
import { DistributionMode, OrderOrigin, OrderPhotoType, PaymentStatusNew, PayoutStatus, ServiceOrderStatus } from "@prisma/client";

export class CreateOrderDto {
  @IsString() clientId!: string;
  @IsString() addressId!: string;
  @IsString() serviceTypeId!: string;
  @IsOptional() @IsDateString() requestedDate?: string;
  @IsOptional() @IsString() requestedTime?: string;
  @IsOptional() @IsDateString() scheduledAt?: string;
  @IsOptional() @IsNumber() @Min(0) customerPrice?: number;
  @IsOptional() @IsNumber() @Min(0) estimatedPrice?: number;
  @IsOptional() @IsNumber() @Min(0) approvedPrice?: number;
  @IsOptional() @IsNumber() @Min(0) depositAmount?: number;
  @IsOptional() @IsNumber() @Min(0) workerPrice?: number;
  @IsOptional() @IsString() notes?: string;
  @IsOptional() @IsString() internalNotes?: string;
  @IsOptional() @IsString() clientNotes?: string;
  @IsOptional() @IsString() metragem?: string;
  @IsOptional() @IsDateString() quoteValidityDate?: string;
  @IsOptional() @IsNumber() @Min(0) estimatedDurationHours?: number;
  @IsOptional() @IsInt() @Min(1) estimatedWorkers?: number;
  @IsOptional() @IsNumber() @Min(0) squareMeters?: number;
  @IsOptional() @IsString() scopeDescription?: string;
  @IsOptional() @IsEnum(ServiceOrderStatus) status?: ServiceOrderStatus;
  @IsOptional() @IsEnum(OrderOrigin) origin?: OrderOrigin;
  @IsOptional() @IsEnum(PaymentStatusNew) paymentStatus?: PaymentStatusNew;
  @IsOptional() @IsEnum(PayoutStatus) payoutStatus?: PayoutStatus;
}

export class AddPhotoDto {
  @IsEnum(OrderPhotoType) type!: OrderPhotoType;
  @IsString() fileUrl!: string;
}

export class TransitionOrderDto {
  @IsEnum(ServiceOrderStatus) status!: ServiceOrderStatus;
  @IsOptional() @IsString() reason?: string;
  @IsOptional() @IsNumber() @Min(0) estimatedPrice?: number;
  @IsOptional() @IsNumber() @Min(0) approvedPrice?: number;
}

export class UpdateQuoteDto {
  @IsOptional() @IsString() clientId?: string;
  @IsOptional() @IsString() addressId?: string;
  @IsOptional() @IsString() serviceTypeId?: string;
  @IsOptional() @IsDateString() requestedDate?: string;
  @IsOptional() @IsString() requestedTime?: string;
  @IsOptional() @IsString() notes?: string;
  @IsOptional() @IsString() internalNotes?: string;
  @IsOptional() @IsString() clientNotes?: string;
  @IsOptional() @IsNumber() @Min(0) estimatedAmount?: number;
  @IsOptional() @IsNumber() @Min(0) finalAmount?: number;
  @IsOptional() @IsNumber() @Min(0) depositAmount?: number;
  @IsOptional() @IsNumber() @Min(0) payoutAmount?: number;
  @IsOptional() @IsDateString() quoteValidityDate?: string;
  @IsOptional() @IsNumber() @Min(0) estimatedDurationHours?: number;
  @IsOptional() @IsInt() @Min(1) estimatedWorkers?: number;
  @IsOptional() @IsNumber() @Min(0) squareMeters?: number;
  @IsOptional() @IsString() scopeDescription?: string;
}

export class ScheduleConfigDto {
  @IsString() name!: string;
  @IsOptional() @IsBoolean() active?: boolean;
  @IsArray() weekdays!: number[];
  @IsString() periodName!: string;
  @IsString() startTime!: string;
  @IsString() endTime!: string;
  @IsInt() @Min(1) capacity!: number;
  @IsOptional() @IsString() city?: string;
  @IsOptional() @IsString() neighborhood?: string;
  @IsOptional() @IsString() serviceTypeId?: string;
}

export class GenerateSlotsDto {
  @IsDateString() startDate!: string;
  @IsDateString() endDate!: string;
}

export class ScheduleOrderDto {
  @IsString() slotId!: string;
}

export class PublishOrderDto {
  @IsOptional() @IsEnum(DistributionMode) mode?: DistributionMode;
  @IsOptional() @IsString() workerGroupId?: string;
  @IsOptional() @IsString() workerId?: string;
}

export class MarkPaymentDto {
  @IsOptional() @IsBoolean() confirmAdminOverride?: boolean;
}

export class PublicLeadDto {
  @IsString() name!: string;
  @IsString() phone!: string;
  @IsOptional() @IsString() email?: string;
  @IsString() serviceTypeId!: string;
  @IsString() street!: string;
  @IsString() number!: string;
  @IsString() district!: string;
  @IsString() city!: string;
  @IsString() state!: string;
  @IsOptional() @IsString() complement?: string;
  @IsOptional() @IsDateString() requestedDate?: string;
  @IsOptional() @IsString() requestedTime?: string;
  @IsOptional() @IsString() metragem?: string;
  @IsOptional() @IsString() notes?: string;
}

export class CreateScheduleSlotDto {
  @IsDateString() date!: string;
  @IsOptional() @IsString() periodName?: string;
  @IsString() startTime!: string;
  @IsString() endTime!: string;
  @IsNumber() @Min(1) capacity!: number;
  @IsOptional() @IsString() city?: string;
  @IsOptional() @IsString() neighborhood?: string;
  @IsOptional() @IsString() serviceTypeId?: string;
  @IsOptional() @IsString() serviceRegion?: string;
}

export class ConfirmScheduleDto {
  @IsString() slotId!: string;
  @IsOptional() @IsNumber() @Min(0) depositAmount?: number;
}
