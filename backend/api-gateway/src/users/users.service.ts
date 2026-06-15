import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { User, UserDocument, UserRole } from './schemas/user.schema';

@Injectable()
export class UsersService {
  constructor(
    @InjectModel(User.name) private userModel: Model<UserDocument>,
    private httpService: HttpService,
    private configService: ConfigService,
  ) {}

  async findByEmail(email: string): Promise<UserDocument | null> {
    return this.userModel.findOne({ email }).exec();
  }

  async findByCinNumber(cinNumber: string): Promise<UserDocument | null> {
    return this.userModel.findOne({ cinNumber }).exec();
  }

  async findByDigitalIdentifier(digitalIdentifier: string): Promise<UserDocument | null> {
    return this.userModel.findOne({ digitalIdentifier }).exec();
  }

  async getOfficialCredentialsByCin(cinNumber: string): Promise<{
    cinNumber: string;
    digitalIdentifier: string | null;
    hasOfficialPin: boolean;
    pinLastIssued: string | null;
  } | null> {
    const cin = cinNumber.trim();
    if (!/^\d{8}$/.test(cin)) return null;
    const user = await this.findByCinNumber(cin);
    if (!user) return null;
    return {
      cinNumber: cin,
      digitalIdentifier: ((user as any).digitalIdentifier as string | undefined) ?? null,
      hasOfficialPin: Boolean((user as any).pinHash),
      pinLastIssued: ((user as any).officialPinLastIssued as string | undefined) ?? null,
    };
  }

  async create(email: string, passwordHash: string): Promise<UserDocument> {
    const user = new this.userModel({ email, passwordHash });
    return user.save();
  }

  async createMobileUser(params: { cinNumber: string; phone: string; email: string; passwordHash: string }): Promise<UserDocument> {
    const user = new this.userModel({
      email: params.email,
      passwordHash: params.passwordHash,
      cinNumber: params.cinNumber,
      phone: params.phone,
    });
    return user.save();
  }

  async findById(id: string): Promise<UserDocument | null> {
    return this.userModel.findById(id).exec();
  }

  async findAll(): Promise<UserDocument[]> {
    return this.userModel.find().exec();
  }

  async updateRoles(id: string, roles: UserRole[]): Promise<UserDocument | null> {
    return this.userModel.findByIdAndUpdate(
      id,
      { roles },
      { new: true },
    ).exec();
  }

  async updateStatus(id: string, isActive: boolean): Promise<UserDocument | null> {
    return this.userModel.findByIdAndUpdate(
      id,
      { isActive },
      { new: true },
    ).exec();
  }

  async deleteById(id: string): Promise<boolean> {
    const res = await this.userModel.deleteOne({ _id: id }).exec();
    return (res as any)?.deletedCount === 1;
  }

  /**
   * Admin deletion should remove both:
   * - user record in API Gateway DB
   * - identity record in Identity Service (if it exists)
   *
   * We use CIN linkage (public Identity Service endpoints) when available.
   */
  async deleteUserAndRelatedIdentity(userId: string): Promise<{ userDeleted: boolean; identityDeleted?: boolean }> {
    const user = await this.findById(userId);
    if (!user) return { userDeleted: false };

    let identityDeleted: boolean | undefined = undefined;

    const cin = String((user as any).cinNumber ?? '').trim();
    if (cin) {
      const base = (this.configService.get<string>('IDENTITY_SERVICE_URL', 'http://localhost:3001') || '').replace(/\/$/, '');
      try {
        const lookup = await firstValueFrom(
          this.httpService.get(`${base}/identities/by-cin/${encodeURIComponent(cin)}`, { timeout: 7000 }),
        );
        const identityId =
          (lookup.data?.identity?.id as string | undefined) ?? (lookup.data?.identity?._id as string | undefined);
        if (lookup.data?.exists && identityId) {
          await firstValueFrom(
            this.httpService.delete(`${base}/identities/${encodeURIComponent(String(identityId))}`, { timeout: 7000 }),
          );
          identityDeleted = true;
        } else {
          identityDeleted = false;
        }
      } catch {
        // Best-effort: if Identity Service is down or lookup fails, still delete the user.
      }
    }

    const userDeleted = await this.deleteById(userId);
    return { userDeleted, identityDeleted };
  }
}
