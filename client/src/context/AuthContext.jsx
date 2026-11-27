import{createContext,useContext,useEffect,useMemo,useState}from'react';import api from'../api/http';const C=createContext(null);
export function AuthProvider({children}){const[user,setUser]=useState(null),[loading,setLoading]=useState(true);
useEffect(()=>{(async()=>{if(localStorage.getItem('stutrack_token'))try{const{data}=await api.get('/auth/me');setUser(data.user)}catch{}setLoading(false)})()},[]);
const login=async x=>{const{data}=await api.post('/auth/login',x);localStorage.setItem('stutrack_token',data.token);setUser(data.user);return data.user};
const logout=()=>{localStorage.removeItem('stutrack_token');setUser(null)};const value=useMemo(()=>({user,loading,login,logout}),[user,loading]);return <C.Provider value={value}>{children}</C.Provider>}
export const useAuth=()=>useContext(C);
