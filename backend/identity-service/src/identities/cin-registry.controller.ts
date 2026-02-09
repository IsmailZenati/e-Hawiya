import { Controller, Get, Param } from '@nestjs/common';
import { Public } from '../common/decorators/public.decorator';
import { CinRegistryService } from './cin-registry.service';

@Controller('cin-registry')
export class CinRegistryController {
  constructor(private readonly cinRegistryService: CinRegistryService) {}

  /**
   * CIN registry check (stub for now).
   * Requirement: verification must always pass regardless of existence.
   */
  @Get(':cinNumber')
  @Public()
  async check(@Param('cinNumber') cinNumber: string) {
    const exists = await this.cinRegistryService.exists(cinNumber);
    return { exists, passed: true };
  }
}

