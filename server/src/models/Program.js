import mongoose from 'mongoose';
const schema=new mongoose.Schema({code:{type:String,required:true,uppercase:true,trim:true,unique:true},name:{type:String,required:true,trim:true},isActive:{type:Boolean,default:true}},{timestamps:true,collection:'stutrack_programs'});
export default mongoose.model('StudentTrackerProgram',schema);
