import Student from '../models/Student.js';import Batch from '../models/Batch.js';import Tutor from '../models/Tutor.js';import Domain from '../models/Domain.js';import Payment from '../models/Payment.js';import Attendance from '../models/Attendance.js';
export async function dashboard(req,res){
 const [students,batches,tutors,domains,payments,attendance]=await Promise.all([Student.find(),Batch.find(),Tutor.find(),Domain.find(),Payment.find().populate('student'),Attendance.find()]);
 const paid={};payments.forEach(p=>{const id=String(p.student?._id||p.student);paid[id]=(paid[id]||0)+p.amount;});
 const sum=a=>a.reduce((n,x)=>n+(Number(x)||0),0),billed=sum(students.map(s=>s.totalFee)),collected=sum(payments.map(p=>p.amount)),today=new Date().toISOString().slice(0,10);
 const overdue=students.filter(s=>!s.isCompleted&&s.nextDueDate&&s.nextDueDate<today&&s.totalFee>(paid[String(s._id)]||0));
 const dueSoon=students.filter(s=>s.nextDueDate>=today&&s.nextDueDate<=new Date(Date.now()+7*86400000).toISOString().slice(0,10));
 const records=attendance.flatMap(a=>a.records),present=records.filter(r=>r.present).length;
 res.json({counts:{students:students.length,activeStudents:students.filter(s=>!s.isCompleted).length,completedStudents:students.filter(s=>s.isCompleted).length,placed:students.filter(s=>s.isPlaced).length,activeBatches:batches.filter(b=>b.status==='active').length,completedBatches:batches.filter(b=>b.status==='completed').length,tutors:tutors.length,domains:domains.length},
 fees:{billed,collected,pending:Math.max(0,billed-collected),overdueCount:overdue.length,overdueAmount:sum(overdue.map(s=>Math.max(0,s.totalFee-(paid[String(s._id)]||0)))),dueInSevenDays:dueSoon.length},
 attendance:{present,total:records.length,rate:records.length?Math.round(present/records.length*100):null},
 recentPayments:payments.sort((a,b)=>b.date.localeCompare(a.date)).slice(0,8),
 studentsByProgram:Object.entries(students.reduce((a,s)=>(a[s.program||'COR']=(a[s.program||'COR']||0)+1,a),{})).map(([name,value])=>({name,value})),
 focusAreas:[...(overdue.length?[`${overdue.length} students have overdue fees.`]:[]),...(records.length&&present/records.length<.75?['Attendance is below 75%. Review batch attendance.']:[]),...(!overdue.length?['No overdue fee accounts found.']:[])]});
}
