import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsNotEmpty, IsNumber, IsOptional,  IsString, MaxLength } from "class-validator";




export class CreatePaymentDto {


    @ApiProperty({ description: 'Id do usuário que realizou o pagamento', example: 1 })
    @IsInt()
    @IsNotEmpty()
    usuario_id!: number;
    
    @ApiProperty({ description: 'Id da cobrança que está sendo paga (deve existir)', example: 10 })
    @IsInt()
    @IsNotEmpty()
    cobranca_id!: number;


    @ApiPropertyOptional({ description: 'Código da forma de pagamento', example: 1 })
    @IsOptional()
    @IsInt()
    pagamento_forma!: number;


    @ApiPropertyOptional({ description: 'Valor pago, com até 2 casas decimais', example: 150.5 })
    @IsOptional()
    @IsNumber({ maxDecimalPlaces: 2})
    pagamento_valor!: number;


    @ApiPropertyOptional({ description: 'Data e hora do pagamento' })
    @IsOptional()
    @IsString()
    pagamento_pago_em!: string;


    @ApiPropertyOptional({ description: 'Id da transação no gateway de pagamento (máx. 150 caracteres)', example: 'TXN-20261205-0001', maxLength: 150 }) 
    @IsOptional()
    @IsString()
    @MaxLength(150)
    pagamento_transacao_externa_id!: string;


    @ApiPropertyOptional({ description: 'Status do pagamento (2 = excluído)', example: 1 })
    @IsOptional()
    @IsInt()
    pagamento_status!: number;




}