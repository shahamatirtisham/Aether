
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";

// Shared pages
import Login from "./pages/shared/Login";
import Profile from "./pages/shared/Profile";

// Teacher pages
import TeacherDashboard from "./pages/teacher/TeacherDashboard";
import Attendance from "./pages/teacher/Attendance";
import TeacherStudentManagement from "./pages/teacher/StudentManagement";
import StudentDetails from "./pages/teacher/StudentDetails";
import TeacherReports from "./pages/teacher/TeacherReports";
import Courses from "./pages/teacher/Courses";

// Staff pages
import StaffDashboard from "./pages/staff/StaffDashboard";
import DiningCheckIn from "./pages/staff/DiningCheckIn";
import MealRecords from "./pages/staff/MealRecords";
import StaffStudentManagement from "./pages/staff/StudentManagement";
import DiningReports from "./pages/staff/DiningReports";
import HallManagement from "./pages/staff/HallManagement";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Shared Pages */}
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<Login />} />
        <Route path="/profile" element={<Profile />} />

        {/* Teacher Module */}
        <Route
          path="/teacher/dashboard"
          element={<TeacherDashboard />}
        />

        <Route
          path="/teacher/attendance"
          element={<Attendance />}
        />

        <Route
          path="/teacher/students"
          element={<TeacherStudentManagement />}
        />

        <Route
          path="/teacher/students/:id"
          element={<StudentDetails />}
        />

        <Route
          path="/teacher/courses"
          element={<Courses />}
        />

        <Route
          path="/teacher/reports"
          element={<TeacherReports />}
        />

        {/* Staff Module */}
        <Route
          path="/staff/dashboard"
          element={<StaffDashboard />}
        />

        <Route
          path="/staff/dining"
          element={<DiningCheckIn />}
        />

        <Route
          path="/staff/meals"
          element={<MealRecords />}
        />

        <Route
          path="/staff/students"
          element={<StaffStudentManagement />}
        />

        <Route
          path="/staff/halls"
          element={<HallManagement />}
        />

        <Route
          path="/staff/reports"
          element={<DiningReports />}
        />

        {/* Unknown Routes */}
        <Route
          path="*"
          element={<Navigate to="/login" replace />}
        />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
