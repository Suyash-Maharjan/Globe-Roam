
import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import Home from "./pages/Home";
import Destinations from "./pages/Destinations";
import DestinationDetail from "./pages/DestinationDetail";
import Planner from "./pages/Planner";
import Booking from "./pages/Booking";
import BlogPost from "./pages/BlogPost";
import WriteStory from "./pages/WriteStory";
import EditStory from "./pages/EditStory";
import Profile from "./pages/Profile";
import RequireAuth from "./components/RequireAuth";
import Blog from "./pages/Blog";
import Contact from "./pages/Contact";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import NotFound from "./pages/NotFound";
import ScrollToTop from "./components/ScrollToTop";

// The admin dashboard is loaded only when someone opens /admin, so public visitors never download it.
const AdminApp = lazy(() => import("./admin/AdminApp"));

function Layout() {
  const location = useLocation();

  if (location.pathname === "/admin" || location.pathname.startsWith("/admin/")) {
    return (
      <>
        <ScrollToTop />
        <Suspense fallback={<div className="app-loading" role="status">Loading admin…</div>}>
          <Routes><Route path="/admin/*" element={<AdminApp />} /></Routes>
        </Suspense>
      </>
    );
  }

  return (
    <>
      <ScrollToTop />
      <Navbar />

      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/destinations" element={<Destinations />} />
        <Route path="/destinations/:slug" element={<DestinationDetail />} />
        <Route path="/planner" element={<Planner />} />
        <Route path="/book" element={<Booking />} />
        <Route path="/blog" element={<Blog />} />
        <Route path="/blog/write" element={<RequireAuth><WriteStory /></RequireAuth>} />
        <Route path="/blog/edit/:id" element={<RequireAuth><EditStory /></RequireAuth>} />
        <Route path="/blog/my-stories" element={<Navigate to="/profile#stories" replace />} />
        <Route path="/profile" element={<RequireAuth reason="profile"><Profile /></RequireAuth>} />
        <Route path="/blog/:id" element={<BlogPost />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="*" element={<NotFound />} />
      </Routes>

      {location.pathname !== "/login" &&
        location.pathname !== "/signup" && <Footer />}
    </>
  );
}

function App() {
  return (
    <BrowserRouter>
      <Layout />
    </BrowserRouter>
  );
}

export default App;
