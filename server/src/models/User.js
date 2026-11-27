import mongoose from 'mongoose';
const schema=new mongoose.Schema({
 username:{type:String,required:true,unique:true,lowercase:true,trim:true},
 displayName:{type:String,default:''},passwordHash:{type:String,required:true,select:false},
 role:{type:String,enum:['superadmin','admin','tutor','student'],required:true},
 refId:{type:mongoose.Schema.Types.ObjectId,default:null},isActive:{type:Boolean,default:true},
 mustChangePassword:{type:Boolean,default:false}
},{timestamps:true,collection:'stutrack_users'});
export default mongoose.model('StudentTrackerUser',schema);
