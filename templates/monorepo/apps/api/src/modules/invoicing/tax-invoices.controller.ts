import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
  StreamableFile,
} from '@nestjs/common';
import {
  ApiAcceptedResponse,
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiServiceUnavailableResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProduces,
  ApiTags,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { CurrentPrincipal, RequirePermissions, type Principal } from '@rawasi/nest-auth';
import { ApiPaginatedResponse } from '@rawasi/nest-common';
import { contentDisposition } from '@rawasi/server';
import { PERMISSIONS } from '../../common/permissions';
import {
  ExemptionReasonDto,
  LookupExemptionReasonDto,
  TaxCreditNoteDto,
  TaxInvoiceDto,
  TaxInvoiceSummaryDto,
  ListTaxInvoicesDto,
  SaveTaxInvoiceDto,
  SendTaxInvoiceDto,
  SentTaxInvoiceDto,
} from './dto/invoice.dto';
import {
  TAX_INVOICES_SERVICE,
  type ITaxInvoicesService,
} from './interfaces/invoicing.service.interface';
import { SellerId } from './seller';

const P = PERMISSIONS.invoicingInvoices;

/** Tax invoices and credit notes: drafts, issuing, corrections, ZATCA. */
@ApiTags('invoicing')
@Controller('invoicing/invoices')
export class TaxInvoicesController {
  constructor(@Inject(TAX_INVOICES_SERVICE) private readonly invoices: ITaxInvoicesService) {}

  @Get()
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'Invoices and credit notes, newest first: by kind, status, ZATCA' })
  @ApiPaginatedResponse(TaxInvoiceSummaryDto)
  list(@SellerId() seller: string, @Query() q: ListTaxInvoicesDto) {
    return this.invoices.list(seller, q);
  }

  @Get('exemption-reasons')
  @RequirePermissions(P.view)
  @ApiOperation({
    summary: 'ZATCA’s reasons for the untaxed lines of a category: 15 per page, search, includeIds',
  })
  @ApiPaginatedResponse(ExemptionReasonDto)
  exemptionReasons(@Query() q: LookupExemptionReasonDto) {
    return this.invoices.exemptionReasons(q);
  }

  @Get(':id')
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'An invoice or a credit note, whole' })
  @ApiOkResponse({ type: TaxInvoiceDto })
  @ApiNotFoundResponse()
  get(@SellerId() seller: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.invoices.get(seller, id);
  }

  @Post()
  @RequirePermissions(P.create)
  @ApiOperation({ summary: 'A draft invoice: its totals and type worked out here' })
  @ApiCreatedResponse({ type: TaxInvoiceDto })
  create(@SellerId() seller: string, @Body() body: SaveTaxInvoiceDto) {
    return this.invoices.create(seller, body);
  }

  @Patch(':id')
  @RequirePermissions(P.update)
  @ApiOperation({ summary: 'A draft, saved again whole' })
  @ApiOkResponse({ type: TaxInvoiceDto })
  @ApiConflictResponse({ description: 'INVOICING_NOT_DRAFT' })
  update(
    @SellerId() seller: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: SaveTaxInvoiceDto,
  ) {
    return this.invoices.update(seller, id, body);
  }

  @Delete(':id')
  @RequirePermissions(P.delete)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a draft (an issued invoice is kept)' })
  @ApiNoContentResponse()
  @ApiConflictResponse({ description: 'INVOICING_NOT_DRAFT' })
  remove(@SellerId() seller: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.invoices.remove(seller, id);
  }

  @Post(':id/issue')
  @RequirePermissions(P.issue)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Issue a draft: its number and QR; signed and sent to ZATCA once the unit is live',
  })
  @ApiOkResponse({ type: TaxInvoiceDto })
  @ApiConflictResponse({ description: 'INVOICING_NOT_DRAFT' })
  @ApiUnprocessableEntityResponse({ description: 'INVOICING_SELLER_INCOMPLETE' })
  issue(
    @SellerId() seller: string,
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentPrincipal() me: Principal,
  ) {
    return this.invoices.issue(seller, id, me.userId);
  }

  @Post(':id/credit-notes')
  @RequirePermissions(P.issue)
  @ApiOperation({ summary: 'Issue a credit note on an issued invoice (all its lines, or some)' })
  @ApiCreatedResponse({ type: TaxInvoiceDto })
  @ApiConflictResponse({ description: 'INVOICING_NOT_CREDITABLE, INVOICING_CREDIT_TOO_LARGE' })
  creditNote(
    @SellerId() seller: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: TaxCreditNoteDto,
    @CurrentPrincipal() me: Principal,
  ) {
    return this.invoices.creditNote(seller, id, body, me.userId);
  }

  @Post(':id/zatca')
  @RequirePermissions(P.issue)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Send a document still waiting for ZATCA again' })
  @ApiOkResponse({ type: TaxInvoiceDto })
  @ApiConflictResponse({ description: 'INVOICING_NOT_PENDING' })
  resend(@SellerId() seller: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.invoices.resend(seller, id);
  }

  @Get(':id/pdf')
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'An issued document as a PDF, in Arabic and English' })
  @ApiProduces('application/pdf')
  @ApiOkResponse({ schema: { type: 'string', format: 'binary' } })
  @ApiConflictResponse({ description: 'INVOICING_NOT_ISSUED' })
  @ApiServiceUnavailableResponse({ description: 'INVOICING_PDF_UNAVAILABLE' })
  async pdf(
    @SellerId() seller: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Res({ passthrough: true }) res: { setHeader(name: string, value: string): void },
  ): Promise<StreamableFile> {
    const file = await this.invoices.pdf(seller, id);
    res.setHeader('Cache-Control', 'private, no-store');
    return new StreamableFile(file.pdf, {
      type: 'application/pdf',
      length: file.pdf.byteLength,
      disposition: contentDisposition(file.name),
    });
  }

  @Post(':id/send')
  @RequirePermissions(P.issue)
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({
    summary: 'Email an issued document, its PDF attached (to the buyer’s address by default)',
  })
  @ApiAcceptedResponse({ type: SentTaxInvoiceDto })
  @ApiBadRequestResponse({ description: 'INVOICING_NO_EMAIL' })
  @ApiConflictResponse({ description: 'INVOICING_NOT_ISSUED' })
  send(
    @SellerId() seller: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: SendTaxInvoiceDto,
  ) {
    return this.invoices.send(seller, id, body.email);
  }

  @Get(':id/xml')
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'The signed XML (ZATCA’s own once cleared)' })
  @ApiProduces('application/xml')
  @ApiOkResponse({ schema: { type: 'string', format: 'binary' } })
  @ApiNotFoundResponse()
  async xml(
    @SellerId() seller: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Res({ passthrough: true }) res: { setHeader(name: string, value: string): void },
  ): Promise<StreamableFile> {
    const file = await this.invoices.xml(seller, id);
    const body = Buffer.from(file.xml, 'utf8');
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    res.setHeader('Cache-Control', 'private, no-store');
    return new StreamableFile(body, {
      type: 'application/xml',
      length: body.byteLength,
      disposition: contentDisposition(file.name),
    });
  }
}
