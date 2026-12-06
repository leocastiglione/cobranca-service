import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ChargeItensService } from './charge_itens.service';
import { CreateChargeItemDto } from './create-charge_itens.dto';
import { UpdateChargeItemDto } from './update-charge_itens.dto';
import { Papeis } from '../auth/decoradores';
import { PAPEL } from '../auth/papeis';


@ApiTags('Itens de cobrança')
@ApiBearerAuth()
@ApiResponse({ status: 401, description: 'Token ausente, inválido ou expirado.' })
@ApiResponse({ status: 403, description: 'Acesso restrito a Admin e Funcionário.' })
// Itens de cobrança são geridos pela equipe (admin ou funcionário).
@Papeis(PAPEL.ADMIN, PAPEL.FUNCIONARIO)
@Controller('charge-itens')
export class ChargeItensController {

    constructor(private readonly charge_itens: ChargeItensService) { }


    @ApiOperation({
        summary: 'Lista os itens de cobrança',
        description: 'Retorna todos os itens, exceto os excluídos (status 2), ordenados por id.',
    })
    @ApiResponse({ status: 200, description: 'Lista de itens (pode ser vazia).' })
    @Get()
    listar() {
        return this.charge_itens.listar();
    }


    @ApiOperation({
        summary: 'Lista os itens de uma cobrança',
        description: 'Retorna os itens não excluídos vinculados à cobrança informada.',
    })
    @ApiParam({ name: 'id', description: 'Id da cobrança', example: 10 })
    @ApiResponse({ status: 200, description: 'Itens da cobrança.' })
    @ApiResponse({ status: 400, description: 'Id inválido (deve ser um número inteiro).' })
    @ApiResponse({ status: 404, description: 'Nenhum item encontrado para a cobrança.' })
    @Get('cobranca/:id')
    async buscaPorCobrancaId(@Param('id', ParseIntPipe) id: number) {
        return this.charge_itens.buscaItensPorCobrancaId(id);
    }


    @ApiOperation({ summary: 'Busca um item de cobrança pelo id' })
    @ApiParam({ name: 'id', description: 'Id do item de cobrança', example: 1 })
    @ApiResponse({ status: 200, description: 'Item encontrado.' })
    @ApiResponse({ status: 400, description: 'Id inválido (deve ser um número inteiro).' })
    @ApiResponse({ status: 404, description: 'Item não encontrado.' })
    @Get(':id')
    async buscaPorItemId(@Param('id', ParseIntPipe) item_cobranca_id: number) {
        return this.charge_itens.buscarPorItensId(item_cobranca_id);
    }


    @ApiOperation({
        summary: 'Cria um item de cobrança',
        description:
            'Cria um item para uma cobrança existente. O total do item é calculado (quantidade x valor unitário) ' +
            'e o status inicial é sempre 0.',
    })
    @ApiResponse({ status: 201, description: 'Item criado.' })
    @ApiResponse({ status: 400, description: 'Corpo da requisição inválido.' })
    @ApiResponse({ status: 404, description: 'Cobrança não encontrada.' })
    @Post()
    criarItemCobranca(@Body() dto: CreateChargeItemDto) {
        return this.charge_itens.criarItemCobranca(dto);
    }

    @ApiOperation({
        summary: 'Atualiza um item de cobrança',
        description: 'Atualização parcial: envie apenas os campos que deseja alterar. O total do item é recalculado.',
    })
    @ApiParam({ name: 'id', description: 'Id do item de cobrança', example: 1 })
    @ApiResponse({ status: 200, description: 'Item atualizado.' })
    @ApiResponse({ status: 400, description: 'Id ou corpo inválido, ou total negativo.' })
    @ApiResponse({ status: 404, description: 'Item não encontrado.' })
    @Patch(':id')
    atualizarItemCobranca(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateChargeItemDto) {
        return this.charge_itens.atualizarItemCobranca(id, dto);
    }
 

    @ApiOperation({
        summary: 'Exclui um item de cobrança',
        description: 'Exclusão lógica: o item recebe status 2 e deixa de aparecer nas listagens.',
    })
    @ApiParam({ name: 'id', description: 'Id do item de cobrança', example: 1 })
    @ApiResponse({ status: 200, description: 'Item excluído (retorna o registro com status 2).' })
    @ApiResponse({ status: 400, description: 'Id inválido ou item já excluído.' })
    @ApiResponse({ status: 404, description: 'Item não encontrado.' })
    @Delete(':id')
    removerItemCobranca(@Param('id', ParseIntPipe) id: number) {
        return this.charge_itens.deletarItemCobranca(id);
    }

}
