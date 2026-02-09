import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { User, UserDocument, UserRole } from './schemas/user.schema';

@Injectable()
export class UsersService {
  constructor(@InjectModel(User.name) private userModel: Model<UserDocument>) {}

  async findByEmail(email: string): Promise<UserDocument | null> {
    return this.userModel.findOne({ email }).exec();
  }

  async findByCinNumber(cinNumber: string): Promise<UserDocument | null> {
    return this.userModel.findOne({ cinNumber }).exec();
  }

  async findByDigitalIdentifier(digitalIdentifier: string): Promise<UserDocument | null> {
    return this.userModel.findOne({ digitalIdentifier }).exec();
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
}
