import { IsEmail, IsEnum, IsOptional, IsString, ValidateNested } from "class-validator";
import { Type } from "class-transformer";
import { ClientType } from "@prisma/client";

export class AddressDto {
  @IsString() street!: string;
  @IsString() number!: string;
  @IsString() district!: string;
  @IsString() city!: string;
  @IsString() state!: string;
  @IsOptional() @IsString() zipCode?: string;
  @IsOptional() @IsString() complement?: string;
}

export class CreateClientDto {
  @IsString() name!: string;
  @IsString() phone!: string;
  @IsOptional() @IsEmail() email?: string;
  @IsOptional() @IsString() document?: string;
  @IsOptional() @IsEnum(ClientType) type?: ClientType;
  @IsOptional() @IsString() notes?: string;
  @IsOptional() @ValidateNested({ each: true }) @Type(() => AddressDto) addresses?: AddressDto[];
}
