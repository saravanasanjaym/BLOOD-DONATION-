import { useEffect, useState } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import api from "./api/api";
import NavBar from "./components/NavBar";
import Footer from "./components/Footer";

import Home from "./pages/Home";
import Register from "./pages/Register";
import VerifyOtp from "./pages/VerifyOtp";
import Login from "./pages/Login";
import DonorList from "./pages/DonorList";
import RequestForm from "./pages/RequestForm";
import CallSimulation from "./pages/CallSimulation";
import DonorRegister from "./pages/DonorRegister";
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

  const AuthRoute = ({ children }) => (!user ? children : <Navigate to="/" />);

  const WithLayout = ({ children }) => (
    <>
      <NavBar user={user} setUser={setUser} />
      {children}
      <Footer />
    </>
  );

  return (
    <main>
      <Routes>
        <Route path="/" element={<WithLayout><Home /></WithLayout>} />

        <Route path="/register" element={<WithLayout><AuthRoute><Register /></AuthRoute></WithLayout>} />
        <Route path="/login" element={<WithLayout><AuthRoute><Login /></AuthRoute></WithLayout>} />
        <Route path="/verify" element={<WithLayout><AuthRoute><VerifyOtp setUser={setUser} /></AuthRoute></WithLayout>} />

        <Route path="/donors" element={<WithLayout><DonorList /></WithLayout>} />
        <Route path="/request" element={<WithLayout><RequestForm /></WithLayout>} />
        <Route path="/about" element={<WithLayout><About/></WithLayout>}/>
        <Route path="/call/:id" element={<WithLayout><CallSimulation /></WithLayout>} />

        <Route path="/donor/register" element={<WithLayout><DonorRegister /></WithLayout>} />
        <Route path="/donor/decision" element={<EligibilityChecklist />} />

        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/admin/dashboard" element={<AdminDashboard />} />

        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </main>
  );
}
