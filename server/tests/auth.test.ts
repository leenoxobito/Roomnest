process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/unused'; process.env.JWT_ACCESS_SECRET = 'test-access-secret'; process.env.JWT_REFRESH_SECRET = 'test-refresh-secret'; process.env.CLIENT_URL = 'http://localhost:5173';

import request from 'supertest'; 
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server'; 
import app from '../src/app';
import User from '../src/models/User'; 

let mongod: MongoMemoryServer;
const student = {
    name: 'Test Student', 
    email: 'student@test.com', 
    password: 'Passw0rd1', 
    role: 'student' as const,
};