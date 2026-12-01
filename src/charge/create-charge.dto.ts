import { IsInt, IsNotEmpty, IsNumber, IsOptional, IsPositive, } from "class-validator";


export class CreateChargeDto {

    @IsNotEmpty()
    @IsInt()
    @IsPositive()
    reserva_id!: number;

    @IsNotEmpty()
    @IsNumber({ maxDecimalPlaces: 2 })
    cobranca_valor_base!: number;

    @IsOptional()
    @IsNumber({ maxDecimalPlaces: 2 })
    cobranca_valor_adicional?: number;

    @IsOptional()
    @IsNumber({ maxDecimalPlaces: 2 })
    cobranca_valor_desconto?: number;

    // O status é definido pelo serviço (0 = pendente); este campo é ignorado.
    @IsOptional()
    @IsInt()
    cobranca_status?: number;

}
