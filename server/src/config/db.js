import mongoose from 'mongoose';
export async function connectDB(){
 const uri=process.env.MONGO_URI || 'mongodb://localhost:27017/crm';
 await mongoose.connect(uri);
 console.log(`MongoDB connected: ${mongoose.connection.name}`);
}
