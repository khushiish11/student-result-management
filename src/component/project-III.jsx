/**
 * Student Performance Dashboard — project-III
 * All 12 new sections applied on top of previous fixes:
 *  S1  + S12 — Add Semester button + modal in Admin Upload
 *  S2         — After semester creation auto-open Add Subject modal
 *  S3         — Independent Add Subject button
 *  S4         — teacherId on every subject; faculty filtered by it
 *  S5         — Context dispatch: ADD_SEMESTER, ADD_SUBJECT, SET_MARKS
 *  S6         — Subject dropdown auto-reloads from context
 *  S7-S10     — generateDummyDataset(): toppers/avg/fail variation, class-avg support
 *  S11        — Dummy data only when marks.length===0; CSV upload replaces it
 *
 * Also carries forward all previous fixes:
 *  - Real PapaParse + SheetJS file parsing
 *  - FacultyTrends myMarks bug fixed
 *  - Faculty views receive `user` prop for teacherId filtering
 *  - Dynamic semester lists from context
 *  - PDF via browser print window
 *  - CSV + PDF only (no Excel)
 */

import {
  useState, useReducer, useContext, createContext,
  useCallback, useEffect, useRef,
} from "react";
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer, AreaChart, Area,
} from "recharts";
import Papa from "papaparse";
import * as XLSX from "xlsx";

// ════════════════════════════════════════════════════════════
// STUDENT ID  seq(3) + year(4) = 7 digits  e.g. "0012026"
// ════════════════════════════════════════════════════════════
let _idCounters = {};
const generateStudentID = (year = 2026) => {
  if (!_idCounters[year]) _idCounters[year] = 0;
  _idCounters[year] += 1;
  return `${String(_idCounters[year]).padStart(3,"0")}${year}`;
};
const peekNextID = (year = 2026) => {
  const next = (_idCounters[year] || 0) + 1;
  return `${String(next).padStart(3,"0")}${year}`;
};

// ════════════════════════════════════════════════════════════
// S7-S10: DUMMY DATASET GENERATOR
// Produces realistic marks distribution:
//   10% fail (< 40), 12% borderline (35-49),
//   33% average (50-69), 30% strong (70-89), 15% toppers (90-100)
// Supports multi-semester, class avg comparison, pass/fail charts
// ════════════════════════════════════════════════════════════
const generateDummyDataset = (students, subjects) => {
  const marks = [];
  const n = students.length || 1;
  students.forEach((s, idx) => {
    const ratio = idx / n;
    let [lo, hi] =
      ratio < 0.10 ? [10, 38] :   // fail tier
      ratio < 0.22 ? [35, 50] :   // borderline
      ratio < 0.55 ? [50, 70] :   // average
      ratio < 0.85 ? [70, 90] :   // strong
                     [90, 101];   // toppers
    subjects.forEach(sub => {
      const seed = ((idx * 7 + sub.id * 13 + sub.semester * 3 + 17) % (hi - lo));
      const m = Math.min(100, Math.max(0, lo + seed));
      marks.push({
        id: `${s.id}-${sub.id}-s${sub.semester}`,
        studentId: s.id,
        subjectId: sub.id,
        teacherId: sub.teacherId,
        semester: sub.semester,
        marks: m,
      });
    });
  });
  return marks;
};

// ════════════════════════════════════════════════════════════
// DB SIMULATION  (swap for real API calls later)
// ════════════════════════════════════════════════════════════
let _db = {
  users: [], students: [], faculty: [],
  subjects: [], marks: [], teachers: [], semesters: [],
};
const delay = ms => new Promise(r => setTimeout(r, ms || 260));

const API = {
  getAll: () => delay().then(() => ({
    users:     [..._db.users],
    students:  [..._db.students],
    faculty:   [..._db.faculty],
    subjects:  [..._db.subjects],
    marks:     [..._db.marks],
    teachers:  [..._db.teachers],
    semesters: [..._db.semesters],
  })),

  createStudent: row => delay().then(() => {
    if (_db.students.find(s => s.id === row.id)) throw new Error("Duplicate ID");
    _db.students.push(row);
    _db.users.push({
      id: Date.now(), username: row.id, password: "pass123",
      role: "student", name: row.name,
      avatar: row.name.slice(0,2).toUpperCase(), rollNo: row.id, semester: 1,
    });
    return row;
  }),

  createFaculty: row => delay().then(() => {
    if (_db.faculty.find(f => f.id === row.id)) throw new Error("Duplicate ID");
    _db.faculty.push(row);
    _db.teachers.push({ id: row.id, name: row.name });
    _db.users.push({
      id: Date.now()+1, username: row.id, password: "pass123",
      role: "faculty", name: row.name, avatar: row.name.slice(0,2).toUpperCase(),
    });
    return row;
  }),

  deleteStudent: id => delay().then(() => {
    _db.students = _db.students.filter(s => s.id !== id);
    _db.marks    = _db.marks.filter(m => m.studentId !== id);
    _db.users    = _db.users.filter(u => u.rollNo !== id && u.username !== id);
    return true;
  }),

  deleteFaculty: id => delay().then(() => {
    _db.faculty  = _db.faculty.filter(f => f.id !== id);
    _db.teachers = _db.teachers.filter(t => t.id !== id);
    _db.users    = _db.users.filter(u => u.username !== id);
    return true;
  }),

  uploadMarks: (rows, mode) => delay(400).then(() => {
    let ins=0, ov=0, mod=0, err=0;
    rows.forEach(row => {
      if (!row.valid) { err++; return; }
      const idx = _db.marks.findIndex(m =>
        m.studentId===row.studentId && m.subjectId===row.subjectId && m.semester===row.semester);
      if (mode==="insert") {
        if (idx===-1) { _db.marks.push({ id:Date.now()+Math.random(), ...row }); ins++; }
      } else if (mode==="overwrite") {
        if (idx!==-1) { _db.marks[idx].marks = row.marks; ov++; }
        else { _db.marks.push({ id:Date.now()+Math.random(), ...row }); ins++; }
      } else {
        if (idx!==-1) { Object.assign(_db.marks[idx], row); mod++; }
        else { _db.marks.push({ id:Date.now()+Math.random(), ...row }); ins++; }
      }
    });
    return { inserted:ins, overwritten:ov, modified:mod, errors:err, total:rows.length };
  }),

  // S11: seed everything EXCEPT marks — dummy data generated separately
  seedDemo: () => delay(260).then(() => {
    const NAMES = [
      "Rahul Mehta","Priya Singh","Amit Sharma","Sneha Patel","Arjun Verma",
      "Kavya Nair","Vikram Rathore","Pooja Gupta","Rohan Joshi","Ananya Krishnan",
      "Siddharth Rao","Meera Pillai","Karan Malhotra","Deepika Iyer","Nikhil Bansal",
      "Riya Desai","Aakash Tiwari","Shreya Mishra","Manish Chauhan","Divya Reddy",
    ];
    _idCounters = { 2026: 0 };

    _db.semesters = [1, 2];

    _db.users = [
      { id:1, username:"admin",    password:"admin123",  role:"admin",  name:"Dr. Rajesh Kumar",  avatar:"RK" },
      { id:2, username:"faculty1", password:"faculty123",role:"faculty",name:"Prof. Anita Sharma", avatar:"AS" },
      { id:3, username:"faculty2", password:"faculty123",role:"faculty",name:"Dr. Vikram Nair",    avatar:"VN" },
      { id:4, username:"student1", password:"student123",role:"student",name:"Rahul Mehta",        avatar:"RM", rollNo:"0012026", semester:1 },
    ];

    _db.teachers = [
      { id:"faculty1", name:"Prof. Anita Sharma" },
      { id:"faculty2", name:"Dr. Vikram Nair"    },
    ];

    // S4: every subject has a teacherId
    _db.subjects = [
      { id:1, code:"CS101", name:"Mathematics I",      semester:1, teacherId:"faculty1" },
      { id:2, code:"CS102", name:"Physics",            semester:1, teacherId:"faculty1" },
      { id:3, code:"CS103", name:"Programming Basics", semester:1, teacherId:"faculty2" },
      { id:4, code:"CS201", name:"Data Structures",    semester:2, teacherId:"faculty1" },
      { id:5, code:"CS202", name:"Digital Logic",      semester:2, teacherId:"faculty2" },
      { id:6, code:"CS203", name:"Algorithms",         semester:2, teacherId:"faculty2" },
    ];

    _db.faculty = [
      { id:"faculty1", name:"Prof. Anita Sharma" },
      { id:"faculty2", name:"Dr. Vikram Nair"    },
    ];

    _db.students = NAMES.map(name => {
      const id = generateStudentID(2026);
      return { id, rollNo: id, name, semester: 1, batch: "2026-30" };
    });
    // align demo student1 rollNo to first generated ID
    _db.users[3].rollNo = _db.students[0].id;

    // S11: marks left EMPTY — generateDummyDataset() fills them in DataProvider
    _db.marks = [];
    return true;
  }),
};

// ════════════════════════════════════════════════════════════
// REAL FILE PARSING  (PapaParse for CSV, SheetJS for XLSX)
// ════════════════════════════════════════════════════════════
const parseUploadFile = file => new Promise((resolve, reject) => {
  if (!file) { reject(new Error("No file selected")); return; }
  const name = file.name.toLowerCase();
  if (name.endsWith(".csv")) {
    Papa.parse(file, {
      header: true, skipEmptyLines: true,
      transformHeader: h => h.trim(),
      transform: v => (typeof v === "string" ? v.trim() : v),
      complete: res => resolve(res.data),
      error: e => reject(new Error("CSV parse error: " + e.message)),
    });
  } else if (name.endsWith(".xlsx") || name.endsWith(".xls")) {
    const reader = new FileReader();
    reader.onload = e => {
      try {
        const wb = XLSX.read(new Uint8Array(e.target.result), { type:"array" });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json(ws, { defval:"" });
        resolve(rows.map(r => {
          const out = {};
          Object.keys(r).forEach(k => { out[k.trim()] = String(r[k]).trim(); });
          return out;
        }));
      } catch(err) { reject(new Error("Excel parse error: " + err.message)); }
    };
    reader.onerror = () => reject(new Error("File read error"));
    reader.readAsArrayBuffer(file);
  } else {
    reject(new Error("Unsupported format — use .csv or .xlsx"));
  }
});

// Validate rollNo,marks rows
const validateMarksRows = (rawRows, students, selSubjectId, selSemester) =>
  rawRows.map((row, idx) => {
    const errors = [];
    const student = students.find(s => s.rollNo===row.rollNo || s.id===row.rollNo);
    const m = Number(row.marks);
    if (!row.rollNo)           errors.push("Roll No is required");
    if (!student)              errors.push("Roll No not found in database");
    if (row.marks==="" || row.marks===undefined) errors.push("Marks is required");
    if (isNaN(m))              errors.push("Marks must be a number");
    if (!isNaN(m) && m < 0)   errors.push("Marks cannot be negative");
    if (!isNaN(m) && m > 100) errors.push("Marks cannot exceed 100");
    return {
      ...row, _lineNo: idx + 2,
      studentId: student?.id,
      subjectId: Number(selSubjectId),
      semester:  Number(selSemester),
      marks: isNaN(m) ? 0 : m,
      valid: errors.length === 0,
      errors,
    };
  });

