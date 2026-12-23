import { Module } from '@nestjs/common';
import { PLACES_REPOSITORY } from './interfaces/places.repository.interface';
import { PLACES_SERVICE } from './interfaces/places.service.interface';
import { PlacesController } from './places.controller';
import { PlacesRepository } from './places.repository';
import { PlacesService } from './places.service';

@Module({
  controllers: [PlacesController],
  providers: [
    { provide: PLACES_REPOSITORY, useClass: PlacesRepository },
    { provide: PLACES_SERVICE, useClass: PlacesService },
  ],
  exports: [PLACES_SERVICE],
})
export class PlacesModule {}
