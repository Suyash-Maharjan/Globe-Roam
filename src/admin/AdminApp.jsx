import { Route, Routes } from "react-router-dom";
import RequireAdmin from "./RequireAdmin";
import AdminLayout from "./AdminLayout";
import Overview from "./pages/Overview";
import UsersPage from "./pages/Users";
import BlogManagement from "./pages/BlogManagement";
import DestinationsPage from "./pages/Destinations";
import DestinationEditor from "./pages/DestinationEditor";
import ReviewsPage from "./pages/Reviews";
import ReportsPage from "./pages/Reports";
import MessagesPage from "./pages/Messages";
import SettingsPage from "./pages/Settings";
import "./admin.css";

// Loaded lazily (see App.jsx) so visitors never download the admin code.
export default function AdminApp() {
  return (
    <RequireAdmin>
      <Routes>
        <Route element={<AdminLayout />}>
          <Route index element={<Overview />} />
          <Route path="users" element={<UsersPage />} />
          <Route path="blog" element={<BlogManagement />} />
          <Route path="destinations" element={<DestinationsPage />} />
          <Route path="destinations/new" element={<DestinationEditor />} />
          <Route path="destinations/:slug" element={<DestinationEditor />} />
          <Route path="reviews" element={<ReviewsPage />} />
          <Route path="reports" element={<ReportsPage />} />
          <Route path="messages" element={<MessagesPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<div className="ad-empty"><strong>Page not found</strong></div>} />
        </Route>
      </Routes>
    </RequireAdmin>
  );
}
