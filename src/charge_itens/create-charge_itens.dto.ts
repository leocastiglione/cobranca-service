import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDate, IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, MaxLength } from "class-validator";


export class CreateChargeItemDto {
    
    @ApiProperty({ description: 'Id da cobrança à qual o item pertence (deve existir)', example: 10 })
    @IsInt()
    @IsNotEmpty()
    cobranca_id!: number;


    @ApiProperty({ description: 'Código do tipo do item', example: 1 })
    @IsInt()
    @IsNotEmpty()
    item_cobranca_tipo!: number;

    @ApiPropertyOptional({ description: 'Descrição do item (máx. 255 caracteres)', example: 'Diária extra', maxLength: 255 })
    @IsOptional()
    @IsString()
    @MaxLength(255)
    item_cobranca_descricao!: string;

    @ApiPropertyOptional({ description: 'Quantidade, com até 2 casas decimais', example: 2 })
    @IsOptional()
    @IsNumber({ maxDecimalPlaces: 2 })    
    item_cobranca_quantidade?: number;


    @ApiPropertyOptional({ description: 'Valor unitário, com até 2 casas decimais', example: 75.5 })
    @IsOptional()
    @IsNumber({ maxDecimalPlaces: 2 })    
    item_cobranca_valor_unitario?: number;

    @ApiPropertyOptional({ description: 'Ignorado: o total é calculado (quantidade x valor unitário)', example: 151 })
    @IsOptional()
    @IsNumber({ maxDecimalPlaces: 2 })    
    item_cobranca_valor_total?: number;


    @ApiPropertyOptional({ description: 'Ignorado na criação (definido pelo servidor). Na atualização, altera a data de criação', type: String, format: 'date-time', example: '2026-12-05T10:30:00.000Z' })
    @IsOptional()
    @IsDate()    
    item_cobranca_criado?: Date;


    @ApiPropertyOptional({ description: 'Ignorado na criação (sempre 0). Na atualização, altera o status (2 = excluído)', example: 0 })
    @IsOptional()
    @IsInt()
    item_cobranca_status?: number;
}