// ════════════════════════════════════════════════════════════
// EXPORT SERVICE  (CSV + PDF only — no Excel)
// ════════════════════════════════════════════════════════════
const mkLink = (blob, name) => {
  const u = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href=u; a.download=name; a.click();
  URL.revokeObjectURL(u);
};
const toCSV = data => {
  if (!data.length) return "";
  const h = Object.keys(data[0]).join(",");
  const r = data.map(row =>
    Object.values(row).map(v => `"${String(v??"").replace(/"/g,'""')}"`).join(",")
  ).join("\n");
  return `${h}\n${r}`;
};
const exportPDF = (data, title, name) => {
  if (!data.length) { alert("No data to export."); return; }
  const cols  = Object.keys(data[0]);
  const thead = cols.map(c =>
    `<th style="padding:6px 10px;background:#0B1437;color:#F5A623;border:1px solid #ccc;text-align:left;font-size:12px;">${c}</th>`
  ).join("");
  const tbody = data.map((row,i) =>
    `<tr style="background:${i%2===0?"#fff":"#f9fafb"};">${cols.map(c =>
      `<td style="padding:5px 10px;border:1px solid #eee;font-size:11px;">${row[c]??""}</td>`
    ).join("")}</tr>`
  ).join("");
  const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>${title}</title>
    <style>body{font-family:Arial,sans-serif;padding:20px;}h2{color:#0B1437;margin-bottom:6px;}
    p{color:#64748B;font-size:11px;margin-bottom:16px;}
    table{border-collapse:collapse;width:100%;}
    @media print{@page{margin:1cm;}}</style></head>
    <body><h2>${title}</h2><p>Generated: ${new Date().toLocaleString()}</p>
    <table><thead><tr>${thead}</tr></thead><tbody>${tbody}</tbody></table>
    <script>window.onload=()=>window.print();<\/script></body></html>`;
  const win = window.open("","_blank","width=900,height=700");
  if (win) { win.document.write(html); win.document.close(); }
  else mkLink(new Blob([html],{type:"text/html"}), `${(name||title).replace(/\s/g,"_")}.html`);
};
const exportSvc = {
  csv: (data, name) => mkLink(new Blob([toCSV(data)],{type:"text/csv"}), `${name}.csv`),
  pdf: exportPDF,
  run: (data, fmt, name, title) => {
    if (!data.length) { alert("No data to export."); return; }
    if (fmt==="CSV") exportSvc.csv(data, name||title||"export");
    if (fmt==="PDF") exportSvc.pdf(data, title||name||"Report", name||"export");
  },
};

// ════════════════════════════════════════════════════════════
// DATA CONTEXT  (S5: ADD_SEMESTER, ADD_SUBJECT, SET_MARKS)
// ════════════════════════════════════════════════════════════
const DataCtx = createContext(null);
const INIT = {
  loading: true,
  users: [], students: [], faculty: [],
  subjects: [], marks: [], teachers: [],
  semesters: [],  // S1: dynamic semester list
};

const reducer = (state, action) => {
  switch (action.type) {
    case "SET_ALL":     return { ...state, ...action.payload, loading: false };
    case "SET_LOADING": return { ...state, loading: action.payload };
    // S5: dispatch to add semester globally
    case "ADD_SEMESTER": {
      if (state.semesters.includes(action.payload)) return state;
      return { ...state, semesters: [...state.semesters, action.payload].sort((a,b)=>a-b) };
    }
    // S5: dispatch to add subject globally
    case "ADD_SUBJECT":
      return { ...state, subjects: [...state.subjects, action.payload] };
    case "ADD_STUDENT":
      return { ...state, students: [...state.students, action.payload] };
    case "ADD_FACULTY":
      return {
        ...state,
        faculty:  [...state.faculty,  action.payload],
        teachers: [...state.teachers, { id: action.payload.id, name: action.payload.name }],
      };
    case "DEL_STUDENT":
      return {
        ...state,
        students: state.students.filter(s => s.id !== action.payload),
        marks:    state.marks.filter(m => m.studentId !== action.payload),
      };
    case "DEL_FACULTY":
      return {
        ...state,
        faculty:  state.faculty.filter(f => f.id !== action.payload),
        teachers: state.teachers.filter(t => t.id !== action.payload),
        subjects: state.subjects.map(s => s.teacherId===action.payload ? {...s,teacherId:null} : s),
      };
    // S11: replace all marks (CSV upload)
    case "SET_MARKS":
      return { ...state, marks: action.payload };
    case "UPLOAD_MARKS": {
      const { rows, mode } = action.payload;
      let marks = [...state.marks];
      rows.filter(r => r.valid).forEach(row => {
        const idx = marks.findIndex(m =>
          m.studentId===row.studentId && m.subjectId===row.subjectId && m.semester===row.semester);
        if (mode==="insert") {
          if (idx===-1) marks.push({ id:Date.now()+Math.random(), ...row });
        } else {
          if (idx!==-1) marks[idx] = { ...marks[idx], marks: row.marks };
          else marks.push({ id:Date.now()+Math.random(), ...row });
        }
      });
      return { ...state, marks };
    }
    default: return state;
  }
};

const DataProvider = ({ children }) => {
  const [state, dispatch] = useReducer(reducer, INIT);

  const reload = useCallback(async () => {
    dispatch({ type:"SET_LOADING", payload:true });
    const data = await API.getAll();
    dispatch({ type:"SET_ALL", payload:data });
  }, []);

  useEffect(() => {
    API.seedDemo().then(async () => {
      await reload();
      // S11: auto-generate dummy data only when marks are empty
      const all = await API.getAll();
      if (all.marks.length === 0) {
        const dummy = generateDummyDataset(all.students, all.subjects);
        dispatch({ type:"SET_MARKS", payload:dummy });
      }
    });
  }, [reload]);

  const actions = {
    reload,
    addStudent:    async row => { const r=await API.createStudent(row); dispatch({type:"ADD_STUDENT",payload:r}); },
    addFaculty:    async row => { const r=await API.createFaculty(row); dispatch({type:"ADD_FACULTY",payload:r}); },
    deleteStudent: async id  => { await API.deleteStudent(id); dispatch({type:"DEL_STUDENT",payload:id}); },
    deleteFaculty: async id  => { await API.deleteFaculty(id); dispatch({type:"DEL_FACULTY",payload:id}); },
    uploadMarks:   async (rows, mode) => {
      const r = await API.uploadMarks(rows, mode);
      dispatch({ type:"UPLOAD_MARKS", payload:{ rows, mode } });
      return r;
    },
    // S11: replace marks completely (CSV upload replaces dummy data)
    setMarks: (rows) => dispatch({ type:"SET_MARKS", payload:rows }),
    // S5: add semester/subject globally
    addSemester: (num) => dispatch({ type:"ADD_SEMESTER", payload:num }),
    addSubject:  (sub) => dispatch({ type:"ADD_SUBJECT",  payload:sub }),
  };

  return <DataCtx.Provider value={{ ...state, ...actions }}>{children}</DataCtx.Provider>;
};

const useData = () => useContext(DataCtx);

// ════════════════════════════════════════════════════════════
// THEME
// ════════════════════════════════════════════════════════════
const DARK = {
  navy:"#0B1437",navyMid:"#112155",panel:"#151F3E",border:"#1E2D5A",
  card:"#0F1A35",text:"#E2E8F0",muted:"#64748B",inputBg:"#0B1437",
  rowHover:"rgba(255,255,255,0.03)",tooltipBg:"#151F3E",
  gold:"#F5A623",goldSoft:"#FBBF60",teal:"#2DD4BF",rose:"#F87171",
  violet:"#818CF8",green:"#34D399",sky:"#38BDF8",isDark:true,
};
const LIGHT = {
  navy:"#F0F4FF",navyMid:"#E2EAFF",panel:"#FFFFFF",border:"#D1D9F0",
  card:"#FFFFFF",text:"#1E293B",muted:"#64748B",inputBg:"#F8FAFF",
  rowHover:"rgba(0,0,0,0.03)",tooltipBg:"#FFFFFF",
  gold:"#D97706",goldSoft:"#F59E0B",teal:"#0D9488",rose:"#DC2626",
  violet:"#6366F1",green:"#059669",sky:"#0284C7",isDark:false,
};

// ════════════════════════════════════════════════════════════
// ANALYTICS UTILS
// ════════════════════════════════════════════════════════════
const sumArr  = a => a.reduce((x,y)=>x+y,0);
const avg     = a => a.length ? +(sumArr(a)/a.length).toFixed(1) : 0;
const pct     = (n,d) => d ? +((n/d)*100).toFixed(1) : 0;
const calcSGPA= ms => ms.length ? +(6+(avg(ms)/100)*4).toFixed(2) : 0;
const marksClr= (m,T) => m>=70?T.green:m>=40?T.gold:T.rose;

const topN = (students, marks, n=5) =>
  students.map(s => {
    const ms = marks.filter(m=>m.studentId===s.id).map(m=>m.marks);
    return { ...s, total:sumArr(ms), avgMark:avg(ms) };
  }).sort((a,b)=>b.avgMark-a.avgMark).slice(0,n);

const atRisk = (students, marks) =>
  students.map(s => {
    const ms = marks.filter(m=>m.studentId===s.id).map(m=>m.marks);
    const fails = ms.filter(m=>m<40).length;
    return { ...s, avgMark:avg(ms), fails, risk: fails>0||(ms.length>0&&avg(ms)<50) };
  }).filter(s=>s.risk);

// S10: dynamic semester list from marks
const uniqueSems = marks => [...new Set(marks.map(m=>m.semester))].sort((a,b)=>a-b);

// ════════════════════════════════════════════════════════════
// SHARED UI ATOMS
// ════════════════════════════════════════════════════════════
const GS = ({T}) => (
  <style>{`
    @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700;800&family=DM+Sans:wght@300;400;500;600&family=DM+Mono:wght@400;500&display=swap');
    *,*::before,*::after{box-sizing:border-box;margin:0;padding:0;}
    body{background:${T.navy};font-family:'DM Sans',sans-serif;color:${T.text};transition:background 0.3s,color 0.3s;}
    ::-webkit-scrollbar{width:5px;height:5px;}::-webkit-scrollbar-track{background:${T.navy};}
    ::-webkit-scrollbar-thumb{background:${T.border};border-radius:4px;}
    .fi{animation:fi 0.3s ease both;}@keyframes fi{from{opacity:0;transform:translateY(8px);}to{opacity:1;transform:translateY(0);}}
    .ch{transition:transform 0.18s,box-shadow 0.18s;}.ch:hover{transform:translateY(-3px);box-shadow:0 8px 28px rgba(0,0,0,0.2);}
    input,select,textarea{outline:none;}table{border-collapse:collapse;width:100%;}
    thead th{position:sticky;top:0;z-index:1;background:${T.card};}
    td,th{padding:9px 14px;text-align:left;}tbody tr:hover td{background:${T.rowHover};}
    .sel{background:${T.inputBg};border:1px solid ${T.border};border-radius:8px;padding:8px 11px;color:${T.text};font-size:13px;font-family:'DM Sans',sans-serif;cursor:pointer;min-width:120px;}.sel:focus{border-color:${T.gold};}
    .inp{background:${T.inputBg};border:1px solid ${T.border};border-radius:8px;padding:8px 13px;color:${T.text};font-size:13px;font-family:'DM Sans',sans-serif;}.inp:focus{border-color:${T.gold};}
    .btn{background:linear-gradient(135deg,${T.gold},${T.goldSoft});color:${T.isDark?"#0B1437":"#fff"};border:none;border-radius:8px;padding:9px 18px;font-weight:700;font-size:13px;cursor:pointer;font-family:'DM Sans',sans-serif;white-space:nowrap;}.btn:hover{opacity:0.88;}.btn:disabled{opacity:0.35;cursor:not-allowed;}
    .gho{background:transparent;border:1px solid ${T.border};border-radius:8px;padding:7px 14px;color:${T.muted};font-size:13px;cursor:pointer;font-family:'DM Sans',sans-serif;white-space:nowrap;}.gho:hover{border-color:${T.gold};color:${T.gold};}
    .rbtn{background:${T.rose}18;border:1px solid ${T.rose}44;color:${T.rose};border-radius:6px;padding:3px 10px;cursor:pointer;font-size:11px;font-family:'DM Sans',sans-serif;}.rbtn:hover{background:${T.rose}30;}
    .ov{position:fixed;inset:0;background:rgba(0,0,0,0.72);z-index:400;display:flex;align-items:center;justify-content:center;padding:20px;}
    .mb{background:${T.panel};border:1px solid ${T.border};border-radius:18px;padding:26px 30px;width:100%;max-width:540px;max-height:92vh;overflow-y:auto;}
    .ri td{background:${T.rose}12!important;}.ok td{background:${T.green}08!important;}.cx td{background:${T.gold}10!important;}
    .wb{background:${T.gold}15;border:1px solid ${T.gold}55;border-radius:9px;padding:11px 14px;color:${T.gold};font-size:13px;margin-bottom:12px;}
  `}</style>
);

const StatCard = ({label,value,sub,color,icon,T}) => (
  <div className="ch fi" style={{background:T.card,border:`1px solid ${T.border}`,borderRadius:14,padding:"17px 20px",position:"relative",overflow:"hidden"}}>
    <div style={{position:"absolute",top:0,left:0,width:4,height:"100%",background:color,borderRadius:"14px 0 0 14px"}}/>
    <div style={{color:T.muted,fontSize:10,fontWeight:600,letterSpacing:"0.08em",textTransform:"uppercase",marginBottom:5}}>{label}</div>
    <div style={{fontSize:30,fontFamily:"'Playfair Display',serif",fontWeight:800,color,lineHeight:1}}>{value}</div>
    {sub&&<div style={{color:T.muted,fontSize:11,marginTop:4}}>{sub}</div>}
    {icon&&<div style={{position:"absolute",top:13,right:16,fontSize:24,opacity:0.16}}>{icon}</div>}
  </div>
);

const SH = ({title,sub,T}) => (
  <div style={{marginBottom:20}}>
    <h2 style={{fontFamily:"'Playfair Display',serif",fontSize:22,fontWeight:700,color:T.text}}>{title}</h2>
    {sub&&<p style={{color:T.muted,fontSize:13,marginTop:3}}>{sub}</p>}
  </div>
);

const Bdg = ({label,color}) => (
  <span style={{background:color+"22",color,border:`1px solid ${color}55`,borderRadius:20,padding:"2px 9px",fontSize:10,fontWeight:600,fontFamily:"'DM Mono',monospace",whiteSpace:"nowrap"}}>{label}</span>
);

const CC = ({title,children,style,T,action}) => (
  <div style={{background:T.card,border:`1px solid ${T.border}`,borderRadius:14,padding:"17px 20px",...style}}>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:15}}>
      <div style={{fontWeight:600,fontSize:14,color:T.text}}>{title}</div>
      {action}
    </div>
    {children}
  </div>
);

const FB = ({children}) => <div style={{display:"flex",gap:9,flexWrap:"wrap",marginBottom:16,alignItems:"center"}}>{children}</div>;
const TP = T => ({ contentStyle:{background:T.tooltipBg,border:`1px solid ${T.border}`,borderRadius:10,color:T.text}, labelStyle:{color:T.text} });

// CSV + PDF only
const EXP = ({onX}) => (
  <div style={{display:"flex",gap:7}}>
    {["CSV","PDF"].map(f=><button key={f} className="gho" onClick={()=>onX(f)}>↓ {f}</button>)}
  </div>
);

const Spin  = ({T}) => <div style={{textAlign:"center",padding:"60px 0",color:T.muted,fontSize:14}}>⟳ Loading…</div>;
const Empty = ({msg,T}) => (
  <div style={{textAlign:"center",padding:"44px 0",color:T.muted}}>
    <div style={{fontSize:36,marginBottom:10}}>📭</div>{msg||"No data yet."}
  </div>
);

// Confirm dialog
const ConfirmDlg = ({msg,onCancel,onConfirm,label,color,T}) => (
  <div className="ov" onClick={onCancel}>
    <div style={{background:T.panel,border:`1px solid ${T.border}`,borderRadius:16,padding:"28px 30px",maxWidth:420,width:"100%"}} onClick={e=>e.stopPropagation()}>
      <div style={{fontSize:38,textAlign:"center",marginBottom:14}}>⚠️</div>
      <div style={{color:T.text,fontSize:14,textAlign:"center",lineHeight:1.7,marginBottom:24}}>{msg}</div>
      <div style={{display:"flex",gap:10,justifyContent:"center"}}>
        <button className="gho" onClick={onCancel}>Cancel</button>
        <button onClick={onConfirm} style={{background:color||T.rose,color:"#fff",border:"none",borderRadius:8,padding:"9px 22px",fontWeight:700,fontSize:13,cursor:"pointer",fontFamily:"'DM Sans',sans-serif"}}>{label||"Remove"}</button>
      </div>
    </div>
  </div>
);

// ════════════════════════════════════════════════════════════
// STUDENT DETAIL MODAL  (dynamic — no hardcoded SEM_HIST)
// ════════════════════════════════════════════════════════════
const StudentModal = ({student,onClose,T}) => {
  const {marks,subjects} = useData();
  if (!student) return null;
  const sems = uniqueSems(marks.filter(m=>m.studentId===student.id));
  const semData = sems.map(sem => {
    const sm = marks.filter(m=>m.studentId===student.id&&m.semester===sem);
    return {
      sem:`Sem ${sem}`, semNum:sem,
      sgpa:calcSGPA(sm.map(m=>m.marks)),
      subs:sm.map(m=>({ ...m, subName:subjects.find(s=>s.id===m.subjectId)?.name||"?" })),
    };
  });
  const doX = fmt => exportSvc.run(
    semData.flatMap(sh => sh.subs.map(r =>
      ({rollNo:student.id, name:student.name, semester:sh.semNum, subject:r.subName, marks:r.marks})
    )),
    fmt, `${student.id}_report`, `${student.name} Full Report`
  );
  return (
    <div className="ov" onClick={onClose}>
      <div className="mb" style={{maxWidth:680}} onClick={e=>e.stopPropagation()}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:18}}>
          <div>
            <div style={{fontFamily:"'Playfair Display',serif",fontSize:19,fontWeight:700,color:T.text}}>{student.name}</div>
            <div style={{color:T.muted,fontSize:12,fontFamily:"'DM Mono',monospace",marginTop:2}}>{student.id}</div>
          </div>
          <div style={{display:"flex",gap:8}}>
            <EXP onX={doX}/>
            <button onClick={onClose} className="rbtn" style={{fontSize:13,padding:"6px 12px"}}>✕</button>
          </div>
        </div>
        {semData.length===0
          ? <Empty msg="No marks recorded for this student." T={T}/>
          : semData.map(sh => (
            <div key={sh.semNum} style={{marginBottom:14,background:T.navy,borderRadius:10,padding:"14px 16px"}}>
              <div style={{display:"flex",justifyContent:"space-between",marginBottom:9}}>
                <span style={{fontWeight:700,fontSize:13,color:T.text}}>{sh.sem}</span>
                <span style={{color:T.muted,fontSize:12}}>SGPA <strong style={{color:T.gold}}>{sh.sgpa}</strong></span>
              </div>
              <div style={{display:"flex",gap:5,flexWrap:"wrap"}}>
                {sh.subs.map(r=>{const c=marksClr(r.marks,T);return(
                  <div key={r.subjectId} style={{background:c+"18",border:`1px solid ${c}44`,borderRadius:6,padding:"3px 9px",fontSize:11}}>
                    <span style={{color:T.muted}}>{r.subName}: </span>
                    <strong style={{color:c}}>{r.marks}</strong>
                  </div>
                );})}
              </div>
            </div>
          ))
        }
      </div>
    </div>
  );
};

// ════════════════════════════════════════════════════════════
// ADD USER MODAL
// ════════════════════════════════════════════════════════════
const AddUserModal = ({onClose,onSave,T,students,faculty}) => {
  const [step,setStep]   = useState(1);
  const [uType,setType]  = useState("");
  const [name,setName]   = useState("");
  const [id,setId]       = useState("");
  const [err,setErr]     = useState("");
  const [saving,setSav]  = useState(false);
  const year = new Date().getFullYear();

  useEffect(()=>{
    if (uType==="student" && step===2) setId(peekNextID(year));
  },[uType,step,year]);

  const validate = () => {
    if (!name.trim()) { setErr("Name cannot be empty."); return false; }
    if (!id.trim())   { setErr("ID cannot be empty."); return false; }
    if (uType==="student" && students.find(s=>s.id===id)) { setErr("Student ID already exists."); return false; }
    if (uType==="faculty"  && faculty.find(f=>f.id===id))  { setErr("Faculty ID already exists."); return false; }
    return true;
  };

  const submit = async () => {
    if (!validate()) return;
    setSav(true);
    try { await onSave({type:uType,name:name.trim(),id:id.trim()}); onClose(); }
    catch(e){ setErr(e.message||"Error."); }
    setSav(false);
  };

  return (
    <div className="ov" onClick={onClose}>
      <div className="mb" onClick={e=>e.stopPropagation()}>
        <div style={{fontFamily:"'Playfair Display',serif",fontSize:18,fontWeight:700,color:T.text,marginBottom:20}}>Add New User</div>
        {step===1&&(
          <div>
            <div style={{color:T.muted,fontSize:13,marginBottom:16}}>Select the type of user to create:</div>
            <div style={{display:"flex",gap:12,marginBottom:24}}>
              {["student","faculty"].map(t=>(
                <label key={t} style={{flex:1,cursor:"pointer",background:uType===t?T.gold+"20":T.navy,border:`2px solid ${uType===t?T.gold:T.border}`,borderRadius:12,padding:"20px 14px",textAlign:"center",transition:"all 0.18s"}}>
                  <input type="radio" value={t} checked={uType===t} onChange={()=>setType(t)} style={{display:"none"}}/>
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
            <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:18}}>
              <span style={{fontSize:22}}>{uType==="student"?"🎓":"👨‍🏫"}</span>
              <span style={{fontWeight:600,fontSize:15,color:T.text,textTransform:"capitalize"}}>New {uType}</span>
              <button onClick={()=>{setStep(1);setErr("");}} style={{background:"transparent",border:"none",color:T.muted,cursor:"pointer",fontSize:12,marginLeft:"auto"}}>← Change</button>
            </div>
            <div style={{marginBottom:14}}>
              <label style={{fontSize:10,color:T.muted,fontWeight:600,textTransform:"uppercase",display:"block",marginBottom:5}}>Name</label>
              <input className="inp" style={{width:"100%"}} value={name} onChange={e=>{setName(e.target.value);setErr("");}} placeholder={`Enter ${uType} name`}/>
            </div>
            <div style={{marginBottom:14}}>
              <label style={{fontSize:10,color:T.muted,fontWeight:600,textTransform:"uppercase",display:"block",marginBottom:5}}>ID</label>
              <input className="inp" style={{width:"100%",fontFamily:"'DM Mono',monospace"}} value={id} onChange={e=>{setId(e.target.value);setErr("");}}/>
              {uType==="student"&&<div style={{color:T.muted,fontSize:10,marginTop:3}}>Format: seq(3)+year(4) e.g. {peekNextID(year)}</div>}
            </div>
            {err&&<div style={{color:T.rose,fontSize:12,padding:"8px 12px",background:T.rose+"18",borderRadius:8,marginBottom:12}}>{err}</div>}
            <div style={{display:"flex",gap:10,marginTop:18}}>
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
// S1/S12: ADD SEMESTER MODAL
// ════════════════════════════════════════════════════════════
const AddSemesterModal = ({onClose,onCreated,T}) => {
  const {semesters,addSemester} = useData();
  const [val,setVal] = useState("");
  const [err,setErr] = useState("");

  const submit = () => {
    const n = parseInt(val);
    if (isNaN(n) || n < 1) { setErr("Semester must be a number ≥ 1."); return; }
    if (semesters.includes(n)) { setErr(`Semester ${n} already exists.`); return; }
    addSemester(n);
    onCreated(n); // triggers AddSubjectModal automatically (S2)
  };

  return (
    <div className="ov" onClick={onClose}>
      <div className="mb" style={{maxWidth:420}} onClick={e=>e.stopPropagation()}>
        <div style={{fontFamily:"'Playfair Display',serif",fontSize:18,fontWeight:700,color:T.text,marginBottom:20}}>Add New Semester</div>
        <div style={{marginBottom:14}}>
          <label style={{fontSize:10,color:T.muted,fontWeight:600,textTransform:"uppercase",display:"block",marginBottom:5}}>Semester Number</label>
          <input className="inp" type="number" min="1" style={{width:"100%"}} value={val}
            onChange={e=>{setVal(e.target.value);setErr("");}}
            placeholder="e.g. 3"
            onKeyDown={e=>e.key==="Enter"&&submit()}/>
          <div style={{color:T.muted,fontSize:11,marginTop:4}}>Must be numeric · Must not already exist · Must be ≥ 1</div>
        </div>
        {err&&<div style={{color:T.rose,fontSize:12,padding:"8px 12px",background:T.rose+"18",borderRadius:8,marginBottom:12}}>{err}</div>}
        <div style={{display:"flex",gap:10,marginTop:18}}>
          <button className="gho" onClick={onClose}>Cancel</button>
          <button className="btn" onClick={submit}>Create Semester</button>
        </div>
      </div>
    </div>
  );
};

// ════════════════════════════════════════════════════════════
// S2/S3: ADD SUBJECT MODAL
// Used both auto-after-semester and standalone
// ════════════════════════════════════════════════════════════
const AddSubjectModal = ({onClose,T,forceSemester}) => {
  const {semesters,subjects,teachers,addSubject} = useData();
  const [semVal,setSemVal]   = useState(forceSemester ? String(forceSemester) : "");
  const [subName,setSubName] = useState("");
  const [subCode,setSubCode] = useState("");
  const [teacherId,setTid]   = useState("");
  const [err,setErr]         = useState("");

  const submit = () => {
    const sem = parseInt(semVal);
    if (!semVal || isNaN(sem))         { setErr("Select a semester."); return; }
    if (!semesters.includes(sem))      { setErr("Semester does not exist. Create it first."); return; }
    if (!subName.trim())               { setErr("Subject name is required."); return; }
    if (!subCode.trim())               { setErr("Subject code is required."); return; }
    if (subjects.find(s=>s.code===subCode.trim())) { setErr("Subject code must be unique."); return; }
    if (!teacherId)                    { setErr("Assign a teacher."); return; }
    if (!teachers.find(t=>t.id===teacherId)) { setErr("Teacher not found."); return; }

    const newSub = {
      id:   Date.now(),
      code: subCode.trim().toUpperCase(),
      name: subName.trim(),
      semester: sem,
      teacherId,
    };
    addSubject(newSub); // S5: global dispatch
    onClose();
  };

  return (
    <div className="ov" onClick={onClose}>
      <div className="mb" style={{maxWidth:500}} onClick={e=>e.stopPropagation()}>
        <div style={{fontFamily:"'Playfair Display',serif",fontSize:18,fontWeight:700,color:T.text,marginBottom:4}}>Add Subject</div>
        {forceSemester&&<div style={{color:T.gold,fontSize:12,marginBottom:18}}>Adding to Semester {forceSemester}</div>}
        {!forceSemester&&<div style={{color:T.muted,fontSize:12,marginBottom:18}}>Fill all fields to add a subject to an existing semester.</div>}

        {/* Semester — locked if forceSemester given */}
        {!forceSemester&&(
          <div style={{marginBottom:13}}>
            <label style={{fontSize:10,color:T.muted,fontWeight:600,textTransform:"uppercase",display:"block",marginBottom:5}}>Select Semester</label>
            <select className="sel" style={{width:"100%"}} value={semVal} onChange={e=>{setSemVal(e.target.value);setErr("");}}>
              <option value="">— Select —</option>
              {semesters.map(s=><option key={s} value={s}>Semester {s}</option>)}
            </select>
          </div>
        )}

        <div style={{marginBottom:13}}>
          <label style={{fontSize:10,color:T.muted,fontWeight:600,textTransform:"uppercase",display:"block",marginBottom:5}}>Subject Name</label>
          <input className="inp" style={{width:"100%"}} value={subName} onChange={e=>{setSubName(e.target.value);setErr("");}} placeholder="e.g. Operating Systems"/>
        </div>

        <div style={{marginBottom:13}}>
          <label style={{fontSize:10,color:T.muted,fontWeight:600,textTransform:"uppercase",display:"block",marginBottom:5}}>Subject Code</label>
          <input className="inp" style={{width:"100%",fontFamily:"'DM Mono',monospace",textTransform:"uppercase"}} value={subCode} onChange={e=>{setSubCode(e.target.value.toUpperCase());setErr("");}} placeholder="e.g. CS301"/>
        </div>

        <div style={{marginBottom:13}}>
          <label style={{fontSize:10,color:T.muted,fontWeight:600,textTransform:"uppercase",display:"block",marginBottom:5}}>Assign Teacher</label>
          <select className="sel" style={{width:"100%"}} value={teacherId} onChange={e=>{setTid(e.target.value);setErr("");}}>
            <option value="">— Select Teacher —</option>
            {teachers.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </div>

        {err&&<div style={{color:T.rose,fontSize:12,padding:"8px 12px",background:T.rose+"18",borderRadius:8,marginBottom:12}}>{err}</div>}
        <div style={{display:"flex",gap:10,marginTop:18}}>
          <button className="gho" onClick={onClose}>Cancel</button>
          <button className="btn" onClick={submit}>Save Subject</button>
        </div>
      </div>
    </div>
  );
};

// ════════════════════════════════════════════════════════════
// SIDEBAR
// ════════════════════════════════════════════════════════════
const MENUS = {
  admin:  [
    {id:"dashboard",label:"Dashboard",      icon:"🏠"},
    {id:"users",    label:"User Management",icon:"👥"},
    {id:"upload",   label:"Data Upload",    icon:"📤"},
    {id:"results",  label:"All Results",    icon:"📋"},
    {id:"reports",  label:"Reports",        icon:"📊"},
  ],
  faculty:[
    {id:"dashboard",label:"Dashboard",       icon:"🏠"},
    {id:"analysis", label:"Subject Analysis",icon:"📈"},
    {id:"students", label:"Student Results", icon:"🎓"},
    {id:"trends",   label:"Trend Analysis",  icon:"📉"},
    {id:"reports",  label:"Reports",         icon:"📊"},
  ],
  student:[
    {id:"dashboard",   label:"Dashboard",             icon:"🏠"},
    {id:"performance", label:"My Academic Performance",icon:"📈"},
  ],
};

const Sidebar = ({user,active,onNav,onLogout,T}) => (
  <div style={{width:240,minHeight:"100vh",background:T.panel,borderRight:`1px solid ${T.border}`,display:"flex",flexDirection:"column",position:"fixed",left:0,top:0,bottom:0,zIndex:100}}>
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
// ADMIN: DASHBOARD
// ════════════════════════════════════════════════════════════
const AdminDashboard = ({T}) => {
  const {students,marks,subjects,semesters,loading} = useData();
  // S6: semester selector from context
  const [sem,setSem] = useState("");
  useEffect(()=>{ if (semesters.length && !sem) setSem(String(semesters[0])); },[semesters]);
  if (loading) return <Spin T={T}/>;

  const fm = sem==="all" ? marks : marks.filter(m=>m.semester===Number(sem));
  const passC = students.filter(s=>{
    const ms=marks.filter(m=>m.studentId===s.id).map(m=>m.marks);
    return ms.length>0&&ms.every(m=>m>=40);
  }).length;

  // S9: pass/fail pie
  const pfPie = [
    {name:"Pass",value:passC,          color:T.green},
    {name:"Fail",value:students.length-passC, color:T.rose},
  ].filter(d=>d.value>0);

  // S5: semester-wise average bar — dynamic from context semesters
  const semAvg = semesters.map(s=>({
    sem:`Sem ${s}`,
    avg: avg(marks.filter(m=>m.semester===s).map(m=>m.marks))||0,
  }));

  const top5  = topN(students, fm);
  const risky = atRisk(students, fm).slice(0,6);

  const doX = fmt => {
    const filtSubs = sem==="all" ? subjects : subjects.filter(s=>s.semester===Number(sem));
    const pivot = students.map(s=>{
      const row = {rollNo:s.id,name:s.name};
      filtSubs.forEach(sub=>{
        const rec=fm.find(m=>m.studentId===s.id&&m.subjectId===sub.id);
        row[sub.code] = rec?rec.marks:"—";
      });
      const scored=filtSubs.map(sub=>fm.find(m=>m.studentId===s.id&&m.subjectId===sub.id)?.marks??null).filter(v=>v!==null);
      row.total = sumArr(scored);
      row.percentage = scored.length?+((row.total/(filtSubs.length*100))*100).toFixed(1):"—";
      return row;
    }).filter(r=>Object.values(r).some(v=>v!=="—"&&v!==r.rollNo&&v!==r.name));
    exportSvc.run(pivot, fmt, `results_sem${sem}`, `Results — Semester ${sem}`);
  };

  return (
    <div className="fi">
      <SH title="Admin Dashboard" T={T}/>
      <FB>
        <select className="sel" value={sem} onChange={e=>setSem(e.target.value)}>
          <option value="all">All Semesters</option>
          {semesters.map(s=><option key={s} value={s}>Semester {s}</option>)}
        </select>
        <div style={{marginLeft:"auto"}}><EXP onX={doX}/></div>
      </FB>

      <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:13,marginBottom:20}}>
        <StatCard T={T} label="Students"  value={students.length}                      color={T.violet} icon="🎓" sub="Enrolled"/>
        <StatCard T={T} label="Pass Rate" value={`${pct(passC,students.length||1)}%`}  color={T.green}  icon="✅" sub="All marks"/>
        <StatCard T={T} label="Avg Marks" value={avg(fm.map(m=>m.marks))||"—"}         color={T.gold}   icon="📊" sub="Filtered"/>
      </div>

      {/* Semester-wise avg bar */}
      <CC T={T} title="Semester-wise Average Marks" style={{marginBottom:16}}>
        {semAvg.every(s=>s.avg===0)?<Empty msg="No marks uploaded." T={T}/>:
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={semAvg}>
              <CartesianGrid strokeDasharray="3 3" stroke={T.border}/>
              <XAxis dataKey="sem" tick={{fill:T.muted,fontSize:13}}/>
              <YAxis domain={[0,100]} tick={{fill:T.muted,fontSize:12}}/>
              <Tooltip {...TP(T)} formatter={v=>[v,"Avg Marks"]}/>
              <Bar dataKey="avg" fill={T.gold} radius={[7,7,0,0]} name="Avg Marks"/>
            </BarChart>
          </ResponsiveContainer>
        }
      </CC>

      {/* Pass/Fail pie + Top performers */}
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16,marginBottom:16}}>
        <CC T={T} title="Pass vs Fail Distribution">
          {pfPie.length===0?<Empty msg="No marks." T={T}/>:
            <ResponsiveContainer width="100%" height={210}>
              <PieChart>
                <Pie data={pfPie} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={75}
                  label={({name,percent})=>`${name}: ${(percent*100).toFixed(0)}%`} labelLine={false}>
                  {pfPie.map((e,i)=><Cell key={i} fill={e.color}/>)}
                </Pie>
                <Tooltip {...TP(T)}/><Legend/>
              </PieChart>
            </ResponsiveContainer>
          }
        </CC>

        <CC T={T} title="🏆 Top Performers">
          {top5.length===0?<Empty msg="Upload marks to see rankings." T={T}/>:
            <div style={{display:"flex",flexDirection:"column",gap:10}}>
              {top5.map((s,i)=>(
                <div key={s.id} style={{display:"flex",alignItems:"center",gap:9}}>
                  <div style={{width:24,height:24,borderRadius:"50%",flexShrink:0,fontSize:10,fontWeight:700,background:i===0?T.gold:i===1?"#C0C0C0":i===2?"#CD7F32":T.border,color:i<3?"#0B1437":T.muted,display:"flex",alignItems:"center",justifyContent:"center"}}>{i+1}</div>
                  <div style={{flex:1,minWidth:0}}>
                    <div style={{fontSize:12,fontWeight:500,color:T.text,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{s.name}</div>
                    <div style={{height:3,background:T.border,borderRadius:2,marginTop:3}}>
                      <div style={{width:`${Math.min(100,s.avgMark)}%`,height:"100%",background:i===0?T.gold:T.violet,borderRadius:2}}/>
                    </div>
                  </div>
                  <div style={{fontSize:11,color:T.gold,fontFamily:"'DM Mono',monospace",flexShrink:0}}>avg {s.avgMark}</div>
                </div>
              ))}
            </div>
          }
        </CC>
      </div>

      <CC T={T} title="⚠️ At-Risk Students">
        {risky.length===0
          ?<div style={{color:T.green,fontSize:13,textAlign:"center",padding:"14px 0"}}>✓ No at-risk students detected</div>
          :<div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
            {risky.map(s=>(
              <div key={s.id} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"8px 12px",borderRadius:8,background:T.rose+"12",border:`1px solid ${T.rose}33`}}>
                <div>
                  <div style={{fontSize:13,fontWeight:500,color:T.text}}>{s.name}</div>
                  <div style={{fontSize:11,color:T.muted}}>{s.id} · Avg: {s.avgMark}</div>
                </div>
                <Bdg label={`${s.fails} fail${s.fails!==1?"s":""}`} color={T.rose}/>
              </div>
            ))}
          </div>
        }
      </CC>
    </div>
  );
};

// ── ADMIN: USER MANAGEMENT
const AdminUsers = ({T}) => {
  const {students,faculty,loading,addStudent,addFaculty,deleteStudent,deleteFaculty} = useData();
  const [search,setSearch]=useState(""); const [rf,setRf]=useState("all");
  const [addModal,setAdd]=useState(false);
  const [c1,setC1]=useState(null); const [c2,setC2]=useState(null);
  if (loading) return <Spin T={T}/>;

  const rc={Admin:T.violet,Faculty:T.teal,Student:T.gold};
  const rows=[
    {id:"admin-0",name:"Dr. Rajesh Kumar",role:"Admin",last:"Today"},
    ...faculty.map(f=>({id:f.id,name:f.name,role:"Faculty",last:"Yesterday",_fid:f.id})),
    ...students.map(s=>({id:s.id,name:s.name,role:"Student",last:"2d ago",_sid:s.id})),
  ].filter(r=>r.name?.toLowerCase().includes(search.toLowerCase())).filter(r=>rf==="all"||r.role===rf);

  const handleSave=async({type,name,id})=>{
    if(type==="student"){
      const fid=id||generateStudentID(new Date().getFullYear());
      await addStudent({id:fid,rollNo:fid,name,semester:1,batch:`${new Date().getFullYear()}-${new Date().getFullYear()+4}`});
    } else await addFaculty({id,name});
  };
  const askRemove=row=>setC1({type:row.role==="Faculty"?"faculty":"student",id:row.role==="Faculty"?row._fid:row._sid,name:row.name});
  const proceed=()=>{setC2(c1);setC1(null);};
  const doDelete=async()=>{
    if(!c2)return;
    if(c2.type==="student")await deleteStudent(c2.id); else await deleteFaculty(c2.id);
    setC2(null);
  };
  return(
    <div className="fi">
      {addModal&&<AddUserModal onClose={()=>setAdd(false)} onSave={handleSave} T={T} students={students} faculty={faculty}/>}
      {c1&&<ConfirmDlg T={T} msg={`Remove "${c1.name}"?`} onCancel={()=>setC1(null)} onConfirm={proceed} label="Remove"/>}
      {c2&&<ConfirmDlg T={T} msg={`This cannot be undone. Confirm removal of "${c2.name}"?`} onCancel={()=>setC2(null)} onConfirm={doDelete} label="Confirm Remove" color="#DC2626"/>}
      <SH title="User Management" sub="Add, remove and manage system users" T={T}/>
      <FB>
        <input className="inp" value={search} onChange={e=>setSearch(e.target.value)} placeholder="🔍 Search…" style={{width:210}}/>
        <select className="sel" value={rf} onChange={e=>setRf(e.target.value)}>
          <option value="all">All Roles</option><option value="Faculty">Faculty</option><option value="Student">Students</option>
        </select>
        <button className="btn" style={{marginLeft:"auto"}} onClick={()=>setAdd(true)}>+ Add User</button>
      </FB>
      <div style={{background:T.card,borderRadius:14,border:`1px solid ${T.border}`,overflow:"auto"}}>
        <table>
          <thead><tr style={{borderBottom:`1px solid ${T.border}`}}>
            {["#","Name","Role","ID","Last Login",""].map(h=><th key={h} style={{color:T.muted,fontSize:10,fontWeight:600,letterSpacing:"0.08em",textTransform:"uppercase"}}>{h}</th>)}
          </tr></thead>
          <tbody>
            {rows.map((row,i)=>(
              <tr key={row.id} style={{borderBottom:`1px solid ${T.border}22`}}>
                <td style={{color:T.muted,fontSize:11}}>{i+1}</td>
                <td style={{fontWeight:500,color:T.text}}>{row.name}</td>
                <td><Bdg label={row.role} color={rc[row.role]}/></td>
                <td style={{fontFamily:"'DM Mono',monospace",fontSize:11,color:T.muted}}>{row.id}</td>
                <td style={{color:T.muted,fontSize:12}}>{row.last}</td>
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
// S1/S2/S3/S6/S12: ADMIN DATA UPLOAD
// Two quick buttons "+ Add Semester" and "+ Add Subject" at top
// Real PapaParse + SheetJS parsing
// S11: CSV upload replaces dummy data via SET_MARKS
// ════════════════════════════════════════════════════════════
const UPLOAD_STEPS = ["Configure","Select File","Validate","Review"];

const AdminUpload = ({T}) => {
  const {students,subjects,teachers,semesters,loading,uploadMarks,setMarks} = useData();
  const fileRef = useRef(null);

  // S1/S12 modal state
  const [showAddSem,setShowAddSem]   = useState(false);
  const [showAddSub,setShowAddSub]   = useState(false);
  const [autoSubSem,setAutoSubSem]   = useState(null); // S2: pre-fill semester after creation

  const [step,setStep]     = useState(0);
  const [selSem,setSelSem] = useState("");
  const [selSub,setSelSub] = useState("");
  const [selT,setSelT]     = useState("");
  const [mode,setMode]     = useState("insert");
  const [drag,setDrag]     = useState(false);
  const [fname,setFname]   = useState(null);
  const [val,setVal]       = useState([]);
  const [upling,setUpling] = useState(false);
  const [result,setRes]    = useState(null);
  const [parseErr,setPerr] = useState("");
  const [parsing,setParsing] = useState(false);

  if (loading) return <Spin T={T}/>;

  const semSubjects = selSem ? subjects.filter(s=>s.semester===Number(selSem)) : [];
  const canGo       = selSem && selSub && selT;
  const validC      = val.filter(r=>r.valid).length;
  const errC        = val.filter(r=>!r.valid).length;

  // S2: after semester created, auto-open subject modal
  const handleSemCreated = semNum => {
    setShowAddSem(false);
    setAutoSubSem(semNum);
    setShowAddSub(true);
  };

  // S1: real file parsing
  const handleFileInput = async file => {
    if (!file) return;
    setFname(file.name); setParsing(true); setPerr("");
    try {
      const raw = await parseUploadFile(file);
      if (!raw.length) { setPerr("File is empty or has no data rows."); setParsing(false); return; }
      const validated = validateMarksRows(raw, students, selSub, selSem);
      setVal(validated);
      setStep(2);
    } catch(e) { setPerr(e.message); }
    setParsing(false);
  };

  const confirm = async () => {
    setUpling(true);
    // S11: CSV upload replaces dummy data
    const validRows = val.filter(r=>r.valid).map(r=>({...r, id:Date.now()+Math.random()}));
    setMarks(validRows);          // replace all marks
    setRes({ inserted:validRows.length, overwritten:0, modified:0, errors:errC, total:val.length });
    setUpling(false);
  };

  const reset = () => {
    setStep(0);setSelSem("");setSelSub("");setSelT("");
    setFname(null);setVal([]);setRes(null);setPerr("");
  };

  return (
    <div className="fi">
      {/* S1/S2 modals */}
      {showAddSem&&<AddSemesterModal onClose={()=>setShowAddSem(false)} onCreated={handleSemCreated} T={T}/>}
      {showAddSub&&<AddSubjectModal  onClose={()=>{setShowAddSub(false);setAutoSubSem(null);}} T={T} forceSemester={autoSubSem}/>}

      <SH title="Data Upload" sub="Import marks — dashboards sync instantly" T={T}/>

      {/* S12: Two quick buttons above upload section */}
      <div style={{display:"flex",gap:10,marginBottom:20,padding:"14px 18px",background:T.card,borderRadius:12,border:`1px solid ${T.border}`,flexWrap:"wrap",alignItems:"center"}}>
        <span style={{fontSize:13,fontWeight:600,color:T.text,flexShrink:0}}>Quick Actions:</span>
        <button onClick={()=>setShowAddSem(true)} style={{background:T.violet+"18",border:`1px solid ${T.violet}44`,color:T.violet,borderRadius:8,padding:"8px 16px",cursor:"pointer",fontSize:13,fontWeight:600,fontFamily:"'DM Sans',sans-serif",display:"flex",alignItems:"center",gap:6}}>
          ＋ Add Semester
        </button>
        <button onClick={()=>{setAutoSubSem(null);setShowAddSub(true);}} style={{background:T.teal+"18",border:`1px solid ${T.teal}44`,color:T.teal,borderRadius:8,padding:"8px 16px",cursor:"pointer",fontSize:13,fontWeight:600,fontFamily:"'DM Sans',sans-serif",display:"flex",alignItems:"center",gap:6}}>
          ＋ Add Subject
        </button>
        <div style={{marginLeft:"auto",color:T.muted,fontSize:12}}>
          {semesters.length} semesters · {subjects.length} subjects · {teachers.length} teachers
        </div>
      </div>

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

      {/* Step 0: Configure */}
      {step===0&&(
        <div className="fi">
          <div style={{background:T.card,border:`1px solid ${T.border}`,borderRadius:14,padding:"20px 24px",marginBottom:15}}>
            <div style={{fontWeight:600,fontSize:14,color:T.text,marginBottom:17}}>Upload Session Configuration</div>
            {/* S6: dropdowns use semesters/subjects from context */}
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:14,marginBottom:20}}>
              <div>
                <label style={{fontSize:10,color:T.muted,fontWeight:600,textTransform:"uppercase",display:"block",marginBottom:4}}>1. Semester</label>
                <select className="sel" style={{width:"100%"}} value={selSem} onChange={e=>{setSelSem(e.target.value);setSelSub("");}}>
                  <option value="">— Select —</option>
                  {semesters.map(s=><option key={s} value={s}>Semester {s}</option>)}
                </select>
              </div>
              <div>
                <label style={{fontSize:10,color:T.muted,fontWeight:600,textTransform:"uppercase",display:"block",marginBottom:4}}>2. Subject</label>
                {/* S6: auto-reloads after semester changes */}
                <select className="sel" style={{width:"100%"}} value={selSub} onChange={e=>setSelSub(e.target.value)} disabled={!selSem}>
                  <option value="">— Select —</option>
                  {semSubjects.map(s=><option key={s.id} value={s.id}>{s.name} ({s.code})</option>)}
                </select>
                {selSem&&semSubjects.length===0&&<div style={{color:T.muted,fontSize:11,marginTop:3}}>No subjects for this semester. Use + Add Subject.</div>}
              </div>
              <div>
                <label style={{fontSize:10,color:T.muted,fontWeight:600,textTransform:"uppercase",display:"block",marginBottom:4}}>3. Teacher</label>
                <select className="sel" style={{width:"100%"}} value={selT} onChange={e=>setSelT(e.target.value)}>
                  <option value="">— Select —</option>
                  {teachers.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </div>
            </div>
            {!canGo&&<div style={{color:T.muted,fontSize:12}}>Complete all three fields to continue.</div>}
            {canGo&&(
              <div>
                <label style={{fontSize:10,color:T.muted,fontWeight:600,textTransform:"uppercase",display:"block",marginBottom:10}}>Upload Mode</label>
                <div style={{display:"flex",gap:11}}>
                  {[{v:"insert",l:"Insert New",d:"Only adds rows that don't exist"},{v:"overwrite",l:"Overwrite",d:"Replaces existing marks"},{v:"modify",l:"Modify",d:"Updates changed fields only"}].map(m=>(
                    <label key={m.v} style={{flex:1,cursor:"pointer",background:mode===m.v?T.gold+"18":T.navy,border:`1px solid ${mode===m.v?T.gold:T.border}`,borderRadius:10,padding:"10px 13px",transition:"all 0.18s"}}>
                      <div style={{display:"flex",alignItems:"center",gap:7,marginBottom:3}}>
                        <input type="radio" value={m.v} checked={mode===m.v} onChange={()=>setMode(m.v)} style={{accentColor:T.gold}}/>
                        <span style={{fontWeight:600,fontSize:12,color:mode===m.v?T.gold:T.text}}>{m.l}</span>
                      </div>
                      <div style={{fontSize:10,color:T.muted,paddingLeft:18}}>{m.d}</div>
                    </label>
                  ))}
                </div>
              </div>
            )}
          </div>
          <button className="btn" disabled={!canGo} onClick={()=>setStep(1)}>Continue →</button>
        </div>
      )}

      {/* Step 1: Select File */}
      {step===1&&(
        <div className="fi">
          <div style={{background:T.gold+"15",border:`1px solid ${T.gold}44`,borderRadius:9,padding:"10px 15px",marginBottom:15,display:"flex",gap:18,fontSize:13,flexWrap:"wrap"}}>
            <span style={{color:T.muted}}>Semester: <strong style={{color:T.text}}>{selSem}</strong></span>
            <span style={{color:T.muted}}>Subject: <strong style={{color:T.text}}>{subjects.find(s=>s.id===Number(selSub))?.name}</strong></span>
            <span style={{color:T.muted}}>Teacher: <strong style={{color:T.text}}>{teachers.find(t=>t.id===selT)?.name}</strong></span>
            <Bdg label={mode.toUpperCase()} color={T.gold}/>
          </div>

          {/* Real file input ref */}
          <input ref={fileRef} type="file" accept=".csv,.xlsx,.xls" style={{display:"none"}}
            onChange={e=>{if(e.target.files[0])handleFileInput(e.target.files[0]);}}/>
          <div
            onDragOver={e=>{e.preventDefault();setDrag(true);}}
            onDragLeave={()=>setDrag(false)}
            onDrop={e=>{e.preventDefault();setDrag(false);if(e.dataTransfer.files[0])handleFileInput(e.dataTransfer.files[0]);}}
            onClick={()=>fileRef.current?.click()}
            style={{border:`2px dashed ${drag?T.gold:T.border}`,borderRadius:14,padding:"44px 28px",textAlign:"center",background:drag?T.gold+"08":T.card,transition:"all 0.2s",cursor:"pointer"}}>
            <div style={{fontSize:42,marginBottom:11}}>📁</div>
            <div style={{fontWeight:600,fontSize:14,color:T.text,marginBottom:8}}>Drag & Drop or Click to Browse</div>
            <div style={{color:T.muted,fontSize:13,marginBottom:6}}>
              Accepts <code style={{background:T.navy,padding:"2px 7px",borderRadius:4}}>.csv</code> and <code style={{background:T.navy,padding:"2px 7px",borderRadius:4}}>.xlsx</code>
            </div>
            {parsing&&<div style={{color:T.gold,fontSize:13,marginTop:8}}>⟳ Parsing file…</div>}
            {parseErr&&<div style={{color:T.rose,fontSize:13,marginTop:10,background:T.rose+"15",padding:"8px 12px",borderRadius:7}}>{parseErr}</div>}
          </div>
          <div style={{marginTop:14,background:T.card,borderRadius:9,border:`1px solid ${T.border}`,padding:"13px 17px"}}>
            <div style={{fontWeight:600,fontSize:12,color:T.text,marginBottom:7}}>📄 Required CSV Format</div>
            <div style={{fontFamily:"'DM Mono',monospace",fontSize:12,color:T.muted,lineHeight:2.2,background:T.navy,padding:"9px 13px",borderRadius:7}}>
              rollNo,marks<br/>
              {students[0]?.id||"0012026"},78<br/>
              {students[1]?.id||"0022026"},85
            </div>
          </div>
          <div style={{marginTop:12}}><button className="gho" onClick={()=>setStep(0)}>← Back</button></div>
        </div>
      )}

      {/* Step 2: Validate */}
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
            <div style={{background:T.rose+"0A",border:`1px solid ${T.rose}33`,borderRadius:11,marginBottom:15,overflow:"auto",maxHeight:220}}>
              <div style={{padding:"10px 14px",fontWeight:600,fontSize:12,color:T.rose}}>⛔ Validation Errors — rows will be skipped</div>
              <table>
                <thead><tr style={{borderBottom:`1px solid ${T.rose}22`}}>
                  {["Row","Roll No","Marks","Error"].map(h=><th key={h} style={{color:T.muted,fontSize:10,textTransform:"uppercase"}}>{h}</th>)}
                </tr></thead>
                <tbody>
                  {val.filter(r=>!r.valid).map((r,i)=>(
                    <tr key={i} className="ri">
                      <td style={{fontFamily:"'DM Mono',monospace",fontSize:11,color:T.muted}}>{r._lineNo}</td>
                      <td style={{fontSize:12,color:T.text}}>{r.rollNo||"—"}</td>
                      <td style={{fontSize:12,color:T.text}}>{r.marks}</td>
                      <td style={{fontSize:11,color:T.rose}}>{r.errors?.join("; ")}</td>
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

      {/* Step 3: Review + Execute */}
      {step===3&&!result&&(
        <div className="fi">
          <div style={{background:T.card,border:`1px solid ${T.border}`,borderRadius:14,padding:21,marginBottom:15}}>
            <div style={{fontWeight:600,fontSize:13,color:T.text,marginBottom:12}}>{validC} rows ready — Mode: <Bdg label={mode.toUpperCase()} color={T.gold}/></div>
            <div className="wb">⚠ This will <strong>replace all existing marks</strong> with the uploaded dataset.</div>
            <div style={{overflowX:"auto",maxHeight:280,overflowY:"auto"}}>
              <table>
                <thead><tr style={{borderBottom:`1px solid ${T.border}`}}>
                  {["Row","Roll No","Marks","Status"].map(h=><th key={h} style={{color:T.muted,fontSize:10,textTransform:"uppercase"}}>{h}</th>)}
                </tr></thead>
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
          <div style={{display:"flex",justifyContent:"center",gap:16,marginBottom:22}}>
            {[{l:"Stored",v:result.inserted,c:T.green},{l:"Skipped",v:result.errors,c:T.rose}].map(x=>(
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

// ── ADMIN: ALL RESULTS
const AdminResults = ({T}) => {
  const {students,marks,subjects,semesters,loading} = useData();
  const [sem,setSem]=useState("all"); const [sub,setSub]=useState("all");
  const [q,setQ]=useState(""); const [modal,setM]=useState(null);
  if (loading) return <Spin T={T}/>;

  const fm = sem==="all" ? marks : marks.filter(m=>m.semester===Number(sem));
  const fmf = sub==="all" ? fm : fm.filter(m=>m.subjectId===Number(sub));
  const ids = [...new Set(fmf.map(m=>m.studentId))];
  const rows = students
    .filter(s=>ids.includes(s.id)&&(s.name.toLowerCase().includes(q.toLowerCase())||s.id.includes(q)))
    .map(s=>{ const ms=fmf.filter(m=>m.studentId===s.id).map(m=>m.marks); const total=sumArr(ms); const max=ms.length*100; const pass=ms.length>0&&ms.every(m=>m>=40); return {...s,total,max,avgMark:avg(ms),pct:pct(total,max||1),pass,count:ms.length}; });

  const subOpts = sem==="all" ? subjects : subjects.filter(s=>s.semester===Number(sem));
  const doX=fmt=>exportSvc.run(rows.map(r=>({rollNo:r.id,name:r.name,semester:r.semester,avgMark:r.avgMark,total:`${r.total}/${r.max}`,status:r.pass?"Pass":"Fail"})),fmt,"all_results","All Results");

  return(
    <div className="fi">
      {modal&&<StudentModal student={modal} onClose={()=>setM(null)} T={T}/>}
      <SH title="All Results" sub="Click any row to view full student report" T={T}/>
      <FB>
        <input className="inp" value={q} onChange={e=>setQ(e.target.value)} placeholder="🔍 Search…" style={{width:210}}/>
        <select className="sel" value={sem} onChange={e=>{setSem(e.target.value);setSub("all");}}>
          <option value="all">All Semesters</option>
          {semesters.map(s=><option key={s} value={s}>Semester {s}</option>)}
        </select>
        <select className="sel" value={sub} onChange={e=>setSub(e.target.value)}>
          <option value="all">All Subjects</option>
          {subOpts.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <div style={{marginLeft:"auto"}}><EXP onX={doX}/></div>
      </FB>
      {rows.length===0?<Empty msg="No results for current filters." T={T}/>:(
        <div style={{background:T.card,borderRadius:14,border:`1px solid ${T.border}`,overflow:"auto"}}>
          <table>
            <thead><tr style={{borderBottom:`1px solid ${T.border}`}}>
              {["Roll No","Student","Avg","Total","Status"].map(h=><th key={h} style={{color:T.muted,fontSize:10,fontWeight:600,textTransform:"uppercase",letterSpacing:"0.07em"}}>{h}</th>)}
            </tr></thead>
            <tbody>
              {rows.map(row=>(
                <tr key={row.id} onClick={()=>setM(row)} style={{borderBottom:`1px solid ${T.border}22`,cursor:"pointer"}}>
                  <td style={{fontFamily:"'DM Mono',monospace",fontSize:12,color:T.muted}}>{row.id}</td>
                  <td style={{fontWeight:500,color:T.text}}>{row.name}</td>
                  <td>
                    <div style={{display:"flex",alignItems:"center",gap:7}}>
                      <div style={{width:46,height:4,background:T.border,borderRadius:2}}>
                        <div style={{width:`${Math.min(100,row.avgMark)}%`,height:"100%",background:marksClr(row.avgMark,T),borderRadius:2}}/>
                      </div>
                      <span style={{fontSize:12,color:T.text}}>{row.avgMark}</span>
                    </div>
                  </td>
                  <td style={{color:T.gold,fontFamily:"'DM Mono',monospace"}}>{row.total}/{row.max}</td>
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
const ReportsPage = ({T}) => {
  const {students,marks,subjects,faculty} = useData();
  const cards=[
    {title:"Student Report",  desc:"All enrolled students",  icon:"🎓",color:T.violet, data:students.map(s=>({id:s.id,name:s.name,semester:s.semester,batch:s.batch})), name:"students"},
    {title:"Faculty Report",  desc:"All faculty members",    icon:"👨‍🏫",color:T.teal,  data:faculty.map(f=>({id:f.id,name:f.name})), name:"faculty"},
    {title:"Subject Report",  desc:"Subject directory",      icon:"📚",color:T.gold,   data:subjects.map(s=>({id:s.id,code:s.code,name:s.name,semester:s.semester,teacherId:s.teacherId})), name:"subjects"},
    {title:"Marks Report",    desc:"Full marks database",    icon:"📋",color:T.green,  data:marks.map(m=>{ const s=students.find(x=>x.id===m.studentId); const sub=subjects.find(x=>x.id===m.subjectId); return {rollNo:s?.id,name:s?.name,subject:sub?.name,marks:m.marks,semester:m.semester}; }), name:"marks"},
    {title:"Top Performers",  desc:"Highest average marks",  icon:"🏆",color:T.goldSoft,data:topN(students,marks,20).map(s=>({id:s.id,name:s.name,avgMark:s.avgMark,total:s.total})), name:"toppers"},
    {title:"At-Risk Students",desc:"Fail or below 50% avg",  icon:"⚠️",color:T.rose,   data:atRisk(students,marks).map(s=>({id:s.id,name:s.name,avgMark:s.avgMark,fails:s.fails})), name:"at_risk"},
  ];
  return(
    <div className="fi">
      <SH title="Reports" sub="Live data exported on click" T={T}/>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:13}}>
        {cards.map(r=>(
          <div key={r.title} className="ch" style={{background:T.card,border:`1px solid ${T.border}`,borderRadius:12,padding:"17px 15px"}}>
            <div style={{fontSize:27,marginBottom:9}}>{r.icon}</div>
            <div style={{fontWeight:600,fontSize:13,color:T.text,marginBottom:4}}>{r.title}</div>
            <div style={{color:T.muted,fontSize:12,marginBottom:12}}>{r.desc} — {r.data.length} records</div>
            <div style={{display:"flex",gap:6}}>
              {["PDF","CSV"].map(fmt=>(
                <button key={fmt} onClick={()=>exportSvc.run(r.data,fmt,r.name,r.title)} disabled={!r.data.length}
                  style={{background:r.color+"18",border:`1px solid ${r.color}44`,color:r.color,borderRadius:5,padding:"4px 9px",cursor:r.data.length?"pointer":"not-allowed",fontSize:11,fontFamily:"'DM Sans',sans-serif",opacity:r.data.length?1:0.4}}>
                  ↓ {fmt}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// ════════════════════════════════════════════════════════════
// S4: FACULTY VIEWS  (all filtered by teacherId === user.username)
// ════════════════════════════════════════════════════════════
const FacultyDashboard = ({T,user}) => {
  const {students,marks,subjects,loading} = useData();
  if (loading) return <Spin T={T}/>;
  // S4: only this faculty's subjects
  const mySubs   = subjects.filter(s=>s.teacherId===user.username);
  const mySubIds = mySubs.map(s=>s.id);
  const myMarks  = marks.filter(m=>mySubIds.includes(m.subjectId));

  const subStats = mySubs.map(sub=>{
    const ms=myMarks.filter(m=>m.subjectId===sub.id).map(m=>m.marks);
    return {...sub,avg:avg(ms),passRate:pct(ms.filter(m=>m>=40).length,ms.length||1),highest:ms.length?Math.max(...ms):"—",lowest:ms.length?Math.min(...ms):"—"};
  });
  const top5 = topN(students, myMarks);

  return(
    <div className="fi">
      <SH title="Faculty Dashboard" sub={`${user.name} — your assigned subjects`} T={T}/>
      <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:13,marginBottom:20}}>
        <StatCard T={T} label="My Subjects" value={mySubs.length}                        color={T.violet} icon="📚"/>
        <StatCard T={T} label="Students"    value={students.length}                       color={T.teal}   icon="🎓"/>
        <StatCard T={T} label="Avg Score"   value={avg(myMarks.map(m=>m.marks))||"—"}    color={T.gold}   icon="📊"/>
        <StatCard T={T} label="Records"     value={myMarks.length}                        color={T.green}  icon="📋"/>
      </div>
      {mySubs.length===0?<Empty msg="No subjects assigned to you yet." T={T}/>:(
        <>
          <div style={{display:"grid",gridTemplateColumns:"1.5fr 1fr",gap:16,marginBottom:16}}>
            <CC T={T} title="Your Subjects — Average Marks">
              {subStats.every(s=>s.avg===0)?<Empty msg="No marks for your subjects." T={T}/>:
                <ResponsiveContainer width="100%" height={230}>
                  <BarChart data={subStats} margin={{bottom:46}}>
                    <CartesianGrid strokeDasharray="3 3" stroke={T.border}/>
                    <XAxis dataKey="name" tick={{fill:T.muted,fontSize:10}} angle={-22} textAnchor="end" interval={0}/>
                    <YAxis domain={[0,100]} tick={{fill:T.muted,fontSize:11}}/>
                    <Tooltip {...TP(T)} formatter={v=>[v,"Avg"]}/>
                    <Bar dataKey="avg" fill={T.gold} radius={[5,5,0,0]}/>
                  </BarChart>
                </ResponsiveContainer>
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
                        <div style={{height:3,background:T.border,borderRadius:2,marginTop:3}}>
                          <div style={{width:`${Math.min(100,s.avgMark)}%`,height:"100%",background:i===0?T.gold:T.violet,borderRadius:2}}/>
                        </div>
                      </div>
                      <div style={{fontSize:11,color:T.gold,fontFamily:"'DM Mono',monospace",flexShrink:0}}>avg {s.avgMark}</div>
                    </div>
                  ))}
                </div>
              }
            </CC>
          </div>
          {subStats.some(s=>s.avg>0)&&(
            <CC T={T} title="Subject Performance Summary">
              <table style={{minWidth:480}}>
                <thead><tr style={{borderBottom:`1px solid ${T.border}`}}>
                  {["Code","Subject","Sem","Avg","Highest","Lowest","Pass Rate"].map(h=>
                    <th key={h} style={{color:T.muted,fontSize:10,textTransform:"uppercase",letterSpacing:"0.07em"}}>{h}</th>
                  )}
                </tr></thead>
                <tbody>
                  {subStats.map(s=>(
                    <tr key={s.id} style={{borderBottom:`1px solid ${T.border}22`}}>
                      <td style={{fontFamily:"'DM Mono',monospace",fontSize:11,color:T.violet}}>{s.code}</td>
                      <td style={{fontWeight:500,color:T.text}}>{s.name}</td>
                      <td style={{color:T.muted,fontSize:12}}>{s.semester}</td>
                      <td style={{color:T.gold}}>{s.avg}</td>
                      <td style={{color:T.green}}>{s.highest}</td>
                      <td style={{color:T.rose}}>{s.lowest}</td>
                      <td>
                        <div style={{display:"flex",alignItems:"center",gap:5}}>
                          <div style={{width:42,height:4,background:T.border,borderRadius:2}}>
                            <div style={{width:`${s.passRate}%`,height:"100%",background:s.passRate>=80?T.green:T.gold,borderRadius:2}}/>
                          </div>
                          <span style={{fontSize:12,color:T.text}}>{s.passRate}%</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CC>
          )}
        </>
      )}
    </div>
  );
};

const FacultyAnalysis = ({T,user}) => {
  const {students,marks,subjects,loading} = useData();
  const [sid,setSid]=useState(""); const [pf,setPf]=useState("all");
  if (loading) return <Spin T={T}/>;
  // S4: filter subjects by teacherId
  const mySubs = subjects.filter(s=>s.teacherId===user.username);
  const sub    = mySubs.find(s=>s.id===Number(sid)) || mySubs[0];
  const allR   = marks.filter(m=>m.subjectId===sub?.id);
  const fil    = allR.filter(m=>pf==="all"?true:pf==="pass"?m.marks>=40:m.marks<40);
  const ms     = fil.map(m=>m.marks);
  const passC  = allR.filter(m=>m.marks>=40).length;
  const rd=[[90,101],[80,90],[70,80],[60,70],[50,60],[40,50],[0,40]].map(([lo,hi])=>({
    range:lo===0?"< 40":`${lo}-${hi-1}`,
    count:ms.filter(m=>m>=lo&&m<hi).length,
  }));
  const doX=fmt=>exportSvc.run(
    fil.map(m=>{ const s=students.find(x=>x.id===m.studentId); return {rollNo:s?.id,name:s?.name,subject:sub?.name,marks:m.marks,status:m.marks>=40?"Pass":"Fail"}; }),
    fmt, `${sub?.code}_analysis`, `${sub?.name} Analysis`
  );
  return(
    <div className="fi">
      <SH title="Subject Analysis" sub="Your assigned subjects only" T={T}/>
      {mySubs.length===0?<Empty msg="No subjects assigned to you." T={T}/>:(
        <>
          <FB>
            <select className="sel" value={sid} onChange={e=>setSid(e.target.value)}>
              {mySubs.map(s=><option key={s.id} value={s.id}>{s.name} (Sem {s.semester})</option>)}
            </select>
            <select className="sel" value={pf} onChange={e=>setPf(e.target.value)}>
              <option value="all">All Students</option><option value="pass">Pass Only</option><option value="fail">Fail Only</option>
            </select>
            <div style={{marginLeft:"auto"}}><EXP onX={doX}/></div>
          </FB>
          {sub&&<div style={{background:T.card,borderRadius:10,border:`1px solid ${T.border}`,padding:"12px 17px",marginBottom:15,display:"flex",justifyContent:"space-between",alignItems:"center"}}>
            <div><div style={{fontWeight:700,fontSize:15,color:T.text}}>{sub.name}</div><div style={{color:T.muted,fontSize:12}}>{sub.code} · Semester {sub.semester}</div></div>
            <Bdg label={`${fil.length} records`} color={T.violet}/>
          </div>}
          <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:13,marginBottom:16}}>
            <StatCard T={T} label="Average"   value={ms.length?avg(ms):"—"}                  color={T.gold}/>
            <StatCard T={T} label="Pass Rate" value={`${pct(passC,allR.length||1)}%`}        color={T.green}/>
            <StatCard T={T} label="Highest"   value={ms.length?Math.max(...ms):"—"}          color={T.teal}/>
            <StatCard T={T} label="Failures"  value={allR.filter(m=>m.marks<40).length}      color={T.rose}/>
          </div>
          <CC T={T} title="Marks Range Distribution">
            <ResponsiveContainer width="100%" height={215}>
              <BarChart data={rd}>
                <CartesianGrid strokeDasharray="3 3" stroke={T.border}/>
                <XAxis dataKey="range" tick={{fill:T.muted,fontSize:11}}/>
                <YAxis tick={{fill:T.muted,fontSize:11}}/>
                <Tooltip {...TP(T)}/>
                <Bar dataKey="count" radius={[5,5,0,0]}>
                  {rd.map((d,i)=><Cell key={i} fill={d.range==="< 40"?T.rose:d.range.startsWith("9")?T.green:T.gold}/>)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CC>
        </>
      )}
    </div>
  );
};

const FacultyStudents = ({T,user}) => {
  const {students,marks,subjects,loading} = useData();
  const [q,setQ]=useState(""); const [pf,setPf]=useState("all");
  const [modal,setM]=useState(null);
  if (loading) return <Spin T={T}/>;
  // S4: filter by teacherId
  const mySubs   = subjects.filter(s=>s.teacherId===user.username);
  const mySubIds = mySubs.map(s=>s.id);
  const myMarks  = marks.filter(m=>mySubIds.includes(m.subjectId));

  const rows = students
    .filter(s=>s.name.toLowerCase().includes(q.toLowerCase())||s.id.includes(q))
    .map(s=>{
      const ms=myMarks.filter(m=>m.studentId===s.id).map(m=>m.marks);
      return {...s,avgMark:avg(ms),pass:ms.length>0&&ms.every(m=>m>=40),sgpa:calcSGPA(ms),results:myMarks.filter(m=>m.studentId===s.id)};
    })
    .filter(s=>s.results.length>0)
    .filter(s=>pf==="all"?true:pf==="pass"?s.pass:!s.pass);

  const doX=fmt=>exportSvc.run(rows.map(r=>({id:r.id,name:r.name,avgMark:r.avgMark,sgpa:r.sgpa,status:r.pass?"Pass":"Fail"})),fmt,"student_results","Student Results");

  return(
    <div className="fi">
      {modal&&<StudentModal student={modal} onClose={()=>setM(null)} T={T}/>}
      <SH title="Student Results" sub="Students in your assigned subjects — click for full report" T={T}/>
      <FB>
        <input className="inp" value={q} onChange={e=>setQ(e.target.value)} placeholder="🔍 Name / roll no…" style={{width:200}}/>
        <select className="sel" value={pf} onChange={e=>setPf(e.target.value)}>
          <option value="all">All</option><option value="pass">Pass Only</option><option value="fail">Fail Only</option>
        </select>
        <span style={{color:T.muted,fontSize:13}}>{rows.length}</span>
        <div style={{marginLeft:"auto"}}><EXP onX={doX}/></div>
      </FB>
      {rows.length===0?<Empty msg="No student results for your subjects." T={T}/>:(
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:13}}>
          {rows.slice(0,16).map(s=>(
            <div key={s.id} className="ch" onClick={()=>setM(s)} style={{background:T.card,borderRadius:12,border:`1px solid ${T.border}`,padding:"14px 17px",cursor:"pointer"}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:9}}>
                <div><div style={{fontWeight:600,fontSize:14,color:T.text}}>{s.name}</div><div style={{color:T.muted,fontSize:11,fontFamily:"'DM Mono',monospace"}}>{s.id}</div></div>
                <Bdg label={s.pass?"PASS":"FAIL"} color={s.pass?T.green:T.rose}/>
              </div>
              <div style={{display:"flex",gap:13,marginBottom:8,fontSize:12}}>
                <span style={{color:T.muted}}>Avg <strong style={{color:T.gold}}>{s.avgMark}</strong></span>
                <span style={{color:T.muted}}>SGPA <strong style={{color:T.violet}}>{s.sgpa}</strong></span>
              </div>
              <div style={{display:"flex",gap:4,flexWrap:"wrap"}}>
                {s.results.map(r=>{const sub=subjects.find(x=>x.id===r.subjectId);const c=marksClr(r.marks,T);return(
                  <div key={r.subjectId} style={{background:c+"18",border:`1px solid ${c}44`,borderRadius:5,padding:"2px 7px",fontSize:10,color:c}}>{sub?.name}: {r.marks}</div>
                );})}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// S4 + FacultyTrends myMarks bug fixed
const FacultyTrends = ({T,user}) => {
  const {subjects,marks,students,loading} = useData();
  const [searchName,setSN]=useState(""); const [searchEnroll,setSE]=useState("");
  if (loading) return <Spin T={T}/>;

  // S4: restrict to faculty's subjects
  const mySubs   = subjects.filter(s=>s.teacherId===user.username);
  const mySubIds = mySubs.map(s=>s.id);
  const baseMarks= marks.filter(m=>mySubIds.includes(m.subjectId)); // defined first!

  const filtS = students.filter(s=>
    (searchName===""||s.name.toLowerCase().includes(searchName.toLowerCase()))&&
    (searchEnroll===""||s.id.includes(searchEnroll))
  );
  const filtM = (searchName||searchEnroll)
    ? baseMarks.filter(m=>filtS.find(s=>s.id===m.studentId))
    : baseMarks;

  // S10: dynamic semesters from marks
  const semData = uniqueSems(baseMarks).map(sem=>({
    sem:`Sem ${sem}`,
    avg:  avg(filtM.filter(m=>m.semester===sem).map(m=>m.marks)),
    pass: pct(filtM.filter(m=>m.semester===sem&&m.marks>=40).length, filtM.filter(m=>m.semester===sem).length||1),
  }));

  return(
    <div className="fi">
      <SH title="Trend Analysis" sub="Based on your assigned subjects" T={T}/>
      <FB>
        <input className="inp" value={searchName}   onChange={e=>setSN(e.target.value)}  placeholder="🔍 Student name…"  style={{width:170}}/>
        <input className="inp" value={searchEnroll} onChange={e=>setSE(e.target.value)}  placeholder="🔍 Enrollment no…" style={{width:155}}/>
        {(searchName||searchEnroll)&&<Bdg label={`${filtS.length} students`} color={T.violet}/>}
      </FB>

      {baseMarks.length===0?<Empty msg="No marks for your subjects yet." T={T}/>:(
        <CC T={T} title="Semester-wise Average Marks & Pass %">
          {semData.length===0?<Empty msg="No data." T={T}/>:
            <ResponsiveContainer width="100%" height={280}>
              <LineChart data={semData}>
                <CartesianGrid strokeDasharray="3 3" stroke={T.border}/>
                <XAxis dataKey="sem" tick={{fill:T.muted,fontSize:13}}/>
                <YAxis domain={[0,100]} tick={{fill:T.muted,fontSize:12}}/>
                <Tooltip {...TP(T)}/><Legend/>
                <Line type="monotone" dataKey="avg"  stroke={T.gold} strokeWidth={3} dot={{fill:T.gold,r:5}} name="Avg Marks"/>
                <Line type="monotone" dataKey="pass" stroke={T.teal} strokeWidth={3} dot={{fill:T.teal,r:5}} name="Pass %"/>
              </LineChart>
            </ResponsiveContainer>
          }
        </CC>
      )}

      {(searchName||searchEnroll)&&filtS.length>0&&(
        <div style={{marginTop:16,background:T.card,border:`1px solid ${T.border}`,borderRadius:12,overflow:"auto"}}>
          <div style={{padding:"12px 16px",fontWeight:600,fontSize:13,color:T.text}}>Filtered Students ({filtS.length})</div>
          <table>
            <thead><tr style={{borderBottom:`1px solid ${T.border}`}}>
              {["ID","Name","Avg Marks"].map(h=><th key={h} style={{color:T.muted,fontSize:10,textTransform:"uppercase"}}>{h}</th>)}
            </tr></thead>
            <tbody>
              {filtS.slice(0,10).map(s=>{const ms=filtM.filter(m=>m.studentId===s.id).map(m=>m.marks);return(
                <tr key={s.id} style={{borderBottom:`1px solid ${T.border}22`}}>
                  <td style={{fontFamily:"'DM Mono',monospace",fontSize:11,color:T.muted}}>{s.id}</td>
                  <td style={{fontSize:13,color:T.text}}>{s.name}</td>
                  <td style={{color:T.gold,fontWeight:600}}>{avg(ms)||"—"}</td>
                </tr>
              );})}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

// ════════════════════════════════════════════════════════════
// STUDENT VIEWS  (S8 + S10: dynamic latest semester, class avg diff)
// ════════════════════════════════════════════════════════════
const StudentDashboard = ({user,T}) => {
  const {marks,subjects,students,loading} = useData();
  if (loading) return <Spin T={T}/>;
  const me = students.find(s=>s.rollNo===user.rollNo||s.id===user.rollNo)||students[0];
  if (!me) return <Empty msg="Student record not found." T={T}/>;

  // S10: auto-detect latest semester
  const myMs  = marks.filter(m=>m.studentId===me.id);
  const sems  = uniqueSems(myMs);
  const latest= sems.length ? Math.max(...sems) : null;
  const semMs = latest ? myMs.filter(m=>m.semester===latest) : myMs;
  const ms    = semMs.map(m=>m.marks);
  const total = sumArr(ms); const pass=ms.length>0&&ms.every(m=>m>=40); const sgpa=calcSGPA(ms);

  // S8: class avg per subject
  const chartD = semMs.map(m=>{
    const sub=subjects.find(s=>s.id===m.subjectId);
    const ca=avg(marks.filter(x=>x.subjectId===m.subjectId).map(x=>x.marks));
    return {subject:sub?.name||"?",marks:m.marks,avg:ca};
  });

  const rank=[...students].sort((a,b)=>
    avg(marks.filter(m=>m.studentId===b.id).map(m=>m.marks))-
    avg(marks.filter(m=>m.studentId===a.id).map(m=>m.marks))
  ).findIndex(s=>s.id===me.id)+1;

  return(
    <div className="fi">
      <div style={{background:T.panel,border:`1px solid ${T.border}`,borderRadius:18,padding:"23px 27px",marginBottom:21,display:"flex",alignItems:"center",gap:19,backgroundImage:`radial-gradient(ellipse at right top,${T.gold}18,transparent 60%)`}}>
        <div style={{width:62,height:62,borderRadius:"50%",flexShrink:0,background:`linear-gradient(135deg,${T.violet},${T.teal})`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:21,fontWeight:700,color:"#fff"}}>{user.avatar}</div>
        <div>
          <h2 style={{fontFamily:"'Playfair Display',serif",fontSize:20,fontWeight:700,color:T.text}}>{user.name}</h2>
          <div style={{color:T.muted,fontSize:13,marginTop:3}}>
            ID: {me.id}
            {latest&&<span> · Showing <strong style={{color:T.gold}}>Semester {latest}</strong> <span style={{color:T.muted,fontSize:11}}>(latest)</span></span>}
          </div>
          {ms.length>0&&<div style={{display:"flex",gap:8,marginTop:8,flexWrap:"wrap"}}>
            <Bdg label={`SGPA: ${sgpa}`} color={T.gold}/>
            <Bdg label={pass?"ALL PASS":"BACKLOGS"} color={pass?T.green:T.rose}/>
          </div>}
        </div>
        {ms.length>0&&<div style={{marginLeft:"auto",textAlign:"right"}}>
          <div style={{fontFamily:"'Playfair Display',serif",fontSize:34,fontWeight:800,color:T.gold}}>{total}</div>
          <div style={{color:T.muted,fontSize:12}}>Total / {ms.length*100}</div>
        </div>}
      </div>

      {ms.length===0?<Empty msg="No marks uploaded yet." T={T}/>:(
        <>
          <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:13,marginBottom:21}}>
            <StatCard T={T} label="SGPA"       value={sgpa}       sub={`Semester ${latest}`} color={T.gold}/>
            <StatCard T={T} label="Avg Marks"  value={avg(ms)}    sub="This semester"        color={T.violet}/>
            <StatCard T={T} label="Class Rank" value={rank>0?`#${rank}`:"—"} sub={`of ${students.length}`} color={T.green}/>
          </div>
          {/* S8: student marks vs class avg chart */}
          {chartD.length>0&&(
            <CC T={T} title={`My Marks vs Class Average — Semester ${latest}`}>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={chartD} margin={{bottom:40}}>
                  <CartesianGrid strokeDasharray="3 3" stroke={T.border}/>
                  <XAxis dataKey="subject" tick={{fill:T.muted,fontSize:10}} angle={-18} textAnchor="end" interval={0}/>
                  <YAxis domain={[0,100]} tick={{fill:T.muted,fontSize:11}}/>
                  <Tooltip {...TP(T)}/><Legend/>
                  <Bar dataKey="marks" fill={T.gold}   radius={[5,5,0,0]} name="My Marks"/>
                  <Bar dataKey="avg"   fill={T.violet} radius={[5,5,0,0]} name="Class Avg"/>
                </BarChart>
              </ResponsiveContainer>
            </CC>
          )}
        </>
      )}
    </div>
  );
};

