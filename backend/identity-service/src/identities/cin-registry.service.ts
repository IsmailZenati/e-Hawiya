import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { CinRegistry, CinRegistryDocument } from './schemas/cin-registry.schema';

@Injectable()
export class CinRegistryService {
  constructor(@InjectModel(CinRegistry.name) private cinModel: Model<CinRegistryDocument>) {}

  async exists(cinNumber: string): Promise<boolean> {
    if (!cinNumber) return false;
    const rec = await this.cinModel.findOne({ cinNumber }).exec();
    return Boolean(rec);
  }
}

