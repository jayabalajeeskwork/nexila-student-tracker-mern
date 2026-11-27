import{Navigate}from'react-router-dom';import{useAuth}from'../context/AuthContext';
export default function Protected({children,roles}){const{user,loading}=useAuth();if(loading)return <p className="muted">Loading…</p>;if(!user)return <Navigate to="/login"/>;if(roles&&!roles.includes(user.role))return <Navigate to="/"/>;return children}
