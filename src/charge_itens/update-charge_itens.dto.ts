import { PartialType } from "@nestjs/swagger";
import { CreateChargeItemDto } from "./create-charge_itens.dto";


export class UpdateChargeItemDto extends PartialType( CreateChargeItemDto) {}