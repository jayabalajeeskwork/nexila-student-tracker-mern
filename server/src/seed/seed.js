import 'dotenv/config';import mongoose from 'mongoose';import bcrypt from 'bcryptjs';import User from '../models/User.js';import Program from '../models/Program.js';import initialUsers from '../config/initialUsers.json' with {type:'json'};
await mongoose.connect(process.env.MONGO_URI||'mongodb://localhost:27017/crm');
for(const x of initialUsers){const username=x.username.toLowerCase();if(!await User.findOne({username})){await User.create({username,displayName:x.displayName,role:x.role,passwordHash:await bcrypt.hash(x.password,12),mustChangePassword:true});console.log('Created',username)}else console.log('Exists',username)}
for(const p of [{code:'INT',name:'Internship'},{code:'COR',name:'Course'},{code:'PRJ',name:'Project'}])await Program.updateOne({code:p.code},{$setOnInsert:p},{upsert:true});
await mongoose.disconnect();console.log('Seed complete');
