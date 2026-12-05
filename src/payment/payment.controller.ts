import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { PaymentService } from './payment.service';
import { CreatePaymentDto } from './create-payment.dto';
import { UpdatePaymentDto } from './update-payment.dto';
import { Papeis } from '../auth/decoradores';
import { PAPEL } from '../auth/papeis';


@ApiTags('Pagamentos')
@ApiBearerAuth()
@ApiResponse({ status: 401, description: 'Token ausente, inválido ou expirado.' })
@ApiResponse({ status: 403, description: 'Acesso restrito a Admin e Funcionário.' })
// Pagamentos são registrados pela equipe (admin ou funcionário).
@Papeis(PAPEL.ADMIN, PAPEL.FUNCIONARIO)
@Controller('payment')
export class PaymentController {
    constructor (private readonly paymentService: PaymentService) {}

    
    @ApiOperation({
        summary: 'Lista os pagamentos',
        description: 'Retorna todos os pagamentos, exceto os excluídos (status 2), ordenados por id.',
    })
    @ApiResponse({ status: 200, description: 'Lista de pagamentos (pode ser vazia).' })    
    @Get()
    listar(){
        return this.paymentService.lista();
    }


    @ApiOperation({
        summary: 'Lista os pagamentos de uma cobrança',
        description: 'Retorna os pagamentos não excluídos vinculados à cobrança informada.',
    })
    @ApiParam({ name: 'id', description: 'Id da cobrança', example: 10 })
    @ApiResponse({ status: 200, description: 'Pagamentos da cobrança.' })
    @ApiResponse({ status: 400, description: 'Id inválido (deve ser um número inteiro).' })
    @ApiResponse({ status: 404, description: 'Nenhum pagamento encontrado para a cobrança.' })
    @Get('cobranca/:id')
    buscarPorCobrancaId(@Param('id', ParseIntPipe) id: number){
        return this.paymentService.buscarPorCobrancaId(id);
    }
    

    @ApiOperation({
        summary: 'Registra um pagamento',
        description:
            'Cria um pagamento para uma cobrança existente. '
    })
    @ApiResponse({ status: 201, description: 'Pagamento criado.' })
    @ApiResponse({ status: 400, description: 'Corpo da requisição inválido.' })
    @ApiResponse({ status: 404, description: 'Cobrança não encontrada.' })
    @Post()
    criarPagamento(@Body() dto: CreatePaymentDto){

        return this.paymentService.criarPagamento(dto);

    }


    @ApiOperation({
        summary: 'Atualiza um pagamento',
        description: 'Atualização parcial: envie apenas os campos que deseja alterar.',
    })
    @ApiParam({ name: 'id', description: 'Id do pagamento', example: 1 })
    @ApiResponse({ status: 200, description: 'Pagamento atualizado.' })
    @ApiResponse({ status: 400, description: 'Id ou corpo inválido, ou pagamento já excluído.' })
    @ApiResponse({ status: 404, description: 'Pagamento ou cobrança informada não encontrados.' })
    @Patch(':id')
    atualizarPagamento ( @Param('id', ParseIntPipe) id: number, @Body() dto: UpdatePaymentDto) {
        return this.paymentService.atualizarPagamento(id, dto);

    }


    @ApiOperation({
        summary: 'Exclui um pagamento',
        description: 'Exclusão lógica: o pagamento recebe status 2 e deixa de aparecer nas listagens.',
    })
    @ApiParam({ name: 'id', description: 'Id do pagamento', example: 1 })
    @ApiResponse({ status: 200, description: 'Pagamento excluído (retorna o registro com status 2).' })
    @ApiResponse({ status: 400, description: 'Id inválido ou pagamento já excluído.' })
    @ApiResponse({ status: 404, description: 'Pagamento não encontrado.' })
    @Delete(':id')
    removerPagamento(@Param('id', ParseIntPipe) id:number) {
        return this.paymentService.removerPagamento(id);
    }

}
