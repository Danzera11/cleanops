import { IsEmail, IsEnum, IsOptional, IsString } from "class-validator";
import { WorkerStatus } from "@prisma/client";

export class CreateWorkerDto {
  @IsString() name!: string;
  @IsString() phone!: string;
  @IsOptional() @IsEmail() email?: string;
  @IsOptional() @IsString() document?: string;
  @IsString() city!: string;
  @IsOptional() @IsEnum(WorkerStatus) status?: WorkerStatus;
  @IsOptional() @IsString() notes?: string;
}
