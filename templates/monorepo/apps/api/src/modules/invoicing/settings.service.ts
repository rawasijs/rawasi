import { Inject, Injectable } from '@nestjs/common';
import type { ZatcaUnitState } from '@rawasi/zatca';
import type {
  ConfigureZatcaDto,
  InvoicingSellerDto,
  UpdateInvoicingSellerDto,
  ZatcaStateDto,
} from './dto/settings.dto';
import {
  INVOICING_REPOSITORY,
  type IInvoicingRepository,
} from './interfaces/invoicing.repository.interface';
import type { IInvoicingSettingsService } from './interfaces/invoicing.service.interface';
import { sellerDto, zatcaSeller } from './seller-details';
import { ZATCA_UNITS, zatcaStep, type ZatcaUnits } from './zatca';

const shown = (state: ZatcaUnitState): ZatcaStateDto => ({
  ...state,
  lastConnect: state.lastConnect ?? null,
});

/**
 * The seller's legal details, and its unit with ZATCA: configured, connected with the OTP from the
 * Fatoora portal, tested on the sandbox and then simulation before production opens, renewed.
 */
@Injectable()
export class InvoicingSettingsService implements IInvoicingSettingsService {
  constructor(
    @Inject(INVOICING_REPOSITORY) private readonly repo: IInvoicingRepository,
    @Inject(ZATCA_UNITS) private readonly units: ZatcaUnits,
  ) {}

  async seller(sellerId: string): Promise<InvoicingSellerDto> {
    return sellerDto(await this.repo.seller(sellerId));
  }

  async updateSeller(sellerId: string, dto: UpdateInvoicingSellerDto): Promise<InvoicingSellerDto> {
    const changes = Object.fromEntries(
      Object.entries(dto)
        .filter((e): e is [string, string] => typeof e[1] === 'string')
        .map(([k, v]) => [k, k === 'nameEn' ? v.trim() || null : v.trim()]),
    );
    return sellerDto(await this.repo.saveSeller(sellerId, changes));
  }

  private async details(sellerId: string) {
    return zatcaSeller(await this.repo.seller(sellerId));
  }

  async zatca(sellerId: string): Promise<ZatcaStateDto> {
    return shown(await this.units(sellerId).state(await this.details(sellerId)));
  }

  async configureZatca(sellerId: string, dto: ConfigureZatcaDto): Promise<ZatcaStateDto> {
    const seller = await this.details(sellerId);
    return shown(
      await zatcaStep(() =>
        this.units(sellerId).configure(
          {
            ...(dto.environment ? { environment: dto.environment } : {}),
            ...(dto.unit ? { unit: { ...dto.unit } } : {}),
          },
          seller,
        ),
      ),
    );
  }

  async connectZatca(sellerId: string, otp: string): Promise<ZatcaStateDto> {
    const seller = await this.details(sellerId);
    return shown(await zatcaStep(() => this.units(sellerId).connect(otp, seller)));
  }

  async renewZatca(sellerId: string, otp: string): Promise<ZatcaStateDto> {
    const seller = await this.details(sellerId);
    return shown(await zatcaStep(() => this.units(sellerId).renew(otp, seller)));
  }

  async testZatca(sellerId: string): Promise<ZatcaStateDto> {
    const seller = await this.details(sellerId);
    return shown(await zatcaStep(() => this.units(sellerId).test(seller)));
  }
}
