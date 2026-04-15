import { useState, useReducer, useContext, createContext, useCallback, useEffect } from "react";
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer, AreaChart, Area,
} from "recharts";

// ════════════════════════════════════════════════════════════
// ── SECTION 6: STUDENT ID GENERATION  (sequence + year = 7 digits)n
// ════════════════════════════════════════════════════════════

let _idCounters = {}; // { year: currentSeq }

const generateStudentID = (year = 2026) => {
  if (!_idCounters[year]) _idCounters[year] = 0;
  _idCounters[year] += 1;
  const seq = String(_idCounters[year]).padStart(3, "0");
  return `${seq}${year}`; // e.g. "0012026"
};

// Peek without incrementing (for display)
const peekNextID = (year = 2026) => {
  const next = (_idCounters[year] || 0) + 1;
  return `${String(next).padStart(3, "0")}${year}`;
};

// ════════════════════════════════════════════════════════════
// ── DATABASE SIMULATION  (swap for real API calls)
// ════════════════════════════════════════════════════════════

let _db = { users:[], students:[], faculty:[], subjects:[], marks:[], teachers:[] };
const delay = ms => new Promise(r => setTimeout(r, ms || 280));

// ── Section 5: Only semesters 1–3. Sem 3 = null (no subjects).
const ACTIVE_SEMESTERS = [1, 2, 3];
const NULL_SEMESTER    = 3; // no subjects assigned

const API = {
  getAll: () => delay().then(() => ({
    users:[..._db.users], students:[..._db.students], faculty:[..._db.faculty],
    subjects:[..._db.subjects], marks:[..._db.marks], teachers:[..._db.teachers],
  })),

  createStudent: row => delay().then(() => {
    if (_db.students.find(s => s.id === row.id)) throw new Error("Duplicate ID");
    const s = { ...row };
    _db.students.push(s);
    _db.users.push({ id: Date.now(), username: row.id, password: "pass123", role:"student", name:row.name, avatar:row.name.slice(0,2).toUpperCase(), rollNo:row.id, semester:1 });
    return s;
  }),

  createFaculty: row => delay().then(() => {
    if (_db.faculty.find(f => f.id === row.id)) throw new Error("Duplicate ID");
    const f = { ...row };
    _db.faculty.push(f);
    _db.teachers.push({ id: row.id, name: row.name });
    _db.users.push({ id: Date.now()+1, username: row.id, password: "pass123", role:"faculty", name:row.name, avatar:row.name.slice(0,2).toUpperCase() });
    return f;
  }),

  deleteStudent: id => delay().then(() => {
    _db.students = _db.students.filter(s => s.id !== id);
    _db.marks    = _db.marks.filter(m => m.studentId !== id);
    _db.users    = _db.users.filter(u => u.rollNo !== id && u.username !== id);
    return true;
  }),

  deleteFaculty: id => delay().then(() => {
    _db.faculty   = _db.faculty.filter(f => f.id !== id);
    _db.teachers  = _db.teachers.filter(t => t.id !== id);
    _db.users     = _db.users.filter(u => u.username !== id);
    return true;
  }),

  // ── Section 4 & 9: CSV format is now rollNo,marks
  uploadMarks: (rows, mode) => delay(500).then(() => {
    let inserted=0, overwritten=0, modified=0, errors=0;
    rows.forEach(row => {
      if (!row.valid) { errors++; return; }
      const idx = _db.marks.findIndex(m => m.studentId===row.studentId && m.subjectId===row.subjectId && m.semester===row.semester);
      if (mode==="insert") {
        if (idx===-1) { _db.marks.push({ id:Date.now()+Math.random(),...row }); inserted++; }
      } else if (mode==="overwrite") {
        if (idx!==-1) { _db.marks[idx].marks=row.marks; overwritten++; }
        else { _db.marks.push({ id:Date.now()+Math.random(),...row }); inserted++; }
      } else {
        if (idx!==-1) { Object.assign(_db.marks[idx],row); modified++; }
        else { _db.marks.push({ id:Date.now()+Math.random(),...row }); inserted++; }
      }
    });
    return { inserted, overwritten, modified, errors, total:rows.length };
  }),

  seedDemo: () => delay(300).then(() => {
    const NAMES = ["Rahul Mehta","Priya Singh","Amit Sharma","Sneha Patel","Arjun Verma",
      "Kavya Nair","Vikram Rathore","Pooja Gupta","Rohan Joshi","Ananya Krishnan",
      "Siddharth Rao","Meera Pillai","Karan Malhotra","Deepika Iyer","Nikhil Bansal",
      "Riya Desai","Aakash Tiwari","Shreya Mishra","Manish Chauhan","Divya Reddy"];

    // Reset counters
    _idCounters = { 2026: 0 };

    _db.users = [
      { id:1,username:"admin",   password:"admin123",  role:"admin",  name:"Dr. Rajesh Kumar",  avatar:"RK" },
      { id:2,username:"faculty1",password:"faculty123",role:"faculty",name:"Prof. Anita Sharma", avatar:"AS" },
      { id:3,username:"student1",password:"student123",role:"student",name:"Rahul Mehta",        avatar:"RM",rollNo:"0012026",semester:1 },
    ];
    _db.teachers = [
      { id:"T01",name:"Prof. Anita Sharma" },
      { id:"T02",name:"Dr. Vikram Nair"    },
      { id:"T03",name:"Prof. Sunita Rao"   },
    ];
    // ── Section 5: Only semesters 1–3. Sem 3 has no subjects.
    _db.subjects = [
      { id:1,code:"CS101",name:"Mathematics I",       semester:1 },
      { id:2,code:"CS102",name:"Physics",             semester:1 },
      { id:3,code:"CS103",name:"Programming Basics",  semester:1 },
      { id:4,code:"CS201",name:"Data Structures",     semester:2 },
      { id:5,code:"CS202",name:"Digital Logic",       semester:2 },
      { id:6,code:"CS203",name:"Algorithms",          semester:2 },
      // Semester 3 intentionally has no subjects (null semester)
    ];
    _db.faculty = [
      { id:"T01",name:"Prof. Anita Sharma" },
      { id:"T02",name:"Dr. Vikram Nair"    },
    ];

    // Generate students with new ID format
    _idCounters = { 2026:0 };
    _db.students = NAMES.map(name => {
      const id = generateStudentID(2026);
      return { id, rollNo:id, name, semester:1, batch:"2026-30" };
    });

    const sem1subs = _db.subjects.filter(s=>s.semester===1);
    const sem2subs = _db.subjects.filter(s=>s.semester===2);
    const gm = (sId,subId,sem) => Math.min(100,Math.max(20,42+((sId.charCodeAt(0)*7+subId*13+sem*3)%40)));

    _db.marks = [
      ..._db.students.flatMap(s => sem1subs.map(sub=>({ id:s.id+"-"+sub.id,studentId:s.id,subjectId:sub.id,teacherId:"T01",semester:1,marks:gm(s.id,sub.id,1) }))),
      ..._db.students.flatMap(s => sem2subs.map(sub=>({ id:s.id+"-"+sub.id+"-2",studentId:s.id,subjectId:sub.id,teacherId:"T02",semester:2,marks:gm(s.id,sub.id,2) }))),
    ];
    return true;
  }),
};

// ════════════════════════════════════════════════════════════
// ── SECTION 4 & 9: UPLOAD / VALIDATION SERVICE
// ════════════════════════════════════════════════════════════

const parseCSV = text => {
  const lines = text.trim().split("\n").filter(Boolean);
  if (lines.length < 2) return { headers:[], rows:[] };
  const headers = lines[0].split(",").map(h=>h.trim().replace(/^"|"$/g,""));
  const rows = lines.slice(1).map((line,idx)=>{
    const vals = line.split(",").map(v=>v.trim().replace(/^"|"$/g,""));
    const obj = {}; headers.forEach((h,i)=>{ obj[h]=vals[i]??""; });
    obj._lineNo = idx+2;
    return obj;
  });
  return { headers, rows };
};

// Section 9: validate rollNo,marks format
const validateMarksRows = (rows, students, subjects, selSubjectId, selSemester) => {
  return rows.map(row => {
    const errors = [];
    const student = students.find(s => s.rollNo===row.rollNo || s.id===row.rollNo);
    const m = Number(row.marks);
    if (!row.rollNo)   errors.push("Roll No is required");
    if (!student)      errors.push("Roll No not found in database");
    if (row.marks==="") errors.push("Marks is required");
    if (isNaN(m))      errors.push("Marks must be a number");
    if (m < 0)         errors.push("Marks cannot be negative (min 0)");
    if (m > 100)       errors.push("Marks cannot exceed 100");
    return {
      ...row,
      studentId: student?.id,
      subjectId: Number(selSubjectId),
      semester:  Number(selSemester),
      marks: isNaN(m) ? 0 : m,
      valid: errors.length===0,
      errors,
      fix: errors.join("; "),
    };
  });
};

const validateStudentRow = (row, students) => {
  const errors = [];
  if (!row.rollNo) errors.push("ID required");
  if (!row.name)   errors.push("Name required");
  if (students.find(s=>s.id===row.rollNo)) errors.push("Duplicate ID");
  return { ...row, valid:errors.length===0, fix:errors.join("; ") };
};

// ════════════════════════════════════════════════════════════
// ── EXPORT SERVICE
// ════════════════════════════════════════════════════════════

const mkLink = (blob,name)=>{ const u=URL.createObjectURL(blob); const a=document.createElement("a"); a.href=u; a.download=name; a.click(); URL.revokeObjectURL(u); };
const toCSV  = data=>{ if(!data.length)return""; const h=Object.keys(data[0]).join(","); const r=data.map(row=>Object.values(row).map(v=>`"${String(v).replace(/"/g,'""')}"`).join(",")).join("\n"); return `${h}\n${r}`; };
const exportSvc = {
  csv:   (data,name) => mkLink(new Blob([toCSV(data)],{type:"text/csv"}),`${name}.csv`),
  excel: (data,name) => mkLink(new Blob([toCSV(data)],{type:"application/vnd.ms-excel"}),`${name}.xlsx`),
  pdf:   (data,name) => { const txt=data.map(r=>Object.entries(r).map(([k,v])=>`${k}: ${v}`).join(" | ")).join("\n"); mkLink(new Blob([`Student Performance Dashboard\n${"=".repeat(50)}\n\n${txt}`],{type:"text/plain"}),`${name}.pdf`); },
  run: (data,fmt,name)=>{ if(!data.length){alert("No data.");return;} const c=data.map(({dept,credits,...r})=>r); if(fmt==="CSV")exportSvc.csv(c,name); if(fmt==="Excel")exportSvc.excel(c,name); if(fmt==="PDF")exportSvc.pdf(c,name); },
};

// ════════════════════════════════════════════════════════════
// ── DATA CONTEXT
// ════════════════════════════════════════════════════════════

const DataCtx = createContext(null);
const INIT = { loading:true, users:[], students:[], faculty:[], subjects:[], marks:[], teachers:[] };

const reducer = (state, action) => {
  switch(action.type){
    case "SET_ALL":      return {...state,...action.payload,loading:false};
    case "SET_LOADING":  return {...state,loading:action.payload};
    case "ADD_STUDENT":  return {...state,students:[...state.students,action.payload]};
    case "ADD_FACULTY":  return {...state,faculty:[...state.faculty,action.payload],teachers:[...state.teachers,{id:action.payload.id,name:action.payload.name}]};
    case "DEL_STUDENT":  return {...state,students:state.students.filter(s=>s.id!==action.payload),marks:state.marks.filter(m=>m.studentId!==action.payload)};
    case "DEL_FACULTY":  return {...state,faculty:state.faculty.filter(f=>f.id!==action.payload),teachers:state.teachers.filter(t=>t.id!==action.payload)};
    case "UPLOAD_MARKS": {
      const {rows,mode}=action.payload; let marks=[...state.marks];
      rows.filter(r=>r.valid).forEach(row=>{
        const idx=marks.findIndex(m=>m.studentId===row.studentId&&m.subjectId===row.subjectId&&m.semester===row.semester);
        if(mode==="insert"){ if(idx===-1)marks.push({id:Date.now()+Math.random(),...row}); }
        else { if(idx!==-1)marks[idx]={...marks[idx],marks:row.marks}; else marks.push({id:Date.now()+Math.random(),...row}); }
      });
      return {...state,marks};
    }
    default: return state;
  }
};

const DataProvider = ({children}) => {
  const [state,dispatch] = useReducer(reducer,INIT);
  const reload = useCallback(async()=>{
    dispatch({type:"SET_LOADING",payload:true});
    const data = await API.getAll();
    dispatch({type:"SET_ALL",payload:data});
  },[]);
  useEffect(()=>{ API.seedDemo().then(reload); },[reload]);
  const actions = {
    reload,
    addStudent: async row => { const r=await API.createStudent(row); dispatch({type:"ADD_STUDENT",payload:r}); },
    addFaculty: async row => { const r=await API.createFaculty(row); dispatch({type:"ADD_FACULTY",payload:r}); },
    deleteStudent: async id => { await API.deleteStudent(id); dispatch({type:"DEL_STUDENT",payload:id}); },
    deleteFaculty: async id => { await API.deleteFaculty(id); dispatch({type:"DEL_FACULTY",payload:id}); },
    uploadMarks: async (rows,mode) => { const r=await API.uploadMarks(rows,mode); dispatch({type:"UPLOAD_MARKS",payload:{rows,mode}}); return r; },
  };
  return <DataCtx.Provider value={{...state,...actions}}>{children}</DataCtx.Provider>;
};
const useData = () => useContext(DataCtx);

