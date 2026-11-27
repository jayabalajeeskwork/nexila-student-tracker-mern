import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import {httpError} from '../utils/asyncHandler.js';
const safe=u=>({id:u._id,username:u.username,displayName:u.displayName,role:u.role,refId:u.refId,mustChangePassword:u.mustChangePassword});
export async function login(req,res){
 const u=await User.findOne({username:String(req.body.username||'').trim().toLowerCase()}).select('+passwordHash');
 if(!u||!u.isActive||!await bcrypt.compare(String(req.body.password||''),u.passwordHash))throw httpError(401,'Wrong username or password');
 const token=jwt.sign({id:u._id},process.env.JWT_SECRET,{expiresIn:process.env.JWT_EXPIRES_IN||'1d'});
 res.json({token,user:safe(u)});
}
export const me=async(req,res)=>res.json({user:safe(req.user)});
export async function changePassword(req,res){
 const current=String(req.body.currentPassword||''),next=String(req.body.newPassword||'');
 if(next.length<6)throw httpError(400,'New password must contain at least 6 characters');
 const u=await (await import('../models/User.js')).default.findById(req.user._id).select('+passwordHash');
 if(!await bcrypt.compare(current,u.passwordHash))throw httpError(400,'Current password is incorrect');
 u.passwordHash=await bcrypt.hash(next,12);u.mustChangePassword=false;await u.save();res.json({message:'Password changed'});
}
