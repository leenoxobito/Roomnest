import mongoose, { Schema, Model, HydratedDocument } from 'mongoose';
import bcrypt from 'bcrypt';

export type UserRole = 'student' | 'landlord' | 'admin';

type TokenRecord = {
    tokenHash: string;
    expiresAt: Date;
};

export interface IUser {
    name: string;
    email: string;
    passwordHash: string;
    role: UserRole;
    isVerified: boolean;
    isApproved: boolean;
    phone?: string;
    avatar?: { url?: string; publicId?: string };
    emailVerification?: TokenRecord;
    passwordReset?: TokenRecord;
    refreshTokens: TokenRecord[];
    createdAt: Date;
    updatedAt: Date;
}

export interface UserMethods {
    comparePassword(plain: string): Promise<boolean>;
}

export interface UserModel extends Model<IUser, {}, UserMethods> {
    hashPassword(plain: string): Promise<string>;
}

export type UserDocument = HydratedDocument<IUser, UserMethods>;

const tokenSchema = new Schema<TokenRecord>(
    { tokenHash: String, expiresAt: Date },
    {_id: false}
);

const userSchema = new Schema<IUser, UserModel, UserMethods> (
    {
        name: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 }, email: { type: String, required: true, unique: true, lowercase: true, trim: true }, passwordHash: { type: String, required: true, select: false },
        role: { type: String, enum: ['student', 'landlord', 'admin'], default: 'student' }, isVerified: { type: Boolean, default: false },
        isApproved: { type: Boolean, default: false }, phone: String,
        avatar: { url: String, publicId: String }, emailVerification: tokenSchema, passwordReset: tokenSchema,
        refreshTokens: { type: [tokenSchema], default: [] },
    },
    { timestamps: true }
);

userSchema.static('hashPassword', (plain: string) => bcrypt.hash(plain, 12));
userSchema.method('comparePassword', function (plain:string) {
    return bcrypt.compare(plain, this.passwordHash);
});

userSchema.set('toJSON',
    { transform: (_doc, ret) => {
        const out = ret as unknown as Record<string, unknown>;
        delete out.passwordHash;
        delete out.emailVerification;
        delete out.passwordReset;
        delete out.refreshTokens;
        delete out.__v;
        return out;
    },
    });

const User = mongoose.model<IUser, UserModel>('User', userSchema);
export default User;

