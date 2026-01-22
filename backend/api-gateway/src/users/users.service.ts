import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { User, UserDocument } from './schemas/user.schema';

@Injectable()
export class UsersService {
  constructor(@InjectModel(User.name) private userModel: Model<UserDocument>) {}

  async findByEmail(email: string): Promise<UserDocument | null> {
    // TODO: Implement user lookup by email
    return this.userModel.findOne({ email }).exec();
  }

  async create(email: string, passwordHash: string): Promise<UserDocument> {
    // TODO: Implement user creation
    const user = new this.userModel({ email, passwordHash });
    return user.save();
  }

  async findById(id: string): Promise<UserDocument | null> {
    // TODO: Implement user lookup by ID
    return this.userModel.findById(id).exec();
  }
}