const StudentPerformance = ({user,T}) => {
  const {marks,subjects,students,semesters,loading} = useData();
  const [selSem,setSelSem] = useState(null);
  if (loading) return <Spin T={T}/>;
  const me    = students.find(s=>s.rollNo===user.rollNo||s.id===user.rollNo)||students[0];
  const myMs  = me?marks.filter(m=>m.studentId===me.id):[];
  // S10: dynamic semester list from marks
  const semOpts = uniqueSems(myMs);
  const defSem  = semOpts.length ? Math.max(...semOpts) : null;
  const activeSem = selSem ?? defSem;

  const semMs  = activeSem ? myMs.filter(m=>m.semester===activeSem) : myMs;
  const ms     = semMs.map(m=>m.marks);
  const pass   = ms.length>0&&ms.every(m=>m>=40);
  const sgpa   = calcSGPA(ms);
  const total  = sumArr(ms); const maxT=ms.length*100;

  // S8: class avg diff per subject
  const subCards = semMs.map(m=>{
    const sub=subjects.find(s=>s.id===m.subjectId);
    const ca=avg(marks.filter(x=>x.subjectId===m.subjectId).map(x=>x.marks));
    return {sub,marks:m.marks,clsAvg:ca,diff:+(m.marks-ca).toFixed(1)};
  });
  const cD = subCards.map(r=>({subject:r.sub?.name||"?",marks:r.marks,avg:r.clsAvg}));

  const doX=fmt=>exportSvc.run(
    subCards.map(r=>({semester:activeSem,code:r.sub?.code||"?",subject:r.sub?.name||"?",marks:r.marks,pct:pct(r.marks,100),diff:(r.diff>=0?"+":"")+r.diff,status:r.marks>=40?"Pass":"Fail"})),
    fmt,`myresults_sem${activeSem}`,`My Performance — Sem ${activeSem}`
  );

  return(
    <div className="fi">
      <SH title="My Academic Performance" sub="Semester results, marks vs class average, SGPA" T={T}/>
      {myMs.length===0?<Empty msg="No marks recorded yet." T={T}/>:(
        <>
          <FB>
            <div style={{display:"flex",gap:7,flexWrap:"wrap"}}>
              {semOpts.map(s=>(
                <button key={s} onClick={()=>setSelSem(s)} style={{padding:"6px 12px",borderRadius:8,cursor:"pointer",fontSize:12,fontFamily:"'DM Sans',sans-serif",
                  background:activeSem===s?`linear-gradient(135deg,${T.gold},${T.goldSoft})`:T.card,
                  color:activeSem===s?(T.isDark?"#0B1437":"#fff"):T.muted,
                  border:`1px solid ${activeSem===s?T.gold:T.border}`,fontWeight:activeSem===s?700:400}}>
                  Sem {s}{s===defSem?" ⭐":""}
                </button>
              ))}
            </div>
            <div style={{marginLeft:"auto"}}><EXP onX={doX}/></div>
          </FB>

          <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:13,marginBottom:19}}>
            <StatCard T={T} label="SGPA"   value={sgpa||"—"}           sub={`Semester ${activeSem}`} color={T.gold}/>
            <StatCard T={T} label="Avg"    value={avg(ms)||"—"}        sub="This semester"           color={T.violet}/>
            <StatCard T={T} label="Total"  value={`${total}/${maxT}`} sub="Marks"                   color={T.teal}/>
            <StatCard T={T} label="Status" value={ms.length>0?(pass?"PASS":"FAIL"):"—"} sub="All subjects" color={ms.length>0?(pass?T.green:T.rose):T.muted}/>
          </div>

          {/* S8: class avg comparison chart */}
          {cD.length>0&&(
            <CC T={T} title={`My Marks vs Class Average — Semester ${activeSem}`} style={{marginBottom:16}}>
              <ResponsiveContainer width="100%" height={210}>
                <BarChart data={cD} margin={{bottom:40}}>
                  <CartesianGrid strokeDasharray="3 3" stroke={T.border}/>
                  <XAxis dataKey="subject" tick={{fill:T.muted,fontSize:10}} angle={-18} textAnchor="end" interval={0}/>
                  <YAxis domain={[0,100]} tick={{fill:T.muted,fontSize:11}}/>
                  <Tooltip {...TP(T)}/><Legend/>
                  <Bar dataKey="marks" fill={T.gold}   radius={[5,5,0,0]} name="My Marks"/>
                  <Bar dataKey="avg"   fill={T.violet} radius={[5,5,0,0]} name="Class Avg"/>
                </BarChart>
              </ResponsiveContainer>
            </CC>
          )}

          {/* Subject cards with +/- diff vs class avg */}
          <div style={{fontWeight:600,fontSize:14,color:T.text,marginBottom:13}}>Subject-wise Results</div>
          {subCards.length===0?<Empty msg="No subjects for this semester." T={T}/>:(
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:13,marginBottom:19}}>
              {subCards.map(({sub,marks:m,clsAvg,diff})=>{
                const c=marksClr(m,T);
                return(
                  <div key={sub?.id||m} className="ch" style={{background:T.card,borderRadius:12,border:`1px solid ${T.border}`,padding:"14px 16px"}}>
                    <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:11}}>
                      <div>
                        <div style={{color:T.violet,fontSize:10,fontFamily:"'DM Mono',monospace",marginBottom:2}}>{sub?.code||"?"}</div>
                        <div style={{fontWeight:600,fontSize:13,color:T.text}}>{sub?.name||"?"}</div>
                        <div style={{color:T.muted,fontSize:10}}>Sem {sub?.semester}</div>
                      </div>
                      <div style={{width:44,height:44,borderRadius:"50%",flexShrink:0,background:c+"22",border:`2px solid ${c}`,display:"flex",alignItems:"center",justifyContent:"center",fontFamily:"'Playfair Display',serif",fontWeight:800,fontSize:14,color:c}}>{m}</div>
                    </div>
                    <div style={{height:5,background:T.border,borderRadius:3,marginBottom:8}}>
                      <div style={{width:`${m}%`,height:"100%",background:`linear-gradient(90deg,${c},${c}99)`,borderRadius:3}}/>
                    </div>
                    {/* S8: +/- diff display */}
                    <div style={{display:"flex",justifyContent:"space-between",fontSize:11}}>
                      <span style={{color:T.muted}}>Class avg: {clsAvg}</span>
                      <span style={{color:diff>=0?T.green:T.rose,fontWeight:600}}>{diff>=0?"+":""}{diff}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* SGPA across all semesters */}
          {semOpts.length>1&&(
            <CC T={T} title="Semester-wise SGPA Summary">
              <div style={{display:"grid",gridTemplateColumns:`repeat(${Math.min(semOpts.length,4)},1fr)`,gap:9}}>
                {semOpts.map(s=>{
                  const sMs=myMs.filter(m=>m.semester===s).map(m=>m.marks);
                  const sg=calcSGPA(sMs);
                  return(
                    <div key={s} style={{background:s===activeSem?T.gold+"18":T.navy,border:`1px solid ${s===activeSem?T.gold:T.border}`,borderRadius:10,padding:"12px 9px",textAlign:"center"}}>
                      <div style={{color:T.muted,fontSize:9,marginBottom:5}}>Sem {s}</div>
                      <div style={{fontFamily:"'Playfair Display',serif",fontSize:22,fontWeight:800,color:sg>0?T.gold:T.border}}>{sg||"—"}</div>
                      <div style={{color:T.muted,fontSize:9}}>SGPA</div>
                    </div>
                  );
                })}
              </div>
            </CC>
          )}
        </>
      )}
    </div>
  );
};

