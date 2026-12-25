import { Controller, Get, Inject, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { SkipPermissionCheck } from '@rawasi/nest-auth';
import { ApiPaginatedResponse, UuidLookupQueryDto } from '@rawasi/nest-common';
import {
  CityLookupDto,
  CityLookupQueryDto,
  CountryLookupDto,
  GovernorateLookupDto,
  GovernorateLookupQueryDto,
  RegionLookupDto,
  RegionLookupQueryDto,
} from './dto/places.dto';
import { PLACES_SERVICE, type IPlacesService } from './interfaces/places.service.interface';

/** Countries, and the Kingdom's regions, governorates and cities: the same for everyone. */
@ApiTags('places')
@Controller()
export class PlacesController {
  constructor(@Inject(PLACES_SERVICE) private readonly places: IPlacesService) {}

  @Get('countries/lookup')
  @SkipPermissionCheck() // public knowledge: anyone signed in, whatever they may do
  @ApiOperation({ summary: 'Pick a country or a nationality: 15 per page, search, includeIds' })
  @ApiPaginatedResponse(CountryLookupDto)
  countries(@Query() q: UuidLookupQueryDto) {
    return this.places.countries(q);
  }

  @Get('regions/lookup')
  @SkipPermissionCheck() // public knowledge
  @ApiOperation({ summary: 'Pick a region of the Kingdom: 15 per page, search, includeIds' })
  @ApiPaginatedResponse(RegionLookupDto)
  regions(@Query() q: RegionLookupQueryDto) {
    return this.places.regions(q);
  }

  @Get('governorates/lookup')
  @SkipPermissionCheck() // public knowledge
  @ApiOperation({ summary: 'Pick a governorate, of one region: 15 per page, search, includeIds' })
  @ApiPaginatedResponse(GovernorateLookupDto)
  governorates(@Query() q: GovernorateLookupQueryDto) {
    return this.places.governorates(q);
  }

  @Get('cities/lookup')
  @SkipPermissionCheck() // public knowledge
  @ApiOperation({
    summary: 'Pick a city, of one region or governorate: 15 per page, search, includeIds',
  })
  @ApiPaginatedResponse(CityLookupDto)
  cities(@Query() q: CityLookupQueryDto) {
    return this.places.cities(q);
  }
}
