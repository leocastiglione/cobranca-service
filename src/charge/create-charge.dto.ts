import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsNotEmpty, IsNumber, IsOptional, IsPositive, } from "class-validator";


export class CreateChargeDto {


    @ApiProperty({ description: 'Id da reserva à qual a cobrança pertence', example: 10, minimum: 1 })
    @IsNotEmpty()
    @IsInt()
    @IsPositive()
    reserva_id!: number;

    @ApiProperty({ description: 'Valor base da cobrança, com até 2 casas decimais', example: 500.0 })
    @IsNotEmpty()
    @IsNumber({ maxDecimalPlaces: 2 })
    cobranca_valor_base!: number;

    @ApiPropertyOptional({ description: 'Valor adicional (taxas, extras). Padrão: 0', example: 50.0 })
    @IsOptional()
    @IsNumber({ maxDecimalPlaces: 2 })
    cobranca_valor_adicional?: number;

    @ApiPropertyOptional({ description: 'Valor de desconto. Padrão: 0', example: 20.0 })
    @IsOptional()
    @IsNumber({ maxDecimalPlaces: 2 })
    cobranca_valor_desconto?: number;

    // O status é definido pelo serviço (0 = pendente); este campo é ignorado.
    @ApiPropertyOptional({ description: 'Ignorado na criação (sempre 0 = pendente). Na atualização: 0 pendente, 1 paga, 2 excluída', example: 0 })
    @IsOptional()
    @IsInt()
    cobranca_status?: number;

}
