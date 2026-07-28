import { IsString, MinLength } from "class-validator";

export class TestWhatsappDto {
  @IsString()
  @MinLength(10)
  phone!: string;

  @IsString()
  @MinLength(3)
  message!: string;
}