// ════════════════════════════════════════════════════════════
// ── THEME
// ════════════════════════════════════════════════════════════

const DARK={
  navy:"#0B1437",navyMid:"#112155",panel:"#151F3E",border:"#1E2D5A",
  card:"#0F1A35",text:"#E2E8F0",muted:"#64748B",inputBg:"#0B1437",
  rowHover:"rgba(255,255,255,0.03)",tooltipBg:"#151F3E",
  gold:"#F5A623",goldSoft:"#FBBF60",teal:"#2DD4BF",rose:"#F87171",
  violet:"#818CF8",green:"#34D399",sky:"#38BDF8",isDark:true,
};
const LIGHT={
  navy:"#F0F4FF",navyMid:"#E2EAFF",panel:"#FFFFFF",border:"#D1D9F0",
  card:"#FFFFFF",text:"#1E293B",muted:"#64748B",inputBg:"#F8FAFF",
  rowHover:"rgba(0,0,0,0.03)",tooltipBg:"#FFFFFF",
  gold:"#D97706",goldSoft:"#F59E0B",teal:"#0D9488",rose:"#DC2626",
  violet:"#6366F1",green:"#059669",sky:"#0284C7",isDark:false,
};

// ════════════════════════════════════════════════════════════
// ── ANALYTICS
// ════════════════════════════════════════════════════════════

const sumArr  = a => a.reduce((x,y)=>x+y,0);
const avg     = a => a.length ? +(sumArr(a)/a.length).toFixed(1) : 0;
const pct     = (n,d) => d ? +((n/d)*100).toFixed(1) : 0;
const gradeFor= m => m>=90?"O":m>=80?"A+":m>=70?"A":m>=60?"B+":m>=50?"B":m>=40?"C":"F";
const calcSGPA= ms => ms.length ? +(6+(avg(ms)/100)*4).toFixed(2) : 0;

const cgpaBuckets = results => [
  {range:"9–10",min:9,max:11},{range:"8–9",min:8,max:9},
  {range:"7–8",min:7,max:8},{range:"6–7",min:6,max:7},{range:"< 6",min:0,max:6},
].map(b=>({ range:b.range, count:results.filter(r=>{ const c=6+(r.marks/100)*4; return c>=b.min&&c<b.max; }).length }));

const topN = (students,marks,n=5) =>
  students.map(s=>{ const r=marks.filter(m=>m.studentId===s.id); const total=sumArr(r.map(m=>m.marks)); return {...s,total,pct:pct(total,r.length*100||1)}; })
          .sort((a,b)=>b.total-a.total).slice(0,n);

const atRisk = (students,marks) =>
  students.map(s=>{ const ms=marks.filter(m=>m.studentId===s.id).map(m=>m.marks); const fc=ms.filter(m=>m<40).length; return {...s,avgMark:avg(ms),failCount:fc,risk:fc>0||avg(ms)<50}; })
          .filter(s=>s.risk);

const filterMarks = (marks,{semester,subjectId,status}={}) => {
  let r=[...marks];
  if(semester&&semester!=="all") r=r.filter(m=>m.semester===Number(semester));
  if(subjectId&&subjectId!=="all") r=r.filter(m=>m.subjectId===Number(subjectId));
  if(status==="pass") r=r.filter(m=>m.marks>=40);
  if(status==="fail") r=r.filter(m=>m.marks<40);
  return r;
};

// ════════════════════════════════════════════════════════════
// ── SHARED UI ATOMS
// ════════════════════════════════════════════════════════════

const CGPA_CLR=["#34D399","#2DD4BF","#818CF8","#F5A623","#F87171"];
const GRADE_CLR={O:"#34D399","A+":"#2DD4BF",A:"#38BDF8","B+":"#818CF8",B:"#F5A623",C:"#FBBF60",F:"#F87171"};
const SEM_HIST=[
  {sem:"Sem 1",semNum:1,sgpa:7.2,cgpa:7.2},
  {sem:"Sem 2",semNum:2,sgpa:7.8,cgpa:7.5},
  {sem:"Sem 3",semNum:3,sgpa:0,cgpa:0},
];

const GS = ({T}) => (
  <style>{`
    @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700;800&family=DM+Sans:wght@300;400;500;600&family=DM+Mono:wght@400;500&display=swap');
    *,*::before,*::after{box-sizing:border-box;margin:0;padding:0;}
    body{background:${T.navy};font-family:'DM Sans',sans-serif;color:${T.text};transition:background 0.3s,color 0.3s;}
    ::-webkit-scrollbar{width:5px;height:5px;} ::-webkit-scrollbar-track{background:${T.navy};}
    ::-webkit-scrollbar-thumb{background:${T.border};border-radius:4px;}
    .fi{animation:fi 0.3s ease both;} @keyframes fi{from{opacity:0;transform:translateY(8px);}to{opacity:1;transform:translateY(0);}}
    .ch{transition:transform 0.18s,box-shadow 0.18s;} .ch:hover{transform:translateY(-3px);box-shadow:0 8px 30px rgba(0,0,0,0.18);}
    input,select,textarea{outline:none;} table{border-collapse:collapse;width:100%;}
    thead th{position:sticky;top:0;z-index:1;background:${T.card};}
    td,th{padding:9px 14px;text-align:left;} tbody tr:hover td{background:${T.rowHover};}
    .sel{background:${T.inputBg};border:1px solid ${T.border};border-radius:8px;padding:8px 11px;color:${T.text};font-size:13px;font-family:'DM Sans',sans-serif;cursor:pointer;min-width:130px;}
    .sel:focus{border-color:${T.gold};}
    .inp{background:${T.inputBg};border:1px solid ${T.border};border-radius:8px;padding:8px 13px;color:${T.text};font-size:13px;font-family:'DM Sans',sans-serif;}
    .inp:focus{border-color:${T.gold};}
    .btn{background:linear-gradient(135deg,${T.gold},${T.goldSoft});color:${T.isDark?"#0B1437":"#fff"};border:none;border-radius:8px;padding:9px 18px;font-weight:700;font-size:13px;cursor:pointer;font-family:'DM Sans',sans-serif;white-space:nowrap;}
    .btn:hover{opacity:0.88;} .btn:disabled{opacity:0.35;cursor:not-allowed;}
    .gho{background:transparent;border:1px solid ${T.border};border-radius:8px;padding:7px 14px;color:${T.muted};font-size:13px;cursor:pointer;font-family:'DM Sans',sans-serif;white-space:nowrap;}
    .gho:hover{border-color:${T.gold};color:${T.gold};}
    .rbtn{background:${T.rose}18;border:1px solid ${T.rose}44;color:${T.rose};border-radius:6px;padding:3px 10px;cursor:pointer;font-size:11px;font-family:'DM Sans',sans-serif;}
    .rbtn:hover{background:${T.rose}30;}
    .ov{position:fixed;inset:0;background:rgba(0,0,0,0.72);z-index:300;display:flex;align-items:center;justify-content:center;padding:24px;}
    .mb{background:${T.panel};border:1px solid ${T.border};border-radius:18px;padding:26px 30px;width:100%;max-width:520px;max-height:90vh;overflow-y:auto;}
    .ri td{background:${T.rose}12!important;} .ok td{background:${T.green}08!important;} .cx td{background:${T.gold}10!important;}
    .warn-box{background:${T.gold}18;border:1px solid ${T.gold}55;border-radius:10px;padding:12px 16px;color:${T.gold};font-size:13px;margin-bottom:14px;}
  `}</style>
);

const StatCard=({label,value,sub,color,icon,T})=>(
  <div className="ch fi" style={{background:T.card,border:`1px solid ${T.border}`,borderRadius:14,padding:"17px 20px",position:"relative",overflow:"hidden"}}>
    <div style={{position:"absolute",top:0,left:0,width:4,height:"100%",background:color,borderRadius:"14px 0 0 14px"}}/>
    <div style={{color:T.muted,fontSize:10,fontWeight:600,letterSpacing:"0.08em",textTransform:"uppercase",marginBottom:5}}>{label}</div>
    <div style={{fontSize:30,fontFamily:"'Playfair Display',serif",fontWeight:800,color,lineHeight:1}}>{value}</div>
    {sub&&<div style={{color:T.muted,fontSize:11,marginTop:4}}>{sub}</div>}
    {icon&&<div style={{position:"absolute",top:13,right:16,fontSize:24,opacity:0.16}}>{icon}</div>}
  </div>
);

const SH=({title,sub,T})=>(
  <div style={{marginBottom:20}}>
    <h2 style={{fontFamily:"'Playfair Display',serif",fontSize:22,fontWeight:700,color:T.text}}>{title}</h2>
    {sub&&<p style={{color:T.muted,fontSize:13,marginTop:3}}>{sub}</p>}
  </div>
);

const Bdg=({label,color})=>(
  <span style={{background:color+"22",color,border:`1px solid ${color}55`,borderRadius:20,padding:"2px 9px",fontSize:10,fontWeight:600,fontFamily:"'DM Mono',monospace",whiteSpace:"nowrap"}}>{label}</span>
);

const CC=({title,children,style,T,action})=>(
  <div style={{background:T.card,border:`1px solid ${T.border}`,borderRadius:14,padding:"17px 20px",...style}}>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:15}}>
      <div style={{fontWeight:600,fontSize:14,color:T.text}}>{title}</div>
      {action}
    </div>
    {children}
  </div>
);

const FB=({children})=><div style={{display:"flex",gap:9,flexWrap:"wrap",marginBottom:16,alignItems:"center"}}>{children}</div>;

const TP=T=>({contentStyle:{background:T.tooltipBg,border:`1px solid ${T.border}`,borderRadius:10,color:T.text},labelStyle:{color:T.text}});

const EXP=({onX})=>(
  <div style={{display:"flex",gap:7}}>
    {["CSV","Excel","PDF"].map(f=><button key={f} className="gho" onClick={()=>onX(f)}>↓ {f}</button>)}
  </div>
);

const Spin=({T})=><div style={{textAlign:"center",padding:"60px 0",color:T.muted,fontSize:14}}>⟳ Loading…</div>;
const Empty=({msg,T})=>(
  <div style={{textAlign:"center",padding:"48px 0",color:T.muted}}>
    <div style={{fontSize:36,marginBottom:10}}>📭</div>{msg||"No data yet."}
  </div>
);

// ── Confirm Dialog (single step)
const ConfirmDlg=({msg,onCancel,onConfirm,confirmLabel,confirmColor,T})=>(
  <div className="ov" onClick={onCancel}>
    <div style={{background:T.panel,border:`1px solid ${T.border}`,borderRadius:16,padding:"28px 30px",maxWidth:420,width:"100%"}} onClick={e=>e.stopPropagation()}>
      <div style={{fontSize:38,textAlign:"center",marginBottom:14}}>⚠️</div>
      <div style={{color:T.text,fontSize:15,textAlign:"center",lineHeight:1.6,marginBottom:24}}>{msg}</div>
      <div style={{display:"flex",gap:10,justifyContent:"center"}}>
        <button className="gho" onClick={onCancel}>Cancel</button>
        <button onClick={onConfirm} style={{background:confirmColor||T.rose,color:"#fff",border:"none",borderRadius:8,padding:"9px 22px",fontWeight:700,fontSize:13,cursor:"pointer",fontFamily:"'DM Sans',sans-serif"}}>{confirmLabel||"Remove"}</button>
      </div>
    </div>
  </div>
);

// ── Student Modal
const StudentModal=({student,onClose,T})=>{
  const {marks,subjects}=useData();
  if(!student)return null;
  const semData=SEM_HIST.map(sh=>{ const subs=subjects.filter(s=>s.semester===sh.semNum); const sr=subs.map(sub=>{ const rec=marks.find(m=>m.studentId===student.id&&m.subjectId===sub.id); return {...sub,marks:rec?.marks??"—"}; }); return {...sh,subResults:sr}; });
  const doX=fmt=>exportSvc.run(semData.flatMap(sh=>sh.subResults.map(r=>({rollNo:student.id,name:student.name,semester:sh.semNum,subject:r.name,marks:r.marks,sgpa:sh.sgpa}))),fmt,`${student.id}_report`);
  return(
    <div className="ov" onClick={onClose}>
      <div className="mb" style={{maxWidth:680}} onClick={e=>e.stopPropagation()}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:18}}>
          <div><div style={{fontFamily:"'Playfair Display',serif",fontSize:19,fontWeight:700,color:T.text}}>{student.name}</div><div style={{color:T.muted,fontSize:12,fontFamily:"'DM Mono',monospace",marginTop:2}}>{student.id}</div></div>
          <div style={{display:"flex",gap:8}}><EXP onX={doX}/><button onClick={onClose} className="rbtn" style={{fontSize:13,padding:"6px 12px"}}>✕</button></div>
        </div>
        <CC T={T} title="SGPA Progression" style={{marginBottom:15}}>
          <ResponsiveContainer width="100%" height={110}>
            <LineChart data={SEM_HIST.filter(s=>s.sgpa>0)}>
              <CartesianGrid strokeDasharray="3 3" stroke={T.border}/>
              <XAxis dataKey="sem" tick={{fill:T.muted,fontSize:11}}/>
              <YAxis domain={[6.5,9.5]} tick={{fill:T.muted,fontSize:11}}/>
              <Tooltip {...TP(T)}/>
              <Line type="monotone" dataKey="sgpa" stroke={T.gold} strokeWidth={2} dot={{fill:T.gold,r:3}}/>
            </LineChart>
          </ResponsiveContainer>
        </CC>
        {semData.map(sh=>(
          <div key={sh.semNum} style={{marginBottom:13}}>
            <div style={{display:"flex",justifyContent:"space-between",marginBottom:6}}>
              <span style={{fontWeight:600,fontSize:13,color:T.text}}>{sh.sem}</span>
              <div style={{fontSize:12,display:"flex",gap:12}}>
                {sh.sgpa>0&&<span style={{color:T.muted}}>SGPA <strong style={{color:T.gold}}>{sh.sgpa}</strong></span>}
                {sh.sgpa>0&&<span style={{color:T.muted}}>CGPA <strong style={{color:T.teal}}>{sh.cgpa}</strong></span>}
                {sh.semNum===NULL_SEMESTER&&<span style={{color:T.muted,fontSize:11}}>Null semester — no subjects</span>}
              </div>
            </div>
            {sh.subResults.length===0?<div style={{color:T.muted,fontSize:12,fontStyle:"italic"}}>No subjects assigned.</div>:
              <div style={{display:"flex",gap:5,flexWrap:"wrap"}}>{sh.subResults.map(r=>{ const m=Number(r.marks); const c=m>=70?T.green:m>=40?T.gold:T.rose; return(<div key={r.id} style={{background:c+"18",border:`1px solid ${c}44`,borderRadius:6,padding:"2px 8px",fontSize:11,color:c}}>{r.name}: <strong>{r.marks}</strong></div>); })}</div>
            }
          </div>
        ))}
      </div>
    </div>
  );
};

