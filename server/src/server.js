import 'dotenv/config';import express from 'express';import cors from 'cors';import helmet from 'helmet';import morgan from 'morgan';import rateLimit from 'express-rate-limit';
import {connectDB} from './config/db.js';import authRoutes from './routes/authRoutes.js';import apiRoutes from './routes/apiRoutes.js';import {notFound,errorHandler} from './middleware/errors.js';
if(!process.env.JWT_SECRET)throw new Error('Set JWT_SECRET in server/.env');
const app=express();app.use(helmet());app.use(cors({origin:(process.env.CLIENT_URL||'http://localhost:5173').split(',').map(x=>x.trim())}));app.use(express.json({limit:'1mb'}));app.use(morgan('dev'));
app.use('/api/auth/login',rateLimit({windowMs:15*60*1000,limit:30}));app.get('/api/health',(req,res)=>res.json({status:'ok',app:'student-tracker'}));app.use('/api/auth',authRoutes);app.use('/api',apiRoutes);app.use(notFound);app.use(errorHandler);
const port=process.env.PORT||5000;connectDB().then(()=>app.listen(port,()=>console.log(`Student Tracker API on ${port}`))).catch(e=>{console.error(e);process.exit(1)});
