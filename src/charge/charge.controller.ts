import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Put } from '@nestjs/common';
import { ChargeService } from './charge.service';
import { CreateChargeDto } from './create-charge.dto';
import { UpdateChargeDto } from './update-charge.dto';
import { Interno, Papeis } from '../auth/decoradores';
import { PAPEL } from '../auth/papeis';

const EQUIPE = [PAPEL.ADMIN, PAPEL.FUNCIONARIO] as const;

@Controller('charge')
export class ChargeController {

    constructor(private readonly charge: ChargeService) {}


    @Papeis(...EQUIPE)
    @Get()
    listar() {
        return this.charge.listar();
    }

    @Papeis(...EQUIPE)
    @Get(':id')
    async buscaPorCobrancaId(@Param('id', ParseIntPipe) id: number) {
        return this.charge.buscaPorCobrancaId(id);
    }

    // Reserva consulta as cobranças dela.
    @Interno(...EQUIPE)
    @Get('reserva/:id')
    async buscaPorReservaId(@Param('id', ParseIntPipe) reserva_id: number) {
        return this.charge.buscaPorReservaId(reserva_id);
    }

    // Reserva cria a cobrança ao criar a reserva.
    @Interno(...EQUIPE)
    @Post()
    criarCobranca(@Body() dto: CreateChargeDto) {
        return this.charge.criarCobranca(dto);
    }

    @Papeis(...EQUIPE)
    @Patch(':id')
    atualizarCobranca(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateChargeDto){
        return this.charge.atualizarCobranca(id, dto);
    }

    // Reserva cancela as cobranças ao cancelar a reserva.
    @Interno(...EQUIPE)
    @Delete(':id')
    removerCobranca(@Param('id', ParseIntPipe) id: number) {
        return this.charge.deletarCobranca(id);
    }

}