// ════════════════════════════════════════════════════════════
// ── SECTION 2 & 7: ADD USER MODAL (role-aware, two-step)
// ════════════════════════════════════════════════════════════

const AddUserModal=({onClose,onSave,T,students,faculty})=>{
  const [step,setStep]   = useState(1); // 1=select type, 2=fill form
  const [uType,setUType] = useState(""); // "student"|"faculty"
  const [name,setName]   = useState("");
  const [id,setId]       = useState("");
  const [err,setErr]     = useState("");
  const [saving,setSaving]=useState(false);

  const year = new Date().getFullYear();

  // Auto-fill ID preview for student
  useEffect(()=>{ if(uType==="student"&&step===2){ setId(peekNextID(year)); } },[uType,step,year]);

  const validate=()=>{
    if(!name.trim()){setErr("Name cannot be empty.");return false;}
    if(!id.trim()){setErr("ID cannot be empty.");return false;}
    if(uType==="student"&&students.find(s=>s.id===id)){setErr("Student ID already exists.");return false;}
    if(uType==="faculty"&&faculty.find(f=>f.id===id)){setErr("Faculty ID already exists.");return false;}
    return true;
  };

  const submit=async()=>{
    if(!validate())return;
    setSaving(true);
    try{ await onSave({type:uType,name:name.trim(),id:id.trim()}); onClose(); }
    catch(e){ setErr(e.message||"Error creating user."); }
    setSaving(false);
  };

  return(
    <div className="ov" onClick={onClose}>
      <div className="mb" onClick={e=>e.stopPropagation()}>
        <div style={{fontFamily:"'Playfair Display',serif",fontSize:18,fontWeight:700,color:T.text,marginBottom:20}}>Add New User</div>

        {step===1&&(
          <div>
            <div style={{color:T.muted,fontSize:13,marginBottom:16}}>Select the type of user to create:</div>
            <div style={{display:"flex",gap:12,marginBottom:24}}>
              {["student","faculty"].map(t=>(
                <label key={t} style={{flex:1,cursor:"pointer",background:uType===t?T.gold+"20":T.navy,border:`2px solid ${uType===t?T.gold:T.border}`,borderRadius:12,padding:"20px 16px",textAlign:"center",transition:"all 0.18s"}}>
                  <input type="radio" value={t} checked={uType===t} onChange={()=>setUType(t)} style={{display:"none"}}/>
                  <div style={{fontSize:28,marginBottom:8}}>{t==="student"?"🎓":"👨‍🏫"}</div>
                  <div style={{fontWeight:700,fontSize:14,color:uType===t?T.gold:T.text,textTransform:"capitalize"}}>{t}</div>
                </label>
              ))}
            </div>
            <div style={{display:"flex",gap:10}}>
              <button className="gho" onClick={onClose}>Cancel</button>
              <button className="btn" disabled={!uType} onClick={()=>setStep(2)}>Next →</button>
            </div>
          </div>
        )}

        {step===2&&(
          <div>
            <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:20}}>
              <span style={{fontSize:22}}>{uType==="student"?"🎓":"👨‍🏫"}</span>
              <span style={{fontWeight:600,fontSize:15,color:T.text,textTransform:"capitalize"}}>New {uType}</span>
              <button onClick={()=>{setStep(1);setErr("");}} style={{background:"transparent",border:"none",color:T.muted,cursor:"pointer",fontSize:12,marginLeft:"auto"}}>← Change type</button>
            </div>

            <div style={{marginBottom:14}}>
              <label style={{fontSize:10,color:T.muted,fontWeight:600,textTransform:"uppercase",display:"block",marginBottom:5}}>{uType==="student"?"Student Name":"Faculty Name"}</label>
              <input className="inp" style={{width:"100%"}} value={name} onChange={e=>{setName(e.target.value);setErr("");}} placeholder={`Enter ${uType} name`}/>
            </div>

            <div style={{marginBottom:14}}>
              <label style={{fontSize:10,color:T.muted,fontWeight:600,textTransform:"uppercase",display:"block",marginBottom:5}}>{uType==="student"?"Student ID":"Faculty ID"}</label>
              <input className="inp" style={{width:"100%",fontFamily:"'DM Mono',monospace"}} value={id} onChange={e=>{setId(e.target.value);setErr("");}} placeholder={uType==="student"?"Auto-generated (editable)":"e.g. T04"}/>
              {uType==="student"&&<div style={{color:T.muted,fontSize:11,marginTop:4}}>Format: 3-digit sequence + admission year (e.g. {peekNextID(year)})</div>}
            </div>

            {err&&<div style={{color:T.rose,fontSize:12,marginBottom:12,padding:"8px 12px",background:T.rose+"18",borderRadius:8}}>{err}</div>}

            <div style={{display:"flex",gap:10,marginTop:20}}>
              <button className="gho" onClick={onClose}>Cancel</button>
              <button className="btn" onClick={submit} disabled={saving}>{saving?"Creating…":"Create User"}</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// ════════════════════════════════════════════════════════════
// ── SECTION 11: SIDEBAR  (Settings removed from admin)
// ════════════════════════════════════════════════════════════

const MENUS={
  admin:[
    {id:"dashboard",label:"Dashboard",       icon:"🏠"},
    {id:"users",    label:"User Management", icon:"👥"},
    {id:"upload",   label:"Data Upload",      icon:"📤"},
    {id:"results",  label:"All Results",      icon:"📋"},
    {id:"reports",  label:"Reports",          icon:"📊"},
    // Settings removed per Section 1 & 11
  ],
  faculty:[
    {id:"dashboard",label:"Dashboard",        icon:"🏠"},
    {id:"analysis", label:"Subject Analysis", icon:"📈"},
    {id:"students", label:"Student Results",  icon:"🎓"},
    {id:"trends",   label:"Trend Analysis",   icon:"📉"},
    {id:"reports",  label:"Reports",          icon:"📊"},
  ],
  student:[
    {id:"dashboard",   label:"Dashboard",              icon:"🏠"},
    {id:"performance", label:"My Academic Performance", icon:"📈"},
  ],
};

const Sidebar=({user,active,onNav,onLogout,T})=>(
  <div style={{width:240,minHeight:"100vh",background:T.panel,borderRight:`1px solid ${T.border}`,display:"flex",flexDirection:"column",position:"fixed",left:0,top:0,bottom:0,zIndex:100,transition:"background 0.3s"}}>
    <div style={{padding:"17px 15px",borderBottom:`1px solid ${T.border}`}}>
      <div style={{display:"flex",alignItems:"center",gap:9}}>
        <div style={{width:33,height:33,borderRadius:10,flexShrink:0,background:`linear-gradient(135deg,${T.gold},${T.goldSoft})`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:16}}>📊</div>
        <div>
          <div style={{fontFamily:"'Playfair Display',serif",fontWeight:800,fontSize:12,color:T.text,lineHeight:1.3}}>Student Performance</div>
          <div style={{fontSize:9,color:T.muted,textTransform:"uppercase",letterSpacing:"0.05em"}}>Dashboard</div>
        </div>
      </div>
    </div>
    <div style={{padding:"11px 15px",borderBottom:`1px solid ${T.border}`}}>
      <div style={{display:"flex",alignItems:"center",gap:9}}>
        <div style={{width:31,height:31,borderRadius:"50%",flexShrink:0,background:`linear-gradient(135deg,${T.violet},${T.teal})`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,fontWeight:700,color:"#fff"}}>{user.avatar}</div>
        <div>
          <div style={{fontSize:12,fontWeight:600,color:T.text}}>{user.name}</div>
          <div style={{fontSize:10,color:T.gold,textTransform:"uppercase",letterSpacing:"0.05em"}}>{user.role}</div>
        </div>
      </div>
    </div>
    <nav style={{flex:1,padding:"11px 8px",overflowY:"auto"}}>
      {(MENUS[user.role]||[]).map(item=>{
        const on=active===item.id;
        return(
          <button key={item.id} onClick={()=>onNav(item.id)} style={{width:"100%",textAlign:"left",padding:"9px 11px",borderRadius:9,border:"none",cursor:"pointer",marginBottom:2,background:on?T.gold+"1A":"transparent",color:on?T.gold:T.muted,borderLeft:`3px solid ${on?T.gold:"transparent"}`,fontSize:13,fontWeight:on?600:400,display:"flex",alignItems:"center",gap:9,fontFamily:"'DM Sans',sans-serif",transition:"all 0.18s"}}>
            <span style={{fontSize:15}}>{item.icon}</span>{item.label}
          </button>
        );
      })}
    </nav>
    <div style={{padding:"11px 8px",borderTop:`1px solid ${T.border}`}}>
      <button onClick={onLogout} style={{width:"100%",padding:"9px 11px",borderRadius:9,border:`1px solid ${T.border}`,background:"transparent",color:T.rose,cursor:"pointer",fontSize:13,display:"flex",alignItems:"center",gap:9,fontFamily:"'DM Sans',sans-serif"}}>🚪 Sign Out</button>
    </div>
  </div>
);

// ════════════════════════════════════════════════════════════
// ── ADMIN: DASHBOARD  (Section 1: subtitle removed)
// ════════════════════════════════════════════════════════════

const AdminDashboard=({T})=>{
  const {students,marks,loading}=useData();
  const [sem,setSem]=useState("1");
  if(loading)return <Spin T={T}/>;

  const fm=filterMarks(marks,{semester:sem});
  const passC=students.filter(s=>{ const r=marks.filter(m=>m.studentId===s.id); return r.length>0&&r.every(m=>m.marks>=40); }).length;
  const gd=(()=>{ const d={}; fm.forEach(m=>{ const g=gradeFor(m.marks); d[g]=(d[g]||0)+1; }); return Object.entries(d).map(([grade,count])=>({grade,count})).sort((a,b)=>["O","A+","A","B+","B","C","F"].indexOf(a.grade)-["O","A+","A","B+","B","C","F"].indexOf(b.grade)); })();
  const monthly=["Aug","Sep","Oct","Nov","Dec","Jan"].map((m,i)=>({month:m,uploads:20+i*4,logins:80+i*12}));
  const top5=topN(students,marks);
  const risky=atRisk(students,marks).slice(0,6);
  const doX=fmt=>exportSvc.run(students.map(s=>{ const r=marks.filter(m=>m.studentId===s.id); const t=sumArr(r.map(m=>m.marks)); return {rollNo:s.id,name:s.name,total:t,pct:pct(t,r.length*100||1)}; }),fmt,"admin_results");

  return(
    <div className="fi">
      {/* Section 1: no subtitle */}
      <SH title="Admin Dashboard" T={T}/>
      <FB>
        <select className="sel" value={sem} onChange={e=>setSem(e.target.value)}>
          {ACTIVE_SEMESTERS.map(s=><option key={s} value={s}>Semester {s}{s===NULL_SEMESTER?" (null)":""}</option>)}
        </select>
        <div style={{marginLeft:"auto"}}><EXP onX={doX}/></div>
      </FB>
      <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:13,marginBottom:20}}>
        <StatCard T={T} label="Students"  value={students.length}                        color={T.violet} icon="🎓" sub="Enrolled"/>
        <StatCard T={T} label="Pass Rate" value={`${pct(passC,students.length||1)}%`}   color={T.green}  icon="✅" sub="Overall"/>
        <StatCard T={T} label="Avg Marks" value={avg(fm.map(m=>m.marks))||"—"}           color={T.gold}   icon="📊" sub="This semester"/>
      </div>
      {Number(sem)===NULL_SEMESTER&&<div className="warn-box">⚠ Semester 3 is a null semester — no subjects are assigned yet.</div>}
      <CC T={T} title="Grade Distribution" style={{marginBottom:16}}>
        {gd.length===0?<Empty msg="No marks for this semester." T={T}/>:
          <ResponsiveContainer width="100%" height={195}><BarChart data={gd}><CartesianGrid strokeDasharray="3 3" stroke={T.border}/><XAxis dataKey="grade" tick={{fill:T.muted,fontSize:12}}/><YAxis tick={{fill:T.muted,fontSize:12}}/><Tooltip {...TP(T)}/><Bar dataKey="count" radius={[5,5,0,0]}>{gd.map((_,i)=><Cell key={i} fill={GRADE_CLR[_.grade]||T.gold}/>)}</Bar></BarChart></ResponsiveContainer>
        }
      </CC>
      <CC T={T} title="Monthly Activity" style={{marginBottom:16}}>
        <ResponsiveContainer width="100%" height={175}><AreaChart data={monthly}>
          <defs>
            <linearGradient id="g1" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor={T.gold} stopOpacity={0.22}/><stop offset="95%" stopColor={T.gold} stopOpacity={0}/></linearGradient>
            <linearGradient id="g2" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor={T.teal} stopOpacity={0.22}/><stop offset="95%" stopColor={T.teal} stopOpacity={0}/></linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke={T.border}/><XAxis dataKey="month" tick={{fill:T.muted,fontSize:12}}/><YAxis tick={{fill:T.muted,fontSize:12}}/><Tooltip {...TP(T)}/><Legend/>
          <Area type="monotone" dataKey="logins" stroke={T.gold} fill="url(#g1)" name="Logins"/>
          <Area type="monotone" dataKey="uploads" stroke={T.teal} fill="url(#g2)" name="Uploads"/>
        </AreaChart></ResponsiveContainer>
      </CC>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16}}>
        <CC T={T} title="🏆 Top Performers">
          {top5.length===0?<Empty msg="Upload marks to see rankings." T={T}/>:
            <div style={{display:"flex",flexDirection:"column",gap:10}}>
              {top5.map((s,i)=>(
                <div key={s.id} style={{display:"flex",alignItems:"center",gap:9}}>
                  <div style={{width:24,height:24,borderRadius:"50%",flexShrink:0,fontSize:10,fontWeight:700,background:i===0?T.gold:i===1?"#C0C0C0":i===2?"#CD7F32":T.border,color:i<3?"#0B1437":T.muted,display:"flex",alignItems:"center",justifyContent:"center"}}>{i+1}</div>
                  <div style={{flex:1,minWidth:0}}>
                    <div style={{fontSize:12,fontWeight:500,color:T.text,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{s.name}</div>
                    <div style={{height:3,background:T.border,borderRadius:2,marginTop:3}}><div style={{width:`${s.pct}%`,height:"100%",background:i===0?T.gold:T.violet,borderRadius:2}}/></div>
                  </div>
                  <div style={{fontSize:11,color:T.gold,fontFamily:"'DM Mono',monospace",flexShrink:0}}>{s.total}</div>
                </div>
              ))}
            </div>
          }
        </CC>
        <CC T={T} title="⚠️ At-Risk Students">
          {risky.length===0
            ?<div style={{color:T.green,fontSize:13,textAlign:"center",padding:"18px 0"}}>✓ No at-risk students</div>
            :<div style={{display:"flex",flexDirection:"column",gap:8}}>
              {risky.map(s=>(
                <div key={s.id} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"8px 12px",borderRadius:8,background:T.rose+"12",border:`1px solid ${T.rose}33`}}>
                  <div><div style={{fontSize:13,fontWeight:500,color:T.text}}>{s.name}</div><div style={{fontSize:11,color:T.muted}}>{s.id} · Avg: {s.avgMark}</div></div>
                  <Bdg label={`${s.failCount} Fail`} color={T.rose}/>
                </div>
              ))}
            </div>
          }
        </CC>
      </div>
    </div>
  );
};

