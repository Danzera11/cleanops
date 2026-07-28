import { IsNumber, IsOptional, IsString, Min } from "class-validator";

export class CreateServiceTypeDto {
  @IsString() name!: string;
  @IsNumber() @Min(0) basePrice!: number;
  @IsOptional() @IsString() description?: string;
}
