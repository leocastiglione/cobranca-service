import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiParam, ApiResponse, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { ChargeService } from './charge.service';
import { CreateChargeDto } from './create-charge.dto';
import { UpdateChargeDto } from './update-charge.dto';
import { Interno, Papeis } from '../auth/decoradores';
import { PAPEL } from '../auth/papeis';

const EQUIPE = [PAPEL.ADMIN, PAPEL.FUNCIONARIO] as const;

@ApiTags('Cobranças')
@ApiBearerAuth()
@ApiResponse({ status: 401, description: 'Token ausente, inválido ou expirado.' })
@ApiResponse({ status: 403, description: 'Papel sem permissão, ou token de serviço em rota que não o aceita.' })
@Controller('charge')
export class ChargeController {

    constructor(private readonly charge: ChargeService) {}

    @ApiOperation({
        summary: 'Lista as cobranças',
        description: 'Retorna todas as cobranças, exceto as excluídas (status 2), ordenadas por reserva. Acesso: Admin e Funcionário (JWT).',
    })
    @ApiResponse({ status: 200, description: 'Lista de cobranças (pode ser vazia).' })
    @Papeis(...EQUIPE)
    @Get()
    listar() {
        return this.charge.listar();
    }


        @ApiOperation({
        summary: 'Busca uma cobrança pelo id',
        description: 'Acesso: Admin e Funcionário (JWT).',
    })
    
    @ApiParam({ name: 'id', description: 'Id da cobrança', example: 1 })
    @ApiResponse({ status: 200, description: 'Cobrança encontrada.' })
    @ApiResponse({ status: 400, description: 'Id inválido (deve ser um número inteiro).' })
    @ApiResponse({ status: 404, description: 'Cobrança não encontrada.' })
    @Papeis(...EQUIPE)
    @Get(':id')
    async buscaPorCobrancaId(@Param('id', ParseIntPipe) id: number) {
        return this.charge.buscaPorCobrancaId(id);
    }

    @ApiSecurity('service-token')
    @ApiOperation({
        summary: 'Lista as cobranças de uma reserva',
        description: 'Usado pelo serviço de Reserva. Acesso: Admin e Funcionário (JWT).',
    })
    @ApiParam({ name: 'id', description: 'Id da reserva', example: 10 })
    @ApiResponse({ status: 200, description: 'Cobranças da reserva.' })
    @ApiResponse({ status: 400, description: 'Id inválido (deve ser um número inteiro).' })
    @ApiResponse({ status: 404, description: 'Nenhuma cobrança encontrada para a reserva.' })
    // Reserva consulta as cobranças dela.
    @Interno(...EQUIPE)
    @Get('reserva/:id')
    async buscaPorReservaId(@Param('id', ParseIntPipe) reserva_id: number) {
        return this.charge.buscaPorReservaId(reserva_id);
    }



    @ApiSecurity('service-token')
    @ApiOperation({
        summary: 'Cria uma cobrança',
        description:
            'Usado pelo serviço de Reserva ao criar uma reserva. O total é calculado (base + adicional - desconto) ' +
            'e o status inicial é sempre 0 (pendente). Acesso: Admin e Funcionário (JWT)',
    })
    @ApiResponse({ status: 201, description: 'Cobrança criada.' })
    @ApiResponse({ status: 400, description: 'Corpo inválido, ou valor total negativo.' })
    // Reserva cria a cobrança ao criar a reserva.
    @Interno(...EQUIPE)
    @Post()
    criarCobranca(@Body() dto: CreateChargeDto) {
        return this.charge.criarCobranca(dto);
    }

    @ApiOperation({
        summary: 'Atualiza uma cobrança',
        description:
            'Atualização parcial: envie apenas os campos que deseja alterar. O total é recalculado. ' +
            'Acesso: Admin e Funcionário (JWT).',
    })
    @ApiParam({ name: 'id', description: 'Id da cobrança', example: 1 })
    @ApiResponse({ status: 200, description: 'Cobrança atualizada.' })
    @ApiResponse({ status: 400, description: 'Id ou corpo inválido, ou valor total negativo.' })
    @ApiResponse({ status: 404, description: 'Cobrança não encontrada.' })
    @Papeis(...EQUIPE)
    @Patch(':id')
    atualizarCobranca(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateChargeDto){
        return this.charge.atualizarCobranca(id, dto);
    }


    @ApiSecurity('service-token')
    @ApiOperation({
        summary: 'Exclui uma cobrança',
        description:
            'Exclusão lógica: a cobrança recebe status 2 e deixa de aparecer na listagem. Usado pelo serviço de Reserva ao cancelar. ' +
            'Acesso: Admin e Funcionário (JWT).',
    })
    @ApiParam({ name: 'id', description: 'Id da cobrança', example: 1 })
    @ApiResponse({ status: 200, description: 'Cobrança excluída (retorna o registro com status 2).' })
    @ApiResponse({ status: 400, description: 'Id inválido ou cobrança já excluída.' })
    @ApiResponse({ status: 404, description: 'Cobrança não encontrada.' })
    // Reserva cancela as cobranças ao cancelar a reserva.
    @Interno(...EQUIPE)
    @Delete(':id')
    removerCobranca(@Param('id', ParseIntPipe) id: number) {
        return this.charge.deletarCobranca(id);
    }

}