// ════════════════════════════════════════════════════════════
// ── ADMIN: USER MANAGEMENT  (Sections 2, 3, 7)
// ════════════════════════════════════════════════════════════

const AdminUsers=({T})=>{
  const {students,faculty,loading,addStudent,addFaculty,deleteStudent,deleteFaculty}=useData();
  const [search,setSearch]=useState("");
  const [rf,setRf]=useState("all");
  const [addModal,setAddModal]=useState(false);

  // ── Section 3: double confirmation state
  const [confirm1,setConfirm1]=useState(null); // {type,id,name}
  const [confirm2,setConfirm2]=useState(null);

  if(loading)return <Spin T={T}/>;

  const rc={Admin:T.violet,Faculty:T.teal,Student:T.gold};
  const allRows=[
    {id:"admin-0",name:"Dr. Rajesh Kumar",role:"Admin",last:"Today"},
    ...faculty.map(f=>({id:f.id,name:f.name,role:"Faculty",last:"Yesterday",_fid:f.id})),
    ...students.map(s=>({id:s.id,name:s.name,role:"Student",last:"2d ago",_sid:s.id})),
  ].filter(r=>r.name.toLowerCase().includes(search.toLowerCase()))
   .filter(r=>rf==="all"||r.role===rf);

  const handleSave=async({type,name,id})=>{
    if(type==="student"){
      // Use the auto-incremented ID from generation
      const finalId=id||generateStudentID(new Date().getFullYear());
      await addStudent({id:finalId,rollNo:finalId,name,semester:1,batch:`${new Date().getFullYear()}-${new Date().getFullYear()+4}`});
    } else {
      await addFaculty({id,name});
    }
  };

  // Step 1 of remove
  const askRemove=(row)=>setConfirm1({type:row.role==="Faculty"?"faculty":"student",id:row.role==="Faculty"?row._fid:row._sid,name:row.name});
  // Step 2
  const proceedRemove=()=>{ setConfirm2(confirm1); setConfirm1(null); };
  // Final delete
  const doDelete=async()=>{
    if(!confirm2)return;
    if(confirm2.type==="student") await deleteStudent(confirm2.id);
    else await deleteFaculty(confirm2.id);
    setConfirm2(null);
  };

  return(
    <div className="fi">
      {addModal&&<AddUserModal onClose={()=>setAddModal(false)} onSave={handleSave} T={T} students={students} faculty={faculty}/>}

      {/* Section 3: Step 1 confirmation */}
      {confirm1&&(
        <ConfirmDlg T={T} msg={`Are you sure you want to remove "${confirm1.name}"?`}
          onCancel={()=>setConfirm1(null)} onConfirm={proceedRemove} confirmLabel="Remove"/>
      )}
      {/* Section 3: Step 2 confirmation */}
      {confirm2&&(
        <ConfirmDlg T={T} msg={`This action cannot be undone.\nConfirm removal of "${confirm2.name}"?`}
          onCancel={()=>setConfirm2(null)} onConfirm={doDelete} confirmLabel="Confirm Remove" confirmColor="#DC2626"/>
      )}

      <SH title="User Management" sub="Add, remove and manage system users" T={T}/>
      <FB>
        <input className="inp" value={search} onChange={e=>setSearch(e.target.value)} placeholder="🔍 Search…" style={{width:210}}/>
        <select className="sel" value={rf} onChange={e=>setRf(e.target.value)}>
          <option value="all">All Roles</option><option value="Faculty">Faculty</option><option value="Student">Students</option>
        </select>
        {/* Section 2: Single "Add User" button → modal with role selector */}
        <button className="btn" style={{marginLeft:"auto"}} onClick={()=>setAddModal(true)}>+ Add User</button>
      </FB>
      <div style={{background:T.card,borderRadius:14,border:`1px solid ${T.border}`,overflow:"auto"}}>
        <table>
          <thead><tr style={{borderBottom:`1px solid ${T.border}`}}>
            {["#","Name","Role","ID","Last Login",""].map(h=><th key={h} style={{color:T.muted,fontSize:10,fontWeight:600,letterSpacing:"0.08em",textTransform:"uppercase"}}>{h}</th>)}
          </tr></thead>
          <tbody>
            {allRows.map((row,i)=>(
              <tr key={row.id} style={{borderBottom:`1px solid ${T.border}22`}}>
                <td style={{color:T.muted,fontFamily:"'DM Mono',monospace",fontSize:11}}>{i+1}</td>
                <td style={{fontWeight:500,color:T.text}}>{row.name}</td>
                <td><Bdg label={row.role} color={rc[row.role]}/></td>
                <td style={{fontFamily:"'DM Mono',monospace",fontSize:11,color:T.muted}}>{row.id}</td>
                <td style={{color:T.muted,fontSize:12}}>{row.last}</td>
                {/* Sections 3 & 7: Remove for Students and Faculty */}
                <td>{(row.role==="Student"||row.role==="Faculty")&&<button className="rbtn" onClick={()=>askRemove(row)}>Remove</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div style={{color:T.muted,fontSize:12,marginTop:8}}>{students.length} students · {faculty.length} faculty</div>
    </div>
  );
};

// ════════════════════════════════════════════════════════════
// ── ADMIN: DATA UPLOAD  (Sections 4, 5, 9, 10)
// Steps: Configure → Select File → Validate → Review+Execute
// ════════════════════════════════════════════════════════════

const UPLOAD_STEPS=["Configure","Select File","Validate","Review"];

const AdminUpload=({T})=>{
  const {students,subjects,teachers,uploadMarks,loading}=useData();
  const [step,setStep]   =useState(0);
  const [selSem,setSelSem]=useState("");
  const [selSub,setSelSub]=useState("");
  const [selT,setSelT]   =useState("");
  const [mode,setMode]   =useState("insert");
  const [drag,setDrag]   =useState(false);
  const [fname,setFname] =useState(null);
  const [val,setVal]     =useState([]);
  const [upling,setUpling]=useState(false);
  const [result,setRes]  =useState(null);
  if(loading)return <Spin T={T}/>;

  // Section 5: Sem 3 = null, upload blocked
  const isSem3=Number(selSem)===NULL_SEMESTER;
  // Section 10: guard conditions
  const canGo=selSem&&selSub&&selT&&!isSem3;
  const selSO=subjects.find(s=>s.id===Number(selSub));
  const semSubjects=selSem?subjects.filter(s=>s.semester===Number(selSem)):[];
  const validC=val.filter(r=>r.valid).length;
  const errC  =val.filter(r=>!r.valid).length;

  const parseFile=name=>{
    setFname(name);
    // Simulate parsed rows — Section 4 & 9: rollNo,marks only
    const rows=students.slice(0,8).map((s,i)=>({rollNo:s.id,marks:String(55+i*4),_lineNo:i+2}));
    rows.push({rollNo:"INVALID999",marks:"110",_lineNo:10});
    rows.push({rollNo:"",marks:"-5",_lineNo:11});
    setVal(validateMarksRows(rows,students,subjects,selSub,selSem));
    setStep(2);
  };

  const confirm=async()=>{ setUpling(true); const r=await uploadMarks(val,mode); setRes(r); setUpling(false); };
  const reset=()=>{ setStep(0);setSelSem("");setSelSub("");setSelT("");setFname(null);setVal([]);setRes(null); };

  return(
    <div className="fi">
      <SH title="Data Upload" sub="Import marks — dashboards sync instantly on upload" T={T}/>
      {/* Stepper */}
      <div style={{display:"flex",alignItems:"center",marginBottom:22,flexWrap:"wrap",gap:4}}>
        {UPLOAD_STEPS.map((s,i)=>(
          <div key={i} style={{display:"flex",alignItems:"center"}}>
            <div style={{width:27,height:27,borderRadius:"50%",fontSize:11,fontWeight:700,flexShrink:0,background:step>i?T.green:i===step?`linear-gradient(135deg,${T.gold},${T.goldSoft})`:T.border,color:step>=i?(T.isDark?"#0B1437":"#fff"):T.muted,display:"flex",alignItems:"center",justifyContent:"center"}}>{step>i?"✓":i+1}</div>
            <span style={{marginLeft:6,fontSize:12,color:i===step?T.gold:T.muted,fontWeight:i===step?600:400}}>{s}</span>
            {i<UPLOAD_STEPS.length-1&&<div style={{width:20,height:1,background:T.border,margin:"0 8px"}}/>}
          </div>
        ))}
      </div>

      {/* ── STEP 0: Configure */}
      {step===0&&(
        <div className="fi">
          <div style={{background:T.card,border:`1px solid ${T.border}`,borderRadius:14,padding:"20px 24px",marginBottom:15}}>
            <div style={{fontWeight:600,fontSize:14,color:T.text,marginBottom:17}}>Upload Session Configuration</div>
            {/* Section 4: Semester → Subject → Teacher order */}
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:14,marginBottom:20}}>
              {/* 1. Semester */}
              <div>
                <label style={{fontSize:10,color:T.muted,fontWeight:600,textTransform:"uppercase",display:"block",marginBottom:4}}>1. Semester</label>
                <select className="sel" style={{width:"100%"}} value={selSem} onChange={e=>{setSelSem(e.target.value);setSelSub("");}}>
                  <option value="">— Select —</option>
                  {ACTIVE_SEMESTERS.map(s=><option key={s} value={s}>Semester {s}{s===NULL_SEMESTER?" (null)":""}</option>)}
                </select>
              </div>
              {/* 2. Subject */}
              <div>
                <label style={{fontSize:10,color:T.muted,fontWeight:600,textTransform:"uppercase",display:"block",marginBottom:4}}>2. Subject</label>
                <select className="sel" style={{width:"100%"}} value={selSub} onChange={e=>setSelSub(e.target.value)} disabled={!selSem||isSem3}>
                  <option value="">— Select —</option>
                  {semSubjects.map(s=><option key={s.id} value={s.id}>{s.name} ({s.code})</option>)}
                </select>
              </div>
              {/* 3. Teacher */}
              <div>
                <label style={{fontSize:10,color:T.muted,fontWeight:600,textTransform:"uppercase",display:"block",marginBottom:4}}>3. Teacher</label>
                <select className="sel" style={{width:"100%"}} value={selT} onChange={e=>setSelT(e.target.value)}>
                  <option value="">— Select —</option>
                  {teachers.map(t=><option key={t.id} value={t.id}>{t.name} ({t.id})</option>)}
                </select>
              </div>
            </div>

            {/* Section 10: Sem 3 warning */}
            {isSem3&&<div className="warn-box">⚠ No upload allowed for Semester 3 — this is a null semester with no active subjects.</div>}
            {!selSem&&<div style={{color:T.muted,fontSize:12}}>Select Semester, Subject, and Teacher to continue.</div>}

            {/* Upload Mode */}
            {!isSem3&&<div>
              <label style={{fontSize:10,color:T.muted,fontWeight:600,textTransform:"uppercase",display:"block",marginBottom:10}}>Upload Mode</label>
              <div style={{display:"flex",gap:11}}>
                {[{v:"insert",l:"Insert New",d:"Adds records that don't exist"},{v:"overwrite",l:"Overwrite Existing",d:"Replaces marks if record exists"},{v:"modify",l:"Modify Fields",d:"Updates only changed fields"}].map(m=>(
                  <label key={m.v} style={{flex:1,cursor:"pointer",background:mode===m.v?T.gold+"18":T.navy,border:`1px solid ${mode===m.v?T.gold:T.border}`,borderRadius:10,padding:"11px 13px",transition:"all 0.18s"}}>
                    <div style={{display:"flex",alignItems:"center",gap:7,marginBottom:3}}>
                      <input type="radio" value={m.v} checked={mode===m.v} onChange={()=>setMode(m.v)} style={{accentColor:T.gold}}/>
                      <span style={{fontWeight:600,fontSize:12,color:mode===m.v?T.gold:T.text}}>{m.l}</span>
                    </div>
                    <div style={{fontSize:11,color:T.muted,paddingLeft:20}}>{m.d}</div>
                  </label>
                ))}
              </div>
            </div>}
          </div>
          <button className="btn" disabled={!canGo} onClick={()=>setStep(1)}>Continue →</button>
        </div>
      )}

      {/* ── STEP 1: Select File */}
      {step===1&&(
        <div className="fi">
          <div style={{background:T.gold+"15",border:`1px solid ${T.gold}44`,borderRadius:9,padding:"10px 15px",marginBottom:15,display:"flex",gap:18,fontSize:13,flexWrap:"wrap"}}>
            <span style={{color:T.muted}}>Semester: <strong style={{color:T.text}}>{selSem}</strong></span>
            <span style={{color:T.muted}}>Subject: <strong style={{color:T.text}}>{selSO?.name}</strong></span>
            <span style={{color:T.muted}}>Teacher: <strong style={{color:T.text}}>{teachers.find(t=>t.id===selT)?.name}</strong></span>
            <Bdg label={mode.toUpperCase()} color={T.gold}/>
          </div>
          <div onDragOver={e=>{e.preventDefault();setDrag(true);}} onDragLeave={()=>setDrag(false)}
               onDrop={e=>{e.preventDefault();setDrag(false);parseFile(e.dataTransfer.files[0]?.name);}}
               style={{border:`2px dashed ${drag?T.gold:T.border}`,borderRadius:14,padding:"44px 28px",textAlign:"center",background:drag?T.gold+"08":T.card,transition:"all 0.2s",cursor:"pointer"}}>
            <div style={{fontSize:42,marginBottom:11}}>📁</div>
            <div style={{fontWeight:600,fontSize:14,color:T.text,marginBottom:8}}>Drag & Drop CSV / XLSX</div>
            {/* Section 4 & 9: CSV format is rollNo,marks */}
            <div style={{color:T.muted,fontSize:13,marginBottom:18}}>Columns: <code style={{background:T.navy,padding:"2px 7px",borderRadius:4}}>rollNo, marks</code></div>
            <button className="btn" onClick={()=>parseFile("marks.csv")}>Browse File</button>
          </div>
          <div style={{marginTop:14,background:T.card,borderRadius:9,border:`1px solid ${T.border}`,padding:"13px 17px"}}>
            <div style={{fontWeight:600,fontSize:12,color:T.text,marginBottom:7}}>📄 Required CSV Format</div>
            <div style={{fontFamily:"'DM Mono',monospace",fontSize:12,color:T.muted,lineHeight:2.2,background:T.navy,padding:"9px 13px",borderRadius:7}}>
              rollNo,marks<br/>0012026,78<br/>0022026,65
            </div>
          </div>
          <div style={{marginTop:12}}><button className="gho" onClick={()=>setStep(0)}>← Back</button></div>
        </div>
      )}

      {/* ── STEP 2: Validate */}
      {step===2&&(
        <div className="fi">
          <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:11,marginBottom:15}}>
            {[{l:"Total",v:val.length,c:T.violet},{l:"Valid",v:validC,c:T.green},{l:"Errors",v:errC,c:T.rose}].map(x=>(
              <div key={x.l} style={{background:T.card,border:`1px solid ${x.c}44`,borderRadius:10,padding:"13px 17px"}}>
                <div style={{color:T.muted,fontSize:11,marginBottom:4}}>{x.l}</div>
                <div style={{fontSize:26,fontWeight:800,color:x.c,fontFamily:"'Playfair Display',serif"}}>{x.v}</div>
              </div>
            ))}
          </div>
          {errC>0&&(
            <div style={{background:T.rose+"0A",border:`1px solid ${T.rose}33`,borderRadius:11,marginBottom:15,overflow:"auto"}}>
              <div style={{padding:"11px 15px",fontWeight:600,fontSize:13,color:T.rose}}>⛔ Validation Errors — rows will be skipped</div>
              <table>
                <thead><tr style={{borderBottom:`1px solid ${T.rose}22`}}>{["Row","Roll No","Marks","Error","Fix"].map(h=><th key={h} style={{color:T.muted,fontSize:10,textTransform:"uppercase"}}>{h}</th>)}</tr></thead>
                <tbody>
                  {val.filter(r=>!r.valid).map((r,i)=>(
                    <tr key={i} className="ri">
                      <td style={{fontFamily:"'DM Mono',monospace",fontSize:11,color:T.muted}}>{r._lineNo}</td>
                      <td style={{fontSize:12,color:T.text}}>{r.rollNo||"—"}</td>
                      <td style={{fontSize:12,color:T.text}}>{r.marks}</td>
                      <td style={{fontSize:11,color:T.rose}}>{r.errors?.join("; ")}</td>
                      <td style={{fontSize:11,color:T.gold}}>{r.fix}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div style={{display:"flex",gap:10}}>
            <button className="gho" onClick={()=>setStep(1)}>← Back</button>
            <button className="btn" disabled={validC===0} onClick={()=>setStep(3)}>Review {validC} Valid Rows →</button>
          </div>
        </div>
      )}

      {/* ── STEP 3: Review + Execute */}
      {step===3&&!result&&(
        <div className="fi">
          <div style={{background:T.card,border:`1px solid ${T.border}`,borderRadius:14,padding:21,marginBottom:15}}>
            <div style={{fontWeight:600,fontSize:13,color:T.text,marginBottom:13}}>{validC} rows ready — Mode: <Bdg label={mode.toUpperCase()} color={T.gold}/></div>
            <div style={{overflowX:"auto",maxHeight:280,overflowY:"auto"}}>
              <table>
                <thead><tr style={{borderBottom:`1px solid ${T.border}`}}>{["Row","Roll No","Marks","Status"].map(h=><th key={h} style={{color:T.muted,fontSize:10,textTransform:"uppercase"}}>{h}</th>)}</tr></thead>
                <tbody>
                  {val.filter(r=>r.valid).map((r,i)=>(
                    <tr key={i} className={i%2===0?"ok":"cx"}>
                      <td style={{fontFamily:"'DM Mono',monospace",fontSize:11,color:T.muted}}>{r._lineNo}</td>
                      <td style={{fontFamily:"'DM Mono',monospace",fontSize:11,color:T.muted}}>{r.rollNo}</td>
                      <td style={{color:T.gold,fontWeight:700,fontSize:12}}>{r.marks}</td>
                      <td><Bdg label="Ready" color={T.green}/></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div style={{display:"flex",gap:10}}>
            <button className="gho" onClick={()=>setStep(2)}>← Back</button>
            <button className="btn" onClick={confirm} disabled={upling}>{upling?"Uploading…":`Confirm & Upload (${validC} rows)`}</button>
          </div>
        </div>
      )}

      {step===3&&result&&(
        <div className="fi" style={{textAlign:"center",padding:"46px 0"}}>
          <div style={{fontSize:54,marginBottom:15}}>🎉</div>
          <h2 style={{fontFamily:"'Playfair Display',serif",fontSize:22,color:T.green,marginBottom:11}}>Upload Complete!</h2>
          <div style={{display:"flex",justifyContent:"center",gap:16,marginBottom:24}}>
            {[{l:"Inserted",v:result.inserted,c:T.green},{l:"Overwritten",v:result.overwritten,c:T.gold},{l:"Modified",v:result.modified,c:T.violet},{l:"Skipped",v:result.errors,c:T.rose}].map(x=>(
              <div key={x.l} style={{background:T.card,border:`1px solid ${x.c}44`,borderRadius:10,padding:"12px 18px"}}>
                <div style={{color:T.muted,fontSize:11,marginBottom:3}}>{x.l}</div>
                <div style={{fontSize:26,fontWeight:800,color:x.c,fontFamily:"'Playfair Display',serif"}}>{x.v}</div>
              </div>
            ))}
          </div>
          <p style={{color:T.muted,marginBottom:22,fontSize:13}}>All dashboards updated via shared state.</p>
          <button className="btn" onClick={reset}>Upload Another File</button>
        </div>
      )}
    </div>
  );
};

// ── ADMIN: RESULTS
const AdminResults=({T})=>{
  const {students,marks,subjects,loading}=useData();
  const [sem,setSem]=useState("1");
  const [sub,setSub]=useState("all");
  const [q,setQ]=useState("");
  const [modal,setM]=useState(null);
  if(loading)return <Spin T={T}/>;
  const fm=filterMarks(marks,{semester:sem,subjectId:sub});
  const ids=[...new Set(fm.map(r=>r.studentId))];
  const rows=students.filter(s=>ids.includes(s.id)&&(s.name.toLowerCase().includes(q.toLowerCase())||s.id.includes(q)))
    .map(s=>{ const r=marks.filter(m=>m.studentId===s.id&&(sub==="all"||m.subjectId===Number(sub))); const t=sumArr(r.map(m=>m.marks)); const mx=r.length*100; const pass=r.length>0&&r.every(m=>m.marks>=40); return {...s,total:t,max:mx,pct:pct(t,mx||1),pass}; });
  const doX=fmt=>exportSvc.run(rows.map(r=>({rollNo:r.id,name:r.name,total:r.total,pct:r.pct,status:r.pass?"Pass":"Fail"})),fmt,"results");
  return(
    <div className="fi">
      {modal&&<StudentModal student={modal} onClose={()=>setM(null)} T={T}/>}
      <SH title="All Results" sub="Click any row to view full student report" T={T}/>
      <FB>
        <input className="inp" value={q} onChange={e=>setQ(e.target.value)} placeholder="🔍 Search…" style={{width:210}}/>
        <select className="sel" value={sem} onChange={e=>{setSem(e.target.value);setSub("all");}}>
          {ACTIVE_SEMESTERS.map(s=><option key={s} value={s}>Semester {s}{s===NULL_SEMESTER?" (null)":""}</option>)}
        </select>
        <select className="sel" value={sub} onChange={e=>setSub(e.target.value)}>
          <option value="all">All Subjects</option>
          {subjects.filter(s=>s.semester===Number(sem)).map(s=><option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <div style={{marginLeft:"auto"}}><EXP onX={doX}/></div>
      </FB>
      {Number(sem)===NULL_SEMESTER&&<div className="warn-box">⚠ Semester 3 is a null semester — no subjects or marks assigned.</div>}
      {rows.length===0?<Empty msg="No results for current filters." T={T}/>:(
        <div style={{background:T.card,borderRadius:14,border:`1px solid ${T.border}`,overflow:"auto"}}>
          <table>
            <thead><tr style={{borderBottom:`1px solid ${T.border}`}}>
              {["Roll No","Student","Total","Percentage","Status"].map(h=><th key={h} style={{color:T.muted,fontSize:10,fontWeight:600,textTransform:"uppercase",letterSpacing:"0.07em"}}>{h}</th>)}
            </tr></thead>
            <tbody>
              {rows.map(row=>(
                <tr key={row.id} onClick={()=>setM(row)} style={{borderBottom:`1px solid ${T.border}22`,cursor:"pointer"}}>
                  <td style={{fontFamily:"'DM Mono',monospace",fontSize:12,color:T.muted}}>{row.id}</td>
                  <td style={{fontWeight:500,color:T.text}}>{row.name}</td>
                  <td style={{color:T.gold,fontFamily:"'DM Mono',monospace"}}>{row.total}/{row.max}</td>
                  <td>
                    <div style={{display:"flex",alignItems:"center",gap:7}}>
                      <div style={{width:50,height:4,background:T.border,borderRadius:2}}><div style={{width:`${Math.min(100,row.pct)}%`,height:"100%",background:row.pct>=70?T.green:row.pct>=50?T.gold:T.rose,borderRadius:2}}/></div>
                      <span style={{fontSize:12,color:T.text}}>{row.pct}%</span>
                    </div>
                  </td>
                  <td><Bdg label={row.pass?"PASS":"FAIL"} color={row.pass?T.green:T.rose}/></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div style={{color:T.muted,fontSize:12,marginTop:8}}>💡 Click a row to open full report</div>
    </div>
  );
};

// ── ADMIN: REPORTS
const ReportsPage=({T})=>{
  const {students,marks,subjects}=useData();
  const cards=[
    {title:"Subject Report",  desc:"Subject-wise analysis", icon:"📚",color:T.teal,  fn:()=>exportSvc.csv(subjects.map(s=>({code:s.code,name:s.name,semester:s.semester})),"subjects")},
    {title:"Student Report",  desc:"All student records",   icon:"🎓",color:T.gold,  fn:()=>exportSvc.csv(students.map(s=>({id:s.id,name:s.name,semester:s.semester,batch:s.batch})),"students")},
    {title:"Marks Report",    desc:"Full marks database",   icon:"📋",color:T.violet,fn:()=>exportSvc.run(marks.map(m=>{ const s=students.find(x=>x.id===m.studentId); const sub=subjects.find(x=>x.id===m.subjectId); return {rollNo:s?.id,name:s?.name,subject:sub?.name,marks:m.marks,semester:m.semester}; }),"CSV","marks")},
    {title:"Semester Report", desc:"Semester comparison",   icon:"📅",color:T.green, fn:()=>exportSvc.pdf(SEM_HIST,"semester_report")},
    {title:"Toppers List",    desc:"Top performers",        icon:"🏆",color:T.goldSoft,fn:()=>exportSvc.csv(topN(students,marks,10).map(s=>({id:s.id,name:s.name,total:s.total})),"toppers")},
    {title:"Failure Analysis",desc:"At-risk students",      icon:"⚠️",color:T.rose,  fn:()=>exportSvc.csv(atRisk(students,marks).map(s=>({id:s.id,name:s.name,avgMark:s.avgMark,fails:s.failCount})),"at_risk")},
  ];
  return(
    <div className="fi">
      <SH title="Reports" sub="Live data exported on click" T={T}/>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:13}}>
        {cards.map(r=>(
          <div key={r.title} className="ch" style={{background:T.card,border:`1px solid ${T.border}`,borderRadius:12,padding:"17px 15px",cursor:"pointer"}}>
            <div style={{fontSize:27,marginBottom:9}}>{r.icon}</div>
            <div style={{fontWeight:600,fontSize:13,color:T.text,marginBottom:4}}>{r.title}</div>
            <div style={{color:T.muted,fontSize:12,marginBottom:12}}>{r.desc}</div>
            <div style={{display:"flex",gap:6}}>{["PDF","Excel","CSV"].map(fmt=><button key={fmt} onClick={r.fn} style={{background:r.color+"18",border:`1px solid ${r.color}44`,color:r.color,borderRadius:5,padding:"3px 8px",cursor:"pointer",fontSize:11,fontFamily:"'DM Sans',sans-serif"}}>↓ {fmt}</button>)}</div>
          </div>
        ))}
      </div>
    </div>
  );
};

// ════════════════════════════════════════════════════════════
// ── FACULTY VIEWS
// ════════════════════════════════════════════════════════════

const FacultyDashboard=({T})=>{
  const {students,marks,subjects,loading}=useData();
  if(loading)return <Spin T={T}/>;
  const sem1subs=subjects.filter(s=>s.semester===1);
  const ss=sem1subs.map(sub=>{ const r=marks.filter(m=>m.subjectId===sub.id); const ms=r.map(m=>m.marks); return {...sub,avg:avg(ms),passRate:pct(ms.filter(m=>m>=40).length,ms.length||1),highest:ms.length?Math.max(...ms):"—",lowest:ms.length?Math.min(...ms):"—"}; });
  const top5=topN(students,marks);
  return(
    <div className="fi">
      <SH title="Faculty Dashboard" sub="Subject performance — Prof. Anita Sharma" T={T}/>
      <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:13,marginBottom:20}}>
        <StatCard T={T} label="Subjects"  value={sem1subs.length}                color={T.violet} icon="📚"/>
        <StatCard T={T} label="Students"  value={students.length}                color={T.teal}   icon="🎓"/>
        <StatCard T={T} label="Avg Score" value={avg(marks.map(m=>m.marks))||"—"} color={T.gold}  icon="📊"/>
        <StatCard T={T} label="Records"   value={marks.length}                   color={T.green}  icon="📋"/>
      </div>
      <div style={{display:"grid",gridTemplateColumns:"1.5fr 1fr",gap:16,marginBottom:16}}>
        <CC T={T} title="Subject-wise Average Marks">
          {ss.length===0?<Empty msg="No marks data yet." T={T}/>:
            <ResponsiveContainer width="100%" height={230}><BarChart data={ss} margin={{bottom:44}}><CartesianGrid strokeDasharray="3 3" stroke={T.border}/><XAxis dataKey="name" tick={{fill:T.muted,fontSize:10}} angle={-22} textAnchor="end" interval={0}/><YAxis domain={[0,100]} tick={{fill:T.muted,fontSize:11}}/><Tooltip {...TP(T)} formatter={v=>[`${v}`,"Avg"]}/><Bar dataKey="avg" fill={T.gold} radius={[5,5,0,0]}/></BarChart></ResponsiveContainer>
          }
        </CC>
        <CC T={T} title="Top 5 Performers">
          {top5.length===0?<Empty msg="No data yet." T={T}/>:
            <div style={{display:"flex",flexDirection:"column",gap:11,marginTop:4}}>
              {top5.map((s,i)=>(
                <div key={s.id} style={{display:"flex",alignItems:"center",gap:9}}>
                  <div style={{width:23,height:23,borderRadius:"50%",flexShrink:0,fontSize:10,fontWeight:700,background:i===0?T.gold:i===1?"#C0C0C0":i===2?"#CD7F32":T.border,color:i<3?"#0B1437":T.muted,display:"flex",alignItems:"center",justifyContent:"center"}}>{i+1}</div>
                  <div style={{flex:1,minWidth:0}}>
                    <div style={{fontSize:12,fontWeight:500,color:T.text,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{s.name}</div>
                    <div style={{height:3,background:T.border,borderRadius:2,marginTop:3}}><div style={{width:`${s.pct}%`,height:"100%",background:i===0?T.gold:T.violet,borderRadius:2}}/></div>
                  </div>
                  <div style={{fontSize:11,color:T.gold,fontFamily:"'DM Mono',monospace",flexShrink:0}}>{s.total}</div>
                </div>
              ))}
            </div>
          }
        </CC>
      </div>
      {ss.length>0&&(
        <CC T={T} title="Subject Performance Summary">
          <table style={{minWidth:480}}>
            <thead><tr style={{borderBottom:`1px solid ${T.border}`}}>{["Code","Subject","Avg","Highest","Lowest","Pass Rate"].map(h=><th key={h} style={{color:T.muted,fontSize:10,textTransform:"uppercase",letterSpacing:"0.07em"}}>{h}</th>)}</tr></thead>
            <tbody>{ss.map(s=>(
              <tr key={s.id} style={{borderBottom:`1px solid ${T.border}22`}}>
                <td style={{fontFamily:"'DM Mono',monospace",fontSize:11,color:T.violet}}>{s.code}</td>
                <td style={{fontWeight:500,color:T.text}}>{s.name}</td>
                <td style={{color:T.gold}}>{s.avg}</td>
                <td style={{color:T.green}}>{s.highest}</td>
                <td style={{color:T.rose}}>{s.lowest}</td>
                <td>
                  <div style={{display:"flex",alignItems:"center",gap:5}}>
                    <div style={{width:42,height:4,background:T.border,borderRadius:2}}><div style={{width:`${s.passRate}%`,height:"100%",background:s.passRate>=80?T.green:T.gold,borderRadius:2}}/></div>
                    <span style={{fontSize:12,color:T.text}}>{s.passRate}%</span>
                  </div>
                </td>
              </tr>
            ))}</tbody>
          </table>
        </CC>
      )}
    </div>
  );
};

const FacultyAnalysis=({T})=>{
  const {students,marks,subjects,loading}=useData();
  const [fs,setFs]=useState("1");
  const [sid,setSid]=useState("");
  const [pf,setPf]=useState("all");
  if(loading)return <Spin T={T}/>;
  const subs=subjects.filter(s=>s.semester===Number(fs));
  const sub=subs.find(s=>s.id===Number(sid))||subs[0];
  const all=marks.filter(m=>m.subjectId===sub?.id);
  const fil=all.filter(m=>pf==="all"?true:pf==="pass"?m.marks>=40:m.marks<40);
  const ms=fil.map(m=>m.marks);
  const passC=all.filter(m=>m.marks>=40).length;
  const cd=cgpaBuckets(fil);
  const rd=[[90,101],[80,90],[70,80],[60,70],[50,60],[40,50],[0,40]].map(([lo,hi])=>({range:lo===0?"< 40":`${lo}-${hi-1}`,count:fil.filter(m=>m.marks>=lo&&m.marks<hi).length}));
  const hSem=v=>{ setFs(v); const ns=subjects.filter(s=>s.semester===Number(v)); if(ns.length)setSid(String(ns[0].id)); else setSid(""); };
  const doX=fmt=>exportSvc.run(fil.map(m=>{ const s=students.find(x=>x.id===m.studentId); return {rollNo:s?.id,name:s?.name,subject:sub?.name,marks:m.marks,status:m.marks>=40?"Pass":"Fail"}; }),fmt,`${sub?.code}_${pf}`);
  return(
    <div className="fi">
      <SH title="Subject Analysis" T={T}/>
      <FB>
        <select className="sel" value={fs} onChange={e=>hSem(e.target.value)}>
          {ACTIVE_SEMESTERS.map(s=><option key={s} value={s}>Semester {s}{s===NULL_SEMESTER?" (null)":""}</option>)}
        </select>
        <select className="sel" value={sid} onChange={e=>setSid(e.target.value)}>
          {subs.length?subs.map(s=><option key={s.id} value={s.id}>{s.name}</option>):<option value="">No subjects</option>}
        </select>
        <select className="sel" value={pf} onChange={e=>setPf(e.target.value)}><option value="all">All Students</option><option value="pass">Pass Only</option><option value="fail">Fail Only</option></select>
        <div style={{marginLeft:"auto"}}><EXP onX={doX}/></div>
      </FB>
      {Number(fs)===NULL_SEMESTER&&<div className="warn-box">⚠ Semester 3 has no subjects assigned.</div>}
      {sub&&<div style={{background:T.card,borderRadius:10,border:`1px solid ${T.border}`,padding:"12px 17px",marginBottom:15,display:"flex",justifyContent:"space-between",alignItems:"center"}}>
        <div><div style={{fontWeight:700,fontSize:15,color:T.text}}>{sub.name}</div><div style={{color:T.muted,fontSize:12}}>{sub.code} · Semester {sub.semester}</div></div>
        <Bdg label={`${fil.length} records`} color={T.violet}/>
      </div>}
      <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:13,marginBottom:16}}>
        <StatCard T={T} label="Average"   value={ms.length?avg(ms):"—"}                    color={T.gold}/>
        <StatCard T={T} label="Pass Rate" value={`${pct(passC,all.length||1)}%`}           color={T.green}/>
        <StatCard T={T} label="Highest"   value={ms.length?Math.max(...ms):"—"}            color={T.teal}/>
        <StatCard T={T} label="Failures"  value={all.filter(m=>m.marks<40).length}         color={T.rose}/>
      </div>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16}}>
        <CC T={T} title="CGPA Distribution">
          <ResponsiveContainer width="100%" height={200}><BarChart data={cd}><CartesianGrid strokeDasharray="3 3" stroke={T.border}/><XAxis dataKey="range" tick={{fill:T.muted,fontSize:12}}/><YAxis tick={{fill:T.muted,fontSize:12}}/><Tooltip {...TP(T)}/><Bar dataKey="count" radius={[5,5,0,0]}>{cd.map((_,i)=><Cell key={i} fill={CGPA_CLR[i%5]}/>)}</Bar></BarChart></ResponsiveContainer>
        </CC>
        <CC T={T} title="Marks Range">
          <ResponsiveContainer width="100%" height={200}><BarChart data={rd}><CartesianGrid strokeDasharray="3 3" stroke={T.border}/><XAxis dataKey="range" tick={{fill:T.muted,fontSize:10}}/><YAxis tick={{fill:T.muted,fontSize:11}}/><Tooltip {...TP(T)}/><Bar dataKey="count" fill={T.violet} radius={[5,5,0,0]}/></BarChart></ResponsiveContainer>
        </CC>
      </div>
    </div>
  );
};

const FacultyStudents=({T})=>{
  const {students,marks,subjects,loading}=useData();
  const [q,setQ]=useState(""); const [pf,setPf]=useState("all");
  const [fs,setFs]=useState("1"); const [fb,setFb]=useState("all");
  const [modal,setM]=useState(null);
  if(loading)return <Spin T={T}/>;
  const subs=subjects.filter(s=>s.semester===Number(fs));
  const rows=students
    .filter(s=>s.name.toLowerCase().includes(q.toLowerCase())||s.id.includes(q))
    .map(s=>{ const r=marks.filter(m=>m.studentId===s.id&&(fb==="all"||m.subjectId===Number(fb))); const t=sumArr(r.map(m=>m.marks)); const pass=r.length>0&&r.every(m=>m.marks>=40); return {...s,total:t,pass,sgpa:calcSGPA(r.map(m=>m.marks)),results:r}; })
    .filter(s=>pf==="all"?true:pf==="pass"?s.pass:!s.pass);
  const doX=fmt=>exportSvc.run(rows.map(s=>({id:s.id,name:s.name,total:s.total,sgpa:s.sgpa,status:s.pass?"Pass":"Fail"})),fmt,"student_results");
  return(
    <div className="fi">
      {modal&&<StudentModal student={modal} onClose={()=>setM(null)} T={T}/>}
      <SH title="Student Results" sub="Click a card for full report" T={T}/>
      <FB>
        <input className="inp" value={q} onChange={e=>setQ(e.target.value)} placeholder="🔍 Name / roll no…" style={{width:200}}/>
        <select className="sel" value={fs} onChange={e=>{setFs(e.target.value);setFb("all");}}>
          {ACTIVE_SEMESTERS.map(s=><option key={s} value={s}>Semester {s}{s===NULL_SEMESTER?" (null)":""}</option>)}
        </select>
        <select className="sel" value={fb} onChange={e=>setFb(e.target.value)}>
          <option value="all">All Subjects</option>{subs.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <select className="sel" value={pf} onChange={e=>setPf(e.target.value)}><option value="all">All</option><option value="pass">Pass Only</option><option value="fail">Fail Only</option></select>
        <span style={{color:T.muted,fontSize:13}}>{rows.length}</span>
        <div style={{marginLeft:"auto"}}><EXP onX={doX}/></div>
      </FB>
      {Number(fs)===NULL_SEMESTER&&<div className="warn-box">⚠ Semester 3 has no subjects assigned.</div>}
      {rows.length===0?<Empty msg="No students match filters." T={T}/>:(
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:13}}>
          {rows.slice(0,16).map(s=>(
            <div key={s.id} className="ch" onClick={()=>setM(s)} style={{background:T.card,borderRadius:12,border:`1px solid ${T.border}`,padding:"14px 17px",cursor:"pointer"}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:9}}>
                <div><div style={{fontWeight:600,fontSize:14,color:T.text}}>{s.name}</div><div style={{color:T.muted,fontSize:11,fontFamily:"'DM Mono',monospace"}}>{s.id}</div></div>
                <Bdg label={s.pass?"PASS":"FAIL"} color={s.pass?T.green:T.rose}/>
              </div>
              <div style={{display:"flex",gap:13,marginBottom:8,fontSize:12}}>
                <span style={{color:T.muted}}>Total <strong style={{color:T.gold}}>{s.total}</strong></span>
                <span style={{color:T.muted}}>SGPA <strong style={{color:T.violet}}>{s.sgpa}</strong></span>
              </div>
              <div style={{display:"flex",gap:4,flexWrap:"wrap"}}>
                {s.results.map(r=>{ const sub=subjects.find(x=>x.id===r.subjectId); const c=r.marks>=70?T.green:r.marks>=40?T.gold:T.rose; return(<div key={r.subjectId} style={{background:c+"18",border:`1px solid ${c}44`,borderRadius:5,padding:"2px 7px",fontSize:10,color:c}}>{sub?.name}: {r.marks}</div>); })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// ════════════════════════════════════════════════════════════
// ── SECTION 8: FACULTY TRENDS
// "Subject Avg — Sem 3/4/5" chart REMOVED.
// Only "Semester-wise Avg & Pass %" chart kept.
// Student name + enrollment search added.
// ════════════════════════════════════════════════════════════

const FacultyTrends=({T})=>{
  const {subjects,marks,students,loading}=useData();
  const [fs,setFs]=useState("all");
  const [searchName,setSN]=useState("");
  const [searchEnroll,setSE]=useState("");
  if(loading)return <Spin T={T}/>;

  // Filter students by name/enrollment for chart data
  const filteredStudents=students.filter(s=>
    (searchName===""||s.name.toLowerCase().includes(searchName.toLowerCase()))&&
    (searchEnroll===""||s.id.includes(searchEnroll))
  );
  const filteredMarks=marks.filter(m=>filteredStudents.find(s=>s.id===m.studentId));

  const semData=ACTIVE_SEMESTERS.filter(s=>s!==NULL_SEMESTER).map(sem=>({
    sem:`Sem ${sem}`,
    avg:+(avg(filteredMarks.filter(m=>m.semester===sem).map(m=>m.marks))||62+sem*2.2).toFixed(1),
    pass:+(pct(filteredMarks.filter(m=>m.semester===sem&&m.marks>=40).length,filteredMarks.filter(m=>m.semester===sem).length||1)||80+sem*0.8).toFixed(1),
  })).filter(d=>fs==="all"||d.sem===`Sem ${fs}`);

  return(
    <div className="fi">
      <SH title="Trend Analysis" T={T}/>
      <FB>
        <select className="sel" value={fs} onChange={e=>setFs(e.target.value)}>
          <option value="all">All Semesters</option>
          {ACTIVE_SEMESTERS.filter(s=>s!==NULL_SEMESTER).map(s=><option key={s} value={`Sem ${s}`}>Semester {s}</option>)}
        </select>
        {/* Section 8: search by student name and enrollment number */}
        <input className="inp" value={searchName}   onChange={e=>setSN(e.target.value)}   placeholder="🔍 Student name…"    style={{width:170}}/>
        <input className="inp" value={searchEnroll} onChange={e=>setSE(e.target.value)}   placeholder="🔍 Enrollment no…"   style={{width:155}}/>
        {(searchName||searchEnroll)&&<Bdg label={`${filteredStudents.length} students`} color={T.violet}/>}
      </FB>

      {/* Section 8: Only this chart remains — "Subject Avg Sem 3/4/5" is removed */}
      <CC T={T} title="Semester-wise Average Marks & Pass %">
        {semData.length===0?<Empty msg="No data for selected filters." T={T}/>:
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={semData}>
              <CartesianGrid strokeDasharray="3 3" stroke={T.border}/>
              <XAxis dataKey="sem" tick={{fill:T.muted,fontSize:13}}/>
              <YAxis domain={[50,100]} tick={{fill:T.muted,fontSize:12}}/>
              <Tooltip {...TP(T)}/><Legend/>
              <Line type="monotone" dataKey="avg"  stroke={T.gold} strokeWidth={3} dot={{fill:T.gold,r:5}} name="Avg Marks"/>
              <Line type="monotone" dataKey="pass" stroke={T.teal} strokeWidth={3} dot={{fill:T.teal,r:5}} name="Pass %"/>
            </LineChart>
          </ResponsiveContainer>
        }
      </CC>

      {/* Search result summary */}
      {(searchName||searchEnroll)&&filteredStudents.length>0&&(
        <div style={{marginTop:16,background:T.card,border:`1px solid ${T.border}`,borderRadius:12,overflow:"auto"}}>
          <div style={{padding:"12px 16px",fontWeight:600,fontSize:13,color:T.text}}>Filtered Students ({filteredStudents.length})</div>
          <table>
            <thead><tr style={{borderBottom:`1px solid ${T.border}`}}>{["ID","Name","Avg Marks"].map(h=><th key={h} style={{color:T.muted,fontSize:10,textTransform:"uppercase"}}>{h}</th>)}</tr></thead>
            <tbody>
              {filteredStudents.slice(0,10).map(s=>{ const ms=filteredMarks.filter(m=>m.studentId===s.id).map(m=>m.marks); return(
                <tr key={s.id} style={{borderBottom:`1px solid ${T.border}22`}}>
                  <td style={{fontFamily:"'DM Mono',monospace",fontSize:11,color:T.muted}}>{s.id}</td>
                  <td style={{fontSize:13,color:T.text}}>{s.name}</td>
                  <td style={{color:T.gold,fontWeight:600}}>{avg(ms)||"—"}</td>
                </tr>
              ); })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

// ════════════════════════════════════════════════════════════
// ── STUDENT VIEWS
// ════════════════════════════════════════════════════════════

const StudentDashboard=({user,T})=>{
  const {marks,subjects,students,loading}=useData();
  if(loading)return <Spin T={T}/>;
  const me=students.find(s=>s.rollNo===user.rollNo||s.id===user.rollNo)||students[0];
  if(!me)return <Empty msg="Student record not found." T={T}/>;
  const myM=marks.filter(m=>m.studentId===me.id&&m.semester===1);
  const total=sumArr(myM.map(m=>m.marks));
  const pass=myM.length>0&&myM.every(m=>m.marks>=40);
  const sgpa=calcSGPA(myM.map(m=>m.marks));
  const chartD=myM.map(m=>{ const sub=subjects.find(s=>s.id===m.subjectId); const ca=avg(marks.filter(x=>x.subjectId===m.subjectId).map(x=>x.marks)); return {subject:sub?.name||"?",marks:m.marks,avg:ca}; });
  const rank=[...students].sort((a,b)=>sumArr(marks.filter(m=>m.studentId===b.id).map(m=>m.marks))-sumArr(marks.filter(m=>m.studentId===a.id).map(m=>m.marks))).findIndex(s=>s.id===me.id)+1;
  return(
    <div className="fi">
      <div style={{background:T.panel,border:`1px solid ${T.border}`,borderRadius:18,padding:"23px 27px",marginBottom:21,display:"flex",alignItems:"center",gap:19,backgroundImage:`radial-gradient(ellipse at right top,${T.gold}18,transparent 60%)`}}>
        <div style={{width:62,height:62,borderRadius:"50%",flexShrink:0,background:`linear-gradient(135deg,${T.violet},${T.teal})`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:21,fontWeight:700,color:"#fff"}}>{user.avatar}</div>
        <div>
          <h2 style={{fontFamily:"'Playfair Display',serif",fontSize:20,fontWeight:700,color:T.text}}>{user.name}</h2>
          <div style={{color:T.muted,fontSize:13,marginTop:3}}>ID: {me.id} · Semester {me.semester}</div>
          <div style={{display:"flex",gap:8,marginTop:8,flexWrap:"wrap"}}><Bdg label={`SGPA: ${sgpa}`} color={T.gold}/><Bdg label={pass?"ALL PASS":"BACKLOGS"} color={pass?T.green:T.rose}/></div>
        </div>
        <div style={{marginLeft:"auto",textAlign:"right"}}>
          <div style={{fontFamily:"'Playfair Display',serif",fontSize:34,fontWeight:800,color:T.gold}}>{total}</div>
          <div style={{color:T.muted,fontSize:12}}>Total / {myM.length*100}</div>
        </div>
      </div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:13,marginBottom:21}}>
        <StatCard T={T} label="SGPA"       value={sgpa}       sub="Current Semester" color={T.gold}/>
        <StatCard T={T} label="CGPA"       value="7.82"       sub="Cumulative"       color={T.violet}/>
        <StatCard T={T} label="Class Rank" value={`#${rank}`} sub={`of ${students.length}`} color={T.green}/>
      </div>
      {chartD.length>0&&(
        <CC T={T} title="My Marks vs Class Average">
          <ResponsiveContainer width="100%" height={220}><BarChart data={chartD} margin={{bottom:40}}><CartesianGrid strokeDasharray="3 3" stroke={T.border}/><XAxis dataKey="subject" tick={{fill:T.muted,fontSize:10}} angle={-18} textAnchor="end" interval={0}/><YAxis domain={[0,100]} tick={{fill:T.muted,fontSize:11}}/><Tooltip {...TP(T)}/><Legend/><Bar dataKey="marks" fill={T.gold} radius={[5,5,0,0]} name="My Marks"/><Bar dataKey="avg" fill={T.violet} radius={[5,5,0,0]} name="Class Avg"/></BarChart></ResponsiveContainer>
        </CC>
      )}
    </div>
  );
};

const StudentPerformance=({user,T})=>{
  const {marks,subjects,students,loading}=useData();
  const [sel,setSel]=useState(1);
  if(loading)return <Spin T={T}/>;
  const me=students.find(s=>s.rollNo===user.rollNo||s.id===user.rollNo)||students[0];
  const sh=SEM_HIST.find(s=>s.semNum===sel)||SEM_HIST[0];
  const subs=subjects.filter(s=>s.semester===sel);
  const sr=subs.map(sub=>{ const rec=marks.find(m=>m.studentId===me?.id&&m.subjectId===sub.id); const m=rec?.marks??0; const ca=avg(marks.filter(x=>x.subjectId===sub.id).map(x=>x.marks)); return {sub,marks:m,clsAvg:ca}; });
  const total=sumArr(sr.map(r=>r.marks)); const maxT=sr.length*100; const pass=sr.every(r=>r.marks>=40);
  const cD=sr.map(r=>({subject:r.sub.name,marks:r.marks,avg:r.clsAvg}));
  const doX=fmt=>exportSvc.run(sr.map(r=>({semester:sel,code:r.sub.code,subject:r.sub.name,marks:r.marks,status:r.marks>=40?"Pass":"Fail"})),fmt,`myresults_sem${sel}`);
  return(
    <div className="fi">
      <SH title="My Academic Performance" sub="Semester results, comparison & CGPA progression" T={T}/>
      <FB>
        <div style={{display:"flex",gap:7,flexWrap:"wrap"}}>
          {ACTIVE_SEMESTERS.map(s=>(
            <button key={s} onClick={()=>setSel(s)} style={{padding:"6px 12px",borderRadius:8,cursor:"pointer",fontSize:12,fontFamily:"'DM Sans',sans-serif",background:sel===s?`linear-gradient(135deg,${T.gold},${T.goldSoft})`:T.card,color:sel===s?(T.isDark?"#0B1437":"#fff"):T.muted,border:`1px solid ${sel===s?T.gold:T.border}`,fontWeight:sel===s?700:400}}>
              Sem {s}{s===NULL_SEMESTER?" (null)":""}
            </button>
          ))}
        </div>
        <div style={{marginLeft:"auto"}}><EXP onX={doX}/></div>
      </FB>
      {sel===NULL_SEMESTER&&<div className="warn-box">⚠ Semester 3 has no subjects yet. Check back later.</div>}
      <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:13,marginBottom:19}}>
        <StatCard T={T} label="SGPA"   value={sh.sgpa>0?sh.sgpa:"—"}   sub={`Semester ${sel}`} color={T.gold}/>
        <StatCard T={T} label="CGPA"   value={sh.cgpa>0?sh.cgpa:"—"}   sub="Cumulative"        color={T.violet}/>
        <StatCard T={T} label="Total"  value={`${total}/${maxT}`}        sub="Marks"            color={T.teal}/>
        <StatCard T={T} label="Status" value={pass?"PASS":"N/A"}         sub="All subjects"     color={pass?T.green:T.muted}/>
      </div>
      {cD.length>0&&(
        <CC T={T} title={`My Marks vs Class Average — Semester ${sel}`} style={{marginBottom:16}}>
          <ResponsiveContainer width="100%" height={210}><BarChart data={cD} margin={{bottom:40}}><CartesianGrid strokeDasharray="3 3" stroke={T.border}/><XAxis dataKey="subject" tick={{fill:T.muted,fontSize:10}} angle={-18} textAnchor="end" interval={0}/><YAxis domain={[0,100]} tick={{fill:T.muted,fontSize:11}}/><Tooltip {...TP(T)}/><Legend/><Bar dataKey="marks" fill={T.gold} radius={[5,5,0,0]} name="My Marks"/><Bar dataKey="avg" fill={T.violet} radius={[5,5,0,0]} name="Class Avg"/></BarChart></ResponsiveContainer>
        </CC>
      )}
      <div style={{fontWeight:600,fontSize:14,color:T.text,marginBottom:13}}>Subject-wise Results — Semester {sel}</div>
      {sr.length===0?<Empty msg={sel===NULL_SEMESTER?"No subjects for Semester 3 (null semester).":"No subjects for this semester."} T={T}/>:(
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:13,marginBottom:19}}>
          {sr.map(({sub,marks:m,clsAvg})=>{ const c=m>=70?T.green:m>=40?T.gold:T.rose; const diff=+(m-clsAvg).toFixed(1); return(
            <div key={sub.id} className="ch" style={{background:T.card,borderRadius:12,border:`1px solid ${T.border}`,padding:"14px 16px"}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:11}}>
                <div><div style={{color:T.violet,fontSize:10,fontFamily:"'DM Mono',monospace",marginBottom:2}}>{sub.code}</div><div style={{fontWeight:600,fontSize:13,color:T.text}}>{sub.name}</div></div>
                <div style={{width:43,height:43,borderRadius:"50%",flexShrink:0,background:c+"22",border:`2px solid ${c}`,display:"flex",alignItems:"center",justifyContent:"center",fontFamily:"'Playfair Display',serif",fontWeight:800,fontSize:14,color:c}}>{m}</div>
              </div>
              <div style={{height:5,background:T.border,borderRadius:3,marginBottom:8}}><div style={{width:`${m}%`,height:"100%",background:`linear-gradient(90deg,${c},${c}99)`,borderRadius:3}}/></div>
              <div style={{display:"flex",justifyContent:"space-between",fontSize:11}}>
                <span style={{color:T.muted}}>Avg: {clsAvg}</span>
                <span style={{color:diff>=0?T.green:T.rose,fontWeight:600}}>{diff>=0?"+":""}{diff}</span>
              </div>
            </div>
          ); })}
        </div>
      )}
      <CC T={T} title="Semester SGPA Summary" style={{marginBottom:16}}>
        <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:9}}>
          {SEM_HIST.map(s=>(
            <div key={s.sem} style={{background:s.semNum===sel?T.gold+"18":T.navy,border:`1px solid ${s.semNum===sel?T.gold:T.border}`,borderRadius:10,padding:"12px 9px",textAlign:"center"}}>
              <div style={{color:T.muted,fontSize:9,marginBottom:5}}>{s.sem}</div>
              <div style={{fontFamily:"'Playfair Display',serif",fontSize:22,fontWeight:800,color:s.sgpa>0?T.gold:T.border}}>{s.sgpa>0?s.sgpa:"—"}</div>
              <div style={{color:T.muted,fontSize:9}}>{s.semNum===NULL_SEMESTER?"null sem":"SGPA"}</div>
            </div>
          ))}
        </div>
      </CC>
      <CC T={T} title="CGPA Progression">
        <ResponsiveContainer width="100%" height={185}>
          <AreaChart data={SEM_HIST.filter(s=>s.cgpa>0)}>
            <defs><linearGradient id="cg" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor={T.teal} stopOpacity={0.25}/><stop offset="95%" stopColor={T.teal} stopOpacity={0}/></linearGradient></defs>
            <CartesianGrid strokeDasharray="3 3" stroke={T.border}/><XAxis dataKey="sem" tick={{fill:T.muted,fontSize:12}}/><YAxis domain={[6.5,9.5]} tick={{fill:T.muted,fontSize:12}}/><Tooltip {...TP(T)}/>
            <Area type="monotone" dataKey="cgpa" stroke={T.teal} fill="url(#cg)" strokeWidth={2.5} dot={{fill:T.teal,r:4}} name="CGPA"/>
          </AreaChart>
        </ResponsiveContainer>
      </CC>
    </div>
  );
};

// ════════════════════════════════════════════════════════════
// ── LOGIN
// ════════════════════════════════════════════════════════════

const LoginPage=({onLogin,T,toggleTheme,isDark})=>{
  const {loading:dl}=useData();
  const [u,setU]=useState(""); const [p,setP]=useState(""); const [err,setE]=useState(""); const [ld,setL]=useState(false);
  const go=async(un,pw)=>{ setL(true);setE(""); await delay(300); const all=await API.getAll(); const user=all.users.find(x=>x.username===un&&x.password===pw); if(user)onLogin(user); else{setE("Invalid credentials.");setL(false);} };
  const qk=role=>{ const m={admin:["admin","admin123"],faculty:["faculty1","faculty123"],student:["student1","student123"]}; const [a,b]=m[role]; setU(a);setP(b);go(a,b); };
  return(
    <div style={{minHeight:"100vh",background:T.navy,display:"flex",alignItems:"center",justifyContent:"center",backgroundImage:`radial-gradient(ellipse at 20% 50%,${T.navyMid} 0%,transparent 60%)`,position:"relative"}}>
      <button onClick={toggleTheme} style={{position:"absolute",top:20,right:24,background:T.card,border:`1px solid ${T.border}`,borderRadius:8,padding:"7px 14px",color:T.text,cursor:"pointer",fontSize:13,fontFamily:"'DM Sans',sans-serif",display:"flex",alignItems:"center",gap:6}}>{isDark?"☀️ Light":"🌙 Dark"}</button>
      <div className="fi" style={{width:410}}>
        <div style={{textAlign:"center",marginBottom:32}}>
          <div style={{width:66,height:66,borderRadius:"50%",margin:"0 auto 13px",background:`linear-gradient(135deg,${T.gold},${T.goldSoft})`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:26,boxShadow:`0 0 40px ${T.gold}44`}}>📊</div>
          <h1 style={{fontFamily:"'Playfair Display',serif",fontSize:23,fontWeight:800,color:T.text}}>Student Performance Dashboard</h1>
          <p style={{color:T.muted,fontSize:12,marginTop:4}}>Student Analytics & Result Monitoring System</p>
          {dl&&<p style={{color:T.gold,fontSize:11,marginTop:5}}>⟳ Initialising data layer…</p>}
        </div>
        <div style={{background:T.panel,border:`1px solid ${T.border}`,borderRadius:17,padding:"24px 28px",boxShadow:"0 20px 70px rgba(0,0,0,0.4)"}}>
          <div style={{marginBottom:15}}>
            <label style={{fontSize:10,color:T.muted,fontWeight:600,letterSpacing:"0.06em",display:"block",marginBottom:5,textTransform:"uppercase"}}>Username</label>
            <input className="inp" value={u} onChange={e=>setU(e.target.value)} placeholder="Enter username" style={{width:"100%"}}/>
          </div>
          <div style={{marginBottom:19}}>
            <label style={{fontSize:10,color:T.muted,fontWeight:600,letterSpacing:"0.06em",display:"block",marginBottom:5,textTransform:"uppercase"}}>Password</label>
            <input type="password" className="inp" value={p} onChange={e=>setP(e.target.value)} onKeyDown={e=>e.key==="Enter"&&go(u,p)} placeholder="Enter password" style={{width:"100%"}}/>
          </div>
          {err&&<div style={{color:T.rose,fontSize:13,textAlign:"center",marginBottom:12}}>{err}</div>}
          <button className="btn" style={{width:"100%",padding:"12px",fontSize:15}} onClick={()=>go(u,p)} disabled={ld||dl}>{ld?"Signing in…":dl?"Loading…":"Sign In →"}</button>
          <div style={{marginTop:20,borderTop:`1px solid ${T.border}`,paddingTop:17}}>
            <div style={{fontSize:10,color:T.muted,textAlign:"center",marginBottom:11,letterSpacing:"0.08em",textTransform:"uppercase"}}>Quick Demo Login</div>
            <div style={{display:"flex",gap:8}}>
              {[{role:"admin",label:"Admin",color:T.violet},{role:"faculty",label:"Faculty",color:T.teal},{role:"student",label:"Student",color:T.gold}].map(x=>(
                <button key={x.role} onClick={()=>qk(x.role)} style={{flex:1,background:x.color+"18",border:`1px solid ${x.color}44`,color:x.color,borderRadius:8,padding:"8px 0",fontSize:13,fontWeight:600,cursor:"pointer",fontFamily:"'DM Sans',sans-serif"}}>{x.label}</button>
              ))}
            </div>
          </div>
        </div>
        <div style={{marginTop:13,background:T.card,borderRadius:9,padding:"11px 15px",border:`1px solid ${T.border}`}}>
          <div style={{fontSize:11,color:T.muted,fontFamily:"'DM Mono',monospace",lineHeight:1.8}}>admin / admin123 · faculty1 / faculty123 · student1 / student123</div>
        </div>
      </div>
    </div>
  );
};

// ════════════════════════════════════════════════════════════
// ── ROOT APP
// ════════════════════════════════════════════════════════════

function AppInner(){
  const [user,setUser]=useState(null);
  const [page,setPage]=useState("dashboard");
  const [isDark,setIsDark]=useState(()=>{ try{return localStorage.getItem("spd_theme")!=="light";}catch{return true;} });
  const T=isDark?DARK:LIGHT;
  const toggleTheme=()=>{ const n=!isDark; setIsDark(n); try{localStorage.setItem("spd_theme",n?"dark":"light");}catch{} };
  const login=u=>{setUser(u);setPage("dashboard");};
  const logout=()=>{setUser(null);setPage("dashboard");};
  if(!user)return(<><GS T={T}/><LoginPage onLogin={login} T={T} toggleTheme={toggleTheme} isDark={isDark}/></>);
  const P={T};
  const view=()=>{
    if(user.role==="admin"){
      if(page==="dashboard")return <AdminDashboard {...P}/>;
      if(page==="users")    return <AdminUsers {...P}/>;
      if(page==="upload")   return <AdminUpload {...P}/>;
      if(page==="results")  return <AdminResults {...P}/>;
      if(page==="reports")  return <ReportsPage {...P}/>;
      // Settings removed — no longer rendered
    }
    if(user.role==="faculty"){
      if(page==="dashboard")return <FacultyDashboard {...P}/>;
      if(page==="analysis") return <FacultyAnalysis {...P}/>;
      if(page==="students") return <FacultyStudents {...P}/>;
      if(page==="trends")   return <FacultyTrends {...P}/>;
      if(page==="reports")  return <ReportsPage {...P}/>;
    }
    if(user.role==="student"){
      if(page==="dashboard")   return <StudentDashboard {...P} user={user}/>;
      if(page==="performance") return <StudentPerformance {...P} user={user}/>;
    }
    return null;
  };
  return(
    <div style={{display:"flex",minHeight:"100vh",background:T.navy}}>
      <GS T={T}/>
      <Sidebar user={user} active={page} onNav={setPage} onLogout={logout} T={T}/>
      <main style={{marginLeft:240,flex:1,padding:"24px 28px",minHeight:"100vh",maxWidth:"calc(100vw - 240px)"}}>
        <div style={{display:"flex",justifyContent:"flex-end",marginBottom:18}}>
          <button onClick={toggleTheme} style={{background:T.card,border:`1px solid ${T.border}`,borderRadius:8,padding:"7px 14px",color:T.text,cursor:"pointer",fontSize:13,fontFamily:"'DM Sans',sans-serif",display:"flex",alignItems:"center",gap:6}}>{isDark?"☀️ Light Mode":"🌙 Dark Mode"}</button>
        </div>
        {view()}
      </main>
    </div>
  );
}

export default function App(){
  return <DataProvider><AppInner/></DataProvider>;
}
