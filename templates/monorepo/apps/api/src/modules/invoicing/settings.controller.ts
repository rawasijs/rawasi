import { Body, Controller, Get, HttpCode, HttpStatus, Inject, Post, Put } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { RequirePermissions } from '@rawasi/nest-auth';
import { PERMISSIONS } from '../../common/permissions';
import {
  ConfigureZatcaDto,
  InvoicingSellerDto,
  UpdateInvoicingSellerDto,
  ZatcaOtpDto,
  ZatcaStateDto,
} from './dto/settings.dto';
import {
  INVOICING_SETTINGS_SERVICE,
  type IInvoicingSettingsService,
} from './interfaces/invoicing.service.interface';
import { SellerId } from './seller';

const P = PERMISSIONS.invoicingSettings;

/** The seller's legal details, and its unit with ZATCA (phase 2). */
@ApiTags('invoicing')
@Controller('invoicing')
export class InvoicingSettingsController {
  constructor(
    @Inject(INVOICING_SETTINGS_SERVICE) private readonly settings: IInvoicingSettingsService,
  ) {}

  @Get('seller')
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'The seller’s legal details, and what is missing' })
  @ApiOkResponse({ type: InvoicingSellerDto })
  seller(@SellerId() seller: string) {
    return this.settings.seller(seller);
  }

  @Put('seller')
  @RequirePermissions(P.update)
  @ApiOperation({ summary: 'Change the seller’s legal details (what is sent is changed)' })
  @ApiOkResponse({ type: InvoicingSellerDto })
  updateSeller(@SellerId() seller: string, @Body() body: UpdateInvoicingSellerDto) {
    return this.settings.updateSeller(seller, body);
  }

  @Get('zatca')
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'Where the seller’s unit stands with ZATCA' })
  @ApiOkResponse({ type: ZatcaStateDto })
  zatca(@SellerId() seller: string) {
    return this.settings.zatca(seller);
  }

  @Put('zatca')
  @RequirePermissions(P.update)
  @ApiOperation({ summary: 'The environment and the unit’s details (a change disconnects)' })
  @ApiOkResponse({ type: ZatcaStateDto })
  @ApiConflictResponse({ description: 'ZATCA_TEST_FIRST' })
  configure(@SellerId() seller: string, @Body() body: ConfigureZatcaDto) {
    return this.settings.configureZatca(seller, body);
  }

  @Post('zatca/connect')
  @RequirePermissions(P.update)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Connect with the OTP from the Fatoora portal' })
  @ApiOkResponse({ type: ZatcaStateDto })
  @ApiBadRequestResponse({ description: 'ZATCA_REFUSED' })
  @ApiUnprocessableEntityResponse({
    description: 'ZATCA_SELLER_INCOMPLETE, ZATCA_UNIT_INCOMPLETE, ZATCA_COMPLIANCE_FAILED',
  })
  connect(@SellerId() seller: string, @Body() body: ZatcaOtpDto) {
    return this.settings.connectZatca(seller, body.otp);
  }

  @Post('zatca/renew')
  @RequirePermissions(P.update)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Renew the certificate before it lapses, with a new OTP' })
  @ApiOkResponse({ type: ZatcaStateDto })
  @ApiConflictResponse({ description: 'ZATCA_NOT_CONNECTED' })
  renew(@SellerId() seller: string, @Body() body: ZatcaOtpDto) {
    return this.settings.renewZatca(seller, body.otp);
  }

  @Post('zatca/test')
  @RequirePermissions(P.update)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Test the connection: six samples cleared and reported (never on production)',
  })
  @ApiOkResponse({ type: ZatcaStateDto })
  @ApiConflictResponse({ description: 'ZATCA_NOT_CONNECTED, ZATCA_NO_PRODUCTION_TEST' })
  test(@SellerId() seller: string) {
    return this.settings.testZatca(seller);
  }
}