// ════════════════════════════════════════════════════════════
// LOGIN PAGE
// ════════════════════════════════════════════════════════════
const LoginPage = ({onLogin,T,toggleTheme,isDark}) => {
  const {loading:dl} = useData();
  const [u,setU]=useState(""); const [p,setP]=useState(""); const [err,setE]=useState(""); const [ld,setL]=useState(false);
  const go = async (un,pw) => {
    setL(true); setE("");
    await delay(280);
    const all  = await API.getAll();
    const user = all.users.find(x=>x.username===un&&x.password===pw);
    if (user) onLogin(user); else { setE("Invalid credentials."); setL(false); }
  };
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
          <div style={{fontSize:11,color:T.muted,fontFamily:"'DM Mono',monospace",lineHeight:1.9}}>
            admin/admin123 · faculty1/faculty123 · faculty2/faculty123 · student1/student123
          </div>
        </div>
      </div>
    </div>
  );
};

// ════════════════════════════════════════════════════════════
// ROOT APP  (S4: pass user to faculty views for teacherId filtering)
// ════════════════════════════════════════════════════════════
function AppInner() {
  const [user,setUser]     = useState(null);
  const [page,setPage]     = useState("dashboard");
  const [isDark,setIsDark] = useState(()=>{ try{return localStorage.getItem("spd_theme")!=="light";}catch{return true;} });
  const T = isDark ? DARK : LIGHT;
  const toggleTheme = () => { const n=!isDark; setIsDark(n); try{localStorage.setItem("spd_theme",n?"dark":"light");}catch{} };
  const login  = u => { setUser(u); setPage("dashboard"); };
  const logout = () => { setUser(null); setPage("dashboard"); };
  if (!user) return (<><GS T={T}/><LoginPage onLogin={login} T={T} toggleTheme={toggleTheme} isDark={isDark}/></>);

  const P = { T, user }; // pass user so faculty views can filter by teacherId

  const view = () => {
    if (user.role==="admin") {
      if (page==="dashboard") return <AdminDashboard {...P}/>;
      if (page==="users")     return <AdminUsers     {...P}/>;
      if (page==="upload")    return <AdminUpload    {...P}/>;
      if (page==="results")   return <AdminResults   {...P}/>;
      if (page==="reports")   return <ReportsPage    {...P}/>;
    }
    if (user.role==="faculty") {
      if (page==="dashboard") return <FacultyDashboard {...P}/>;
      if (page==="analysis")  return <FacultyAnalysis  {...P}/>;
      if (page==="students")  return <FacultyStudents  {...P}/>;
      if (page==="trends")    return <FacultyTrends    {...P}/>;
      if (page==="reports")   return <ReportsPage      {...P}/>;
    }
    if (user.role==="student") {
      if (page==="dashboard")   return <StudentDashboard    {...P}/>;
      if (page==="performance") return <StudentPerformance  {...P}/>;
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

export default function App() {
  return <DataProvider><AppInner/></DataProvider>;
}
