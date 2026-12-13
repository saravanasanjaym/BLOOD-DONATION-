import { useEffect, useState } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import api from "./api/api";
import NavBar from "./components/NavBar";
import Footer from "./components/Footer";
import AiChatbot from "./components/AiChatbot";

import Home from "./pages/Home";
import Register from "./pages/Register";
import VerifyOtp from "./pages/VerifyOtp";
import Login from "./pages/Login";
import DonorList from "./pages/DonorList";
import RequestForm from "./pages/RequestForm";
import CallSimulation from "./pages/CallSimulation";
import DonorRegister from "./pages/DonorRegister";
import DonorDashboard from "./pages/DonorDashboard";
import RequesterDashboard from "./pages/RequesterDashboard";
import EligibilityChecklist from "./pages/EligibilityChecklist";
import AdminLogin from "./pages/AdminLogin";
import AdminDashboard from "./pages/AdminDashboard";
import About from "./pages/About";

function safeParse(json) {
  if (!json || json === "undefined" || json === "null") return null;
  try {
    return JSON.parse(json);
  } catch {
    return null;
  }
}

export default function App() {
  const [user, setUser] = useState(null);

  useEffect(() => {
    const stored = safeParse(localStorage.getItem("user"));
    if (stored) setUser(stored);
    else localStorage.removeItem("user");
  }, []);

  useEffect(() => {
    api.get("/api/health").catch(() => {});
  }, []);

  useEffect(() => {
    if (user) localStorage.setItem("user", JSON.stringify(user));
    else localStorage.removeItem("user");
  }, [user]);

  const AuthRoute = ({ children }) => {
    if (!user) return children;
    if (user.role === "DONOR") return <Navigate to="/donor/dashboard" />;
    if (user.role === "ADMIN") return <Navigate to="/admin/dashboard" />;
    return <Navigate to="/dashboard" />;
  };

  const WithLayout = ({ children }) => (
    <>
      <NavBar user={user} setUser={setUser} />
      {children}
      <Footer />
      <AiChatbot />
    </>
  );

  return (
    <main>
      <Routes>
        <Route path="/" element={<WithLayout><Home /></WithLayout>} />

        <Route path="/register" element={<WithLayout><AuthRoute><Register setUser={setUser} /></AuthRoute></WithLayout>} />
        <Route path="/login" element={<WithLayout><AuthRoute><Login setUser={setUser} /></AuthRoute></WithLayout>} />
        <Route path="/verify" element={<WithLayout><AuthRoute><VerifyOtp setUser={setUser} /></AuthRoute></WithLayout>} />

        <Route path="/donors" element={<WithLayout><DonorList /></WithLayout>} />
        <Route path="/request" element={<WithLayout><RequestForm /></WithLayout>} />
        <Route path="/dashboard" element={<WithLayout><RequesterDashboard /></WithLayout>} />
        <Route path="/about" element={<WithLayout><About /></WithLayout>} />
        <Route path="/call/:id" element={<WithLayout><CallSimulation /></WithLayout>} />

        <Route path="/donor/register" element={<WithLayout><DonorRegister setUser={setUser} /></WithLayout>} />
        <Route path="/donor/dashboard" element={<WithLayout><DonorDashboard /></WithLayout>} />
        <Route path="/donor/decision" element={<EligibilityChecklist />} />

        <Route path="/admin/login" element={<AdminLogin setUser={setUser} />} />
        <Route path="/admin/dashboard" element={<WithLayout><AdminDashboard /></WithLayout>} />

        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </main>
  );
}
